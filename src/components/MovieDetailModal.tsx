import { useCallback, useEffect, useState } from 'react';
import { Check, Film, Heart, Monitor, Play, Smartphone, Star, Tv, X } from 'lucide-react';
import { fetchSimilarMovies, hydrateCatalogMovie } from '../api/cinemaClient';
import type { Movie, RecommendedItem, ViewerProfile } from '../shared/types';
import { KinopoiskVideoPlayer } from './KinopoiskVideoPlayer';
import { MoviePoster } from './MoviePoster';
import { TrailerPlayer } from './TrailerPlayer';

interface MovieDetailModalProps {
  movie: Movie;
  viewer: ViewerProfile;
  recommendationInfo?: RecommendedItem;
  initialMode?: 'trailer' | 'movie';
  onClose: () => void;
  onSelectMovie: (movie: Movie) => void;
  onRateMovie: (movieId: string, rating: number | null) => Promise<void>;
  onWatchProgress: (movieId: string, ratio: number, device: 'web' | 'smart_tv' | 'mobile') => Promise<void>;
  onToggleWatchlist: (movieId: string) => Promise<void>;
  onMovieHydrated?: (movie: Movie) => void;
}

export function MovieDetailModal({
  movie,
  viewer,
  recommendationInfo,
  initialMode = 'trailer',
  onClose,
  onSelectMovie,
  onRateMovie,
  onWatchProgress,
  onToggleWatchlist,
  onMovieHydrated,
}: MovieDetailModalProps) {
  const [playerMode, setPlayerMode] = useState<'trailer' | 'movie'>(initialMode);
  const [preferSyntheticTrailer, setPreferSyntheticTrailer] = useState(false);
  const [similar, setSimilar] = useState<RecommendedItem[]>([]);
  const [loadingSimilar, setLoadingSimilar] = useState(true);
  const [device, setDevice] = useState<'web' | 'smart_tv' | 'mobile'>('web');
  const [progressPct, setProgressPct] = useState<number>(() =>
    Math.round((viewer.watchProgress[movie.id] ?? 0) * 100)
  );
  const [telemetrySavedMsg, setTelemetrySavedMsg] = useState<string | null>(null);

  const currentRating = viewer.ratings[movie.id] ?? 0;
  const inWatchlist = viewer.watchlist.includes(movie.id);

  useEffect(() => {
    setProgressPct(Math.round((viewer.watchProgress[movie.id] ?? 0) * 100));
    setTelemetrySavedMsg(null);
    setPlayerMode(initialMode);

    let cancelled = false;
    setLoadingSimilar(true);
    fetchSimilarMovies(movie.id, 4)
      .then(items => {
        if (!cancelled) setSimilar(items);
      })
      .catch(() => {
        if (!cancelled) setSimilar([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingSimilar(false);
      });

    if (movie.kinopoiskId && (!movie.trailerUrl || !movie.posterUrl?.startsWith('https://'))) {
      hydrateCatalogMovie(movie.id)
        .then(res => {
          if (!cancelled && res.hydrated) {
            onMovieHydrated?.(res.movie);
          }
        })
        .catch(() => {
          // Non-fatal if API key is not configured
        });
    }

    return () => {
      cancelled = true;
    };
  }, [movie.id, movie.kinopoiskId, movie.trailerUrl, movie.posterUrl, viewer.watchProgress, initialMode, onMovieHydrated]);

  const handleCommitWatchProgress = useCallback(
    async (pct: number) => {
      setProgressPct(pct);
      const ratio = Math.round(pct) / 100;
      await onWatchProgress(movie.id, ratio, device);
      setTelemetrySavedMsg(
        pct >= 85
          ? `Досмотр ${pct}% учтён рекомендательной системой`
          : `Прогресс ${pct}% зафиксирован в телеметрии`
      );
      window.setTimeout(() => setTelemetrySavedMsg(null), 2600);
    },
    [device, movie.id, onWatchProgress]
  );

  const handleTrailerMilestone = useCallback(
    (ratio: number) => {
      void onWatchProgress(movie.id, Math.max(viewer.watchProgress[movie.id] ?? 0, ratio * 0.5), device);
    },
    [device, movie.id, onWatchProgress, viewer.watchProgress]
  );

  const elapsedMin = Math.round((movie.durationMin * progressPct) / 100);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-5 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={movie.title}
    >
      <div className="relative max-h-[94vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-[#0D0E12]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть окно фильма"
          className="absolute right-4 top-4 z-30 flex h-9 w-9 items-center justify-center rounded-full bg-black/75 text-white transition-colors hover:bg-black"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Mode Switcher above screening stage */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 bg-[#070709] px-5 py-3 pr-16 text-white">
          <div className="flex items-center gap-3">
            <span className="font-editorial text-lg font-semibold text-zinc-50 truncate">
              {movie.title}
            </span>
            <span className="hidden font-mono-code text-xs text-zinc-400 sm:inline">
              {movie.year} · {movie.durationMin} мин · {movie.ageRating}+
            </span>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-zinc-900 p-1">
            <button
              type="button"
              onClick={() => setPlayerMode('trailer')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                playerMode === 'trailer'
                  ? 'bg-[#F2B705] text-zinc-950'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Play className="h-3.5 w-3.5" />
              <span>Трейлер (0:24)</span>
            </button>
            <button
              type="button"
              onClick={() => setPlayerMode('movie')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                playerMode === 'movie'
                  ? 'bg-[#F2B705] text-zinc-950'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Film className="h-3.5 w-3.5" />
              <span>Фильм и телеметрия</span>
            </button>
          </div>
        </div>

        {/* Theater Stage */}
        {playerMode === 'trailer' ? (
          (() => {
            const activeTrailerSrc =
              movie.trailerUrl &&
              (movie.trailerUrl.startsWith('/api/v1/kinopoisk/trailer/') ||
                movie.trailerUrl.startsWith('https://www.youtube.com/embed/'))
                ? movie.trailerUrl
                : movie.kinopoiskId
                ? `/api/v1/kinopoisk/trailer/${movie.kinopoiskId}/master.m3u8`
                : null;

            return activeTrailerSrc && !preferSyntheticTrailer ? (
              <div className="bg-black">
                <KinopoiskVideoPlayer
                  src={activeTrailerSrc}
                  title={movie.title}
                  posterUrl={movie.posterUrl}
                  autoPlay={initialMode === 'trailer'}
                  fallbackMovie={movie}
                  onMilestoneProgress={handleTrailerMilestone}
                />
                <div className="flex items-center justify-between border-t border-zinc-800 bg-zinc-950 px-5 py-2 text-xs text-zinc-400">
                  <span>Источник трейлера: Kinopoisk API (HD поток)</span>
                  <button
                    type="button"
                    onClick={() => setPreferSyntheticTrailer(true)}
                    className="font-medium text-[#F2B705] hover:underline"
                  >
                    Переключить на встроенный плеер (2.39:1)
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <TrailerPlayer
                  movie={movie}
                  autoPlay={initialMode === 'trailer'}
                  onMilestoneProgress={handleTrailerMilestone}
                />
                {activeTrailerSrc && (
                  <div className="flex items-center justify-end border-t border-zinc-800 bg-zinc-950 px-5 py-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setPreferSyntheticTrailer(false)}
                      className="font-medium text-[#F2B705] hover:underline"
                    >
                      Вернуть трейлер из Kinopoisk API
                    </button>
                  </div>
                )}
              </div>
            );
          })()
        ) : (
          <div className="relative h-72 bg-black text-white sm:h-80">
            <MoviePoster movie={movie} className="h-full w-full opacity-50" />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/45 to-transparent" />
            <div className="absolute inset-0 flex flex-col justify-end p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCommitWatchProgress(100)}
                    className="rounded-lg bg-[#F2B705] px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
                  >
                    Отметить полный досмотр (100%)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlayerMode('trailer')}
                    className="rounded-lg border border-zinc-700 bg-zinc-900/90 px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                  >
                    Смотреть трейлер
                  </button>
                </div>

                <div className="flex items-center gap-1 rounded-lg bg-zinc-900/90 p-1">
                  {(
                    [
                      { id: 'web', label: 'Web', Icon: Monitor },
                      { id: 'smart_tv', label: 'TV', Icon: Tv },
                      { id: 'mobile', label: 'Mobile', Icon: Smartphone },
                    ] as const
                  ).map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setDevice(id)}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                        device === id ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4">
                <div className="mb-1 flex items-center justify-between font-mono-code text-xs text-zinc-300 tabular-nums">
                  <span>
                    Имитация просмотра фильма: {elapsedMin} / {movie.durationMin} мин ({progressPct}%)
                  </span>
                  {telemetrySavedMsg && <span className="text-emerald-400">{telemetrySavedMsg}</span>}
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={progressPct}
                  onChange={e => setProgressPct(Number(e.target.value))}
                  onMouseUp={e => void handleCommitWatchProgress(Number((e.target as HTMLInputElement).value))}
                  onTouchEnd={e => void handleCommitWatchProgress(Number((e.target as HTMLInputElement).value))}
                  aria-label="Прогресс просмотра фильма"
                  className="recsys-slider w-full bg-zinc-700"
                />
              </div>
            </div>
          </div>
        )}

        {/* Movie Details + Explicit Rating + Watchlist */}
        <div className="space-y-8 p-6 sm:p-8">
          {recommendationInfo && (
            <div className="flex flex-col justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-50/70 px-4 py-3 text-xs sm:flex-row sm:items-center dark:border-[#F2B705]/30 dark:bg-[#F2B705]/10">
              <div>
                <span className="font-semibold text-amber-950 dark:text-[#F2B705]">
                  Почему в вашей подборке:
                </span>{' '}
                <span className="text-zinc-800 dark:text-zinc-200">
                  {recommendationInfo.explanation}
                </span>
              </div>
              <span className="font-mono-code font-semibold text-amber-800 tabular-nums whitespace-nowrap shrink-0 dark:text-[#F2B705]">
                Совпадение {recommendationInfo.finalScore.toFixed(1)}% · {recommendationInfo.stage1Source}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
            <div className="space-y-4 md:col-span-8">
              <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                {movie.originalTitle} · реж. {movie.director} · {movie.country} · IMDb {movie.imdbRating}
              </div>
              <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
                {movie.synopsis}
              </p>
              <dl className="grid grid-cols-2 gap-3 border-t border-zinc-200 pt-4 text-xs dark:border-zinc-800">
                <div>
                  <dt className="text-zinc-500 dark:text-zinc-400">Жанры</dt>
                  <dd className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                    {movie.genres.join(' · ')}
                  </dd>
                </div>
                <div>
                  <dt className="text-zinc-500 dark:text-zinc-400">В ролях</dt>
                  <dd className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                    {movie.cast.join(', ')}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-zinc-500 dark:text-zinc-400">Семантические теги (TF-IDF)</dt>
                  <dd className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                    {movie.tags.join(' · ')}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="flex flex-col justify-between gap-4 rounded-xl border border-zinc-200 bg-stone-50 p-4 md:col-span-4 dark:border-zinc-800 dark:bg-zinc-900/70">
              <div>
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  Оценка зрителя
                </div>
                <div className="mt-2 flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map(val => {
                    const filled = val <= currentRating;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => void onRateMovie(movie.id, currentRating === val ? null : val)}
                        aria-label={`Оценить на ${val}`}
                        className="p-1 transition-transform hover:scale-110"
                      >
                        <Star
                          className={`h-5 w-5 ${
                            filled
                              ? 'fill-[#F2B705] text-[#F2B705]'
                              : 'text-zinc-300 hover:text-[#F2B705] dark:text-zinc-600'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
                <div className="mt-1.5 font-mono-code text-xs text-zinc-500 dark:text-zinc-400">
                  {currentRating > 0 ? `Ваша оценка: ${currentRating}/5` : 'Нажмите на звезду'}
                </div>
              </div>

              <button
                type="button"
                onClick={() => void onToggleWatchlist(movie.id)}
                className={`inline-flex w-full items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-semibold transition-colors ${
                  inWatchlist
                    ? 'border-[#F2B705] bg-[#F2B705] text-zinc-950 hover:bg-amber-400'
                    : 'border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800'
                }`}
              >
                {inWatchlist ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Heart className="h-4 w-4" />
                )}
                <span>{inWatchlist ? 'В избранном' : 'Добавить в избранное'}</span>
              </button>
            </div>
          </div>

          {/* Item-to-Item Similar Movies */}
          <div className="border-t border-zinc-200 pt-6 dark:border-zinc-800">
            <h3 className="font-editorial text-xl font-semibold text-zinc-900 dark:text-zinc-50">
              Похожее на «{movie.title}»
            </h3>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Подобрано сервером по косинусному сходству оценок, SVD-векторов и тегов.
            </p>

            {loadingSimilar ? (
              <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[0, 1, 2, 3].map(i => (
                  <div
                    key={i}
                    className="h-52 animate-pulse rounded-xl bg-zinc-200 dark:bg-zinc-800"
                  />
                ))}
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {similar.map(item => (
                  <button
                    key={item.movie.id}
                    type="button"
                    onClick={() => onSelectMovie(item.movie)}
                    className="group overflow-hidden rounded-xl border border-zinc-200 bg-white text-left transition-colors hover:border-[#F2B705] dark:border-zinc-800 dark:bg-zinc-900/60"
                  >
                    <MoviePoster movie={item.movie} className="h-36 w-full" />
                    <div className="p-3">
                      <div className="font-mono-code text-[11px] font-semibold text-amber-700 tabular-nums dark:text-[#F2B705]">
                        Сходство {item.finalScore.toFixed(0)}%
                      </div>
                      <div className="mt-0.5 truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {item.movie.title}
                      </div>
                      <div className="mt-1 line-clamp-2 text-[11px] leading-snug text-zinc-500 dark:text-zinc-400">
                        {item.explanation}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
