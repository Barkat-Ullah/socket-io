// src/modules/auth/users.controller.ts

import { Response, NextFunction } from 'express';
import { UsersService } from './users.service';
import { AuthenticatedRequest } from '../../shared/types';
import { sendSuccess } from '../../shared/utils/response';
import { BadRequestError } from '../../shared/utils/errors';

const usersService = new UsersService();

export class UsersController {
  async search(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const q = (req.query.q as string)?.trim();
      if (!q || q.length < 2) throw new BadRequestError('Search query must be at least 2 characters');
      const users = await usersService.searchUsers(q, req.user.sub);
      sendSuccess(res, users);
    } catch (err) { next(err); }
  }

  async getById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = await usersService.getUserById(req.params.userId);
      sendSuccess(res, user);
    } catch (err) { next(err); }
  }

  async getOnline(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const users = await usersService.getOnlineUsers();
      sendSuccess(res, users);
    } catch (err) { next(err); }
  }

  async updateProfile(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = await usersService.updateProfile(req.user.sub, req.body);
      sendSuccess(res, user, 'Profile updated');
    } catch (err) { next(err); }
  }
}
