# Cockatiel — App

Expo (SDK 58) app for Android, iOS and the web, using Expo Router and TypeScript.

## Scripts

| Command | What it does |
|---|---|
| `npm start` | Dev server for the installed development build |
| `npm run web` | Run in the browser |
| `npm run start:go` | Run in Expo Go (no calls) |
| `npm run android` / `npm run ios` | Build, install and start the development build |

Install with `npm install --legacy-peer-deps`.

## Server address

The app reads `EXPO_PUBLIC_SERVER_URL` (put it in `frontend/.env`):

```
EXPO_PUBLIC_SERVER_URL=https://cockatiel.mahbubsoft.com     # production
EXPO_PUBLIC_SERVER_URL=http://192.168.0.105:5000             # your PC on the same Wi-Fi
```

Without it the app uses `localhost` (web / iOS simulator) or `10.0.2.2` (Android emulator).
The value is baked in at build time, so set it **before** building an APK.

## Code layout

```
app/                     # Screens (Expo Router)
├── auth/                # welcome, login, register, verify-email, forgot/reset-password, setup-profile
├── (tabs)/              # Chats, Contacts, Calls, Profile
├── conversation/[id]    # Chat screen
├── chat-info/[id]       # Contact / group info
├── call/                # ringing, audio, video
├── group/create, new-message, media-viewer, settings/*, about, support
src/
├── components/          # MessageBubble, VoiceNotePlayer, RecordingIndicator, CallVideoView, auth/*, …
├── context/AuthContext  # Session, socket connection, sound settings
├── services/            # api, socket, chatCache, soundService, pushNotification, storage
│   ├── agoraService.ts          # web calls (agora-rtc-sdk-ng)
│   └── agoraService.native.ts   # Android/iOS calls (react-native-agora)
├── constants/theme.ts   # Colors and spacing — use these, don't hard-code colors
└── utils/, types/
plugins/withAbiSplits.js # Builds one APK per CPU type + a universal APK
```

Metro picks `*.native.ts(x)` files on Android/iOS and the plain file on web.

## Assets

| Path | Purpose |
|---|---|
| `assets/images/logo.png` | Logo on the welcome and auth screens (transparent) |
| `assets/images/icon.png` | App icon |
| `assets/images/adaptive-icon.png` | Android adaptive icon foreground |
| `assets/images/favicon.png` | Web favicon |
| `assets/sounds/` | Call and message sounds from Mixkit — see [assets/sounds/README.md](assets/sounds/README.md) |

## Development build (calls on a phone)

Calls on Android/iOS use the native Agora SDK, which **does not run in Expo Go**. Build the development build once (needs Android Studio / Xcode):

```bash
npm run android     # or: npm run ios (macOS only)
```

After that, `npm start` sends JavaScript changes to the installed app. Rebuild only when native dependencies or `app.json` plugins change.

## Building an Android APK

```bash
npx expo prebuild --platform android --clean
cd android
./gradlew assembleRelease
```

Output in `android/app/build/outputs/apk/release/`:

| File | For |
|---|---|
| `app-arm64-v8a-release.apk` | Almost all phones from the last ~8 years (**install this one**) |
| `app-armeabi-v7a-release.apk` | Older 32-bit phones |
| `app-x86_64-release.apk` / `app-x86-release.apk` | Emulators, some Intel tablets |
| `app-universal-release.apk` | Any device (largest) |

Size settings live in `app.json` → `expo-build-properties`: unused Agora extensions (AI noise, face detection, AV1, etc.) are excluded, and native libraries are stored compressed.
If you later need one of those Agora features, remove it from the `packagingOptions.exclude` list.

**Windows notes**
- Build from a short path (e.g. `C:\ck\app`) — React Native's native code produces very long file paths.
- Turn on Windows long paths once (admin PowerShell):
  `New-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem" -Name LongPathsEnabled -Value 1 -PropertyType DWORD -Force`
- Use CMake 3.31+ (its ninja supports long paths): install `cmake;3.31.6` with the Android SDK manager and add `cmake.dir=...Sdk/cmake/3.31.6` to `android/local.properties`.

The release APK is currently signed with the debug key — fine for testing, but create a real keystore before publishing to the Play Store (or use EAS Build, which manages it for you).
