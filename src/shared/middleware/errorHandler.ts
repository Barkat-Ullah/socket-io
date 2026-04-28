// src/shared/middleware/errorHandler.ts

import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError, ValidationError } from '../utils/errors';
import { logger } from '../utils/logger';
import { config } from '../config';

// ─── Duck-typed Prisma error detection ───────────────────────────────────────
// We avoid importing Prisma namespace directly so the file compiles even
// when `prisma generate` hasn't been run yet (CI / fresh clone).
function isPrismaKnownError(
  err: unknown,
): err is Error & { code: string; meta?: Record<string, unknown> } {
  if (!(err instanceof Error)) return false;
  if (err.constructor.name !== 'PrismaClientKnownRequestError') return false;
  return typeof (err as unknown as Record<string, unknown>)['code'] === 'string';
}

function isPrismaValidationError(err: unknown): err is Error {
  return (
    err instanceof Error &&
    err.constructor.name === 'PrismaClientValidationError'
  );
}

// ─── Global error handler ─────────────────────────────────────────────────────
// Express identifies error middleware by the 4-argument signature.
export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction,
): void {
  // Ensure we always have an Error-like object
  const error = err instanceof Error ? err : new Error(String(err));

  // ── Zod validation errors ──────────────────────────────────────────────────
  if (error instanceof ZodError) {
    const fields = error.errors.map((e) => ({
      field: e.path.join('.'),
      message: e.message,
    }));
    res.status(422).json({ success: false, message: 'Validation failed', errors: fields });
    return;
  }

  // ── Custom ValidationError ─────────────────────────────────────────────────
  if (error instanceof ValidationError) {
    res.status(422).json({ success: false, message: error.message, errors: error.fields });
    return;
  }

  // ── Known operational AppErrors ────────────────────────────────────────────
  if (error instanceof AppError && error.isOperational) {
    res.status(error.statusCode).json({
      success: false,
      message: error.message,
      code: error.code,
    });
    return;
  }

  // ── Prisma unique constraint violation (P2002) ─────────────────────────────
  if (isPrismaKnownError(error)) {
    if (error.code === 'P2002') {
      const target = error.meta?.target;
      const field = Array.isArray(target) ? (target as string[]).join(', ') : 'field';
      res.status(409).json({
        success: false,
        message: `A record with this ${field} already exists`,
        code: 'CONFLICT',
      });
      return;
    }
    if (error.code === 'P2025') {
      res.status(404).json({ success: false, message: 'Record not found', code: 'NOT_FOUND' });
      return;
    }
  }

  // ── Prisma validation errors ───────────────────────────────────────────────
  if (isPrismaValidationError(error)) {
    logger.error('Prisma validation error', { message: error.message });
    res.status(400).json({ success: false, message: 'Invalid data provided', code: 'BAD_REQUEST' });
    return;
  }

  // ── JWT errors ─────────────────────────────────────────────────────────────
  // Re-cast to Error after exhaustive AppError narrowing to access base fields
  const baseError = error as Error;

  if (baseError.name === 'JsonWebTokenError') {
    res.status(401).json({ success: false, message: 'Invalid token', code: 'UNAUTHORIZED' });
    return;
  }
  if (baseError.name === 'TokenExpiredError') {
    res.status(401).json({ success: false, message: 'Token expired', code: 'TOKEN_EXPIRED' });
    return;
  }

  // ── Unhandled / programming errors ────────────────────────────────────────
  logger.error('Unhandled error', {
    message: baseError.message,
    stack: baseError.stack,
    path: req.path,
    method: req.method,
  });

  res.status(500).json({
    success: false,
    message: config.env === 'production' ? 'Internal server error' : baseError.message,
    code: 'INTERNAL_ERROR',
    ...(config.env !== 'production' && { stack: baseError.stack }),
  });
}

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.path} not found`,
    code: 'ROUTE_NOT_FOUND',
  });
}
