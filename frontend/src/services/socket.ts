import { io, Socket } from 'socket.io-client';
import { getServerUrl } from './api';

class SocketService {
  private socket: Socket | null = null;
  private currentToken: string | null = null;
  private listeners: Map<string, Set<(data: any) => void>> = new Map();

  /** Connects using the JWT; the server derives the user's identity from it. */
  connect(token: string) {
    if (this.socket && this.currentToken === token) {
      return;
    }

    // Switching accounts (or re-connecting with a new token): drop the old connection first
    this.disconnect();

    this.currentToken = token;
    this.socket = io(getServerUrl(), {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionDelayMax: 10000,
      auth: { token },
    });

    this.socket.on('connect', () => {
      this.bindAllListeners();
    });

    this.socket.on('connect_error', (err) => {
      console.warn('[Socket] Connection error:', err.message);
    });

    this.socket.on('disconnect', (reason) => {
      console.log('[Socket] Disconnected:', reason);
    });
  }

  private bindAllListeners() {
    if (!this.socket) return;
    this.listeners.forEach((callbacks, event) => {
      this.socket?.off(event);
      this.socket?.on(event, (data: any) => {
        callbacks.forEach((cb) => {
          try {
            cb(data);
          } catch (err) {
            console.error(`[Socket] Error in listener for ${event}:`, err);
          }
        });
      });
    });
  }

  private registerListener(event: string, callback: (data: any) => void) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback);

    if (this.socket) {
      this.socket.off(event);
      this.socket.on(event, (data: any) => {
        this.listeners.get(event)?.forEach((cb) => {
          try {
            cb(data);
          } catch (err) {
            console.error(`[Socket] Error in listener for ${event}:`, err);
          }
        });
      });
    }

    return () => {
      this.listeners.get(event)?.delete(callback);
    };
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.currentToken = null;
  }

  getSocket(): Socket | null {
    return this.socket;
  }

  // Room management
  joinChat(chatId: string) {
    this.socket?.emit('chat:join', chatId);
  }

  leaveChat(chatId: string) {
    this.socket?.emit('chat:leave', chatId);
  }

  // Typing
  sendTypingStart(chatId: string) {
    this.socket?.emit('typing:start', { chatId });
  }

  sendTypingStop(chatId: string) {
    this.socket?.emit('typing:stop', { chatId });
  }

  // Event Listeners (Fully persistent across connections)
  onNewMessage(callback: (message: any) => void) {
    return this.registerListener('message:new', callback);
  }

  onTypingStart(callback: (data: { chatId: string; userId: string; userName: string }) => void) {
    return this.registerListener('typing:start', callback);
  }

  onTypingStop(callback: (data: { chatId: string; userId: string }) => void) {
    return this.registerListener('typing:stop', callback);
  }

  onUserStatus(callback: (data: { userId: string; isOnline: boolean; lastSeen?: string }) => void) {
    return this.registerListener('user:status', callback);
  }

  onOnlineList(callback: (userIds: string[]) => void) {
    return this.registerListener('user:online_list', callback);
  }

  onChatCreated(callback: (chat: any) => void) {
    return this.registerListener('chat:created', callback);
  }

  onChatUpdate(callback: (data: { chatId: string; lastMessage: any }) => void) {
    return this.registerListener('chat:update', callback);
  }

  onMessageReact(callback: (data: { messageId: string; chatId: string; reactions: any[] }) => void) {
    return this.registerListener('message:react', callback);
  }

  onMessageRead(callback: (data: { chatId: string; readerId: string }) => void) {
    return this.registerListener('message:read', callback);
  }

  /** Delivery updates for my messages (the other device received them) */
  onMessageStatus(callback: (data: { chatId: string; messageIds: string[]; status: 'DELIVERED' }) => void) {
    return this.registerListener('message:status', callback);
  }

  /** Confirms to the server that these messages reached this device */
  ackMessages(messageIds: string[]) {
    if (messageIds.length > 0) this.socket?.emit('message:ack', { messageIds });
  }

  onMessageDeleted(callback: (data: { messageId: string; chatId: string }) => void) {
    return this.registerListener('message:deleted', callback);
  }

  // WebRTC / Calling Signaling
  onIncomingCall(callback: (payload: any) => void) {
    return this.registerListener('call:incoming', callback);
  }

  onCallAccepted(callback: (payload: any) => void) {
    return this.registerListener('call:accepted', callback);
  }

  onCallRejected(callback: (payload: any) => void) {
    return this.registerListener('call:rejected', callback);
  }

  onCallEnded(callback: (payload: any) => void) {
    return this.registerListener('call:ended', callback);
  }

  /** The other person's device received the call and is ringing. */
  onCallRinging(callback: (payload: { fromUserId: string; roomName: string }) => void) {
    return this.registerListener('call:ringing', callback);
  }

  /** The server fills in the caller's identity from the authenticated socket. */
  initiateCall(payload: { toUserId: string; callType: 'audio' | 'video'; roomName: string; chatId?: string }) {
    this.socket?.emit('call:initiate', payload);
  }

  acceptCall(payload: { toUserId: string; roomName: string }) {
    this.socket?.emit('call:accept', payload);
  }

  rejectCall(payload: { toUserId: string; roomName: string; reason?: 'declined' | 'busy' }) {
    this.socket?.emit('call:reject', payload);
  }

  endCall(payload: { toUserId: string; roomName: string }) {
    this.socket?.emit('call:end', payload);
  }

  /** Tells the caller that this device received their call and is ringing. */
  notifyRinging(payload: { toUserId: string; roomName: string }) {
    this.socket?.emit('call:ringing', payload);
  }

  on(event: string, callback: (data: any) => void) {
    return this.registerListener(event, callback);
  }
}

export const socketService = new SocketService();
