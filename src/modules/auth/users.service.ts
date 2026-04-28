// src/modules/auth/users.service.ts

import { prisma } from '../../shared/utils/prisma';
import { UserPublicProfile } from '../../shared/types';
import { NotFoundError } from '../../shared/utils/errors';

function toProfile(user: {
  id: string; email: string; username: string; displayName: string | null;
  avatarUrl: string | null; isOnline: boolean; lastSeenAt: Date | null; createdAt: Date;
}): UserPublicProfile {
  return { id: user.id, email: user.email, username: user.username, displayName: user.displayName, avatarUrl: user.avatarUrl, isOnline: user.isOnline, lastSeenAt: user.lastSeenAt, createdAt: user.createdAt };
}

const SELECT = {
  id: true, email: true, username: true, displayName: true,
  avatarUrl: true, isOnline: true, lastSeenAt: true, createdAt: true,
} as const;

export class UsersService {
  async searchUsers(query: string, excludeId: string): Promise<UserPublicProfile[]> {
    const users = await prisma.user.findMany({
      where: {
        id: { not: excludeId },
        OR: [
          { username:    { contains: query, mode: 'insensitive' } },
          { displayName: { contains: query, mode: 'insensitive' } },
          { email:       { contains: query, mode: 'insensitive' } },
        ],
      },
      select: SELECT,
      take: 20,
      orderBy: { username: 'asc' },
    });
    return users.map(toProfile);
  }

  async getUserById(id: string): Promise<UserPublicProfile> {
    const user = await prisma.user.findUnique({ where: { id }, select: SELECT });
    if (!user) throw new NotFoundError('User');
    return toProfile(user);
  }

  async getOnlineUsers(): Promise<UserPublicProfile[]> {
    const users = await prisma.user.findMany({
      where: { isOnline: true },
      select: SELECT,
      orderBy: { username: 'asc' },
    });
    return users.map(toProfile);
  }

  async updateProfile(
    userId: string,
    data: { displayName?: string; avatarUrl?: string },
  ): Promise<UserPublicProfile> {
    const user = await prisma.user.update({
      where: { id: userId },
      data,
      select: SELECT,
    });
    return toProfile(user);
  }
}
