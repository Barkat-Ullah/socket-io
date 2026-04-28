// src/shared/middleware/authenticate.ts

import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { AuthenticatedRequest, JwtPayload } from '../types';
import { UnauthorizedError } from '../utils/errors';

export function authenticate(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedError('Bearer token required');
    }

    const token = authHeader.slice(7);
    const payload = jwt.verify(token, config.jwt.accessSecret) as JwtPayload;

    req.user = payload;
    next();
  } catch (err) {
    next(err);
  }
}

export function optionalAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.slice(7);
      req.user = jwt.verify(token, config.jwt.accessSecret) as JwtPayload;
    }
  } catch {
    // silently ignore — optional auth
  }
  next();
}
