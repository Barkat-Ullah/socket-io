// src/shared/utils/socket.ts
//
// Creates and configures the Socket.io server.
// Authenticates every connection via JWT in handshake auth.

import { Server as HttpServer } from 'http';
import { Server as SocketServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { logger } from './logger';
import {
  ServerToClientEvents,
  ClientToServerEvents,
  InterServerEvents,
  SocketData,
  JwtPayload,
} from '../types';
import { registerChatHandlers } from '../../modules/chat/chat.gateway';
import { registerSignalingHandlers } from '../../modules/signaling/signaling.gateway';

export type AppSocketServer = SocketServer<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;

export function createSocketServer(httpServer: HttpServer): AppSocketServer {
  const io: AppSocketServer = new SocketServer(httpServer, {
    cors: {
      origin: config.cors.allowedOrigins,
      methods: ['GET', 'POST'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
    pingTimeout: 60_000,
    pingInterval: 25_000,
  });

  // ── JWT Authentication middleware ─────────────────────────────────────────
  io.use((socket, next) => {
    try {
      const token =
        socket.handshake.auth.token ??
        socket.handshake.headers['authorization']?.replace('Bearer ', '');

      if (!token) {
        return next(new Error('Authentication token required'));
      }

      const payload = jwt.verify(token, config.jwt.accessSecret) as JwtPayload;
      socket.data.user = payload;
      next();
    } catch {
      next(new Error('Invalid or expired token'));
    }
  });

  // ── Register module handlers ───────────────────────────────────────────────
  io.on('connection', (socket) => {
    logger.info('Socket connected', {
      socketId: socket.id,
      userId: socket.data.user.sub,
    });

    registerChatHandlers(io, socket);
    registerSignalingHandlers(io, socket);

    socket.on('disconnect', (reason) => {
      logger.info('Socket disconnected', {
        socketId: socket.id,
        userId: socket.data.user.sub,
        reason,
      });
    });

    socket.on('error', (err) => {
      logger.error('Socket error', { socketId: socket.id, err });
    });
  });

  return io;
}
