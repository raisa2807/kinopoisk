export type RecAlgorithmMode = 'hybrid' | 'cf_item' | 'svd' | 'content';

export type WatchAction = 'start' | 'progress' | 'complete' | 'rate' | 'watchlist';

export interface Movie {
  id: string;
  title: string;
  originalTitle: string;
  year: number;
  durationMin: number;
  director: string;
  cast: string[];
  country: string;
  ageRating: 0 | 6 | 12 | 16 | 18;
  genres: string[];
  tags: string[];
  popularity: number;
  freshness: number;
  imdbRating: number;
  synopsis: string;
  posterUrl?: string;
  kinopoiskId?: number;
  trailerUrl?: string;
  trailerSite?: string;
  artStyle: {
    bgGradient: string;
    accentColor: string;
    motif: 'orbit' | 'grid' | 'waves' | 'prism' | 'horizon' | 'monolith' | 'spiral' | 'frame';
  };
  // 6D latent embedding vector q_i
  latentFactors: [number, number, number, number, number, number];
}

export interface KinopoiskSearchItem {
  kinopoiskId: number;
  title: string;
  originalTitle: string;
  year: number | null;
  ratingKinopoisk: number | null;
  ratingImdb: number | null;
  posterUrl: string | null;
  genres: string[];
  countries: string[];
  description: string;
}

export interface KinopoiskVideoItem {
  url: string;
  name: string;
  site: string;
  embedUrl: string | null;
}

export interface KinopoiskFilmDetail extends KinopoiskSearchItem {
  filmLength: number | null;
  slogan: string | null;
  ageRating: number;
  videos: KinopoiskVideoItem[];
}

export interface ViewerProfile {
  id: string;
  name: string;
  description: string;
  ageLimit: number;
  subscriptionTier: 'basic' | 'premium' | 'family';
  preferredGenres: string[];
  ratings: Record<string, number>;
  watchProgress: Record<string, number>; // movieId -> 0..1 completion ratio
  watchlist: string[];
  createdAt: string;
}

export interface TelemetryEvent {
  id: string;
  userId: string;
  movieId: string;
  movieTitle: string;
  action: WatchAction;
  value: number; // rating 1..5 or watchRatio 0..1
  deviceType: 'web' | 'smart_tv' | 'mobile';
  timestamp: string;
}

export interface RecParams {
  mode: RecAlgorithmMode;
  alphaCF: number;
  betaContent: number;
  gammaNovelty: number;
  topK: number;
  excludeSeen?: boolean;
}

export interface RecommendedItem {
  movie: Movie;
  finalScore: number;
  cfScore: number;
  svdScore: number;
  contentScore: number;
  noveltyScore: number;
  stage1Source: 'ANN_SVD' | 'Item_CF' | 'Content_TFIDF' | 'ColdStart_Popularity';
  explanation: string;
  matchedMovieTitles: string[];
}

export interface RecommendationApiResponse {
  userId: string;
  userName: string;
  params: RecParams;
  isColdStart: boolean;
  ratedCount: number;
  watchedCount: number;
  candidatesEvaluated: number;
  latencyMs: number;
  inferredLatentVector: [number, number, number, number, number, number];
  topPreferredGenres: Array<{ genre: string; weight: number }>;
  recommendations: RecommendedItem[];
}

export interface OfflineEvalModelResult {
  model: string;
  shortName: string;
  isProposed: boolean;
  precisionAtK: number;
  recallAtK: number;
  ndcgAtK: number;
  coveragePct: number;
  avgLatencyMs: number;
}
