import type { KinopoiskFilmDetail, KinopoiskSearchItem, KinopoiskVideoItem, Movie } from '../shared/types.ts';

const KP_BASE_URL = 'https://kinopoiskapiunofficial.tech';

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();
const CACHE_TTL_MS = 15 * 60 * 1000;

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCached<T>(key: string, data: T): void {
  cache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

export function isKinopoiskConfigured(): boolean {
  const key = process.env.KINOPOISK_API_KEY?.trim();
  return Boolean(key && key !== 'MY_KINOPOISK_API_KEY');
}

function sanitizeHttpUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function toSafeTrailerEmbedUrl(rawUrl: string, kpId?: number): string | null {
  const safe = sanitizeHttpUrl(rawUrl);
  if (!safe) return null;
  try {
    const u = new URL(safe);
    const host = u.hostname.toLowerCase();

    if (host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com') {
      const v = u.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) {
        return `https://www.youtube.com/embed/${v}?rel=0`;
      }
      if (u.pathname.startsWith('/embed/')) {
        const id = u.pathname.split('/')[2];
        if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
          return `https://www.youtube.com/embed/${id}?rel=0`;
        }
      }
    }

    if (host === 'youtu.be') {
      const id = u.pathname.replace(/^\//, '').split('/')[0];
      if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
        return `https://www.youtube.com/embed/${id}?rel=0`;
      }
    }

    if (host === 'widgets.kinopoisk.ru' && u.protocol === 'https:' && kpId) {
      return `/api/v1/kinopoisk/trailer/${kpId}/master.m3u8`;
    }

    return null;
  } catch {
    return null;
  }
}

async function kpFetch<T>(apiPath: string): Promise<T> {
  const apiKey = process.env.KINOPOISK_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_KINOPOISK_API_KEY') {
    throw new Error('KINOPOISK_NOT_CONFIGURED');
  }

  const cached = getCached<T>(apiPath);
  if (cached) return cached;

  const targetUrl = new URL(apiPath, KP_BASE_URL);
  const res = await fetch(targetUrl.toString(), {
    headers: {
      'X-API-KEY': apiKey,
      Accept: 'application/json',
    },
  });

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new Error('Неверный ключ KINOPOISK_API_KEY или превышена квота');
    }
    if (res.status === 402) {
      throw new Error('Исчерпан дневной лимит запросов Kinopoisk API');
    }
    if (res.status === 404) {
      throw new Error('Фильм не найден в базе Кинопоиска');
    }
    throw new Error(`Ошибка Kinopoisk API (${res.status})`);
  }

  const data = (await res.json()) as T;
  setCached(apiPath, data);
  return data;
}

interface RawKpFilmItem {
  kinopoiskId?: number;
  filmId?: number;
  nameRu?: string | null;
  nameEn?: string | null;
  nameOriginal?: string | null;
  year?: number | string | null;
  rating?: number | string | null;
  ratingKinopoisk?: number | null;
  ratingImdb?: number | null;
  posterUrl?: string | null;
  posterUrlPreview?: string | null;
  genres?: Array<{ genre?: string }>;
  countries?: Array<{ country?: string }>;
  description?: string | null;
  shortDescription?: string | null;
  filmLength?: number | null;
  slogan?: string | null;
  ratingAgeLimits?: string | null;
}

function normalizeSearchItem(raw: RawKpFilmItem): KinopoiskSearchItem | null {
  const id = Number(raw.kinopoiskId ?? raw.filmId);
  if (!Number.isInteger(id) || id <= 0) return null;

  const title = (raw.nameRu || raw.nameOriginal || raw.nameEn || `Фильм #${id}`).trim();
  const originalTitle = (raw.nameOriginal || raw.nameEn || title).trim();
  const parsedYear = raw.year ? Number(raw.year) : null;
  const kpRating =
    typeof raw.ratingKinopoisk === 'number'
      ? raw.ratingKinopoisk
      : raw.rating && !String(raw.rating).includes('%')
      ? Number(raw.rating)
      : null;

  return {
    kinopoiskId: id,
    title,
    originalTitle,
    year: parsedYear && !Number.isNaN(parsedYear) ? parsedYear : null,
    ratingKinopoisk: kpRating && !Number.isNaN(kpRating) ? kpRating : null,
    ratingImdb: typeof raw.ratingImdb === 'number' ? raw.ratingImdb : null,
    posterUrl: sanitizeHttpUrl(raw.posterUrlPreview || raw.posterUrl),
    genres: (raw.genres ?? [])
      .map(g => g.genre?.trim())
      .filter((g): g is string => Boolean(g))
      .map(g => g.charAt(0).toUpperCase() + g.slice(1)),
    countries: (raw.countries ?? [])
      .map(c => c.country?.trim())
      .filter((c): c is string => Boolean(c)),
    description: (raw.shortDescription || raw.description || '').trim(),
  };
}

