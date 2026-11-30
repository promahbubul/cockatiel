import { z } from 'zod';

export const RegisterSchema = z.object({
  displayName: z.string().min(2, 'Name must be at least 2 characters').max(50),
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const LoginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const VerifyEmailSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  code: z.string().regex(/^\d{6}$/, 'Verification code must be 6 digits'),
});

export const ForgotPasswordSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
});

export const ResetPasswordSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  code: z.string().regex(/^\d{6}$/, 'Verification code must be 6 digits'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const ResendVerificationSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
});

export const UpdateProfileSchema = z.object({
  displayName: z.string().min(2, 'Name is too short').max(50).optional(),
  about: z.string().max(160).optional(),
  avatarUrl: z.string().url().optional(),
});

export const CreateDirectChatSchema = z.object({
  recipientId: z.string().min(1, 'Recipient ID is required'),
});

export const CreateGroupChatSchema = z.object({
  groupName: z.string().min(2, 'Group name too short').max(60),
  groupAvatar: z.string().url().optional(),
  memberIds: z.array(z.string()).min(1, 'Group must have at least one member'),
});

export const SendMessageSchema = z.object({
  chatId: z.string().min(1, 'Chat ID is required'),
  content: z.string().max(5000).optional(),
  mediaUrl: z.string().url().optional(),
  mediaType: z
    .preprocess((v) => (typeof v === 'string' ? v.toUpperCase() : v), z.enum(['IMAGE', 'VIDEO', 'AUDIO', 'DOCUMENT']))
    .optional(),
  caption: z.string().optional(),
  waveform: z.array(z.number().min(0).max(1)).max(40).optional(),
  durationMs: z.number().int().positive().max(60 * 60 * 1000).optional(),
  replyTo: z
    .object({
      messageId: z.string(),
      senderName: z.string(),
      text: z.string().optional(),
      mediaType: z.string().optional(),
    })
    .optional(),
});

export const ReactMessageSchema = z.object({
  messageId: z.string().min(1),
  emoji: z.string().min(1),
});

export const LogCallSchema = z.object({
  otherUserId: z.string().min(1),
  /** true when the current user started the call */
  isCaller: z.boolean(),
  callType: z.enum(['audio', 'video']),
  /** 'completed' = the call was answered; 'missed' = declined or not answered */
  status: z.enum(['completed', 'missed']),
  duration: z.string().max(16).optional(),
  roomName: z.string().min(1).max(64),
});
