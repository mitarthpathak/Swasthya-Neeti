import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt);
const KEY_LENGTH = 64;

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  return `${salt}:${(await scrypt(password, salt, KEY_LENGTH)).toString('hex')}`;
}

// Checked when the username is unknown, so a wrong name takes as long as a wrong password.
const decoy = hashPassword(crypto.randomBytes(16).toString('hex'));

export async function verifyPassword(password, storedHash) {
  const [salt, key] = String(storedHash || (await decoy)).split(':');
  if (!salt || !key) return false;
  const expected = Buffer.from(key, 'hex');
  const actual = await scrypt(password, salt, KEY_LENGTH);
  return Boolean(storedHash) && expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}
