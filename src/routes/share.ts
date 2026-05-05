import { Router, Request, Response } from 'express';
import { getDb } from '../database';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { generateId, generateToken } from '../utils/token';
import { config } from '../config';
import { Snippet, ShareLink, ApiResponse, ShareLinkCreateInput } from '../types';

const router = Router();

router.post(
  '/',
  authenticate,
  validate([
    { field: 'snippet_id', required: true, type: 'string' },
    { field: 'expires_in_hours', required: false, type: 'number', min: 1, max: 720 },
    { field: 'max_views', required: false, type: 'number', min: 1, max: 1_000_000 },
  ]),
  (req: Request, res: Response): void => {
    const userId = req.user!.userId;
    const { snippet_id, expires_in_hours, max_views } = req.body as ShareLinkCreateInput;
    const db = getDb();

    const snippet = db.prepare('SELECT id FROM snippets WHERE id = ? AND user_id = ?').get(snippet_id, userId) as Snippet | undefined;
    if (!snippet) {
      res.status(404).json({ success: false, error: 'Snippet not found' } satisfies ApiResponse);
      return;
    }

    const hours = Math.min(expires_in_hours ?? config.share.defaultExpiryHours, config.share.maxExpiryHours);
    const expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();

    const id = generateId();
    const token = generateToken();

    db.prepare(
      'INSERT INTO share_links (id, token, snippet_id, user_id, expires_at, max_views) VALUES (?, ?, ?, ?, ?, ?)',
    ).run(id, token, snippet_id, userId, expiresAt, max_views ?? null);

    const link = db.prepare('SELECT * FROM share_links WHERE id = ?').get(id) as ShareLink;

    res.status(201).json({
      success: true,
      data: {
        ...link,
        url: `/api/share/${token}`,
      },
    } satisfies ApiResponse);
  },
);

router.get('/:token', (req: Request, res: Response): void => {
  const db = getDb();
  const { token } = req.params;

  const link = db.prepare('SELECT * FROM share_links WHERE token = ?').get(token) as ShareLink | undefined;

  if (!link) {
    res.status(404).json({ success: false, error: 'Share link not found' } satisfies ApiResponse);
    return;
  }

  if (new Date(link.expires_at) < new Date()) {
    res.status(410).json({ success: false, error: 'Share link has expired' } satisfies ApiResponse);
    return;
  }

  if (link.max_views !== null && link.view_count >= link.max_views) {
    res.status(410).json({ success: false, error: 'Share link view limit reached' } satisfies ApiResponse);
    return;
  }

  db.prepare('UPDATE share_links SET view_count = view_count + 1 WHERE id = ?').run(link.id);

  const snippet = db.prepare('SELECT id, title, content, language, tags, created_at, updated_at FROM snippets WHERE id = ?').get(link.snippet_id) as Omit<Snippet, 'user_id'> | undefined;

  if (!snippet) {
    res.status(404).json({ success: false, error: 'Snippet no longer exists' } satisfies ApiResponse);
    return;
  }

  res.json({
    success: true,
    data: {
      snippet,
      share: {
        expires_at: link.expires_at,
        view_count: link.view_count + 1,
        max_views: link.max_views,
      },
    },
  } satisfies ApiResponse);
});

router.get('/', authenticate, (req: Request, res: Response): void => {
  const userId = req.user!.userId;
  const db = getDb();

  const links = db.prepare(
    'SELECT * FROM share_links WHERE user_id = ? ORDER BY created_at DESC',
  ).all(userId) as ShareLink[];

  res.json({ success: true, data: links } satisfies ApiResponse);
});

router.delete('/:id', authenticate, (req: Request, res: Response): void => {
  const userId = req.user!.userId;
  const db = getDb();

  const result = db.prepare('DELETE FROM share_links WHERE id = ? AND user_id = ?').run(req.params.id, userId);

  if (result.changes === 0) {
    res.status(404).json({ success: false, error: 'Share link not found' } satisfies ApiResponse);
    return;
  }

  res.json({ success: true, data: { deleted: true } } satisfies ApiResponse);
});

export default router;
