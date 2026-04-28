// src/shared/utils/routeHandler.ts
//
// Casts AuthenticatedRequest handlers to standard Express RequestHandler
// so TypeScript is satisfied without scattering `as any` everywhere.

import { RequestHandler } from 'express';
import { AuthenticatedRequest } from '../types';

type AuthHandler = (
  req: AuthenticatedRequest,
  res: Parameters<RequestHandler>[1],
  next: Parameters<RequestHandler>[2]
) => void | Promise<void>;

export function authHandler(handler: AuthHandler): RequestHandler {
  return handler as unknown as RequestHandler;
}
