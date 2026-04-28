// src/modules/signaling/signaling.service.ts
//
// Persists call session state to the database.
// The actual WebRTC SDP/ICE relay is done in the gateway (socket events).

import { prisma } from '../../shared/utils/prisma';
import { logger } from '../../shared/utils/logger';
import { CallSessionDto, InitiateCallDto, UserPublicProfile } from '../../shared/types';
import { NotFoundError, ForbiddenError, BadRequestError } from '../../shared/utils/errors';

function toUserProfile(user: {
  id: string; email: string; username: string; displayName: string | null;
  avatarUrl: string | null; isOnline: boolean; lastSeenAt: Date | null; createdAt: Date;
}): UserPublicProfile {
  return { id: user.id, email: user.email, username: user.username, displayName: user.displayName, avatarUrl: user.avatarUrl, isOnline: user.isOnline, lastSeenAt: user.lastSeenAt, createdAt: user.createdAt };
}

const USER_SELECT = {
  id: true, email: true, username: true, displayName: true,
  avatarUrl: true, isOnline: true, lastSeenAt: true, createdAt: true,
} as const;

const CALL_INCLUDE = {
  initiator: { select: USER_SELECT },
  receiver:  { select: USER_SELECT },
} as const;

function toCallDto(call: {
  id: string;
  initiator: Parameters<typeof toUserProfile>[0];
  receiver:  Parameters<typeof toUserProfile>[0];
  type: any;
  status: any;
  startedAt: Date | null;
  endedAt: Date | null;
  duration: number | null;
  createdAt: Date;
}): CallSessionDto {
  return {
    id: call.id,
    initiator: toUserProfile(call.initiator),
    receiver: toUserProfile(call.receiver),
    type: call.type,
    status: call.status,
    startedAt: call.startedAt,
    endedAt: call.endedAt,
    duration: call.duration,
    createdAt: call.createdAt,
  };
}

export class SignalingService {
  async initiateCall(initiatorId: string, dto: InitiateCallDto): Promise<CallSessionDto> {
    if (initiatorId === dto.receiverId) {
      throw new BadRequestError('Cannot call yourself');
    }

    const receiver = await prisma.user.findUnique({ where: { id: dto.receiverId }, select: USER_SELECT });
    if (!receiver) throw new NotFoundError('User');
    if (!receiver.isOnline) throw new BadRequestError('User is not online');

    // Check for an existing active call between these users
    const active = await prisma.callSession.findFirst({
      where: {
        status: { in: ['PENDING', 'ACTIVE'] },
        OR: [
          { initiatorId, receiverId: dto.receiverId },
          { initiatorId: dto.receiverId, receiverId: initiatorId },
        ],
      },
    });
    if (active) throw new BadRequestError('A call is already in progress');

    const call = await prisma.callSession.create({
      data: { initiatorId, receiverId: dto.receiverId, type: dto.type, status: 'PENDING' },
      include: CALL_INCLUDE,
    });

    logger.info('Call initiated', { callId: call.id, initiatorId, receiverId: dto.receiverId });
    return toCallDto(call);
  }

  async acceptCall(callId: string, userId: string): Promise<CallSessionDto> {
    const call = await this.findCallOrThrow(callId);
    if (call.receiverId !== userId) throw new ForbiddenError('You are not the receiver of this call');
    if (call.status !== 'PENDING') throw new BadRequestError(`Cannot accept a call in status: ${call.status}`);

    const updated = await prisma.callSession.update({
      where: { id: callId },
      data: { status: 'ACTIVE', startedAt: new Date() },
      include: CALL_INCLUDE,
    });

    return toCallDto(updated);
  }

  async declineCall(callId: string, userId: string): Promise<CallSessionDto> {
    const call = await this.findCallOrThrow(callId);
    if (call.receiverId !== userId) throw new ForbiddenError('You are not the receiver of this call');
    if (call.status !== 'PENDING') throw new BadRequestError('Call is no longer pending');

    const updated = await prisma.callSession.update({
      where: { id: callId },
      data: { status: 'DECLINED', endedAt: new Date() },
      include: CALL_INCLUDE,
    });

    logger.info('Call declined', { callId });
    return toCallDto(updated);
  }

  async endCall(callId: string, userId: string): Promise<CallSessionDto> {
    const call = await this.findCallOrThrow(callId);

    if (call.initiatorId !== userId && call.receiverId !== userId) {
      throw new ForbiddenError('You are not part of this call');
    }
    if (!(['PENDING', 'ACTIVE'] as string[]).includes(call.status)) {
      throw new BadRequestError('Call has already ended');
    }

    const now = new Date();
    const duration =
      call.status === 'ACTIVE' && call.startedAt
        ? Math.floor((now.getTime() - call.startedAt.getTime()) / 1000)
        : null;

    const updated = await prisma.callSession.update({
      where: { id: callId },
      data: { status: 'ENDED', endedAt: now, ...(duration !== null ? { duration } : {}) },
      include: CALL_INCLUDE,
    });

    logger.info('Call ended', { callId, duration });
    return toCallDto(updated);
  }

  async markMissed(callId: string): Promise<void> {
    await prisma.callSession.updateMany({
      where: { id: callId, status: 'PENDING' },
      data: { status: 'MISSED', endedAt: new Date() },
    });
  }

  async getCallHistory(userId: string): Promise<CallSessionDto[]> {
    const calls = await prisma.callSession.findMany({
      where: {
        OR: [{ initiatorId: userId }, { receiverId: userId }],
        status: { in: ['ENDED', 'MISSED', 'DECLINED'] },
      },
      include: CALL_INCLUDE,
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return calls.map(toCallDto);
  }

  async getCallById(callId: string): Promise<CallSessionDto> {
    const call = await this.findCallOrThrow(callId);
    return toCallDto({ ...call, initiator: (call as any).initiator, receiver: (call as any).receiver });
  }

  private async findCallOrThrow(callId: string) {
    const call = await prisma.callSession.findUnique({
      where: { id: callId },
      include: CALL_INCLUDE,
    });
    if (!call) throw new NotFoundError('Call session');
    return call;
  }
}
