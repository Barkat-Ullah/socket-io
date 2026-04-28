// src/modules/chat/chat.routes.ts

import { Router } from 'express';
import { ChatController } from './chat.controller';
import { authenticate } from '../../shared/middleware/authenticate';
import { validate } from '../../shared/middleware/validate';
import { authHandler } from '../../shared/utils/routeHandler';
import {
  createConversationSchema,
  sendMessageSchema,
  editMessageSchema,
  paginationSchema,
} from './chat.validators';

const router = Router();
const ctrl = new ChatController();

// All chat routes require authentication
router.use(authenticate as any);

// ── Conversations
router.post('/conversations', validate(createConversationSchema), authHandler(ctrl.createConversation.bind(ctrl)));
router.get('/conversations', authHandler(ctrl.getConversations.bind(ctrl)));
router.get('/conversations/:id', authHandler(ctrl.getConversationById.bind(ctrl)));

// ── Messages
router.post('/messages', validate(sendMessageSchema), authHandler(ctrl.sendMessage.bind(ctrl)));
router.get('/conversations/:conversationId/messages', validate(paginationSchema, 'query'), authHandler(ctrl.getMessages.bind(ctrl)));
router.patch('/messages/:messageId', validate(editMessageSchema), authHandler(ctrl.editMessage.bind(ctrl)));
router.delete('/messages/:messageId', authHandler(ctrl.deleteMessage.bind(ctrl)));

export { router as chatRouter };
