import { ZodError } from 'zod';
import { ApiError } from '../utils/api-error.js';

export function errorMiddleware(error, request, response, next) {
  if (response.headersSent) return next(error);

  let normalized = error;
  if (error instanceof ZodError) {
    normalized = new ApiError(400, 'VALIDATION_ERROR', error.issues[0]?.message ?? 'Invalid request.');
  } else if (error.code === '23505') {
    normalized = new ApiError(409, 'DUPLICATE_READING', 'A record with these details already exists.');
  }

  const statusCode = normalized instanceof ApiError ? normalized.statusCode : 500;
  const code = normalized instanceof ApiError ? normalized.code : 'INTERNAL_SERVER_ERROR';
  const message = statusCode >= 500 ? 'Internal server error.' : normalized.message;

  if (statusCode >= 500) console.error('Request failed:', error.message);

  response.status(statusCode).json({
    success: false,
    message,
    code,
    errors: normalized instanceof ApiError ? normalized.errors : [],
    ...(request.app.get('env') === 'development' && statusCode >= 500
      ? { requestId: request.id }
      : {}),
  });
}
