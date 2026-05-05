import { Router, Request, Response } from 'express';
import { getDb } from '../database';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { generateId } from '../utils/token';
import { detectLanguage } from '../utils/language-detect';
import { Snippet, ApiResponse, SnippetCreateInput, SnippetUpdateInput } from '../types';

const router = Router();

router.use(authenticate);

router.get('/', (req: Request, res: Response): void => {
  const userId = req.user!.userId;
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 20));
  const offset = (page - 1) * limit;
  const search = req.query.search as string | undefined;
  const language = req.query.language as string | undefined;
  const tag = req.query.tag as string | undefined;

  const db = getDb();

  let query = 'SELECT * FROM snippets WHERE user_id = ?';
  const params: unknown[] = [userId];

  if (search) {
    query += ' AND (title LIKE ? OR content LIKE ?)';
    params.push(`%${search}%`, `%${search}%`);
  }

  if (language) {
    query += ' AND language = ?';
    params.push(language);
  }

  if (tag) {
    query += ' AND tags LIKE ?';
    params.push(`%"${tag}"%`);
  }

  const countQuery = query.replace('SELECT *', 'SELECT COUNT(*) as count');
  const { count } = db.prepare(countQuery).get(...params) as { count: number };

  query += ' ORDER BY updated_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  const snippets = db.prepare(query).all(...params) as Snippet[];

  const response: ApiResponse<Snippet[]> = {
    success: true,
    data: snippets.map(s => ({ ...s, tags: s.tags })),
    meta: {
      page,
      limit,
      total: count,
      pages: Math.ceil(count / limit),
    },
  };
  res.json(response);
});

router.get('/:id', (req: Request, res: Response): void => {
  const userId = req.user!.userId;
  const db = getDb();

  const snippet = db.prepare('SELECT * FROM snippets WHERE id = ? AND user_id = ?').get(req.params.id, userId) as Snippet | undefined;

  if (!snippet) {
    res.status(404).json({ success: false, error: 'Snippet not found' } satisfies ApiResponse);
    return;
  }

  res.json({ success: true, data: snippet } satisfies ApiResponse<Snippet>);
});

router.post(
  '/',
  validate([
    { field: 'title', required: true, type: 'string', minLength: 1, maxLength: 255 },
    { field: 'content', required: true, type: 'string', minLength: 1, maxLength: 1_000_000 },
    { field: 'language', required: false, type: 'string', maxLength: 50 },
    { field: 'tags', required: false, type: 'array' },
  ]),
  (req: Request, res: Response): void => {
    const userId = req.user!.userId;
    const { title, content, language, tags } = req.body as SnippetCreateInput;
    const db = getDb();

    const detectedLanguage = language ?? detectLanguage(content);
    const id = generateId();
    const tagsJson = JSON.stringify(tags ?? []);

    db.prepare(
      'INSERT INTO snippets (id, user_id, title, content, language, tags) VALUES (?, ?, ?, ?, ?, ?)',
    ).run(id, userId, title, content, detectedLanguage, tagsJson);

    const snippet = db.prepare('SELECT * FROM snippets WHERE id = ?').get(id) as Snippet;

    res.status(201).json({ success: true, data: snippet } satisfies ApiResponse<Snippet>);
  },
);

router.put(
  '/:id',
  validate([
    { field: 'title', required: false, type: 'string', minLength: 1, maxLength: 255 },
    { field: 'content', required: false, type: 'string', minLength: 1, maxLength: 1_000_000 },
    { field: 'language', required: false, type: 'string', maxLength: 50 },
    { field: 'tags', required: false, type: 'array' },
  ]),
  (req: Request, res: Response): void => {
    const userId = req.user!.userId;
    const { title, content, language, tags } = req.body as SnippetUpdateInput;
    const db = getDb();

    const existing = db.prepare('SELECT * FROM snippets WHERE id = ? AND user_id = ?').get(req.params.id, userId) as Snippet | undefined;
    if (!existing) {
      res.status(404).json({ success: false, error: 'Snippet not found' } satisfies ApiResponse);
      return;
    }

    const updatedTitle = title ?? existing.title;
    const updatedContent = content ?? existing.content;
    const updatedLanguage = language ?? (content ? detectLanguage(updatedContent) : existing.language);
    const updatedTags = tags ? JSON.stringify(tags) : existing.tags;

    db.prepare(
      `UPDATE snippets SET title = ?, content = ?, language = ?, tags = ?, updated_at = datetime('now') WHERE id = ?`,
    ).run(updatedTitle, updatedContent, updatedLanguage, updatedTags, req.params.id);

    const snippet = db.prepare('SELECT * FROM snippets WHERE id = ?').get(req.params.id) as Snippet;

    res.json({ success: true, data: snippet } satisfies ApiResponse<Snippet>);
  },
);

router.delete('/:id', (req: Request, res: Response): void => {
  const userId = req.user!.userId;
  const db = getDb();

  const result = db.prepare('DELETE FROM snippets WHERE id = ? AND user_id = ?').run(req.params.id, userId);

  if (result.changes === 0) {
    res.status(404).json({ success: false, error: 'Snippet not found' } satisfies ApiResponse);
    return;
  }

  res.json({ success: true, data: { deleted: true } } satisfies ApiResponse);
});

export default router;
