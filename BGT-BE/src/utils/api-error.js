export class ApiError extends Error {
  constructor(statusCode, code, message, errors = []) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.errors = errors;
  }
}

export function notFoundError(message = 'Resource not found.') {
  return new ApiError(404, 'NOT_FOUND', message);
}
