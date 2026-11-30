import { Types } from 'mongoose';
import type { Server as SocketIOServer } from 'socket.io';
import { Chat } from '../models/Chat.js';
import { Message } from '../models/Message.js';

const MAX_ACK_IDS = 200;

/**
 * Marks messages as delivered to `recipientId` (SENT -> DELIVERED, never downgrading READ)
 * and tells each sender which of their messages were delivered.
 *
 * - With `messageIds`: the recipient's app just received these messages.
 * - Without: the recipient came online, so everything still waiting for them is now delivered.
 */
export async function markDelivered(io: SocketIOServer, recipientId: string, messageIds?: string[]) {
  const recipient = new Types.ObjectId(recipientId);
  const chatIds = await Chat.distinct('_id', { participants: recipient });
  if (chatIds.length === 0) return;

  const filter: Record<string, unknown> = {
    chatId: { $in: chatIds },
    senderId: { $ne: recipient },
    status: 'SENT',
  };
  if (messageIds) {
    const valid = messageIds.filter((id) => typeof id === 'string' && Types.ObjectId.isValid(id)).slice(0, MAX_ACK_IDS);
    if (valid.length === 0) return;
    filter._id = { $in: valid.map((id) => new Types.ObjectId(id)) };
  }

  const pending = await Message.find(filter).select('_id chatId senderId').lean();
  if (pending.length === 0) return;

  await Message.updateMany({ _id: { $in: pending.map((m) => m._id) }, status: 'SENT' }, { $set: { status: 'DELIVERED' } });

  // One event per sender + chat
  const groups = new Map<string, { senderId: string; chatId: string; messageIds: string[] }>();
  for (const m of pending) {
    const senderId = m.senderId.toString();
    const chatId = m.chatId.toString();
    const key = `${senderId}:${chatId}`;
    if (!groups.has(key)) groups.set(key, { senderId, chatId, messageIds: [] });
    groups.get(key)!.messageIds.push(m._id.toString());
  }
  for (const g of groups.values()) {
    io.to(`user:${g.senderId}`).emit('message:status', {
      chatId: g.chatId,
      messageIds: g.messageIds,
      status: 'DELIVERED',
    });
  }
}
