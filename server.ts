import { execFile } from 'child_process';
import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { promisify } from 'util';
import { createApiApp, runCatalogSync } from './src/server/createApiApp.ts';
import { isKinopoiskConfigured } from './src/server/kinopoiskClient.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const execFileAsync = promisify(execFile);

async function startServer() {
  const app = createApiApp({ runtime: 'node' });

  app.get('/api/v1/project-archive', async (_req, res) => {
    const tmpZipPath = path.join(
      os.tmpdir(),
      `kinorec-project-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.zip`
    );
    const pythonZipScript = `
import os, sys, zipfile

root_dir = os.path.abspath(sys.argv[1])
out_zip = os.path.abspath(sys.argv[2])
skip_dirs = {'node_modules', 'dist', 'build', 'coverage', '.git', '.aistudio', '__pycache__'}

with zipfile.ZipFile(out_zip, 'w', zipfile.ZIP_DEFLATED) as zf:
    for dirpath, dirnames, filenames in os.walk(root_dir):
        rel_dir = os.path.relpath(dirpath, root_dir).replace(os.sep, '/')
        dirnames[:] = [
            d for d in dirnames
            if d not in skip_dirs and not (rel_dir == 'public/assets' and d == 'aistudio')
        ]
        for fname in filenames:
            if fname == '.DS_Store' or fname.endswith('.log'):
                continue
            if fname.startswith('.env') and fname != '.env.example':
                continue
            full_path = os.path.join(dirpath, fname)
            rel_path = os.path.relpath(full_path, root_dir)
            zf.write(full_path, arcname=os.path.join('kinorec-project', rel_path))
`;
    try {
      await execFileAsync('python3', ['-c', pythonZipScript, __dirname, tmpZipPath]);
      const zipBuffer = await fs.promises.readFile(tmpZipPath);
      if (!zipBuffer || zipBuffer.length === 0) {
        res.status(500).json({ error: 'Сформирован пустой архив проекта' });
        return;
      }
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="kinorec-project.zip"');
      res.setHeader('Content-Length', String(zipBuffer.length));
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).send(zipBuffer);
    } catch {
      res.status(500).json({ error: 'Не удалось сформировать архив проекта' });
    } finally {
      fs.unlink(tmpZipPath, () => {});
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KinoRec server listening on http://0.0.0.0:${PORT}`);
    if (isKinopoiskConfigured()) {
      void runCatalogSync().catch(() => {
        // Non-fatal background sync
      });
    }
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
