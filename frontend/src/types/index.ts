export interface User {
  id: string;
  name: string;
  email: string;
  avatar: string;
  isOnline: boolean;
  statusText?: string;
  phone?: string;
  about?: string;
}

export interface Reaction {
  emoji: string;
  count?: number;
  userId: string;
}

export interface ReplyInfo {
  messageId?: string;
  senderName: string;
  text?: string;
  mediaType?: string;
}

export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'read' | 'failed';

export interface Message {
  id: string;
  chatId: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  text?: string;
  imageUrl?: string;
  audioUrl?: string;
  audioDuration?: number;
  /** Voice notes: loudness samples 0..1 */
  waveform?: number[];
  mediaUrl?: string;
  mediaType?: 'image' | 'AUDIO' | 'document' | 'file' | string;
  caption?: string;
  timestamp: string;
  isOutgoing: boolean;
  isRead?: boolean;
  /** Outgoing messages: sending (clock) -> sent (✓) -> delivered (✓✓) -> read (blue ✓✓) */
  status?: MessageStatus;
  reactions?: Reaction[];
  replyTo?: ReplyInfo;
}

export interface Chat {
  id: string;
  name: string;
  avatar: string;
  isGroup: boolean;
  isOnline: boolean;
  lastMessage: string;
  timestamp: string;
  unreadCount?: number;
}

export interface CallLogItem {
  id: string;
  userId?: string;
  name: string;
  avatar: string;
  callType: 'audio' | 'video';
  direction: 'incoming' | 'outgoing' | 'missed';
  duration?: string;
  timestamp: string;
}

export interface ContactItem {
  id: string;
  name: string;
  avatar: string;
  statusText: string;
  isOnline: boolean;
  section: string;
}
