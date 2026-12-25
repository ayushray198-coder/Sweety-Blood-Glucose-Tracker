import { Router } from 'express';
import { asyncHandler } from '../../utils/async-handler.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { authRateLimit } from '../../middleware/rate-limit.middleware.js';
import { validateRequest } from '../../middleware/validation.middleware.js';
import { login, logout, me, register } from './auth-controller.js';
import { loginBody, registerBody } from './auth-validator.js';

const authRouter = Router();

authRouter.post('/register', authRateLimit, validateRequest({ body: registerBody }), asyncHandler(register));
authRouter.post('/login', authRateLimit, validateRequest({ body: loginBody }), asyncHandler(login));
authRouter.post('/logout', asyncHandler(logout));
authRouter.get('/me', authenticate, asyncHandler(me));

export default authRouter;