export async function searchKinopoiskFilms(keyword: string): Promise<KinopoiskSearchItem[]> {
  const clean = keyword.trim().slice(0, 80);
  if (!clean) return [];
  const data = await kpFetch<{ films?: RawKpFilmItem[] }>(
    `/api/v2.1/films/search-by-keyword?keyword=${encodeURIComponent(clean)}&page=1`
  );
  return (data.films ?? [])
    .map(normalizeSearchItem)
    .filter((x): x is KinopoiskSearchItem => Boolean(x))
    .slice(0, 12);
}

const ALLOWED_COLLECTIONS = new Set([
  'TOP_POPULAR_MOVIES',
  'TOP_250_MOVIES',
  'POPULAR_SERIES',
  'VAMPIRE_THEME',
  'COMICS_THEME',
]);

export async function fetchKinopoiskCollection(
  collectionType = 'TOP_POPULAR_MOVIES',
  page = 1
): Promise<KinopoiskSearchItem[]> {
  const safeType = ALLOWED_COLLECTIONS.has(collectionType) ? collectionType : 'TOP_POPULAR_MOVIES';
  const safePage = Math.max(1, Math.min(5, Math.floor(page)));
  const data = await kpFetch<{ items?: RawKpFilmItem[] }>(
    `/api/v2.2/films/collections?type=${safeType}&page=${safePage}`
  );
  return (data.items ?? [])
    .map(normalizeSearchItem)
    .filter((x): x is KinopoiskSearchItem => Boolean(x))
    .slice(0, 12);
}

function scoreVideoPriority(v: KinopoiskVideoItem): number {
  let score = v.embedUrl ? 100 : 0;
  const n = v.name.toLowerCase();
  if (v.site === 'KINOPOISK_WIDGET') score += 20;
  if (n.includes('трейлер')) score += 15;
  if (n.includes('дубл') || n.includes('русск')) score += 10;
  if (n.includes('съёмк') || n.includes('сьемк')) score -= 8;
  return score;
}

export async function fetchKinopoiskVideos(kpId: number): Promise<KinopoiskVideoItem[]> {
  const data = await kpFetch<{ items?: Array<{ url?: string; name?: string; site?: string }> }>(
    `/api/v2.2/films/${kpId}/videos`
  );
  const items: KinopoiskVideoItem[] = [];
  for (const raw of data.items ?? []) {
    const safeUrl = sanitizeHttpUrl(raw.url);
    if (!safeUrl) continue;
    items.push({
      url: safeUrl,
      name: (raw.name || 'Трейлер').trim(),
      site: (raw.site || 'UNKNOWN').trim(),
      embedUrl: toSafeTrailerEmbedUrl(safeUrl, kpId),
    });
  }
  items.sort((a, b) => scoreVideoPriority(b) - scoreVideoPriority(a));
  return items;
}

export async function fetchKinopoiskFilmDetail(kpId: number): Promise<KinopoiskFilmDetail> {
  const [film, videos, staff] = await Promise.all([
    kpFetch<RawKpFilmItem>(`/api/v2.2/films/${kpId}`),
    fetchKinopoiskVideos(kpId).catch(() => [] as KinopoiskVideoItem[]),
    kpFetch<Array<{ nameRu?: string; nameEn?: string; professionKey?: string }>>(
      `/api/v1/staff?filmId=${kpId}`
    ).catch(() => []),
  ]);

  const base = normalizeSearchItem(film);
  if (!base) {
    throw new Error('Не удалось обработать данные фильма Кинопоиска');
  }

  let ageRating = 16;
  if (film.ratingAgeLimits) {
    const num = Number(film.ratingAgeLimits.replace(/\D/g, ''));
    if ([0, 6, 12, 16, 18].includes(num)) ageRating = num;
  }

  // Attach director/cast context into description if short
  const directors = staff
    .filter(s => s.professionKey === 'DIRECTOR')
    .map(s => s.nameRu || s.nameEn)
    .filter(Boolean);

  return {
    ...base,
    filmLength: film.filmLength ?? null,
    slogan: film.slogan ?? null,
    ageRating,
    videos,
    description:
      base.description ||
      (directors.length > 0 ? `Режиссёр: ${directors[0]}.` : 'Фильм из каталога Кинопоиска.'),
  };
}

