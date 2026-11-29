# 🦜 Cockatiel

A modern, high-performance real-time messaging and voice/video calling mobile application built with **React Native (Expo SDK 58 + React 19 + New Architecture)** and **Node.js (Fastify + Mongoose 8 + Socket.IO)**.

## 📁 Project Structure

```
cockatiel/
├── frontend/             # React Native (Expo SDK 58, React 19, RN 0.88) mobile app
├── backend/              # Node.js + Fastify + Mongoose 8 + Socket.IO server
├── resources/            # Design mockups, UI screenshots, and specifications
├── PLANNING.md           # Master architecture and technical planning document
└── README.md             # Project overview
```

## 🚀 Cutting-Edge Technology Stack

- **Frontend:**
  - React Native **0.88.1** with **Expo SDK 58**
  - **React 19**
  - Expo Router v58 (Typed file-based navigation)
  - TypeScript 5 (Strict Mode)
  - Lucide React Native Icons
  - Agora for audio/video calls: `react-native-agora` on Android/iOS (development build), `agora-rtc-sdk-ng` on web
- **Backend:**
  - Node.js LTS (ES Modules)
  - **Fastify** (2-3x faster than Express with async-first architecture)
  - **MongoDB Atlas + Mongoose 8** (Type-safe schemas and documents)
  - **Socket.IO v4** (Pure WebSocket transport for real-time messaging & presence)
  - **Zod** (Runtime validation & type safety)
  - **Cloudinary** (Media CDN for chat photos & avatars)
  - **Agora** token server (`agora-access-token`) for voice & video calling
  - **Nodemailer** (SMTP) for verification and password-reset emails

## 📖 Master Architecture & Roadmap

For complete database schemas, real-time WebSocket contracts, UI mappings, and step-by-step roadmap, read [PLANNING.md](PLANNING.md).

## 🛠️ Local Setup

### Backend
```bash
cd backend
npm install
cp .env.example .env   # then fill in the values
npm run seed           # optional: wipes the DB and creates demo users (password: password123)
npm run dev
```

- `JWT_SECRET`, Cloudinary and Agora keys are **required**; the server refuses to start without them.
- `DEV_MODE=true` prints verification/reset codes to the backend console, so you can test without SMTP. Never enable it on a public server.
- Configure `SMTP_*` to send real emails (e.g. Gmail with an App Password).

### Frontend
```bash
cd frontend
npm install --legacy-peer-deps
npx expo start
```

To use the app on a real phone, create `frontend/.env` with your computer's LAN IP:
```
EXPO_PUBLIC_SERVER_URL=http://192.168.0.105:5000
```
Without it, the app uses `localhost` (web / iOS simulator) or `10.0.2.2` (Android emulator).

### Voice & video calls on a phone (development build)
Calls on Android/iOS use the native Agora SDK (`react-native-agora`), which **does not run in Expo Go**.
Build and install the Cockatiel development build once (needs Android Studio / Xcode):
```bash
cd frontend
npm run android     # = npx expo run:android (builds, installs and starts the app)
npm run ios         # = npx expo run:ios (macOS only)
```
After that, `npm start` serves JavaScript changes to the installed app — no rebuild needed unless native dependencies change.
Expo Go still works for everything except calls (`npm run start:go`); web calls use the Agora Web SDK.
