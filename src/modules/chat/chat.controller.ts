// src/modules/chat/chat.controller.ts

import { Response, NextFunction } from 'express';
import { ChatService } from './chat.service';
import { AuthenticatedRequest } from '../../shared/types';
import { sendSuccess, sendCreated } from '../../shared/utils/response';

const chatService = new ChatService();

export class ChatController {
  // ── Conversations ──────────────────────────────────────────────────────────

  async createConversation(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const conversation = await chatService.createConversation(req.user.sub, req.body);
      sendCreated(res, conversation, 'Conversation created');
    } catch (err) {
      next(err);
    }
  }

  async getConversations(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const conversations = await chatService.getConversations(req.user.sub);
      sendSuccess(res, conversations);
    } catch (err) {
      next(err);
    }
  }

  async getConversationById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const conversation = await chatService.getConversationById(req.user.sub, req.params.id);
      sendSuccess(res, conversation);
    } catch (err) {
      next(err);
    }
  }

  // ── Messages ───────────────────────────────────────────────────────────────

  async sendMessage(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const message = await chatService.sendMessage(req.user.sub, req.body);
      sendCreated(res, message, 'Message sent');
    } catch (err) {
      next(err);
    }
  }

  async getMessages(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { cursor, limit } = req.query as { cursor?: string; limit?: string };
      const result = await chatService.getMessages(
        req.user.sub,
        req.params.conversationId,
        cursor,
        limit ? parseInt(limit, 10) : undefined
      );
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }

  async editMessage(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const message = await chatService.editMessage(req.user.sub, req.params.messageId, req.body);
      sendSuccess(res, message, 'Message updated');
    } catch (err) {
      next(err);
    }
  }

  async deleteMessage(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const message = await chatService.deleteMessage(req.user.sub, req.params.messageId);
      sendSuccess(res, message, 'Message deleted');
    } catch (err) {
      next(err);
    }
  }
}