// Automatically project Kinopoisk genres & ratings into our 6D RecSys Latent Space
function inferLatentFromGenres(genres: string[], popularity: number): [number, number, number, number, number, number] {
  const lower = genres.map(g => g.toLowerCase());
  const has = (kw: string[]) => lower.some(g => kw.some(k => g.includes(k)));

  const sciFi = has(['фантаст', 'фэнтези', 'кибер']) ? 0.88 : 0.18;
  const noir = has(['триллер', 'детектив', 'криминал', 'ужасы']) ? 0.88 : 0.22;
  const drama = has(['драма', 'биография', 'мелодрама', 'музыка']) ? 0.86 : 0.30;
  const action = has(['боевик', 'приключен', 'вестерн', 'спорт']) ? 0.88 : 0.20;
  const mainstream = Math.max(0.25, Math.min(0.95, popularity));
  const arthouse = drama > 0.7 && action < 0.4 ? 0.82 : 0.38;

  return [sciFi, noir, drama, action, mainstream, arthouse];
}

export async function importKinopoiskFilmToMovie(kpId: number): Promise<Movie> {
  const [detail, staff] = await Promise.all([
    fetchKinopoiskFilmDetail(kpId),
    kpFetch<Array<{ nameRu?: string; nameEn?: string; professionKey?: string }>>(
      `/api/v1/staff?filmId=${kpId}`
    ).catch(() => []),
  ]);

  const director =
    staff.find(s => s.professionKey === 'DIRECTOR')?.nameRu ||
    staff.find(s => s.professionKey === 'DIRECTOR')?.nameEn ||
    'Кинопоиск';

  const cast = staff
    .filter(s => s.professionKey === 'ACTOR')
    .slice(0, 3)
    .map(s => s.nameRu || s.nameEn || '')
    .filter(Boolean);

  const primaryRating = detail.ratingImdb ?? detail.ratingKinopoisk ?? 7.5;
  const popularity = Math.max(0.4, Math.min(0.98, primaryRating / 10));
  const year = detail.year ?? 2024;
  const freshness = Math.max(0.25, Math.min(0.99, 1 - (2026 - year) * 0.06));
  const genres = detail.genres.length > 0 ? detail.genres.slice(0, 3) : ['Драма'];
  const bestVideo = detail.videos.find(v => v.embedUrl) ?? detail.videos[0];

  const validAge: 0 | 6 | 12 | 16 | 18 =
    detail.ageRating === 0 ||
    detail.ageRating === 6 ||
    detail.ageRating === 12 ||
    detail.ageRating === 16 ||
    detail.ageRating === 18
      ? detail.ageRating
      : 16;

  return {
    id: `kp_${detail.kinopoiskId}`,
    kinopoiskId: detail.kinopoiskId,
    title: detail.title,
    originalTitle: detail.originalTitle,
    year,
    durationMin: detail.filmLength ?? 118,
    director,
    cast: cast.length > 0 ? cast : ['Актёрский состав Кинопоиска'],
    country: detail.countries.slice(0, 2).join(' / ') || 'Международный',
    ageRating: validAge,
    genres,
    tags: [...genres.map(g => g.toLowerCase()), 'кинопоиск', ...(bestVideo ? ['трейлер'] : [])].slice(0, 5),
    popularity,
    freshness,
    imdbRating: Number(primaryRating.toFixed(1)),
    synopsis: detail.description || detail.slogan || 'Фильм импортирован через Kinopoisk API.',
    posterUrl: detail.posterUrl ?? undefined,
    trailerUrl: bestVideo?.embedUrl ?? undefined,
    trailerSite: bestVideo?.embedUrl ? bestVideo.site : undefined,
    artStyle: {
      bgGradient: 'from-zinc-900 via-slate-900 to-black',
      accentColor: '#F2B705',
      motif: 'frame',
    },
    latentFactors: inferLatentFromGenres(genres, popularity),
  };
}

