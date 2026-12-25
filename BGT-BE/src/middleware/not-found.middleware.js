import { ApiError } from '../utils/api-error.js';

export function notFoundMiddleware(request, _response, next) {
  next(new ApiError(404, 'NOT_FOUND', `Route not found: ${request.method} ${request.originalUrl}`));
}
