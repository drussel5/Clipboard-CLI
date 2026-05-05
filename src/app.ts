import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { errorHandler } from './middleware/error-handler';
import authRoutes from './routes/auth';
import snippetRoutes from './routes/snippets';
import secretRoutes from './routes/secrets';
import shareRoutes from './routes/share';
import healthRoutes from './routes/health';

export function createApp(): express.Application {
  const app = express();

  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  app.use('/api/auth', authRoutes);
  app.use('/api/snippets', snippetRoutes);
  app.use('/api/secrets', secretRoutes);
  app.use('/api/share', shareRoutes);
  app.use('/api/health', healthRoutes);

  app.use(errorHandler);

  return app;
}
