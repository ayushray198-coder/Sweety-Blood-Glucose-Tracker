import { env } from '../config/env.config.js';
import { ApiError } from '../utils/api-error.js';

const mutatingMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function verifyRequestOrigin(request, _response, next) {
  if (!mutatingMethods.has(request.method)) return next();
  const origin = request.get('origin');
  if (origin !== env.CLIENT_ORIGIN) {
    next(new ApiError(403, 'FORBIDDEN', 'Request origin is not allowed.'));
    return;
  }
  next();
}