export async function hydrateMovieFromKinopoisk(movie: Movie): Promise<Movie> {
  if (!movie.kinopoiskId) return movie;
  const kpMovie = await importKinopoiskFilmToMovie(movie.kinopoiskId);
  return {
    ...movie,
    title: kpMovie.title || movie.title,
    originalTitle: kpMovie.originalTitle || movie.originalTitle,
    year: kpMovie.year || movie.year,
    durationMin: kpMovie.durationMin || movie.durationMin,
    director: kpMovie.director !== 'Кинопоиск' ? kpMovie.director : movie.director,
    cast: kpMovie.cast[0] !== 'Актёрский состав Кинопоиска' ? kpMovie.cast : movie.cast,
    country: kpMovie.country !== 'Международный' ? kpMovie.country : movie.country,
    genres: kpMovie.genres.length > 0 ? kpMovie.genres : movie.genres,
    imdbRating: kpMovie.imdbRating || movie.imdbRating,
    synopsis: kpMovie.synopsis || movie.synopsis,
    posterUrl: kpMovie.posterUrl ?? movie.posterUrl,
    trailerUrl: kpMovie.trailerUrl ?? movie.trailerUrl,
    trailerSite: kpMovie.trailerSite ?? movie.trailerSite,
  };
}

export async function syncKinopoiskCatalogMovies(existingMovies: Movie[]): Promise<Movie[]> {
  const updated = [...existingMovies];
  const byKpId = new Map<number, number>();
  updated.forEach((m, idx) => {
    if (m.kinopoiskId) byKpId.set(m.kinopoiskId, idx);
  });

  // 1. Hydrate base seed movies with real Kinopoisk posters & trailers (throttled in batches)
  for (let i = 0; i < updated.length; i += 4) {
    const chunk = updated.slice(i, i + 4);
    const hydrated = await Promise.all(
      chunk.map(async m => {
        if (!m.kinopoiskId) return m;
        if (m.trailerUrl && m.posterUrl?.startsWith('https://')) return m;
        try {
          return await hydrateMovieFromKinopoisk(m);
        } catch {
          return m;
        }
      })
    );
    hydrated.forEach((hm, offset) => {
      updated[i + offset] = hm;
    });
  }

  // 2. Pull TOP_POPULAR_MOVIES & TOP_250_MOVIES from Kinopoisk and import top entries
  const [popular, top250] = await Promise.all([
    fetchKinopoiskCollection('TOP_POPULAR_MOVIES', 1).catch(() => []),
    fetchKinopoiskCollection('TOP_250_MOVIES', 1).catch(() => []),
  ]);

  const candidates = [...popular, ...top250]
    .filter(item => !byKpId.has(item.kinopoiskId))
    .slice(0, 16);

  for (let i = 0; i < candidates.length; i += 4) {
    const batch = candidates.slice(i, i + 4);
    const importedBatch = await Promise.all(
      batch.map(async item => {
        try {
          return await importKinopoiskFilmToMovie(item.kinopoiskId);
        } catch {
          return null;
        }
      })
    );
    for (const m of importedBatch) {
      if (m && m.kinopoiskId && !byKpId.has(m.kinopoiskId)) {
        byKpId.set(m.kinopoiskId, updated.length);
        updated.push(m);
      }
    }
  }

  return updated;
}

export function isAllowedYandexStreamUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    return (
      host === 'strm.yandex.ru' ||
      host.endsWith('.strm.yandex.net') ||
      host.endsWith('.strm.yandex.ru')
    );
  } catch {
    return false;
  }
}

