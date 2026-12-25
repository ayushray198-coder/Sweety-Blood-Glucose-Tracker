import bcrypt from 'bcrypt';

const BCRYPT_COST = 12;

export function exceedsBcryptByteLimit(password) {
  return Buffer.byteLength(password, 'utf8') > 72;
}

export function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_COST);
}

export function comparePassword(password, passwordHash) {
  return bcrypt.compare(password, passwordHash);
}
