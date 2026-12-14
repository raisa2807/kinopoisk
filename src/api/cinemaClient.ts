import { SEED_MOVIES, SEED_VIEWERS } from '../server/catalogSeed';
import {
  generateServerRecommendations,
  getSimilarMovies,
  runLiveOfflineEvaluation,
} from '../server/recsysEngine';
import type {
  KinopoiskFilmDetail,
  KinopoiskSearchItem,
  Movie,
  OfflineEvalModelResult,
  RecAlgorithmMode,
  RecommendationApiResponse,
  RecommendedItem,
  TelemetryEvent,
  ViewerProfile,
} from '../shared/types';

const CLIENT_STATE_KEY = 'kinorec_netlify_state_v1';

interface ViewerPatch {
  ratings?: Record<string, number>;
  watchProgress?: Record<string, number>;
  watchlist?: string[];
  preferredGenres?: string[];
  reset?: boolean;
}

interface PersistedClientState {
  customViewers: ViewerProfile[];
  viewerPatches: Record<string, ViewerPatch>;
  importedMovies: Movie[];
  eventsByUser: Record<string, TelemetryEvent[]>;
}

let cachedMovies: Movie[] = [];
let cachedViewers: ViewerProfile[] = [];

function loadClientState(): PersistedClientState {
  const empty: PersistedClientState = {
    customViewers: [],
    viewerPatches: {},
    importedMovies: [],
    eventsByUser: {},
  };
  try {
    const raw = localStorage.getItem(CLIENT_STATE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<PersistedClientState>;
    return {
      customViewers: Array.isArray(parsed.customViewers) ? parsed.customViewers : [],
      viewerPatches: parsed.viewerPatches && typeof parsed.viewerPatches === 'object' ? parsed.viewerPatches : {},
      importedMovies: Array.isArray(parsed.importedMovies) ? parsed.importedMovies : [],
      eventsByUser: parsed.eventsByUser && typeof parsed.eventsByUser === 'object' ? parsed.eventsByUser : {},
    };
  } catch {
    return empty;
  }
}

function saveClientState(state: PersistedClientState): void {
  try {
    localStorage.setItem(CLIENT_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function applyPatchToViewer(viewer: ViewerProfile, patch?: ViewerPatch): ViewerProfile {
  if (!patch) return viewer;
  if (patch.reset) {
    return {
      ...viewer,
      ratings: { ...(patch.ratings ?? {}) },
      watchProgress: { ...(patch.watchProgress ?? {}) },
      watchlist: [...(patch.watchlist ?? [])],
      preferredGenres: [...(patch.preferredGenres ?? [])],
    };
  }
  return {
    ...viewer,
    ratings: patch.ratings ? { ...patch.ratings } : { ...viewer.ratings },
    watchProgress: patch.watchProgress ? { ...patch.watchProgress } : { ...viewer.watchProgress },
    watchlist: patch.watchlist ? [...patch.watchlist] : [...viewer.watchlist],
    preferredGenres: patch.preferredGenres ? [...patch.preferredGenres] : [...viewer.preferredGenres],
  };
}

function mergeViewersWithClientState(serverUsers: ViewerProfile[]): ViewerProfile[] {
  const state = loadClientState();
  const byId = new Map<string, ViewerProfile>();

  for (const v of serverUsers) {
    byId.set(v.id, applyPatchToViewer(v, state.viewerPatches[v.id]));
  }
  for (const cv of state.customViewers) {
    const base = byId.get(cv.id) ?? cv;
    byId.set(cv.id, applyPatchToViewer(base, state.viewerPatches[cv.id]));
  }

  const merged = Array.from(byId.values());
  cachedViewers = merged;
  return merged;
}

function mergeMoviesWithClientState(serverMovies: Movie[]): Movie[] {
  const state = loadClientState();
  const byId = new Map<string, Movie>();

  for (const m of state.importedMovies) {
    byId.set(m.id, m);
  }
  for (const m of serverMovies) {
    if (!byId.has(m.id)) {
      byId.set(m.id, m);
    } else if (m.trailerUrl || m.posterUrl) {
      byId.set(m.id, m);
    }
  }

  const merged = Array.from(byId.values());
  cachedMovies = merged;
  return merged;
}

function recordLocalEvent(
  userId: string,
  movieId: string,
  action: TelemetryEvent['action'],
  value: number,
  deviceType: TelemetryEvent['deviceType'] = 'web'
): TelemetryEvent {
  const movie = cachedMovies.find(m => m.id === movieId);
  const evt: TelemetryEvent = {
    id: `evt_local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    userId,
    movieId,
    movieTitle: movie?.title ?? movieId,
    action,
    value,
    deviceType,
    timestamp: new Date().toISOString(),
  };
  const state = loadClientState();
  const prev = state.eventsByUser[userId] ?? [];
  state.eventsByUser[userId] = [evt, ...prev].slice(0, 30);
  saveClientState(state);
  return evt;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!res.ok) {
    let msg = `Ошибка сервера (${res.status})`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) msg = data.error;
    } catch {
      // Ignore parse error
    }
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

export async function fetchUsers(): Promise<ViewerProfile[]> {
  try {
    const data = await requestJson<{ users: ViewerProfile[] }>('/api/v1/users');
    return mergeViewersWithClientState(data.users);
  } catch {
    return mergeViewersWithClientState(SEED_VIEWERS.map(v => ({ ...v })));
  }
}

export async function createViewer(payload: {
  name: string;
  ageLimit: number;
  preferredGenres: string[];
  subscriptionTier: 'basic' | 'premium' | 'family';
}): Promise<ViewerProfile> {
  let created: ViewerProfile;
  try {
    const data = await requestJson<{ user: ViewerProfile }>('/api/v1/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    created = data.user;
  } catch {
    const cleanName = payload.name.trim() || 'Новый зритель';
    created = {
      id: `u_${Date.now().toString(36)}`,
      name: cleanName,
      description:
        payload.preferredGenres.length > 0
          ? `Стартовые жанры: ${payload.preferredGenres.join(', ')}`
          : 'Новый профиль (холодный старт)',
      ageLimit: payload.ageLimit,
      subscriptionTier: payload.subscriptionTier,
      preferredGenres: [...payload.preferredGenres],
      ratings: {},
      watchProgress: {},
      watchlist: [],
      createdAt: new Date().toISOString(),
    };
  }

  const state = loadClientState();
  state.customViewers = [...state.customViewers.filter(v => v.id !== created.id), created];
  saveClientState(state);
  cachedViewers = [...cachedViewers.filter(v => v.id !== created.id), created];
  return created;
}

export async function resetViewerProfile(userId: string): Promise<ViewerProfile> {
  let serverUser: ViewerProfile | null = null;
  try {
    const data = await requestJson<{ user: ViewerProfile }>(
      `/api/v1/users/${encodeURIComponent(userId)}/reset`,
      { method: 'POST' }
    );
    serverUser = data.user;
  } catch {
    // Handle stateless serverless / local fallback cleanly
  }

  const state = loadClientState();
  state.viewerPatches[userId] = {
    ratings: {},
    watchProgress: {},
    watchlist: [],
    preferredGenres: [],
    reset: true,
  };
  delete state.eventsByUser[userId];
  saveClientState(state);

  const base =
    serverUser ??
    cachedViewers.find(v => v.id === userId) ??
    SEED_VIEWERS.find(v => v.id === userId) ?? {
      id: userId,
      name: 'Зритель',
      description: 'Сброшенный профиль',
      ageLimit: 18,
      subscriptionTier: 'basic' as const,
      preferredGenres: [],
      ratings: {},
      watchProgress: {},
      watchlist: [],
      createdAt: new Date().toISOString(),
    };

  const resetUser: ViewerProfile = {
    ...base,
    ratings: {},
    watchProgress: {},
    watchlist: [],
    preferredGenres: [],
  };
  cachedViewers = cachedViewers.map(v => (v.id === userId ? resetUser : v));
  return resetUser;
}

export async function fetchMovies(genre?: string, query?: string): Promise<Movie[]> {
  let baseMovies: Movie[];
  try {
    const data = await requestJson<{ movies: Movie[] }>('/api/v1/movies');
    baseMovies = data.movies;
  } catch {
    baseMovies = SEED_MOVIES.map(m => ({ ...m }));
  }

  let items = mergeMoviesWithClientState(baseMovies);
  if (genre && genre !== 'Все') {
    items = items.filter(m => m.genres.includes(genre));
  }
  const q = query?.trim().toLowerCase();
  if (q) {
    items = items.filter(
      m =>
        m.title.toLowerCase().includes(q) ||
        m.originalTitle.toLowerCase().includes(q) ||
        m.director.toLowerCase().includes(q) ||
        m.tags.some(t => t.toLowerCase().includes(q))
    );
  }
  return items;
}

export async function fetchSimilarMovies(movieId: string, limit = 4): Promise<RecommendedItem[]> {
  try {
    const data = await requestJson<{ similar: RecommendedItem[] }>(
      `/api/v1/movies/${encodeURIComponent(movieId)}/similar?limit=${limit}`
    );
    return data.similar;
  } catch {
    const pool = cachedMovies.length > 0 ? cachedMovies : SEED_MOVIES;
    return getSimilarMovies(movieId, pool, limit);
  }
}

export async function fetchRecommendations(
  userId: string,
  options: {
    mode?: RecAlgorithmMode;
    alpha?: number;
    beta?: number;
    gamma?: number;
    k?: number;
    excludeSeen?: boolean;
  } = {}
): Promise<RecommendationApiResponse> {
  const viewer = cachedViewers.find(v => v.id === userId);
  const moviesPool = cachedMovies.length > 0 ? cachedMovies : SEED_MOVIES;

  if (viewer) {
    try {
      return await requestJson<RecommendationApiResponse>('/api/v1/recommendations', {
        method: 'POST',
        body: JSON.stringify({
          viewer,
          viewers: cachedViewers,
          movies: moviesPool,
          mode: options.mode ?? 'hybrid',
          alpha: options.alpha ?? 0.55,
          beta: options.beta ?? 0.30,
          gamma: options.gamma ?? 0.15,
          k: options.k ?? 8,
          excludeSeen: options.excludeSeen ?? true,
        }),
      });
    } catch {
      return generateServerRecommendations(viewer, cachedViewers, moviesPool, {
        mode: options.mode ?? 'hybrid',
        alphaCF: options.alpha ?? 0.55,
        betaContent: options.beta ?? 0.30,
        gammaNovelty: options.gamma ?? 0.15,
        topK: options.k ?? 8,
        excludeSeen: options.excludeSeen ?? true,
      });
    }
  }

  const params = new URLSearchParams();
  if (options.mode) params.set('mode', options.mode);
  if (options.alpha !== undefined) params.set('alpha', String(options.alpha));
  if (options.beta !== undefined) params.set('beta', String(options.beta));
  if (options.gamma !== undefined) params.set('gamma', String(options.gamma));
  if (options.k !== undefined) params.set('k', String(options.k));
  if (options.excludeSeen !== undefined) params.set('excludeSeen', String(options.excludeSeen));
  return requestJson<RecommendationApiResponse>(
    `/api/v1/recommendations/${encodeURIComponent(userId)}?${params.toString()}`
  );
}

export async function submitMovieRating(
  userId: string,
  movieId: string,
  rating: number | null
): Promise<ViewerProfile> {
  const state = loadClientState();
  const currentViewer =
    cachedViewers.find(v => v.id === userId) ??
    state.customViewers.find(v => v.id === userId) ??
    SEED_VIEWERS.find(v => v.id === userId);

  if (!currentViewer) {
    const data = await requestJson<{ user: ViewerProfile }>('/api/v1/ratings', {
      method: 'POST',
      body: JSON.stringify({ userId, movieId, rating }),
    });
    return data.user;
  }

  const nextRatings = { ...currentViewer.ratings };
  if (rating === null || rating === 0) {
    delete nextRatings[movieId];
  } else {
    nextRatings[movieId] = rating;
    recordLocalEvent(userId, movieId, 'rate', rating, 'web');
  }

  const updatedViewer: ViewerProfile = {
    ...currentViewer,
    ratings: nextRatings,
  };

  state.viewerPatches[userId] = {
    ...state.viewerPatches[userId],
    ratings: nextRatings,
    watchProgress: updatedViewer.watchProgress,
    watchlist: updatedViewer.watchlist,
    preferredGenres: updatedViewer.preferredGenres,
  };
  saveClientState(state);
  cachedViewers = cachedViewers.map(v => (v.id === userId ? updatedViewer : v));

  void requestJson<{ user: ViewerProfile }>('/api/v1/ratings', {
    method: 'POST',
    body: JSON.stringify({ userId, movieId, rating }),
  }).catch(() => {
    // Persisted locally for stateless serverless deployments
  });

  return updatedViewer;
}

export async function submitWatchEvent(payload: {
  userId: string;
  movieId: string;
  action: 'start' | 'progress' | 'complete' | 'watchlist';
  watchRatio?: number;
  deviceType?: 'web' | 'smart_tv' | 'mobile';
}): Promise<ViewerProfile> {
  const state = loadClientState();
  const currentViewer =
    cachedViewers.find(v => v.id === payload.userId) ??
    state.customViewers.find(v => v.id === payload.userId) ??
    SEED_VIEWERS.find(v => v.id === payload.userId);

  if (!currentViewer) {
    const data = await requestJson<{ user: ViewerProfile }>('/api/v1/watch-events', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data.user;
  }

  let updatedViewer: ViewerProfile;
  const device = payload.deviceType ?? 'web';

  if (payload.action === 'watchlist') {
    const exists = currentViewer.watchlist.includes(payload.movieId);
    const nextWatchlist = exists
      ? currentViewer.watchlist.filter(id => id !== payload.movieId)
      : [payload.movieId, ...currentViewer.watchlist];
    updatedViewer = {
      ...currentViewer,
      watchlist: nextWatchlist,
    };
    recordLocalEvent(payload.userId, payload.movieId, 'watchlist', exists ? 0 : 1, device);
  } else {
    const ratio = Math.max(0, Math.min(1, Number(payload.watchRatio ?? 0.5)));
    const prev = currentViewer.watchProgress[payload.movieId] ?? 0;
    const nextProgress = {
      ...currentViewer.watchProgress,
      [payload.movieId]: Math.max(prev, ratio),
    };
    updatedViewer = {
      ...currentViewer,
      watchProgress: nextProgress,
    };
    const action = ratio >= 0.85 ? 'complete' : payload.action === 'start' ? 'start' : 'progress';
    recordLocalEvent(payload.userId, payload.movieId, action, ratio, device);
  }

  state.viewerPatches[payload.userId] = {
    ...state.viewerPatches[payload.userId],
    ratings: updatedViewer.ratings,
    watchProgress: updatedViewer.watchProgress,
    watchlist: updatedViewer.watchlist,
    preferredGenres: updatedViewer.preferredGenres,
  };
  saveClientState(state);
  cachedViewers = cachedViewers.map(v => (v.id === payload.userId ? updatedViewer : v));

  void requestJson<{ user: ViewerProfile }>('/api/v1/watch-events', {
    method: 'POST',
    body: JSON.stringify(payload),
  }).catch(() => {
    // Persisted locally for stateless serverless deployments
  });

  return updatedViewer;
}

export async function fetchUserEvents(userId: string): Promise<TelemetryEvent[]> {
  const localEvents = loadClientState().eventsByUser[userId] ?? [];
  try {
    const data = await requestJson<{ events: TelemetryEvent[] }>(
      `/api/v1/events/${encodeURIComponent(userId)}`
    );
    const merged = [...localEvents];
    const seenIds = new Set(merged.map(e => e.id));
    for (const evt of data.events) {
      if (!seenIds.has(evt.id)) {
        seenIds.add(evt.id);
        merged.push(evt);
      }
    }
    return merged
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 30);
  } catch {
    return localEvents;
  }
}

export async function fetchOfflineEval(k = 5): Promise<{ k: number; results: OfflineEvalModelResult[] }> {
  try {
    return await requestJson<{ k: number; results: OfflineEvalModelResult[] }>(
      `/api/v1/offline-eval?k=${k}`
    );
  } catch {
    const pool = cachedMovies.length > 0 ? cachedMovies : SEED_MOVIES;
    return { k, results: runLiveOfflineEvaluation(pool, k) };
  }
}

export async function fetchKinopoiskStatus(): Promise<{
  configured: boolean;
  provider: string;
  runtime?: 'node' | 'netlify';
  syncing?: boolean;
  moviesCount?: number;
}> {
  return requestJson('/api/v1/kinopoisk/status');
}

export async function fetchKinopoiskCollections(
  type = 'TOP_POPULAR_MOVIES',
  page = 1
): Promise<KinopoiskSearchItem[]> {
  const data = await requestJson<{ items: KinopoiskSearchItem[] }>(
    `/api/v1/kinopoisk/collections?type=${encodeURIComponent(type)}&page=${page}`
  );
  return data.items;
}

export async function searchKinopoisk(query: string): Promise<KinopoiskSearchItem[]> {
  const data = await requestJson<{ items: KinopoiskSearchItem[] }>(
    `/api/v1/kinopoisk/search?q=${encodeURIComponent(query)}`
  );
  return data.items;
}

export async function fetchKinopoiskFilm(kpId: number): Promise<KinopoiskFilmDetail> {
  const data = await requestJson<{ film: KinopoiskFilmDetail }>(
    `/api/v1/kinopoisk/film/${kpId}`
  );
  return data.film;
}

export async function importKinopoiskFilm(
  kpId: number
): Promise<{ movie: Movie; alreadyExists: boolean }> {
  const result = await requestJson<{ movie: Movie; alreadyExists: boolean }>(
    '/api/v1/kinopoisk/import',
    {
      method: 'POST',
      body: JSON.stringify({ kpId }),
    }
  );
  const state = loadClientState();
  state.importedMovies = [
    result.movie,
    ...state.importedMovies.filter(m => m.id !== result.movie.id),
  ];
  saveClientState(state);
  cachedMovies = [result.movie, ...cachedMovies.filter(m => m.id !== result.movie.id)];
  return result;
}

export async function syncAllKinopoiskMovies(): Promise<{ movies: Movie[]; total: number }> {
  const res = await requestJson<{ movies: Movie[]; total: number }>('/api/v1/kinopoisk/sync-all', {
    method: 'POST',
  });
  return {
    movies: mergeMoviesWithClientState(res.movies),
    total: res.total,
  };
}

export async function hydrateCatalogMovie(
  movieId: string
): Promise<{ movie: Movie; hydrated: boolean }> {
  const res = await requestJson<{ movie: Movie; hydrated: boolean }>(
    `/api/v1/kinopoisk/hydrate/${encodeURIComponent(movieId)}`,
    { method: 'POST' }
  );
  if (res.hydrated) {
    cachedMovies = cachedMovies.map(m => (m.id === res.movie.id ? res.movie : m));
  }
  return res;
}
