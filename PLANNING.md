# Cockatiel — Architecture & Plan

> Real-time messaging and voice/video calling for Android, iOS and the web.
> Tagline: **Chat and call your flock.**

This document describes how the app is built today and what is still planned.
Setup instructions are in [README.md](README.md), [frontend/README.md](frontend/README.md) and [backend/README.md](backend/README.md).

---

## 1. Screens

Original mockups are in [resources/](resources/).

| Area | Screens |
|---|---|
| **Auth** | Welcome (logo + tagline) · Login · Register · Verify email (6-digit code) · Forgot / Reset password · Profile setup |
| **Tabs** | Chats (stories strip, search, unread counts) · Contacts (A–Z) · Calls (All / Missed) · Profile |
| **Chat** | Conversation (text, media, voice notes, replies, reactions, pinned message, ticks, typing) · Chat / group info · New message · Create group · Media viewer |
| **Calls** | Ringing (incoming + outgoing, *Calling…* / *Ringing…*) · Audio call · Video call (self-view, mute, camera off, switch camera, speaker) |
| **Settings** | Notifications (sounds, vibrate, previews) · Privacy (last seen, read receipts) · About · Support |

The auth screens share `AuthLayout` / `AuthFields` (centered logo, no subtitles). All colors come from `src/constants/theme.ts`.

---

## 2. Technology

| Layer | Choice |
|---|---|
| App | Expo SDK 58, React Native 0.88 (New Architecture), React 19, Expo Router, TypeScript |
| Real-time | Socket.IO 4 (JWT-authenticated) |
| Calls | Agora — `react-native-agora` on Android/iOS, `agora-rtc-sdk-ng` on web; tokens issued by the server |
| Audio | expo-av (sound effects, voice notes with metering) |
| Push | Expo Push Service, Android channels `messages` and `incoming_calls` with custom sounds |
| Server | Node.js 22, Fastify 5, Zod validation, @fastify/rate-limit, @fastify/jwt, bcrypt |
| Data | MongoDB Atlas + Mongoose 8 |
| Media | Cloudinary |
| Email | Nodemailer over SMTP (`noreply@cockatiel.mahbubsoft.com` on Hostinger) |
| Hosting | Backend on Hostinger Node.js (`https://cockatiel.mahbubsoft.com`) |

> Earlier drafts planned LiveKit, phone-number OTP and NativeWind. These were replaced by Agora, email verification and plain React Native styles with a theme file.

---

## 3. Data model (MongoDB)

| Collection | Main fields |
|---|---|
| **User** | `email` (unique), `password` (bcrypt, hidden), `displayName`, `avatarUrl`, `about`, `isVerified`, `isOnline`, `lastSeen`, `settings` {showNotifications, messagePreviews, sounds, vibrate, readReceipts, lastSeenPrivacy: everyone/contacts/nobody}, `verificationCode` / `resetPasswordCode` {hashed code, expiresAt, attempts}, `pushToken`, `contacts` |
| **Chat** | `isGroup`, `groupName`, `groupAvatar`, `participants`, `admins`, `lastMessage` {text, senderId, timestamp}, `unreadCounts` (per user), `pinnedMessage` |
| **Message** | `chatId`, `senderId`, `content`, `mediaUrl`, `mediaType` (IMAGE/VIDEO/AUDIO/DOCUMENT), `caption`, `status` (SENT/DELIVERED/READ), `reactions`, `readBy`, `deletedFor`, `replyTo`, `waveform` (≤40 values 0–1, voice notes), `durationMs` |
| **CallLog** | `callerId`, `receiverId`, `callType` (audio/video), `direction`, `duration`, `roomName` |
| **Story** | `userId`, `mediaUrl`, `mediaType`, `viewers`, expires after 24 h |

No migrations are needed: new fields have defaults and Mongoose builds indexes on startup.

---

## 4. Real-time events (Socket.IO)

The client connects with `auth: { token }`; the server rejects connections without a valid JWT. Each user joins a private room `user:<id>`.

**Client → server**

| Event | Payload | Notes |
|---|---|---|
| `chat:join` / `chat:leave` | `chatId` | Only members can join |
| `typing:start` / `typing:stop` | `{ chatId }` | |
| `message:ack` | `{ messageIds }` | "This message reached my phone" → marks DELIVERED |
| `call:initiate` | `{ toUserId, callType, roomName, chatId? }` | Server adds caller name/avatar itself |
| `call:ringing` | `{ toUserId, roomName }` | Callee's app received the call |
| `call:accept` / `call:reject` / `call:end` | `{ toUserId, roomName, reason? }` | `reason: 'busy'` when already on a call |

**Server → client**

| Event | Meaning |
|---|---|
| `message:new`, `message:deleted`, `message:react` | Message changes |
| `message:status` | Sender's messages became DELIVERED (✓✓) |
| `message:read` | Messages were seen (blue ✓✓) — only if the reader has read receipts on |
| `typing:start` / `typing:stop` | |
| `user:status`, `user:online_list` | Presence, filtered by last-seen privacy |
| `chat:created`, `chat:updated`, `chat:update`, `chat:removed`, `chat:memberAdded`, `chat:memberRemoved`, `chat:pinned`, `chat:unpinned` | Chat list changes |
| `call:incoming`, `call:ringing`, `call:accepted`, `call:rejected`, `call:ended` | Call signalling |
| `story:created`, `story:deleted` | |

### Message ticks

```
send (REST) ──► SENT ✓ ──► recipient's app emits message:ack ──► DELIVERED ✓✓
                           (or on reconnect: all pending messages)
recipient opens chat ──► POST /messages/chat/:id/read ──► READ ✓✓ (blue)
```

### Call flow

```
Caller                     Server                     Callee
call:initiate ───────────► call:incoming (+ push) ──► rings, emits call:ringing
"Calling…" ◄── call:ringing ◄─────────────────────────┘
"Ringing…"
               ◄────────── call:accepted / call:rejected
both join the Agora channel (token from GET /api/calls/agora-token)
call:end ─────────────────► call:ended
caller logs the call (POST /api/calls/log) → shown in chat and Calls tab
```

---

## 5. Security

- Email verification codes and reset codes are hashed, expire in 15 minutes and lock after 5 wrong tries; compared in constant time.
- Forgot-password returns the same answer whether or not the email exists.
- Rate limits on all auth routes.
- Membership checks on every chat, message, call and story action; uploads limited to known folders and 50 MB.
- Secrets only in environment variables; the server refuses to start without the required ones.
- `DEV_MODE` (codes printed to the console) is for local development only.

---

## 6. Roadmap

| Phase | Status |
|---|---|
| 1. Screens from mockups, Expo Router app | ✅ Done |
| 2. Backend: Fastify, MongoDB, auth, Socket.IO | ✅ Done |
| 3. Email verification, password reset, security review and fixes | ✅ Done |
| 4. Real-time chat, media uploads, groups, stories, presence privacy | ✅ Done |
| 5. Agora voice & video calls (web + native) with WhatsApp-style ringing | ✅ Done |
| 6. Branding (logo, icons), sounds, push notifications, ticks, voice-note waveforms | ✅ Done |
| 7. Production: backend on Hostinger + Atlas, SMTP email, Android APK | 🚧 In progress |

**Next**
- Release signing keystore and a Play Store build (AAB), or EAS Build.
- Fastify `trustProxy` so rate limits see the real client IP behind Hostinger's proxy.
- `npm audit` fixes (fast-jwt, nodemailer, zod) and key rotation.
- Test calls between two physical phones.
- Real blocking on the server (the Block button is UI only today).
- iOS build (needs macOS or EAS).