async function extractHlsFromWidgetUrl(wUrl: string): Promise<string> {
  const resp = await fetch(wUrl, {
    signal: AbortSignal.timeout(4500),
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml',
      'Accept-Language': 'ru-RU,ru;q=0.9,en-US;q=0.8',
      Referer: 'https://www.kinopoisk.ru/',
    },
  });
  if (!resp.ok) {
    throw new Error(`Widget HTTP ${resp.status}`);
  }
  const html = await resp.text();
  let decoded = html;
  try {
    decoded = decodeURIComponent(html);
  } catch {
    // Use raw html if malformed percent encoding exists outside stream URL
  }
  const match =
    decoded.match(/https:\/\/(?:strm\.yandex\.ru|[a-z0-9-]+\.strm\.yandex\.(?:ru|net))\/[^"'\s<>]+?master\.m3u8[^"'\s<>]*/) ||
    html.match(/https:\/\/(?:strm\.yandex\.ru|[a-z0-9-]+\.strm\.yandex\.(?:ru|net))\/[^"'\s<>%]+?master\.m3u8[^"'\s<>%]*/);
  if (match && isAllowedYandexStreamUrl(match[0])) {
    return match[0];
  }
  throw new Error('Master HLS URL not found in widget HTML');
}

export async function resolveKinopoiskHlsMasterUrl(kpId: number): Promise<string | null> {
  const cacheKey = `hls_master:${kpId}`;
  const cached = getCached<string>(cacheKey);
  if (cached) return cached;

  const videos = await fetchKinopoiskVideos(kpId);
  const widgetUrls = videos
    .map(v => v.url)
    .filter(url => {
      try {
        const u = new URL(url);
        return u.protocol === 'https:' && u.hostname.toLowerCase() === 'widgets.kinopoisk.ru';
      } catch {
        return false;
      }
    });

  if (widgetUrls.length === 0) return null;

  try {
    const resolved = await Promise.any(widgetUrls.slice(0, 3).map(u => extractHlsFromWidgetUrl(u)));
    cache.set(cacheKey, { data: resolved, expiresAt: Date.now() + 5 * 60 * 1000 });
    return resolved;
  } catch {
    return null;
  }
}

export function filterMasterPlaylistMaxBandwidth(playlistText: string, maxBps = 3_200_000): string {
  const lines = playlistText.split(/\r?\n/);
  const streamIndices: Array<{ infIdx: number; uriIdx: number; bw: number }> = [];

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (trimmed.startsWith('#EXT-X-STREAM-INF:')) {
      const bwMatch = trimmed.match(/BANDWIDTH=(\d+)/);
      const bw = bwMatch ? Number(bwMatch[1]) : 0;
      let uriIdx = i + 1;
      while (uriIdx < lines.length && (!lines[uriIdx].trim() || lines[uriIdx].trim().startsWith('#'))) {
        uriIdx++;
      }
      if (uriIdx < lines.length) {
        streamIndices.push({ infIdx: i, uriIdx, bw });
      }
    }
  }

  const hasSafeStream = streamIndices.some(s => s.bw > 0 && s.bw <= maxBps);
  if (!hasSafeStream) return playlistText;

  const dropLines = new Set<number>();
  for (const s of streamIndices) {
    if (s.bw > maxBps) {
      dropLines.add(s.infIdx);
      dropLines.add(s.uriIdx);
    }
  }

  return lines.filter((_line, idx) => !dropLines.has(idx)).join('\n');
}

export function rewriteM3u8Playlist(playlistText: string, baseUrl: string): string {
  const lines = playlistText.split(/\r?\n/);
  return lines
    .map(line => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (trimmed.startsWith('#')) {
        // Rewrite URI="..." attributes inside tags like #EXT-X-MEDIA or #EXT-X-MAP
        return line.replace(/URI="([^"]+)"/g, (_full, uri: string) => {
          try {
            const abs = new URL(uri, baseUrl).toString();
            if (isAllowedYandexStreamUrl(abs)) {
              return `URI="/api/v1/kinopoisk/hls?u=${encodeURIComponent(abs)}"`;
            }
          } catch {
            // Keep original on invalid URL
          }
          return `URI="${uri}"`;
        });
      }

      try {
        const abs = new URL(trimmed, baseUrl).toString();
        if (isAllowedYandexStreamUrl(abs)) {
          return `/api/v1/kinopoisk/hls?u=${encodeURIComponent(abs)}`;
        }
      } catch {
        // Ignore invalid line
      }
      return line;
    })
    .join('\n');
}

