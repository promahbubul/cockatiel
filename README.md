<p align="center">
  <img src="frontend/assets/images/logo.png" alt="Cockatiel logo" width="120" />
</p>

<h1 align="center">Cockatiel</h1>
<p align="center"><b>Chat and call your flock.</b></p>

Cockatiel is a real-time messaging and voice/video calling app for Android, iOS and the web.
The client is built with **React Native (Expo SDK 58)** and the server with **Node.js (Fastify + Socket.IO + MongoDB)**.

## Features

- **Accounts:** email sign-up with a 6-digit verification code, login, forgot/reset password, profile setup.
- **Chats:** one-to-one and group chats, replies, reactions, pinned messages, delete for me / everyone, typing indicator.
- **Message ticks:** sent ✓, delivered ✓✓, seen ✓✓ (blue), like WhatsApp. Read receipts can be turned off.
- **Media:** photos, videos, documents and voice notes (live waveform while recording, real waveform on playback), stored on Cloudinary.
- **Calls:** voice and video calls through Agora. The caller sees *Calling…* until the other phone is online, then *Ringing…*. Calls are logged in the chat and in the Calls tab.
- **Stories** visible only to people you chat with.
- **Presence & privacy:** online / last seen with an Everyone / Contacts / Nobody setting.
- **Sounds & notifications:** ringtone, ringback, message sounds and push notifications (Expo Push), respecting the in-app Sound and Vibrate settings.

## Project structure

```
cockatiel/
├── frontend/      # Expo app (Android, iOS, web)
├── backend/       # Fastify + Socket.IO + Mongoose API server
├── resources/     # Original design mockups
├── PLANNING.md    # Architecture: data model, API, socket events, roadmap
└── README.md
```

More detail: [frontend/README.md](frontend/README.md) · [backend/README.md](backend/README.md) · [PLANNING.md](PLANNING.md)

## Tech stack

| | |
|---|---|
| **App** | Expo SDK 58, React Native 0.88, React 19, Expo Router, TypeScript, lucide-react-native, expo-av, expo-notifications |
| **Calls** | `react-native-agora` (Android/iOS, needs a development build) · `agora-rtc-sdk-ng` (web) |
| **Server** | Node.js 22, Fastify 5, Socket.IO 4, Mongoose 8, Zod, JWT, bcrypt, rate limiting |
| **Services** | MongoDB Atlas, Cloudinary (media), Agora (calls), SMTP (email), Expo Push |

## Quick start (local)

**1. Backend**
```bash
cd backend
npm install
cp .env.example .env   # fill in JWT_SECRET, Cloudinary and Agora keys
npm run seed           # optional: wipes the DB and adds demo users (password: password123)
npm run dev            # http://localhost:5000
```

**2. App**
```bash
cd frontend
npm install --legacy-peer-deps
npm run web            # browser
npm run start:go       # Expo Go on a phone (everything except calls)
```

To use a phone on the same Wi-Fi, create `frontend/.env`:
```
EXPO_PUBLIC_SERVER_URL=http://<your-computer-LAN-IP>:5000
```

Calls on a phone need the native Agora SDK, which does not run in Expo Go. See [frontend/README.md](frontend/README.md#development-build-calls-on-a-phone).

## Deployment

- **Server:** runs on any Node.js 22 host (currently Hostinger) with MongoDB Atlas. There is no migration step: Mongoose creates collections and indexes on first use. See [backend/README.md](backend/README.md#deploying).
- **Android APK:** see [frontend/README.md](frontend/README.md#building-an-android-apk).

## Security notes

- Never commit `.env` files. Keys belong in the hosting provider's environment settings.
- `DEV_MODE=true` prints verification codes to the console. It must be **off** in production.
