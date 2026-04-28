// src/modules/auth/users.routes.ts

import { Router } from 'express';
import { z } from 'zod';
import { UsersController } from './users.controller';
import { authenticate } from '../../shared/middleware/authenticate';
import { validate } from '../../shared/middleware/validate';
import { authHandler } from '../../shared/utils/routeHandler';

const router = Router();
const ctrl = new UsersController();

const updateProfileSchema = z.object({
  displayName: z.string().min(1).max(50).optional(),
  avatarUrl: z.string().url().optional(),
});

router.use(authenticate as any);

// GET /api/users?q=alice        — search users
// GET /api/users/online         — who's online
// GET /api/users/:userId        — get profile
// PATCH /api/users/me           — update own profile

router.get('/online',          authHandler(ctrl.getOnline.bind(ctrl)));
router.get('/',                authHandler(ctrl.search.bind(ctrl)));
router.get('/:userId',         authHandler(ctrl.getById.bind(ctrl)));
router.patch('/me',            validate(updateProfileSchema), authHandler(ctrl.updateProfile.bind(ctrl)));

export { router as usersRouter };
