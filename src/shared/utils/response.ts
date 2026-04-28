// src/shared/utils/response.ts

import { Response } from 'express';
import { ApiResponse, ValidationError } from '../types';

export function sendSuccess<T>(
  res: Response,
  data: T,
  message?: string,
  statusCode = 200
): void {
  const body: ApiResponse<T> = { success: true, data, message };
  res.status(statusCode).json(body);
}

export function sendCreated<T>(res: Response, data: T, message?: string): void {
  sendSuccess(res, data, message, 201);
}

export function sendNoContent(res: Response): void {
  res.status(204).end();
}

export function sendError(
  res: Response,
  message: string,
  statusCode = 500,
  errors?: ValidationError[]
): void {
  const body: ApiResponse = { success: false, message, errors };
  res.status(statusCode).json(body);
}
