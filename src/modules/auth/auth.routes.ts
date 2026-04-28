// src/modules/auth/auth.routes.ts

import { Router } from 'express';
import { AuthController } from './auth.controller';
import { authenticate } from '../../shared/middleware/authenticate';
import { validate } from '../../shared/middleware/validate';
import { registerSchema, loginSchema, refreshTokenSchema } from './auth.validators';
import { authHandler } from '../../shared/utils/routeHandler';

const router = Router();
const ctrl = new AuthController();

// Public routes
router.post('/register', validate(registerSchema), ctrl.register.bind(ctrl));
router.post('/login',    validate(loginSchema),    ctrl.login.bind(ctrl));
router.post('/refresh',  validate(refreshTokenSchema), ctrl.refresh.bind(ctrl));

// Protected routes
router.post('/logout', authenticate as any, authHandler(ctrl.logout.bind(ctrl)));
router.get('/me',      authenticate as any, authHandler(ctrl.me.bind(ctrl)));

export { router as authRouter };
