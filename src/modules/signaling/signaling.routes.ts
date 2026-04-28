// src/modules/signaling/signaling.routes.ts

import { Router } from 'express';
import { z } from 'zod';
import { SignalingController } from './signaling.controller';
import { authenticate } from '../../shared/middleware/authenticate';
import { validate } from '../../shared/middleware/validate';
import { authHandler } from '../../shared/utils/routeHandler';

const router = Router();
const ctrl = new SignalingController();

const initiateCallSchema = z.object({
  receiverId: z.string().uuid(),
  type: z.enum(['AUDIO', 'VIDEO']),
});

router.use(authenticate as any);

router.post('/',                 validate(initiateCallSchema), authHandler(ctrl.initiateCall.bind(ctrl)));
router.get('/history',           authHandler(ctrl.getCallHistory.bind(ctrl)));
router.get('/:callId',           authHandler(ctrl.getCallById.bind(ctrl)));
router.patch('/:callId/accept',  authHandler(ctrl.acceptCall.bind(ctrl)));
router.patch('/:callId/decline', authHandler(ctrl.declineCall.bind(ctrl)));
router.patch('/:callId/end',     authHandler(ctrl.endCall.bind(ctrl)));

export { router as signalingRouter };
