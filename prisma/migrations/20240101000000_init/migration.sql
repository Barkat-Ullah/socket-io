-- CreateEnum
CREATE TYPE "ConversationType" AS ENUM ('DIRECT', 'GROUP');
CREATE TYPE "MessageType"      AS ENUM ('TEXT', 'IMAGE', 'FILE', 'SYSTEM');
CREATE TYPE "CallType"         AS ENUM ('AUDIO', 'VIDEO');
CREATE TYPE "CallStatus"       AS ENUM ('PENDING', 'ACTIVE', 'ENDED', 'DECLINED', 'MISSED');

-- CreateTable: users
CREATE TABLE "users" (
    "id"            TEXT         NOT NULL,
    "email"         TEXT         NOT NULL,
    "username"      TEXT         NOT NULL,
    "passwordHash"  TEXT         NOT NULL,
    "displayName"   TEXT,
    "avatarUrl"     TEXT,
    "isOnline"      BOOLEAN      NOT NULL DEFAULT false,
    "lastSeenAt"    TIMESTAMP(3),
    "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"     TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "users_email_key"    ON "users"("email");
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateTable: conversations
CREATE TABLE "conversations" (
    "id"        TEXT              NOT NULL,
    "type"      "ConversationType" NOT NULL DEFAULT 'DIRECT',
    "name"      TEXT,
    "createdAt" TIMESTAMP(3)      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3)      NOT NULL,

    CONSTRAINT "conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable: conversation_members
CREATE TABLE "conversation_members" (
    "id"             TEXT         NOT NULL,
    "conversationId" TEXT         NOT NULL,
    "userId"         TEXT         NOT NULL,
    "joinedAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastReadAt"     TIMESTAMP(3),

    CONSTRAINT "conversation_members_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "conversation_members_conversationId_userId_key"
    ON "conversation_members"("conversationId", "userId");

-- CreateTable: messages
CREATE TABLE "messages" (
    "id"             TEXT          NOT NULL,
    "conversationId" TEXT          NOT NULL,
    "senderId"       TEXT          NOT NULL,
    "content"        TEXT          NOT NULL,
    "type"           "MessageType" NOT NULL DEFAULT 'TEXT',
    "isEdited"       BOOLEAN       NOT NULL DEFAULT false,
    "isDeleted"      BOOLEAN       NOT NULL DEFAULT false,
    "metadata"       JSONB,
    "createdAt"      TIMESTAMP(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"      TIMESTAMP(3)  NOT NULL,

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "messages_conversationId_createdAt_idx" ON "messages"("conversationId", "createdAt");

-- CreateTable: refresh_tokens
CREATE TABLE "refresh_tokens" (
    "id"        TEXT         NOT NULL,
    "userId"    TEXT         NOT NULL,
    "token"     TEXT         NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "refresh_tokens_token_key" ON "refresh_tokens"("token");
CREATE INDEX "refresh_tokens_userId_idx"        ON "refresh_tokens"("userId");

-- CreateTable: call_sessions
CREATE TABLE "call_sessions" (
    "id"          TEXT          NOT NULL,
    "initiatorId" TEXT          NOT NULL,
    "receiverId"  TEXT          NOT NULL,
    "type"        "CallType"    NOT NULL DEFAULT 'AUDIO',
    "status"      "CallStatus"  NOT NULL DEFAULT 'PENDING',
    "startedAt"   TIMESTAMP(3),
    "endedAt"     TIMESTAMP(3),
    "duration"    INTEGER,
    "createdAt"   TIMESTAMP(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "call_sessions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "call_sessions_initiatorId_idx" ON "call_sessions"("initiatorId");
CREATE INDEX "call_sessions_receiverId_idx"  ON "call_sessions"("receiverId");

-- AddForeignKey constraints
ALTER TABLE "conversation_members"
    ADD CONSTRAINT "conversation_members_conversationId_fkey"
    FOREIGN KEY ("conversationId") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "conversation_members"
    ADD CONSTRAINT "conversation_members_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "messages"
    ADD CONSTRAINT "messages_conversationId_fkey"
    FOREIGN KEY ("conversationId") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "messages"
    ADD CONSTRAINT "messages_senderId_fkey"
    FOREIGN KEY ("senderId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "refresh_tokens"
    ADD CONSTRAINT "refresh_tokens_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "call_sessions"
    ADD CONSTRAINT "call_sessions_initiatorId_fkey"
    FOREIGN KEY ("initiatorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "call_sessions"
    ADD CONSTRAINT "call_sessions_receiverId_fkey"
    FOREIGN KEY ("receiverId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
