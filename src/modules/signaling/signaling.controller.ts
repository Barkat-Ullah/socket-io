// src/modules/signaling/signaling.controller.ts

import { Response, NextFunction } from 'express';
import { SignalingService } from './signaling.service';
import { AuthenticatedRequest } from '../../shared/types';
import { sendSuccess, sendCreated } from '../../shared/utils/response';

const signalingService = new SignalingService();

export class SignalingController {
  async initiateCall(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const call = await signalingService.initiateCall(req.user.sub, req.body);
      sendCreated(res, call, 'Call initiated');
    } catch (err) { next(err); }
  }

  async acceptCall(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const call = await signalingService.acceptCall(req.params.callId, req.user.sub);
      sendSuccess(res, call, 'Call accepted');
    } catch (err) { next(err); }
  }

  async declineCall(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const call = await signalingService.declineCall(req.params.callId, req.user.sub);
      sendSuccess(res, call, 'Call declined');
    } catch (err) { next(err); }
  }

  async endCall(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const call = await signalingService.endCall(req.params.callId, req.user.sub);
      sendSuccess(res, call, 'Call ended');
    } catch (err) { next(err); }
  }

  async getCallHistory(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const calls = await signalingService.getCallHistory(req.user.sub);
      sendSuccess(res, calls);
    } catch (err) { next(err); }
  }

  async getCallById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const call = await signalingService.getCallById(req.params.callId);
      sendSuccess(res, call);
    } catch (err) { next(err); }
  }
}
