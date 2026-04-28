# Modular Monolith — Node.js + TypeScript + WebSockets + WebRTC

A production-ready backend using **Express**, **Socket.io**, **Prisma**, and **PostgreSQL**, structured as a **Modular Monolith** with three core modules: `auth`, `chat`, and `signaling`.

---

## Architecture

```
src/
├── server.ts                   ← Entry point (HTTP + Socket.io bootstrap)
├── app.ts                      ← Express factory (middlewares + REST routes)
│
├── shared/
│   ├── config/index.ts         ← Typed env config
│   ├── middleware/
│   │   ├── authenticate.ts     ← JWT guard middleware
│   │   ├── errorHandler.ts     ← Global error + 404 handler
│   │   └── validate.ts         ← Zod schema middleware
│   ├── types/index.ts          ← All TypeScript interfaces & DTOs
│   └── utils/
│       ├── errors.ts           ← Custom AppError hierarchy
│       ├── logger.ts           ← Winston logger
│       ├── prisma.ts           ← PrismaClient singleton
│       ├── response.ts         ← sendSuccess / sendError helpers
│       └── socket.ts           ← Socket.io server factory + JWT auth
│
└── modules/
    ├── auth/
    │   ├── auth.service.ts     ← Register, login, refresh, logout
    │   ├── auth.controller.ts  ← REST handlers
    │   ├── auth.routes.ts      ← Express router
    │   └── auth.validators.ts  ← Zod schemas
    │
    ├── chat/
    │   ├── chat.service.ts     ← Conversations + Messages CRUD
    │   ├── chat.controller.ts  ← REST handlers
    │   ├── chat.routes.ts      ← Express router
    │   ├── chat.validators.ts  ← Zod schemas
    │   └── chat.gateway.ts     ← Socket.io real-time handler
    │
    └── signaling/
        ├── signaling.service.ts    ← CallSession persistence
        ├── signaling.controller.ts ← REST handlers
        ├── signaling.routes.ts     ← Express router
        └── signaling.gateway.ts   ← WebRTC signaling relay
```

---

## Quick Start

### Prerequisites
- Node.js ≥ 20
- PostgreSQL 15+
- npm

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment
```bash
cp .env.example .env
# Edit DATABASE_URL and JWT secrets
```

### 3. Run migrations & generate Prisma client
```bash
npm run prisma:migrate
npm run prisma:generate
```

### 4. Start development server
```bash
npm run dev
```

### Docker (all-in-one)
```bash
docker-compose up -d
```

---

## REST API

### Auth  `POST /api/auth`

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login, receive token pair |
| POST | `/api/auth/refresh` | Rotate refresh token |
| POST | `/api/auth/logout` | Revoke tokens |
| GET | `/api/auth/me` | Get own profile |

### Chat  `(Bearer required)`

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/chat/conversations` | Create conversation |
| GET | `/api/chat/conversations` | List my conversations |
| GET | `/api/chat/conversations/:id` | Get one conversation |
| POST | `/api/chat/messages` | Send message (also via WS) |
| GET | `/api/chat/conversations/:id/messages` | Paginated messages |
| PATCH | `/api/chat/messages/:messageId` | Edit message |
| DELETE | `/api/chat/messages/:messageId` | Soft-delete message |

### Signaling  `(Bearer required)`

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/signaling` | Initiate call session |
| PATCH | `/api/signaling/:callId/accept` | Accept call |
| PATCH | `/api/signaling/:callId/decline` | Decline call |
| PATCH | `/api/signaling/:callId/end` | End call |
| GET | `/api/signaling/history` | Call history |
| GET | `/api/signaling/:callId` | Get call details |

---

## WebSocket Events

### Connection
```js
const socket = io('http://localhost:4000', {
  auth: { token: '<JWT_ACCESS_TOKEN>' }
});
```

### Chat Events

| Direction | Event | Payload |
|-----------|-------|---------|
| Client→Server | `message:send` | `{ conversationId, content, type? }` |
| Client→Server | `message:typing` | `{ conversationId, isTyping }` |
| Client→Server | `messages:read` | `{ conversationId }` |
| Server→Client | `message:new` | `MessageDto` |
| Server→Client | `message:edited` | `MessageDto` |
| Server→Client | `message:deleted` | `{ messageId, conversationId }` |
| Server→Client | `user:typing` | `{ userId, conversationId, isTyping }` |
| Server→Client | `user:online` | `{ userId, isOnline }` |

### Signaling Events (WebRTC)

```
Caller                    Server                  Callee
──────                    ──────                  ──────
call:initiate  ──────►   persist + notify  ──►   call:incoming
call:offer     ──────►   relay             ──►   call:offer
                          relay             ◄──   call:answer
call:answer    ◄──────
call:ice-cand  ──────►   relay             ──►   call:ice-candidate
               ◄──────   relay             ◄──   call:ice-candidate
call:end       ──────►   persist + notify  ──►   call:ended
```

| Direction | Event | Payload |
|-----------|-------|---------|
| C→S | `call:initiate` | `{ receiverId, callType }` |
| C→S | `call:offer` | `{ callId, receiverId, sdp }` |
| C→S | `call:answer` | `{ callId, callerId, sdp }` |
| C→S | `call:ice-candidate` | `{ callId, targetUserId, candidate }` |
| C→S | `call:accept` | `{ callId }` |
| C→S | `call:decline` | `{ callId, reason? }` |
| C→S | `call:end` | `{ callId }` |
| S→C | `call:incoming` | `{ callId, caller, callType }` |
| S→C | `call:offer` | (relayed) |
| S→C | `call:answer` | (relayed) |
| S→C | `call:ice-candidate` | (relayed) |
| S→C | `call:accepted` | `{ callId }` |
| S→C | `call:declined` | `{ callId, reason? }` |
| S→C | `call:ended` | `{ callId, duration? }` |
| S→C | `call:failed` | `{ callId, error }` |

---

## Database Schema

```
users ─────────────────────────────────────── refresh_tokens
  │                                            call_sessions (initiator/receiver)
  │
  └─► conversation_members ──► conversations
                                    │
                                    └─► messages
```

---

## Error Handling

All errors return a consistent `ApiResponse` shape:

```json
{
  "success": false,
  "message": "Human-readable error",
  "code": "ERROR_CODE",
  "errors": [{ "field": "email", "message": "Invalid email" }]
}
```

HTTP codes: `400` Bad Request · `401` Unauthorized · `403` Forbidden · `404` Not Found · `409` Conflict · `422` Validation Error · `500` Internal Error
