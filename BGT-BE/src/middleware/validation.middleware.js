import { ZodError } from 'zod';
import { ApiError } from '../utils/api-error.js';

export function validateRequest({ body, params, query }) {
  return (request, _response, next) => {
    try {
      request.validated = {
        body: body ? body.parse(request.body) : request.body,
        params: params ? params.parse(request.params) : request.params,
        query: query ? query.parse(request.query) : request.query,
      };
      next();
    } catch (error) {
      if (!(error instanceof ZodError)) return next(error);
      const issues = error.issues.map(({ path, message }) => ({ path: path.join('.'), message }));
      next(new ApiError(400, 'VALIDATION_ERROR', issues[0]?.message ?? 'Invalid request.', issues));
    }
  };
}
