import { authCookieName } from '../config/auth.config.js';
import { ERROR_CODES } from '../constants/error-codes.constants.js';
import { ApiError } from '../utils/api-error.js';
import { verifyAccessToken } from '../utils/token.utils.js';
import { findUserById } from '../modules/users/users-repository.js';

export async function authenticate(request, _response, next) {
  try {
    const token = request.cookies?.[authCookieName];
    if (!token) throw new ApiError(401, ERROR_CODES.UNAUTHORIZED, 'Authentication required.');
    const payload = verifyAccessToken(token);
    const user = await findUserById(payload.sub);
    if (!user) throw new ApiError(401, ERROR_CODES.UNAUTHORIZED, 'Authentication required.');
    request.user = user;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      next(new ApiError(401, ERROR_CODES.UNAUTHORIZED, 'Authentication required.'));
      return;
    }
    next(error);
  }
}
