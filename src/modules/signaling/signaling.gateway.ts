// src/modules/signaling/signaling.gateway.ts
//
// WebRTC Signaling via Socket.io.
//
// Architecture:
//   Caller                 Server                Callee
//   ──────                 ──────                ──────
//   call:initiate   ──►   (persist + notify)  ──► call:incoming
//   call:offer      ──►   (relay)              ──► call:offer
//                         (relay)              ◄── call:answer
//   call:answer     ◄──
//   call:ice-cand.  ──►   (relay)              ──► call:ice-candidate
//                         (relay)              ◄── call:ice-candidate
//   call:end        ──►   (persist + notify)  ──► call:ended

import { Server as SocketServer, Socket } from 'socket.io';
import { SignalingService } from './signaling.service';
import { logger } from '../../shared/utils/logger';
import {
  ServerToClientEvents,
  ClientToServerEvents,
  InterServerEvents,
  SocketData,
  SignalingOfferPayload,
  SignalingAnswerPayload,
  SignalingIceCandidatePayload,
  SignalingCallActionPayload,
} from '../../shared/types';
import { prisma } from '../../shared/utils/prisma';

type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
type TypedIO     = SocketServer<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;

const signalingService = new SignalingService();

// Maps userId → Set<socketId> for targeting user-specific sockets
const userSockets = new Map<string, Set<string>>();

export function registerSignalingHandlers(io: TypedIO, socket: TypedSocket): void {
  const { user } = socket.data;

  // Track socket
  if (!userSockets.has(user.sub)) userSockets.set(user.sub, new Set());
  userSockets.get(user.sub)!.add(socket.id);

  // ──────────────────────────────────────────────────────────────────────────
  //  call:initiate  —  Caller wants to start a call
  //  Validates receiver is online, creates DB session, notifies receiver.
  // ──────────────────────────────────────────────────────────────────────────
  socket.on('call:initiate', async (payload) => {
    try {
      const call = await signalingService.initiateCall(user.sub, {
        receiverId: payload.receiverId,
        type: payload.callType,
      });

      // Notify caller (confirmation)
      socket.emit('call:accepted', { callId: call.id });

      // Fetch caller's public profile for notification
      const callerProfile = await prisma.user.findUnique({
        where: { id: user.sub },
        select: { id: true, email: true, username: true, displayName: true, avatarUrl: true, isOnline: true, lastSeenAt: true, createdAt: true },
      });

      if (!callerProfile) return;

      // Notify receiver
      io.to(`user:${payload.receiverId}`).emit('call:incoming', {
        callId: call.id,
        caller: callerProfile,
        callType: payload.callType,
      });

      // Auto-mark as missed after 30s if still pending
      setTimeout(async () => {
        await signalingService.markMissed(call.id);
        io.to(`user:${user.sub}`).emit('call:ended', { callId: call.id });
      }, 30_000);

    } catch (err: any) {
      logger.error('call:initiate error', { err: err.message, userId: user.sub });
      socket.emit('call:failed', { callId: '', error: err.message ?? 'Failed to initiate call' });
    }
  });

  // ──────────────────────────────────────────────────────────────────────────
  //  call:offer  —  Relay SDP offer from caller to receiver
  // ──────────────────────────────────────────────────────────────────────────
  socket.on('call:offer', (payload: SignalingOfferPayload) => {
    logger.debug('Relaying call:offer', { callId: payload.callId, from: user.sub });
    io.to(`user:${payload.receiverId}`).emit('call:offer', payload);
  });

  // ──────────────────────────────────────────────────────────────────────────
  //  call:answer  —  Relay SDP answer from receiver back to caller
  // ──────────────────────────────────────────────────────────────────────────
  socket.on('call:answer', async (payload: SignalingAnswerPayload) => {
    try {
      logger.debug('Relaying call:answer', { callId: payload.callId, from: user.sub });

      await signalingService.acceptCall(payload.callId, user.sub);
      io.to(`user:${payload.callerId}`).emit('call:answer', payload);

    } catch (err: any) {
      logger.error('call:answer error', { err: err.message });
      socket.emit('call:failed', { callId: payload.callId, error: err.message });
    }
  });

  // ──────────────────────────────────────────────────────────────────────────
  //  call:ice-candidate  —  Relay ICE candidate to target peer
  // ──────────────────────────────────────────────────────────────────────────
  socket.on('call:ice-candidate', (payload: SignalingIceCandidatePayload) => {
    logger.debug('Relaying ICE candidate', { callId: payload.callId, to: payload.targetUserId });
    io.to(`user:${payload.targetUserId}`).emit('call:ice-candidate', payload);
  });

  // ──────────────────────────────────────────────────────────────────────────
  //  call:accept  —  Receiver accepts a call (before SDP exchange)
  // ──────────────────────────────────────────────────────────────────────────
  socket.on('call:accept', async (payload: SignalingCallActionPayload) => {
    try {
      const call = await signalingService.acceptCall(payload.callId, user.sub);
      io.to(`user:${call.initiator.id}`).emit('call:accepted', { callId: payload.callId });
    } catch (err: any) {
      logger.error('call:accept error', { err: err.message });
      socket.emit('call:failed', { callId: payload.callId, error: err.message });
    }
  });

  // ──────────────────────────────────────────────────────────────────────────
  //  call:decline  —  Receiver declines
  // ──────────────────────────────────────────────────────────────────────────
  socket.on('call:decline', async (payload) => {
    try {
      const call = await signalingService.declineCall(payload.callId, user.sub);
      io.to(`user:${call.initiator.id}`).emit('call:declined', {
        callId: payload.callId,
        reason: payload.reason,
      });
    } catch (err: any) {
      logger.error('call:decline error', { err: err.message });
      socket.emit('call:failed', { callId: payload.callId, error: err.message });
    }
  });

  // ──────────────────────────────────────────────────────────────────────────
  //  call:end  —  Either party ends the call
  // ──────────────────────────────────────────────────────────────────────────
  socket.on('call:end', async (payload: SignalingCallActionPayload) => {
    try {
      const call = await signalingService.endCall(payload.callId, user.sub);
      const peerId =
        call.initiator.id === user.sub ? call.receiver.id : call.initiator.id;

      io.to(`user:${peerId}`).emit('call:ended', {
        callId: payload.callId,
        duration: call.duration ?? undefined,
      });
      // Also confirm to caller
      socket.emit('call:ended', { callId: payload.callId, duration: call.duration ?? undefined });
    } catch (err: any) {
      logger.error('call:end error', { err: err.message });
      socket.emit('call:failed', { callId: payload.callId, error: err.message });
    }
  });

  // ── Cleanup on disconnect ────────────────────────────────────────────────
  socket.on('disconnect', () => {
    const sockets = userSockets.get(user.sub);
    if (sockets) {
      sockets.delete(socket.id);
      if (sockets.size === 0) userSockets.delete(user.sub);
    }
  });
}
