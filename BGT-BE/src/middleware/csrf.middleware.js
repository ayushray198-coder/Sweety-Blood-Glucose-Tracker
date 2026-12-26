import { env } from '../config/env.config.js';
import { ApiError } from '../utils/api-error.js';

const mutatingMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function verifyRequestOrigin(request, _response, next) {
  if (!mutatingMethods.has(request.method)) return next();
  const origin = request.get('origin');
  const clientHost = new URL(env.CLIENT_ORIGIN).host;
  const isAllowedOrigin = origin === env.CLIENT_ORIGIN
    || (!origin
      && request.get('host') === clientHost
      && request.get('x-sweety-request') === '1');
  if (!isAllowedOrigin) {
    next(new ApiError(403, 'FORBIDDEN', 'Request origin is not allowed.'));
    return;
  }
  next();
}
