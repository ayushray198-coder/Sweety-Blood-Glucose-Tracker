import { sendSuccess } from '../../utils/api-response.js';

export function getProfile(request, response) {
  return sendSuccess(response, { user: request.user });
}
