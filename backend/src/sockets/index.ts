import { Server as SocketIOServer, Socket } from 'socket.io';
import { FastifyInstance } from 'fastify';
import { Types } from 'mongoose';
import { User } from '../models/User.js';
import { Chat } from '../models/Chat.js';
import { pushService, PUSH_CHANNELS } from '../services/push.service.js';
import { getChatPartnerIds } from '../services/presence.service.js';
import { markDelivered } from '../services/delivery.service.js';

let ioInstance: SocketIOServer | null = null;

export function getIO(): SocketIOServer | null {
  return ioInstance;
}

const isObjectId = (value: unknown): value is string =>
  typeof value === 'string' && Types.ObjectId.isValid(value);

async function isChatMember(chatId: unknown, userId: string): Promise<boolean> {
  if (!isObjectId(chatId)) return false;
  return Boolean(await Chat.exists({ _id: chatId, participants: new Types.ObjectId(userId) }));
}

/** Users may only signal calls to people they share a chat with. */
async function sharesChatWith(userId: string, otherUserId: unknown): Promise<boolean> {
  if (!isObjectId(otherUserId) || otherUserId === userId) return false;
  return Boolean(
    await Chat.exists({
      participants: { $all: [new Types.ObjectId(userId), new Types.ObjectId(otherUserId)] },
    })
  );
}

const sanitizeRoomName = (room: unknown): string =>
  String(room || '').replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 64);

