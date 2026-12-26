import { Router } from 'express';
import { asyncHandler } from '../../utils/async-handler.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { authRateLimit } from '../../middleware/rate-limit.middleware.js';
import { validateRequest } from '../../middleware/validation.middleware.js';
import { login, logout, me, register, resendRegistrationCode, verifyRegistration } from './auth-controller.js';
import { loginBody, registerBody, resendSignupOtpBody, verifySignupOtpBody } from './auth-validator.js';
import { signupRequestRateLimit, signupVerifyRateLimit } from '../../middleware/rate-limit.middleware.js';

const authRouter = Router();

authRouter.post('/register', signupRequestRateLimit, validateRequest({ body: registerBody }), asyncHandler(register));
authRouter.post('/register/verify', authRateLimit, signupVerifyRateLimit, validateRequest({ body: verifySignupOtpBody }), asyncHandler(verifyRegistration));
authRouter.post('/register/resend', authRateLimit, signupRequestRateLimit, validateRequest({ body: resendSignupOtpBody }), asyncHandler(resendRegistrationCode));
authRouter.post('/login', authRateLimit, validateRequest({ body: loginBody }), asyncHandler(login));
authRouter.post('/logout', asyncHandler(logout));
authRouter.get('/me', authenticate, asyncHandler(me));

export default authRouter;
