import { rateLimit } from 'express-rate-limit';

export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skip: () => process.env.NODE_ENV === 'test',
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again later.',
    code: 'RATE_LIMITED',
    errors: [],
  },
});

export const signupRequestRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skip: () => process.env.NODE_ENV === 'test',
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many signup code requests. Please try again later.',
    code: 'SIGNUP_RATE_LIMITED',
    errors: [],
  },
});

export const signupVerifyRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skip: () => process.env.NODE_ENV === 'test',
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many verification attempts. Please try again later.',
    code: 'OTP_RATE_LIMITED',
    errors: [],
  },
});

export const invitationRedeemRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  skip: () => process.env.NODE_ENV === 'test',
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many invitation attempts. Please try again later.',
    code: 'INVITATION_RATE_LIMITED',
    errors: [],
  },
});

export const aiMessageRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skip: () => process.env.NODE_ENV === 'test',
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'The assistant is busy. Please wait a little before sending more messages.',
    code: 'AI_RATE_LIMITED',
    errors: [],
  },
});
