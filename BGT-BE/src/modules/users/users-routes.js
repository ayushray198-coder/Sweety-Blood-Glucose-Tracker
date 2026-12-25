import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { getProfile } from './users-controller.js';

const usersRouter = Router();
usersRouter.get('/profile', authenticate, asyncHandler(getProfile));

export default usersRouter;
