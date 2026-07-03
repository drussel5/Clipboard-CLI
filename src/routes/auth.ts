import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getDb } from '../database';
import { config } from '../config';
import { validate } from '../middleware/validate';
import { generateId } from '../utils/token';
import { User, ApiResponse, JwtPayload } from '../types';
import { authenticate } from '../middleware/auth';

function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.expiry as `${number}d`,
  });
}

const router = Router();

router.post(
  '/register',
  validate([
    { field: 'username', required: true, type: 'string', minLength: 3, maxLength: 32 },
    { field: 'password', required: true, type: 'string', minLength: 8, maxLength: 128 },
  ]),
  (req: Request, res: Response): void => {
    const { username, password } = req.body as { username: string; password: string };
    const db = getDb();

    const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username) as User | undefined;
    if (existing) {
      res.status(409).json({ success: false, error: 'Username already taken' } satisfies ApiResponse);
      return;
    }

    const id = generateId();
    const passwordHash = bcrypt.hashSync(password, 12);

    db.prepare('INSERT INTO users (id, username, password_hash) VALUES (?, ?, ?)').run(id, username, passwordHash);

    const payload: JwtPayload = { userId: id, username };
    const token = signToken(payload);

    const response: ApiResponse<{ token: string; user: { id: string; username: string } }> = {
      success: true,
      data: { token, user: { id, username } },
    };
    res.status(201).json(response);
  },
);

router.post(
  '/login',
  validate([
    { field: 'username', required: true, type: 'string' },
    { field: 'password', required: true, type: 'string' },
  ]),
  (req: Request, res: Response): void => {
    const { username, password } = req.body as { username: string; password: string };
    const db = getDb();

    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username) as User | undefined;
    if (!user) {
      res.status(401).json({ success: false, error: 'Invalid credentials' } satisfies ApiResponse);
      return;
    }

    const valid = bcrypt.compareSync(password, user.password_hash);
    if (!valid) {
      res.status(401).json({ success: false, error: 'Invalid credentials' } satisfies ApiResponse);
      return;
    }

    const payload: JwtPayload = { userId: user.id, username: user.username };
    const token = signToken(payload);

    const response: ApiResponse<{ token: string; user: { id: string; username: string } }> = {
      success: true,
      data: { token, user: { id: user.id, username: user.username } },
    };
    res.json(response);
  },
);

router.get('/me', authenticate, (req: Request, res: Response): void => {
  const response: ApiResponse<{ user: JwtPayload }> = {
    success: true,
    data: { user: req.user! },
  };
  res.json(response);
});

export default router;
