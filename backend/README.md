# Cockatiel — Backend

REST API and real-time server for Cockatiel: **Fastify 5 + Socket.IO 4 + Mongoose 8**, written in TypeScript (ES modules).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start with auto-reload (`tsx watch`) |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run the compiled server (`node dist/server.js`) |
| `npm run seed` | **Wipes the database** and inserts demo users (`alex@`, `emma@`, `lucas@cockatiel.app`, password `password123`) |

## Environment variables

Copy `.env.example` to `.env`. The server refuses to start if a required value is missing.

| Variable | Required | Notes |
|---|---|---|
| `MONGODB_URI` | yes (prod) | Atlas connection string, database `cockatiel`. Defaults to local MongoDB. |
| `JWT_SECRET` | yes | At least 32 characters. Generate: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_EXPIRES_IN` | no | Default `30d` |
| `CLOUDINARY_CLOUD_NAME` / `_API_KEY` / `_API_SECRET` | yes | Media uploads |
| `AGORA_APP_ID` / `AGORA_APP_CERTIFICATE` | yes | Call tokens |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `SMTP_FROM` | prod | Verification and reset emails. Port 465 = SSL, 587 = STARTTLS. |
| `DEV_MODE` | no | `true` prints codes to the console and relaxes auth rate limits. **Never in production.** |
| `PORT` / `HOST` | no | Default `5000` / `0.0.0.0`. Most hosts set `PORT` themselves. |

## Code layout

```
src/
├── server.ts          # Fastify setup, plugins, routes, error handler, Socket.IO
├── config/            # env (validated), db, cloudinary
├── models/            # User, Chat, Message, CallLog, Story
├── schemas/           # Zod request schemas
├── controllers/       # Route handlers
├── routes/            # Route definitions + per-route rate limits
├── middlewares/auth.ts
├── services/          # otp, email, presence, delivery, push
└── sockets/index.ts   # Socket.IO auth + events
```

## REST API

All routes except register/login/verify/reset need `Authorization: Bearer <token>`.

| Prefix | Endpoints |
|---|---|
| `/api/auth` | `POST register`, `login`, `verify-email`, `resend-verification`, `forgot-password`, `reset-password` · `GET me` · `PUT profile` |
| `/api/users` | `GET contacts`, `search`, `:id` · `PUT settings` · `POST push-token`, `feedback` |
| `/api/chats` | `GET /`, `:id` · `POST direct`, `group`, `:id/members`, `:id/pin` · `PUT :id` · `DELETE :id/members/:memberId`, `:id/pin` |
| `/api/messages` | `GET chat/:chatId` · `POST send`, `react`, `chat/:chatId/read`, `upload` · `DELETE :id` |
| `/api/calls` | `GET /` (history), `agora-token` · `POST log` |
| `/api/stories` | `GET /` · `POST /`, `:id/view` · `DELETE :id` |
| `/health` | Health check |

Socket events are listed in [PLANNING.md](../PLANNING.md#4-real-time-events-socketio).

## Security

- Passwords hashed with bcrypt. Verification/reset codes are hashed (SHA-256), expire after 15 minutes and lock after 5 wrong attempts.
- Rate limits on auth routes (stricter for email-sending routes).
- Every chat/message/call action checks that the user is a member of the chat.
- Socket connections are authenticated with the JWT; the server, not the client, sets caller identity on calls.
- Last-seen privacy is applied before presence is sent to anyone.

## Deploying

There is **no migration step**: MongoDB creates collections and Mongoose creates indexes on first use.

Hostinger (Node.js app) settings used in production:

| Setting | Value |
|---|---|
| Root directory | `backend` |
| Framework | Fastify |
| Node version | 22.x |
| Build command | `npm run build` |
| Entry file | `dist/server.js` |

Set the environment variables above in the host's panel (with `DEV_MODE` removed). WebSockets work on Hostinger without extra setup.
After deploying, check `https://<your-domain>/health`.
