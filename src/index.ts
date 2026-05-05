import { createApp } from './app';
import { initializeDb, closeDb } from './database';
import { config } from './config';

function main(): void {
  initializeDb();
  console.log('Database initialized');

  const app = createApp();

  const server = app.listen(config.port, config.host, () => {
    console.log(`Clipboard-CLI API running at http://${config.host}:${config.port}`);
    console.log('Endpoints:');
    console.log('  POST   /api/auth/register');
    console.log('  POST   /api/auth/login');
    console.log('  GET    /api/auth/me');
    console.log('  GET    /api/snippets');
    console.log('  POST   /api/snippets');
    console.log('  GET    /api/snippets/:id');
    console.log('  PUT    /api/snippets/:id');
    console.log('  DELETE /api/snippets/:id');
    console.log('  GET    /api/secrets');
    console.log('  GET    /api/secrets/:key');
    console.log('  POST   /api/secrets');
    console.log('  DELETE /api/secrets/:key');
    console.log('  POST   /api/share');
    console.log('  GET    /api/share/:token');
    console.log('  GET    /api/share');
    console.log('  DELETE /api/share/:id');
    console.log('  GET    /api/health');
  });

  const shutdown = (): void => {
    console.log('\nShutting down...');
    server.close(() => {
      closeDb();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main();
