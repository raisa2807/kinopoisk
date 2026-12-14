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
  const data = await requestJson<{ users: ViewerProfile[] }>('/api/v1/users');
  return data.users;
}

export async function createViewer(payload: {
  name: string;
  ageLimit: number;
  preferredGenres: string[];
  subscriptionTier: 'basic' | 'premium' | 'family';
}): Promise<ViewerProfile> {
  const data = await requestJson<{ user: ViewerProfile }>('/api/v1/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.user;
}

export async function resetViewerProfile(userId: string): Promise<ViewerProfile> {
  const data = await requestJson<{ user: ViewerProfile }>(`/api/v1/users/${encodeURIComponent(userId)}/reset`, {
    method: 'POST',
  });
  return data.user;
}

export async function fetchMovies(genre?: string, query?: string): Promise<Movie[]> {
  const params = new URLSearchParams();
  if (genre && genre !== 'Все') params.set('genre', genre);
  if (query && query.trim()) params.set('q', query.trim());
  const qs = params.toString();
  const data = await requestJson<{ movies: Movie[] }>(`/api/v1/movies${qs ? `?${qs}` : ''}`);
  return data.movies;
}

export async function fetchSimilarMovies(movieId: string, limit = 4): Promise<RecommendedItem[]> {
  const data = await requestJson<{ similar: RecommendedItem[] }>(
    `/api/v1/movies/${encodeURIComponent(movieId)}/similar?limit=${limit}`
  );
  return data.similar;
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
  const data = await requestJson<{ user: ViewerProfile }>('/api/v1/ratings', {
    method: 'POST',
    body: JSON.stringify({ userId, movieId, rating }),
  });
  return data.user;
}

export async function submitWatchEvent(payload: {
  userId: string;
  movieId: string;
  action: 'start' | 'progress' | 'complete' | 'watchlist';
  watchRatio?: number;
  deviceType?: 'web' | 'smart_tv' | 'mobile';
}): Promise<ViewerProfile> {
  const data = await requestJson<{ user: ViewerProfile }>('/api/v1/watch-events', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.user;
}

export async function fetchUserEvents(userId: string): Promise<TelemetryEvent[]> {
  const data = await requestJson<{ events: TelemetryEvent[] }>(
    `/api/v1/events/${encodeURIComponent(userId)}`
  );
  return data.events;
}

export async function fetchOfflineEval(k = 5): Promise<{ k: number; results: OfflineEvalModelResult[] }> {
  return requestJson<{ k: number; results: OfflineEvalModelResult[] }>(
    `/api/v1/offline-eval?k=${k}`
  );
}

export async function fetchKinopoiskStatus(): Promise<{
  configured: boolean;
  provider: string;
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
  return requestJson<{ movie: Movie; alreadyExists: boolean }>('/api/v1/kinopoisk/import', {
    method: 'POST',
    body: JSON.stringify({ kpId }),
  });
}

export async function syncAllKinopoiskMovies(): Promise<{ movies: Movie[]; total: number }> {
  return requestJson<{ movies: Movie[]; total: number }>('/api/v1/kinopoisk/sync-all', {
    method: 'POST',
  });
}

export async function hydrateCatalogMovie(
  movieId: string
): Promise<{ movie: Movie; hydrated: boolean }> {
  return requestJson<{ movie: Movie; hydrated: boolean }>(
    `/api/v1/kinopoisk/hydrate/${encodeURIComponent(movieId)}`,
    { method: 'POST' }
  );
}

