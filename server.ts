import { execFile } from 'child_process';
import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { promisify } from 'util';
import type { RecAlgorithmMode, ViewerProfile } from './src/shared/types.ts';
import {
  generateServerRecommendations,
  getSimilarMovies,
  runLiveOfflineEvaluation,
} from './src/server/recsysEngine.ts';
import { appendTelemetryEvent, loadDatabase, saveDatabase } from './src/server/store.ts';
import {
  fetchKinopoiskCollection,
  fetchKinopoiskFilmDetail,
  hydrateMovieFromKinopoisk,
  importKinopoiskFilmToMovie,
  isAllowedYandexStreamUrl,
  isKinopoiskConfigured,
  resolveKinopoiskHlsMasterUrl,
  rewriteM3u8Playlist,
  searchKinopoiskFilms,
  syncKinopoiskCatalogMovies,
} from './src/server/kinopoiskClient.ts';
import type { Movie } from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);

function clamp(val: number, min: number, max: number): number {
  if (Number.isNaN(val)) return min;
  return Math.max(min, Math.min(max, val));
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/v1/health', (_req, res) => {
    const db = loadDatabase();
    res.json({
      status: 'ok',
      moviesCount: db.movies.length,
      viewersCount: db.viewers.length,
      eventsCount: db.events.length,
    });
  });

  app.get('/api/v1/movies', (req, res) => {
    const db = loadDatabase();
    const genre = typeof req.query.genre === 'string' ? req.query.genre.trim() : '';
    const query = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    let items = db.movies;
    if (genre && genre !== 'Все') {
      items = items.filter(m => m.genres.includes(genre));
    }
    if (query) {
      items = items.filter(
        m =>
          m.title.toLowerCase().includes(query) ||
          m.originalTitle.toLowerCase().includes(query) ||
          m.director.toLowerCase().includes(query) ||
          m.tags.some(t => t.toLowerCase().includes(query))
      );
    }

    res.json({ movies: items });
  });

  app.get('/api/v1/movies/:id/similar', (req, res) => {
    const db = loadDatabase();
    const movie = db.movies.find(m => m.id === req.params.id);
    if (!movie) {
      res.status(404).json({ error: 'Фильм не найден' });
      return;
    }
    const limit = clamp(Number(req.query.limit ?? 4), 1, 8);
    const similar = getSimilarMovies(movie.id, db.movies, limit);
    res.json({ movieId: movie.id, similar });
  });

  app.get('/api/v1/users', (_req, res) => {
    const db = loadDatabase();
    res.json({ users: db.viewers });
  });

  app.post('/api/v1/users', (req, res) => {
    const db = loadDatabase();
    const body = req.body as {
      name?: string;
      ageLimit?: number;
      preferredGenres?: string[];
      subscriptionTier?: 'basic' | 'premium' | 'family';
    };

    const rawName = typeof body.name === 'string' ? body.name.trim() : '';
    if (!rawName || rawName.length > 64) {
      res.status(400).json({ error: 'Укажите корректное имя профиля (до 64 символов)' });
      return;
    }

    const ageLimit = [6, 12, 16, 18].includes(Number(body.ageLimit))
      ? Number(body.ageLimit)
      : 18;
    const preferredGenres = Array.isArray(body.preferredGenres)
      ? body.preferredGenres.filter((g): g is string => typeof g === 'string').slice(0, 4)
      : [];
    const tier =
      body.subscriptionTier === 'premium' || body.subscriptionTier === 'family'
        ? body.subscriptionTier
        : 'basic';

    const newViewer: ViewerProfile = {
      id: `u_${Date.now().toString(36)}`,
      name: rawName,
      description:
        preferredGenres.length > 0
          ? `Стартовые жанры: ${preferredGenres.join(', ')}`
          : 'Новый профиль (холодный старт)',
      ageLimit,
      subscriptionTier: tier,
      preferredGenres,
      ratings: {},
      watchProgress: {},
      watchlist: [],
      createdAt: new Date().toISOString(),
    };

    db.viewers.push(newViewer);
    saveDatabase(db);
    res.status(201).json({ user: newViewer });
  });

  app.post('/api/v1/users/:id/reset', (req, res) => {
    const db = loadDatabase();
    const viewer = db.viewers.find(v => v.id === req.params.id);
    if (!viewer) {
      res.status(404).json({ error: 'Профиль не найден' });
      return;
    }
    viewer.ratings = {};
    viewer.watchProgress = {};
    viewer.watchlist = [];
    viewer.preferredGenres = [];
    db.events = db.events.filter(e => e.userId !== viewer.id);
    saveDatabase(db);
    res.json({ user: viewer });
  });

  app.get('/api/v1/recommendations/:userId', (req, res) => {
    const db = loadDatabase();
    const viewer = db.viewers.find(v => v.id === req.params.userId);
    if (!viewer) {
      res.status(404).json({ error: 'Пользователь не найден' });
      return;
    }

    const rawMode = typeof req.query.mode === 'string' ? req.query.mode : 'hybrid';
    const allowedModes: RecAlgorithmMode[] = ['hybrid', 'cf_item', 'svd', 'content'];
    const mode: RecAlgorithmMode = allowedModes.includes(rawMode as RecAlgorithmMode)
      ? (rawMode as RecAlgorithmMode)
      : 'hybrid';

    const alphaCF = clamp(Number(req.query.alpha ?? 0.55), 0, 1);
    const betaContent = clamp(Number(req.query.beta ?? 0.30), 0, 1);
    const gammaNovelty = clamp(Number(req.query.gamma ?? 0.15), 0, 1);
    const topK = clamp(Number(req.query.k ?? 8), 1, 16);
    const excludeSeen = req.query.excludeSeen !== 'false';

    const result = generateServerRecommendations(viewer, db.viewers, db.movies, {
      mode,
      alphaCF,
      betaContent,
      gammaNovelty,
      topK,
      excludeSeen,
    });

    res.json(result);
  });

  app.post('/api/v1/ratings', (req, res) => {
    const db = loadDatabase();
    const body = req.body as { userId?: string; movieId?: string; rating?: number | null };
    const viewer = db.viewers.find(v => v.id === body.userId);
    const movie = db.movies.find(m => m.id === body.movieId);

    if (!viewer || !movie) {
      res.status(404).json({ error: 'Пользователь или фильм не найден' });
      return;
    }

    if (body.rating === null || body.rating === 0) {
      delete viewer.ratings[movie.id];
      saveDatabase(db);
      res.json({ user: viewer });
      return;
    }

    const r = Number(body.rating);
    if (!Number.isInteger(r) || r < 1 || r > 5) {
      res.status(400).json({ error: 'Оценка должна быть целым числом от 1 до 5' });
      return;
    }

    viewer.ratings[movie.id] = r;
    const event = appendTelemetryEvent(db, viewer.id, movie.id, 'rate', r, 'web');
    saveDatabase(db);
    res.json({ user: viewer, event });
  });

  app.post('/api/v1/watch-events', (req, res) => {
    const db = loadDatabase();
    const body = req.body as {
      userId?: string;
      movieId?: string;
      action?: 'start' | 'progress' | 'complete' | 'watchlist';
      watchRatio?: number;
      deviceType?: 'web' | 'smart_tv' | 'mobile';
    };

    const viewer = db.viewers.find(v => v.id === body.userId);
    const movie = db.movies.find(m => m.id === body.movieId);
    if (!viewer || !movie) {
      res.status(404).json({ error: 'Пользователь или фильм не найден' });
      return;
    }

    const device =
      body.deviceType === 'smart_tv' || body.deviceType === 'mobile' ? body.deviceType : 'web';

    if (body.action === 'watchlist') {
      const exists = viewer.watchlist.includes(movie.id);
      viewer.watchlist = exists
        ? viewer.watchlist.filter(id => id !== movie.id)
        : [movie.id, ...viewer.watchlist];
      const event = appendTelemetryEvent(db, viewer.id, movie.id, 'watchlist', exists ? 0 : 1, device);
      saveDatabase(db);
      res.json({ user: viewer, event, inWatchlist: !exists });
      return;
    }

    const ratio = clamp(Number(body.watchRatio ?? 0.5), 0, 1);
    const prev = viewer.watchProgress[movie.id] ?? 0;
    viewer.watchProgress[movie.id] = Math.max(prev, ratio);
    const action = ratio >= 0.85 ? 'complete' : body.action === 'start' ? 'start' : 'progress';
    const event = appendTelemetryEvent(db, viewer.id, movie.id, action, ratio, device);
    saveDatabase(db);
    res.json({ user: viewer, event });
  });

  app.get('/api/v1/events/:userId', (req, res) => {
    const db = loadDatabase();
    const events = db.events.filter(e => e.userId === req.params.userId).slice(0, 30);
    res.json({ events });
  });

  app.get('/api/v1/offline-eval', (req, res) => {
    const db = loadDatabase();
    const k = clamp(Number(req.query.k ?? 5), 3, 10);
    const results = runLiveOfflineEvaluation(db.movies, k);
    res.json({ k, results });
  });

  let syncPromise: Promise<Movie[]> | null = null;

  // Kinopoisk Unofficial API server-side proxy routes
  app.get('/api/v1/kinopoisk/status', (_req, res) => {
    const db = loadDatabase();
    res.json({
      configured: isKinopoiskConfigured(),
      provider: 'kinopoiskapiunofficial.tech',
      syncing: Boolean(syncPromise),
      moviesCount: db.movies.length,
    });
  });

  app.get('/api/v1/kinopoisk/collections', async (req, res) => {
    try {
      const type = typeof req.query.type === 'string' ? req.query.type : 'TOP_POPULAR_MOVIES';
      const page = clamp(Number(req.query.page ?? 1), 1, 5);
      const items = await fetchKinopoiskCollection(type, page);
      res.json({ items });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Ошибка Kinopoisk API';
      if (msg === 'KINOPOISK_NOT_CONFIGURED') {
        res.status(503).json({ configured: false, error: 'KINOPOISK_API_KEY не настроен на сервере' });
        return;
      }
      res.status(502).json({ error: msg });
    }
  });

  app.get('/api/v1/kinopoisk/search', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (!q) {
        res.json({ items: [] });
        return;
      }
      const items = await searchKinopoiskFilms(q);
      res.json({ items });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Ошибка Kinopoisk API';
      if (msg === 'KINOPOISK_NOT_CONFIGURED') {
        res.status(503).json({ configured: false, error: 'KINOPOISK_API_KEY не настроен на сервере' });
        return;
      }
      res.status(502).json({ error: msg });
    }
  });

  app.get('/api/v1/kinopoisk/film/:kpId', async (req, res) => {
    const kpId = Number(req.params.kpId);
    if (!Number.isInteger(kpId) || kpId <= 0) {
      res.status(400).json({ error: 'Некорректный ID Кинопоиска' });
      return;
    }
    try {
      const film = await fetchKinopoiskFilmDetail(kpId);
      res.json({ film });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Ошибка Kinopoisk API';
      if (msg === 'KINOPOISK_NOT_CONFIGURED') {
        res.status(503).json({ configured: false, error: 'KINOPOISK_API_KEY не настроен на сервере' });
        return;
      }
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/v1/kinopoisk/import', async (req, res) => {
    const body = req.body as { kpId?: number };
    const kpId = Number(body.kpId);
    if (!Number.isInteger(kpId) || kpId <= 0) {
      res.status(400).json({ error: 'Укажите корректный числовой kpId' });
      return;
    }
    try {
      const db = loadDatabase();
      const existing = db.movies.find(m => m.kinopoiskId === kpId || m.id === `kp_${kpId}`);
      if (existing) {
        res.json({ movie: existing, alreadyExists: true });
        return;
      }
      const imported = await importKinopoiskFilmToMovie(kpId);
      db.movies.unshift(imported);
      saveDatabase(db);
      res.status(201).json({ movie: imported, alreadyExists: false });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Ошибка импорта из Kinopoisk API';
      if (msg === 'KINOPOISK_NOT_CONFIGURED') {
        res.status(503).json({ configured: false, error: 'KINOPOISK_API_KEY не настроен на сервере' });
        return;
      }
      res.status(502).json({ error: msg });
    }
  });

  const runCatalogSync = async (): Promise<Movie[]> => {
    if (syncPromise) return syncPromise;
    syncPromise = (async () => {
      const db = loadDatabase();
      const updatedMovies = await syncKinopoiskCatalogMovies(db.movies);
      db.movies = updatedMovies;
      saveDatabase(db);
      return updatedMovies;
    })().finally(() => {
      syncPromise = null;
    });
    return syncPromise;
  };

  app.post('/api/v1/kinopoisk/sync-all', async (_req, res) => {
    if (!isKinopoiskConfigured()) {
      res.status(503).json({ configured: false, error: 'KINOPOISK_API_KEY не настроен на сервере' });
      return;
    }
    try {
      const updated = await runCatalogSync();
      res.json({ movies: updated, total: updated.length });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Ошибка синхронизации с Kinopoisk API';
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/v1/kinopoisk/hydrate/:movieId', async (req, res) => {
    const db = loadDatabase();
    const movieId = String(req.params.movieId || '').trim();
    const idx = db.movies.findIndex(m => m.id === movieId);
    if (idx === -1) {
      res.status(404).json({ error: 'Фильм не найден в каталоге' });
      return;
    }
    const target = db.movies[idx];
    if (!target.kinopoiskId) {
      res.json({ movie: target, hydrated: false });
      return;
    }
    if (!isKinopoiskConfigured()) {
      res.json({ movie: target, hydrated: false });
      return;
    }
    try {
      const hydrated = await hydrateMovieFromKinopoisk(target);
      db.movies[idx] = hydrated;
      saveDatabase(db);
      res.json({ movie: hydrated, hydrated: true });
    } catch {
      res.json({ movie: target, hydrated: false });
    }
  });

  app.get('/api/v1/kinopoisk/trailer/:kpId/master.m3u8', async (req, res) => {
    const kpId = Number(req.params.kpId);
    if (!Number.isInteger(kpId) || kpId <= 0) {
      res.status(400).json({ error: 'Некорректный ID Кинопоиска' });
      return;
    }
    if (!isKinopoiskConfigured()) {
      res.status(503).json({ error: 'KINOPOISK_API_KEY не настроен на сервере' });
      return;
    }
    try {
      const masterUrl = await resolveKinopoiskHlsMasterUrl(kpId);
      if (!masterUrl || !isAllowedYandexStreamUrl(masterUrl)) {
        res.status(404).json({ error: 'Видеопоток трейлера не найден' });
        return;
      }
      const upstream = await fetch(masterUrl);
      if (!upstream.ok) {
        res.status(502).json({ error: 'Ошибка загрузки HLS-плейлиста' });
        return;
      }
      const text = await upstream.text();
      const rewritten = rewriteM3u8Playlist(text, upstream.url || masterUrl);
      res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=180');
      res.send(rewritten);
    } catch {
      res.status(502).json({ error: 'Не удалось загрузить поток трейлера' });
    }
  });

  app.get('/api/v1/kinopoisk/hls', async (req, res) => {
    const rawUrl = typeof req.query.u === 'string' ? req.query.u : '';
    if (!rawUrl || !isAllowedYandexStreamUrl(rawUrl)) {
      res.status(400).json({ error: 'Недопустимый URL медиапотока' });
      return;
    }
    try {
      const upstream = await fetch(rawUrl);
      if (!upstream.ok) {
        res.status(upstream.status).end();
        return;
      }
      const finalUrl = upstream.url || rawUrl;
      if (!isAllowedYandexStreamUrl(finalUrl)) {
        res.status(403).end();
        return;
      }
      const ct = upstream.headers.get('content-type') || '';
      if (ct.includes('mpegurl') || finalUrl.includes('.m3u8')) {
        const text = await upstream.text();
        const rewritten = rewriteM3u8Playlist(text, finalUrl);
        res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
        res.send(rewritten);
        return;
      }

      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', ct || 'video/mp2t');
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.send(buf);
    } catch {
      res.status(502).end();
    }
  });

  const execFileAsync = promisify(execFile);

  app.get('/api/v1/project-archive', async (_req, res) => {
    const tmpZipPath = path.join(os.tmpdir(), `kinorec-project-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.zip`);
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