export function setupSocketIO(io: SocketIOServer, fastify: FastifyInstance) {
  ioInstance = io;
  // userId -> socket IDs, for multi-device presence
  const userSockets = new Map<string, Set<string>>();

  // Every socket must present a valid JWT; the user id comes from the token, never from the client payload.
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token || typeof token !== 'string') {
      return next(new Error('Unauthorized'));
    }
    try {
      const payload = fastify.jwt.verify<{ userId: string; email: string }>(token);
      socket.data.userId = payload.userId;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  /** Sends a presence change only to chat partners, and not at all if the user hides their last seen. */
  async function broadcastPresence(userId: string, isOnline: boolean, lastSeen: Date) {
    const user = await User.findById(userId).select('settings.lastSeenPrivacy').lean();
    if ((user as any)?.settings?.lastSeenPrivacy === 'nobody') return;
    const partners = await getChatPartnerIds(userId);
    partners.forEach((pid) => io.to(`user:${pid}`).emit('user:status', { userId, isOnline, lastSeen }));
  }

  /** Online partners whose presence this user is allowed to see. */
  async function visibleOnlinePartners(userId: string): Promise<string[]> {
    const partners = await getChatPartnerIds(userId);
    const online = Array.from(partners).filter((pid) => userSockets.has(pid));
    if (online.length === 0) return [];
    const hidden = await User.find({ _id: { $in: online }, 'settings.lastSeenPrivacy': 'nobody' }).select('_id').lean();
    const hiddenIds = new Set(hidden.map((h: any) => h._id.toString()));
    return online.filter((pid) => !hiddenIds.has(pid));
  }

  io.on('connection', (socket: Socket) => {
    const userId: string = socket.data.userId;
    socket.data.displayName = 'User';

    socket.join(`user:${userId}`);
    if (!userSockets.has(userId)) {
      userSockets.set(userId, new Set());
    }
    userSockets.get(userId)!.add(socket.id);

    // Presence runs in the background: event handlers below must be registered synchronously,
    // otherwise events the client sends right after connecting (chat:join, call:initiate) are lost.
    (async () => {
      try {
        const now = new Date();
        const user = await User.findByIdAndUpdate(userId, { isOnline: true, lastSeen: now }).select('displayName');
        socket.data.displayName = user?.displayName || 'User';
        await broadcastPresence(userId, true, now);
        socket.emit('user:online_list', await visibleOnlinePartners(userId));
        // Messages sent while this user was offline have now reached their device
        await markDelivered(io, userId);
      } catch (e) {
        console.error('Error updating online status:', e);
      }
    })();

    // The app acknowledges messages it received in real time (single tick -> double tick)
    socket.on('message:ack', async (data: { messageIds?: unknown }) => {
      if (!Array.isArray(data?.messageIds)) return;
      try {
        await markDelivered(io, userId, data.messageIds as string[]);
      } catch (e) {
        console.error('Error marking messages delivered:', e);
      }
    });

    // Kept for older clients; identity is already established from the token.
    socket.on('user:join', () => {});

    socket.on('chat:join', async (chatId: unknown) => {
      if (await isChatMember(chatId, userId)) {
        socket.join(`chat:${chatId}`);
      }
    });

    socket.on('chat:leave', (chatId: unknown) => {
      if (typeof chatId === 'string') socket.leave(`chat:${chatId}`);
    });

    // Typing indicators: only for rooms this socket was allowed to join
    socket.on('typing:start', (data: { chatId?: string }) => {
      if (!data?.chatId || !socket.rooms.has(`chat:${data.chatId}`)) return;
      socket.to(`chat:${data.chatId}`).emit('typing:start', {
        chatId: data.chatId,
        userId,
        userName: socket.data.displayName,
      });
    });

    socket.on('typing:stop', (data: { chatId?: string }) => {
      if (!data?.chatId || !socket.rooms.has(`chat:${data.chatId}`)) return;
      socket.to(`chat:${data.chatId}`).emit('typing:stop', { chatId: data.chatId, userId });
    });

    // Call signaling. Caller identity is filled in by the server.
    socket.on('call:initiate', async (payload: {
      toUserId: string;
      callType: 'audio' | 'video';
      roomName: string;
      chatId?: string;
    }) => {
      if (!(await sharesChatWith(userId, payload?.toUserId))) return;

      const caller = await User.findById(userId).select('displayName avatarUrl').lean();
      if (!caller) return;

      const callType = payload.callType === 'video' ? 'video' : 'audio';
      const roomName = sanitizeRoomName(payload.roomName);
      const callerInfo = { id: userId, displayName: caller.displayName, avatarUrl: caller.avatarUrl || '' };
      const chatId = isObjectId(payload.chatId) ? payload.chatId : undefined;

      io.to(`user:${payload.toUserId}`).emit('call:incoming', {
        caller: callerInfo,
        callType,
        roomName,
        chatId,
      });

      try {
        const targetUser = await User.findById(payload.toUserId).select('pushToken');
        if (targetUser?.pushToken) {
          await pushService.sendPushNotification({
            to: targetUser.pushToken,
            title: `Incoming ${callType} call`,
            body: `${callerInfo.displayName} is calling you on Cockatiel`,
            sound: PUSH_CHANNELS.calls.sound,
            priority: 'high',
            channelId: PUSH_CHANNELS.calls.channelId,
            data: { type: 'call', callType, roomName, caller: callerInfo },
          });
        }
      } catch (err) {
        console.warn('[Socket] Call push notification error:', err);
      }
    });

    const relayCallEvent = (incoming: string, outgoing: string) => {
      socket.on(incoming, async (payload: { toUserId: string; roomName: string; reason?: string }) => {
        if (!(await sharesChatWith(userId, payload?.toUserId))) return;
        io.to(`user:${payload.toUserId}`).emit(outgoing, {
          fromUserId: userId,
          roomName: sanitizeRoomName(payload.roomName),
          ...(outgoing === 'call:rejected' ? { reason: payload.reason === 'busy' ? 'busy' : 'declined' } : {}),
        });
      });
    };

    // Sent by the callee's app as soon as the incoming call reaches it ("Calling…" -> "Ringing…")
    relayCallEvent('call:ringing', 'call:ringing');
    relayCallEvent('call:accept', 'call:accepted');
    relayCallEvent('call:reject', 'call:rejected');
    relayCallEvent('call:end', 'call:ended');

    socket.on('disconnect', async () => {
      const set = userSockets.get(userId);
      if (!set) return;
      set.delete(socket.id);
      if (set.size > 0) return;

      userSockets.delete(userId);
      try {
        const lastSeen = new Date();
        await User.findByIdAndUpdate(userId, { isOnline: false, lastSeen });
        await broadcastPresence(userId, false, lastSeen);
      } catch (e) {
        console.error('Error updating offline status:', e);
      }
    });
  });
}
