import serverless from 'serverless-http';
import { createApiApp } from '../../src/server/createApiApp.ts';

const app = createApiApp({ runtime: 'netlify' });

app.get('/api/v1/project-archive', (_req, res) => {
  res.status(501).json({
    error: 'Скачивание архива исходников доступно в локальной среде или через GitHub.',
  });
});

export const handler = serverless(app, {
  binary: ['video/*', 'application/zip', 'application/octet-stream'],
});
