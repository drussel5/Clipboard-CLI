import { Router, Request, Response } from 'express';
import { getDb } from '../database';
import { ApiResponse } from '../types';

const router = Router();

router.get('/', (_req: Request, res: Response): void => {
  const db = getDb();
  let dbStatus = 'ok';

  try {
    db.prepare('SELECT 1').get();
  } catch {
    dbStatus = 'error';
  }

  const response: ApiResponse<{ status: string; database: string; uptime: number; timestamp: string }> = {
    success: true,
    data: {
      status: 'ok',
      database: dbStatus,
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    },
  };

  res.json(response);
});

export default router;
