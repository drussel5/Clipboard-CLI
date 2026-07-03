import crypto from 'crypto';

export function generateToken(length = 32): string {
  return crypto.randomBytes(length).toString('base64url');
}

export function generateId(): string {
  return crypto.randomUUID();
}
