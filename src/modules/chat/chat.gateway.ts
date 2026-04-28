// src/modules/chat/chat.gateway.ts
//
// Handles real-time messaging via Socket.io.
// Each user joins personal room ("user:<id>") and conversation rooms
// ("conv:<conversationId>") on connect.

import { Server as SocketServer, Socket } from 'socket.io';
import { ChatService } from './chat.service';
import { logger } from '../../shared/utils/logger';
import {
  ServerToClientEvents,
  ClientToServerEvents,
  InterServerEvents,
  SocketData,
  SocketMessagePayload,
  SocketTypingPayload,
  SocketReadPayload,
} from '../../shared/types';
import { prisma } from '../../shared/utils/prisma';

type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
type TypedIO     = SocketServer<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;

const chatService = new ChatService();

// Track typing debounce timers per user/conversation
const typingTimers = new Map<string, ReturnType<typeof setTimeout>>();

export function registerChatHandlers(io: TypedIO, socket: TypedSocket): void {
  const { user } = socket.data;

  logger.debug('Chat: user connected', { userId: user.sub, socketId: socket.id });

  // ── Join personal room ───────────────────────────────────────────────────
  socket.join(`user:${user.sub}`);

  // ── Join all conversation rooms the user is a member of ─────────────────
  void joinUserConversations(socket, user.sub);

  // ── Mark user online ─────────────────────────────────────────────────────
  void setUserOnline(io, user.sub, true);

  // ────────────────────────────────────────────────────────────────────────
  //  Events
  // ────────────────────────────────────────────────────────────────────────

  /**
   * Send a message to a conversation.
   * Emits 'message:new' to all members of the conversation.
   */
  socket.on('message:send', async (payload: SocketMessagePayload, ack) => {
    try {
      const message = await chatService.sendMessage(user.sub, {
        conversationId: payload.conversationId,
        content: payload.content,
        type: payload.type,
        metadata: payload.metadata,
      });

      // Broadcast to all members (including sender)
      io.to(`conv:${payload.conversationId}`).emit('message:new', message);

      ack(message);
    } catch (err) {
      logger.error('message:send error', { err, userId: user.sub });
      ack(null);
      socket.emit('error', { message: 'Failed to send message', code: 'SEND_FAILED' });
    }
  });

  /**
   * Typing indicator — auto-expires after 3s silence.
   */
  socket.on('message:typing', (payload: SocketTypingPayload) => {
    const key = `${user.sub}:${payload.conversationId}`;

    socket.to(`conv:${payload.conversationId}`).emit('user:typing', {
      userId: user.sub,
      conversationId: payload.conversationId,
      isTyping: payload.isTyping,
    });

    if (payload.isTyping) {
      // Clear previous timer
      const existing = typingTimers.get(key);
      if (existing) clearTimeout(existing);

      // Auto-stop typing after 3 seconds
      const timer = setTimeout(() => {
        socket.to(`conv:${payload.conversationId}`).emit('user:typing', {
          userId: user.sub,
          conversationId: payload.conversationId,
          isTyping: false,
        });
        typingTimers.delete(key);
      }, 3000);

      typingTimers.set(key, timer);
    } else {
      const existing = typingTimers.get(key);
      if (existing) {
        clearTimeout(existing);
        typingTimers.delete(key);
      }
    }
  });

  /**
   * Mark all messages in a conversation as read.
   */
  socket.on('messages:read', async (payload: SocketReadPayload) => {
    try {
      await chatService.markAsRead(user.sub, payload.conversationId);
      socket.to(`conv:${payload.conversationId}`).emit('messages:read', {
        userId: user.sub,
        conversationId: payload.conversationId,
      });
    } catch (err) {
      logger.error('messages:read error', { err, userId: user.sub });
    }
  });

  // ── Disconnect ────────────────────────────────────────────────────────────
  socket.on('disconnect', () => {
    logger.debug('Chat: user disconnected', { userId: user.sub });
    void setUserOnline(io, user.sub, false);
  });
}

// ─── Helpers ────────────────────────────────────────────────────────────────

async function joinUserConversations(socket: TypedSocket, userId: string): Promise<void> {
  try {
    const memberships = await prisma.conversationMember.findMany({
      where: { userId },
      select: { conversationId: true },
    });

    const rooms = memberships.map((m: { conversationId: string }) => `conv:${m.conversationId}`);
    await socket.join(rooms);
    logger.debug('User joined conversation rooms', { userId, count: rooms.length });
  } catch (err) {
    logger.error('Failed to join conversation rooms', { userId, err });
  }
}

async function setUserOnline(io: TypedIO, userId: string, isOnline: boolean): Promise<void> {
  try {
    await prisma.user.update({
      where: { id: userId },
      data: {
        isOnline,
        ...(isOnline ? {} : { lastSeenAt: new Date() }),
      },
    });

    // Notify all relevant users (those sharing a conversation)
    const members = await prisma.conversationMember.findMany({
      where: { userId },
      select: { conversationId: true },
    });

    const rooms = members.map((m: { conversationId: string }) => `conv:${m.conversationId}`);
    for (const room of rooms) {
      io.to(room).emit('user:online', { userId, isOnline });
    }
  } catch (err) {
    logger.error('Failed to update user online status', { userId, err });
  }
}
