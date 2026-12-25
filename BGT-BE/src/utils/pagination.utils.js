import { ApiError } from './api-error.js';

export function parsePagination(query = {}) {
  const parsePositiveInteger = (value, fallback, key, max = Number.MAX_SAFE_INTEGER) => {
    if (value === undefined) return fallback;
    if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
      throw new ApiError(400, 'VALIDATION_ERROR', `${key} must be a positive integer.`);
    }
    const number = Number(value);
    if (!Number.isSafeInteger(number) || number > max) {
      throw new ApiError(400, 'VALIDATION_ERROR', `${key} must be between 1 and ${max}.`);
    }
    return number;
  };

  const page = parsePositiveInteger(query.page, 1, 'page');
  const limit = parsePositiveInteger(query.limit, 20, 'limit', 100);
  return { page, limit, offset: (page - 1) * limit };
}

export function createPagination(page, limit, total) {
  const totalPages = Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1 && totalPages > 0,
  };
}
