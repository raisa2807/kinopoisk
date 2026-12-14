import express from 'express';
import type { Movie, RecAlgorithmMode, ViewerProfile } from '../shared/types.ts';
import {
  fetchKinopoiskCollection,
  fetchKinopoiskFilmDetail,
  filterMasterPlaylistMaxBandwidth,
  hydrateMovieFromKinopoisk,
  importKinopoiskFilmToMovie,
  isAllowedYandexStreamUrl,
  isKinopoiskConfigured,
  resolveKinopoiskHlsMasterUrl,
  rewriteM3u8Playlist,
  searchKinopoiskFilms,
  syncKinopoiskCatalogMovies,
} from './kinopoiskClient.ts';
import {
  generateServerRecommendations,
  getSimilarMovies,
  runLiveOfflineEvaluation,
} from './recsysEngine.ts';
import { appendTelemetryEvent, loadDatabase, saveDatabase } from './store.ts';

function clamp(val: number, min: number, max: number): number {
  if (Number.isNaN(val)) return min;
  return Math.max(min, Math.min(max, val));
}

let syncPromise: Promise<Movie[]> | null = null;

export function runCatalogSync(): Promise<Movie[]> {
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
}

export function createApiApp(options: { runtime?: 'node' | 'netlify' } = {}) {
  const runtime = options.runtime ?? 'node';
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Normalize Netlify Functions redirect prefix so routes always match /api/v1/*
  app.use((req, _res, next) => {
    if (req.url.startsWith('/.netlify/functions/api')) {
      req.url = '/api' + req.url.slice('/.netlify/functions/api'.length);
    }
    next();
  });

  app.get('/api/v1/health', (_req, res) => {
    const db = loadDatabase();
    res.json({
      status: 'ok',
      runtime,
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

  // Stateless-friendly recommendation endpoint for serverless runtimes (Netlify Functions)
  app.post('/api/v1/recommendations', (req, res) => {
    const db = loadDatabase();
    const body = req.body as {
      viewer?: ViewerProfile;
      viewers?: ViewerProfile[];
      movies?: Movie[];
      mode?: string;
      alpha?: number;
      beta?: number;
      gamma?: number;
      k?: number;
      excludeSeen?: boolean;
    };

    const viewer = body.viewer;
    if (!viewer || typeof viewer.id !== 'string') {
      res.status(400).json({ error: 'Не передан профиль зрителя' });
      return;
    }

    const allowedModes: RecAlgorithmMode[] = ['hybrid', 'cf_item', 'svd', 'content'];
    const mode: RecAlgorithmMode = allowedModes.includes(body.mode as RecAlgorithmMode)
      ? (body.mode as RecAlgorithmMode)
      : 'hybrid';

    const moviesList = Array.isArray(body.movies) && body.movies.length > 0 ? body.movies : db.movies;
    const viewersList =
      Array.isArray(body.viewers) && body.viewers.length > 0 ? body.viewers : db.viewers;

    const result = generateServerRecommendations(viewer, viewersList, moviesList, {
      mode,
      alphaCF: clamp(Number(body.alpha ?? 0.55), 0, 1),
      betaContent: clamp(Number(body.beta ?? 0.30), 0, 1),
      gammaNovelty: clamp(Number(body.gamma ?? 0.15), 0, 1),
      topK: clamp(Number(body.k ?? 8), 1, 16),
      excludeSeen: body.excludeSeen !== false,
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

  // Kinopoisk Unofficial API server-side proxy routes
  app.get('/api/v1/kinopoisk/status', (_req, res) => {
    const db = loadDatabase();
    res.json({
      configured: isKinopoiskConfigured(),
      provider: 'kinopoiskapiunofficial.tech',
      runtime,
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
      const upstream = await fetch(masterUrl, { signal: AbortSignal.timeout(5000) });
      if (!upstream.ok) {
        res.status(502).json({ error: `Ошибка загрузки HLS-плейлиста (${upstream.status})` });
        return;
      }
      const rawText = await upstream.text();
      const cappedText =
        runtime === 'netlify' ? filterMasterPlaylistMaxBandwidth(rawText, 3_200_000) : rawText;
      const rewritten = rewriteM3u8Playlist(cappedText, upstream.url || masterUrl);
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

  return app;
}
