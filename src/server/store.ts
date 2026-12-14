import fs from 'fs';
import path from 'path';
import type { Movie, TelemetryEvent, ViewerProfile, WatchAction } from '../shared/types.ts';
import { SEED_MOVIES, SEED_VIEWERS } from './catalogSeed.ts';

interface CinemaDatabase {
  catalogVersion?: number;
  movies: Movie[];
  viewers: ViewerProfile[];
  events: TelemetryEvent[];
}

const CURRENT_CATALOG_VERSION = 2;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'cinema_db.json');
const READ_CANDIDATES = [
  DB_FILE,
  '/var/task/data/cinema_db.json',
  path.resolve(process.cwd(), '..', 'data', 'cinema_db.json'),
];

let memoryDb: CinemaDatabase | null = null;

function createSeedDatabase(): CinemaDatabase {
  return {
    catalogVersion: CURRENT_CATALOG_VERSION,
    movies: SEED_MOVIES.map(m => ({ ...m })),
    viewers: SEED_VIEWERS.map(v => ({
      ...v,
      ratings: { ...v.ratings },
      watchProgress: { ...v.watchProgress },
      watchlist: [...v.watchlist],
      preferredGenres: [...v.preferredGenres],
    })),
    events: [
      {
        id: 'evt_seed_1',
        userId: 'u_scifi',
        movieId: 'm1',
        movieTitle: 'Интерстеллар',
        action: 'complete',
        value: 1.0,
        deviceType: 'smart_tv',
        timestamp: new Date(Date.now() - 3600_000 * 5).toISOString(),
      },
      {
        id: 'evt_seed_2',
        userId: 'u_scifi',
        movieId: 'm5',
        movieTitle: 'Матрица',
        action: 'rate',
        value: 5,
        deviceType: 'web',
        timestamp: new Date(Date.now() - 3600_000 * 2).toISOString(),
      },
    ],
  };
}

export function loadDatabase(): CinemaDatabase {
  if (memoryDb) return memoryDb;

  try {
    const existingPath = READ_CANDIDATES.find(candidate => fs.existsSync(candidate));
    if (existingPath) {
      const raw = fs.readFileSync(existingPath, 'utf-8');
      const parsed = JSON.parse(raw) as CinemaDatabase;
      if (parsed && Array.isArray(parsed.movies) && Array.isArray(parsed.viewers)) {
        let changed = false;
        if ((parsed.catalogVersion ?? 1) < CURRENT_CATALOG_VERSION) {
          const importedKpMovies = parsed.movies.filter(
            m => m.id.startsWith('kp_') && !SEED_MOVIES.some(s => s.kinopoiskId === m.kinopoiskId)
          );
          parsed.movies = [...importedKpMovies, ...SEED_MOVIES.map(m => ({ ...m }))];
          parsed.catalogVersion = CURRENT_CATALOG_VERSION;
          changed = true;
        }
        for (const m of parsed.movies) {
          if (m.trailerUrl && m.trailerUrl.includes('widgets.kinopoisk.ru')) {
            m.trailerUrl = m.kinopoiskId
              ? `/api/v1/kinopoisk/trailer/${m.kinopoiskId}/master.m3u8`
              : undefined;
            changed = true;
          }
        }
        memoryDb = parsed;
        if (changed) saveDatabase(memoryDb);
        return memoryDb;
      }
    }
  } catch {
    // Fallback to seed on corrupted JSON
  }

  memoryDb = createSeedDatabase();
  saveDatabase(memoryDb);
  return memoryDb;
}

export function saveDatabase(db: CinemaDatabase): void {
  memoryDb = db;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
  } catch {
    // Keep operating cleanly in memory if filesystem is read-only
  }
}

export function appendTelemetryEvent(
  db: CinemaDatabase,
  userId: string,
  movieId: string,
  action: WatchAction,
  value: number,
  deviceType: 'web' | 'smart_tv' | 'mobile' = 'web'
): TelemetryEvent {
  const movie = db.movies.find(m => m.id === movieId);
  const evt: TelemetryEvent = {
    id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    userId,
    movieId,
    movieTitle: movie?.title ?? movieId,
    action,
    value,
    deviceType,
    timestamp: new Date().toISOString(),
  };
  db.events = [evt, ...db.events].slice(0, 100);
  return evt;
}
