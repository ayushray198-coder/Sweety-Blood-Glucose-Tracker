import bcrypt from 'bcrypt';
import { ApiError } from '../../utils/api-error.js';
import { hashPassword, comparePassword } from '../../utils/password.utils.js';
import { signAccessToken } from '../../utils/token.utils.js';
import { createUser, findUserByEmail } from '../users/users-repository.js';

const dummyPasswordHash = bcrypt.hashSync('never-a-real-sweety-password', 12);

export async function registerUser(input) {
  const passwordHash = await hashPassword(input.password);
  try {
    const user = await createUser({
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      passwordHash,
      role: 'PATIENT',
    });
    return { user, token: signAccessToken(user) };
  } catch (error) {
    if (error.code === '23505') {
      throw new ApiError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists.');
    }
    throw error;
  }
}

export async function loginUser(input) {
  const userRow = await findUserByEmail(input.email.trim().toLowerCase());
  const passwordMatches = userRow
    ? await comparePassword(input.password, userRow.password_hash)
    : await comparePassword(input.password, dummyPasswordHash);

  if (!userRow || !passwordMatches) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const user = {
    id: userRow.id,
    name: userRow.name,
    email: userRow.email,
    role: userRow.role,
    createdAt: userRow.created_at,
  };
  return { user, token: signAccessToken(user) };
}
