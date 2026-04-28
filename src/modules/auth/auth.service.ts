// src/modules/auth/auth.service.ts

import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { prisma } from '../../shared/utils/prisma';
import { config } from '../../shared/config';
import { logger } from '../../shared/utils/logger';
import {
  RegisterDto,
  LoginDto,
  TokenPair,
  JwtPayload,
  UserPublicProfile,
  RefreshTokenDto,
} from '../../shared/types';
import {
  ConflictError,
  UnauthorizedError,
  NotFoundError,
} from '../../shared/utils/errors';

const SALT_ROUNDS = 12;

function toPublicProfile(user: {
  id: string;
  email: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  isOnline: boolean;
  lastSeenAt: Date | null;
  createdAt: Date;
}): UserPublicProfile {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    isOnline: user.isOnline,
    lastSeenAt: user.lastSeenAt,
    createdAt: user.createdAt,
  };
}

function signAccessToken(user: { id: string; email: string; username: string }): string {
  return jwt.sign(
    { sub: user.id, email: user.email, username: user.username } as JwtPayload,
    config.jwt.accessSecret,
    { expiresIn: config.jwt.accessExpiresIn as any }
  );
}

function signRefreshToken(): string {
  return uuidv4();
}

async function storeRefreshToken(userId: string, token: string): Promise<void> {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

  await prisma.refreshToken.create({
    data: { userId, token, expiresAt },
  });
}

export class AuthService {
  async register(dto: RegisterDto): Promise<{ user: UserPublicProfile; tokens: TokenPair }> {
    const exists = await prisma.user.findFirst({
      where: {
        OR: [{ email: dto.email }, { username: dto.username }],
      },
    });

    if (exists) {
      throw new ConflictError(
        exists.email === dto.email
          ? 'Email already registered'
          : 'Username already taken'
      );
    }

    const passwordHash = await bcrypt.hash(dto.password, SALT_ROUNDS);

    const user = await prisma.user.create({
      data: {
        email: dto.email.toLowerCase(),
        username: dto.username.toLowerCase(),
        passwordHash,
        displayName: dto.displayName ?? dto.username,
      },
    });

    logger.info('User registered', { userId: user.id, username: user.username });

    const accessToken  = signAccessToken(user);
    const refreshToken = signRefreshToken();
    await storeRefreshToken(user.id, refreshToken);

    return {
      user: toPublicProfile(user),
      tokens: { accessToken, refreshToken },
    };
  }

  async login(dto: LoginDto): Promise<{ user: UserPublicProfile; tokens: TokenPair }> {
    const user = await prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });

    if (!user) throw new UnauthorizedError('Invalid credentials');

    const passwordMatch = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordMatch) throw new UnauthorizedError('Invalid credentials');

    // Mark online
    await prisma.user.update({
      where: { id: user.id },
      data: { isOnline: true },
    });

    logger.info('User logged in', { userId: user.id });

    const accessToken  = signAccessToken(user);
    const refreshToken = signRefreshToken();
    await storeRefreshToken(user.id, refreshToken);

    return {
      user: toPublicProfile({ ...user, isOnline: true }),
      tokens: { accessToken, refreshToken },
    };
  }

  async refreshTokens(dto: RefreshTokenDto): Promise<TokenPair> {
    const stored = await prisma.refreshToken.findUnique({
      where: { token: dto.refreshToken },
      include: { user: true },
    });

    if (!stored || stored.expiresAt < new Date()) {
      // Delete expired token if found
      if (stored) await prisma.refreshToken.delete({ where: { id: stored.id } });
      throw new UnauthorizedError('Invalid or expired refresh token');
    }

    // Rotate: delete old, issue new
    await prisma.refreshToken.delete({ where: { id: stored.id } });

    const newAccessToken  = signAccessToken(stored.user);
    const newRefreshToken = signRefreshToken();
    await storeRefreshToken(stored.user.id, newRefreshToken);

    return { accessToken: newAccessToken, refreshToken: newRefreshToken };
  }

  async logout(userId: string, refreshToken?: string): Promise<void> {
    if (refreshToken) {
      await prisma.refreshToken.deleteMany({ where: { userId, token: refreshToken } });
    } else {
      // Revoke all tokens
      await prisma.refreshToken.deleteMany({ where: { userId } });
    }

    await prisma.user.update({
      where: { id: userId },
      data: { isOnline: false, lastSeenAt: new Date() },
    });

    logger.info('User logged out', { userId });
  }

  async getProfile(userId: string): Promise<UserPublicProfile> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError('User');
    return toPublicProfile(user);
  }
}
