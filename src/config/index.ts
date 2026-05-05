import dotenv from 'dotenv';
import path from 'path';
import crypto from 'crypto';

dotenv.config();

function getEnv(key: string, fallback?: string): string {
  const value = process.env[key] ?? fallback;
  if (value === undefined) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

function getEncryptionKey(): Buffer {
  const raw = getEnv('ENCRYPTION_KEY', crypto.randomBytes(32).toString('hex'));
  const buf = Buffer.from(raw, 'hex');
  if (buf.length !== 32) {
    throw new Error('ENCRYPTION_KEY must be exactly 32 bytes (64 hex characters)');
  }
  return buf;
}

export const config = {
  port: parseInt(getEnv('PORT', '3000'), 10),
  host: getEnv('HOST', '0.0.0.0'),

  jwt: {
    secret: getEnv('JWT_SECRET', crypto.randomBytes(32).toString('hex')),
    expiry: getEnv('JWT_EXPIRY', '7d'),
  },

  encryption: {
    key: getEncryptionKey(),
  },

  db: {
    path: path.resolve(getEnv('DB_PATH', './data/clipboard.db')),
  },

  share: {
    defaultExpiryHours: parseInt(getEnv('DEFAULT_LINK_EXPIRY_HOURS', '24'), 10),
    maxExpiryHours: parseInt(getEnv('MAX_LINK_EXPIRY_HOURS', '720'), 10),
  },
} as const;
