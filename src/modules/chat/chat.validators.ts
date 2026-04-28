// src/modules/chat/chat.validators.ts

import { z } from 'zod';

export const createConversationSchema = z.object({
  type: z.enum(['DIRECT', 'GROUP']),
  memberIds: z.array(z.string().uuid()).min(1, 'At least one member required'),
  name: z.string().max(100).optional(),
});

export const sendMessageSchema = z.object({
  conversationId: z.string().uuid(),
  content: z.string().min(1, 'Message cannot be empty').max(5000),
  type: z.enum(['TEXT', 'IMAGE', 'FILE', 'SYSTEM']).optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const editMessageSchema = z.object({
  content: z.string().min(1, 'Message cannot be empty').max(5000),
});

export const paginationSchema = z.object({
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
