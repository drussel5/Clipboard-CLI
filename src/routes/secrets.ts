import { Router, Request, Response } from 'express';
import { getDb } from '../database';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { generateId } from '../utils/token';
import { encrypt, decrypt } from '../utils/encryption';
import { Secret, ApiResponse, SecretCreateInput } from '../types';

const router = Router();

router.use(authenticate);

router.get('/', (req: Request, res: Response): void => {
  const userId = req.user!.userId;
  const db = getDb();

  const secrets = db.prepare('SELECT id, key, created_at, updated_at FROM secrets WHERE user_id = ? ORDER BY key ASC').all(userId) as Pick<Secret, 'id' | 'key' | 'created_at' | 'updated_at'>[];

  res.json({ success: true, data: secrets } satisfies ApiResponse);
});

router.get('/:key', (req: Request, res: Response): void => {
  const userId = req.user!.userId;
  const db = getDb();

  const secret = db.prepare('SELECT * FROM secrets WHERE user_id = ? AND key = ?').get(userId, req.params.key) as Secret | undefined;

  if (!secret) {
    res.status(404).json({ success: false, error: 'Secret not found' } satisfies ApiResponse);
    return;
  }

  const decryptedValue = decrypt({
    encrypted: secret.encrypted_value,
    iv: secret.iv,
    authTag: secret.auth_tag,
  });

  res.json({
    success: true,
    data: {
      id: secret.id,
      key: secret.key,
      value: decryptedValue,
      created_at: secret.created_at,
      updated_at: secret.updated_at,
    },
  } satisfies ApiResponse);
});

router.post(
  '/',
  validate([
    { field: 'key', required: true, type: 'string', minLength: 1, maxLength: 255 },
    { field: 'value', required: true, type: 'string', minLength: 1, maxLength: 10_000 },
  ]),
  (req: Request, res: Response): void => {
    const userId = req.user!.userId;
    const { key, value } = req.body as SecretCreateInput;
    const db = getDb();

    const existing = db.prepare('SELECT id FROM secrets WHERE user_id = ? AND key = ?').get(userId, key) as Secret | undefined;

    const encrypted = encrypt(value);

    if (existing) {
      db.prepare(
        `UPDATE secrets SET encrypted_value = ?, iv = ?, auth_tag = ?, updated_at = datetime('now') WHERE id = ?`,
      ).run(encrypted.encrypted, encrypted.iv, encrypted.authTag, existing.id);

      res.json({
        success: true,
        data: { id: existing.id, key, updated: true },
      } satisfies ApiResponse);
    } else {
      const id = generateId();
      db.prepare(
        'INSERT INTO secrets (id, user_id, key, encrypted_value, iv, auth_tag) VALUES (?, ?, ?, ?, ?, ?)',
      ).run(id, userId, key, encrypted.encrypted, encrypted.iv, encrypted.authTag);

      res.status(201).json({
        success: true,
        data: { id, key, created: true },
      } satisfies ApiResponse);
    }
  },
);

router.delete('/:key', (req: Request, res: Response): void => {
  const userId = req.user!.userId;
  const db = getDb();

  const result = db.prepare('DELETE FROM secrets WHERE user_id = ? AND key = ?').run(userId, req.params.key);

  if (result.changes === 0) {
    res.status(404).json({ success: false, error: 'Secret not found' } satisfies ApiResponse);
    return;
  }

  res.json({ success: true, data: { deleted: true } } satisfies ApiResponse);
});

export default router;
