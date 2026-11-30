import { Platform } from 'react-native';
import { storage } from './storage';

/**
 * Backend server origin, e.g. http://192.168.0.105:5000
 * Set EXPO_PUBLIC_SERVER_URL in frontend/.env to use the app on a real phone (use your computer's LAN IP).
 * Without it, falls back to localhost (web / iOS simulator) or 10.0.2.2 (Android emulator).
 */
export const getServerUrl = () => {
  const configured = process.env.EXPO_PUBLIC_SERVER_URL;
  if (configured) return configured.replace(/\/+$/, '');
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location) {
    const hostname = window.location.hostname || 'localhost';
    return `http://${hostname}:5000`;
  }
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:5000';
  }
  return 'http://localhost:5000';
};

export const getApiBaseUrl = () => `${getServerUrl()}/api`;

export const API_BASE_URL = getApiBaseUrl();

const TOKEN_KEY = 'cockatiel_auth_token';

let cachedToken: string | null = null;

export async function setAuthToken(token: string | null) {
  cachedToken = token;
  if (token) {
    await storage.setItem(TOKEN_KEY, token);
  } else {
    await storage.removeItem(TOKEN_KEY);
  }
}

export async function getAuthToken(): Promise<string | null> {
  if (cachedToken) return cachedToken;
  cachedToken = await storage.getItem(TOKEN_KEY);
  return cachedToken;
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = await getAuthToken();
  const headers: Record<string, string> = {
    // Only declare JSON when there is a body: the server rejects an empty JSON body,
    // which broke body-less POST/DELETE calls (delete message, unpin, mark read, ...)
    ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const url = `${getApiBaseUrl()}${endpoint}`;
  const response = await fetch(url, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(data.error || `Request failed (${response.status})`, response.status, data);
  }

  return data;
}

export class ApiError extends Error {
  status: number;
  data: any;

  constructor(message: string, status: number, data: any) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export const api = {
  // Auth
  auth: {
    // 1. Register
    register: (payload: { displayName: string; email: string; password: string }) =>
      request<{ success: boolean; message: string }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),

    // 2. Login (Email + Password)
    login: (payload: { email: string; password: string }) =>
      request<{ success: boolean; token: string; user: any }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),

    // 3. Verify Email OTP
    verifyEmail: (payload: { email: string; code: string }) =>
      request<{ success: boolean; token: string; user: any }>('/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),

    // 4. Forgot Password
    forgotPassword: (email: string) =>
      request<{ success: boolean; message: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      }),

    // 5. Reset Password
    resetPassword: (payload: { email: string; code: string; newPassword: string }) =>
      request<{ success: boolean; message: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),

    resendVerification: (email: string) =>
      request<{ success: boolean; message: string }>('/auth/resend-verification', {
        method: 'POST',
        body: JSON.stringify({ email }),
      }),

    getMe: () => request<{ success: boolean; user: any }>('/auth/me'),

    updateProfile: (profile: { displayName?: string; about?: string; avatarUrl?: string }) =>
      request<{ success: boolean; user: any }>('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify(profile),
      }),
  },

  // Users
  users: {
    getContacts: () => request<{ success: boolean; contacts: any[] }>('/users/contacts'),
    search: (q: string) => request<{ success: boolean; users: any[] }>(`/users/search?q=${encodeURIComponent(q)}`),
    getById: (id: string) => request<{ success: boolean; user: any }>(`/users/${id}`),
    updateSettings: (settings: Record<string, any>) =>
      request<{ success: boolean; settings: any }>('/users/settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      }),
    submitFeedback: (payload: { category: string; subject?: string; message: string }) =>
      request<{ success: boolean; message: string }>('/users/feedback', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    savePushToken: (pushToken: string) =>
      request<{ success: boolean; message: string }>('/users/push-token', {
        method: 'POST',
        body: JSON.stringify({ pushToken }),
      }),
  },

  // Chats
  chats: {
    getChats: () => request<{ success: boolean; chats: any[] }>('/chats'),
    getById: (id: string) => request<{ success: boolean; chat: any }>(`/chats/${id}`),
    createDirect: (recipientId: string) =>
      request<{ success: boolean; chat: any }>('/chats/direct', {
        method: 'POST',
        body: JSON.stringify({ recipientId }),
      }),
    createGroup: (groupName: string, memberIds: string[], groupAvatar?: string) =>
      request<{ success: boolean; chat: any }>('/chats/group', {
        method: 'POST',
        body: JSON.stringify({ groupName, memberIds, groupAvatar }),
      }),
    updateGroup: (chatId: string, payload: { groupName?: string; groupAvatar?: string }) =>
      request<{ success: boolean; chat: any }>(`/chats/${chatId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    addMembers: (chatId: string, memberIds: string[]) =>
      request<{ success: boolean; participants: any[] }>(`/chats/${chatId}/members`, {
        method: 'POST',
        body: JSON.stringify({ memberIds }),
      }),
    removeMember: (chatId: string, memberId: string) =>
      request<{ success: boolean; message: string }>(`/chats/${chatId}/members/${memberId}`, {
        method: 'DELETE',
      }),
    pinMessage: (chatId: string, payload: { messageId: string; text?: string; senderName?: string }) =>
      request<{ success: boolean; pinnedMessage: any }>(`/chats/${chatId}/pin`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    unpinMessage: (chatId: string) =>
      request<{ success: boolean; message: string }>(`/chats/${chatId}/pin`, {
        method: 'DELETE',
      }),
  },

  // Messages
  messages: {
    getMessages: (chatId: string, limit = 50, before?: string) =>
      request<{ success: boolean; messages: any[] }>(
        `/messages/chat/${chatId}?limit=${limit}${before ? `&before=${encodeURIComponent(before)}` : ''}`
      ),

    send: (payload: {
      chatId: string;
      content?: string;
      mediaUrl?: string;
      mediaType?: string;
      caption?: string;
      waveform?: number[];
      durationMs?: number;
      replyTo?: {
        messageId: string;
        senderName: string;
        text?: string;
        mediaType?: string;
      };
    }) =>
      request<{ success: boolean; message: any }>('/messages/send', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),

    markRead: (chatId: string) =>
      request<{ success: boolean }>(`/messages/chat/${chatId}/read`, { method: 'POST' }),

    react: (messageId: string, emoji: string) =>
      request<{ success: boolean; reactions: any[] }>('/messages/react', {
        method: 'POST',
        body: JSON.stringify({ messageId, emoji }),
      }),

    delete: (messageId: string, forEveryone: boolean = true) =>
      request<{ success: boolean; messageId: string; chatId: string; forEveryone?: boolean }>(
        `/messages/${messageId}${forEveryone ? '?forEveryone=true' : '?forEveryone=false'}`,
        {
          method: 'DELETE',
        }
      ),
  },

  // Media & Cloudinary Uploads
  media: {
    upload: async (uri: string, folder: string = 'cockatiel/chats') => {
      const token = await getAuthToken();
      const formData = new FormData();

      if (Platform.OS === 'web') {
        const fetchRes = await fetch(uri);
        const blob = await fetchRes.blob();
        formData.append('file', blob, 'image.jpg');
      } else {
        const filename = uri.split('/').pop() || 'image.jpg';
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `image/${match[1]}` : `image/jpeg`;
        formData.append('file', {
          uri,
          name: filename,
          type,
        } as any);
      }

      formData.append('folder', folder);

      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await fetch(`${getApiBaseUrl()}/messages/upload?folder=${encodeURIComponent(folder)}`, {
        method: 'POST',
        headers,
        body: formData,
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Media upload failed');
      }

      return data as { success: boolean; url: string; publicId?: string };
    },
  },

  // Calls
  calls: {
    getCalls: () => request<{ success: boolean; calls: any[] }>('/calls'),
    getAgoraToken: (channelName: string, uid?: number) =>
      request<{
        success: boolean;
        token: string;
        appId: string;
        channelName: string;
        uid: number;
        expiresAt: number;
      }>(`/calls/agora-token?channelName=${encodeURIComponent(channelName)}${uid ? `&uid=${uid}` : ''}`),
    logCall: (payload: {
      otherUserId: string;
      isCaller: boolean;
      callType: 'audio' | 'video';
      status: 'completed' | 'missed';
      duration?: string;
      roomName: string;
    }) =>
      request<{ success: boolean; call: any }>('/calls/log', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
  },

  // 24-Hour Stories
  stories: {
    getActive: () =>
      request<{
        success: boolean;
        myStories: any[];
        userStoryGroups: Array<{
          userId: string;
          displayName: string;
          avatarUrl: string;
          isOnline: boolean;
          isMe: boolean;
          hasUnseen: boolean;
          stories: Array<{
            id: string;
            mediaUrl: string;
            mediaType: 'image' | 'video';
            caption?: string;
            viewersCount: number;
            isViewed: boolean;
            createdAt: string;
            expiresAt: string;
          }>;
        }>;
      }>('/stories'),
    create: (payload: { mediaUrl: string; mediaType?: 'image' | 'video'; caption?: string }) =>
      request<{ success: boolean; story: any }>('/stories', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    view: (storyId: string) =>
      request<{ success: boolean; viewersCount: number }>(`/stories/${storyId}/view`, {
        method: 'POST',
      }),
    delete: (storyId: string) =>
      request<{ success: boolean; message: string }>(`/stories/${storyId}`, {
        method: 'DELETE',
      }),
  },
};
