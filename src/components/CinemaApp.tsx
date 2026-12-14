import { useMemo, useState } from 'react';
import { Check, Heart, Info, Play, Search, SlidersHorizontal, Star } from 'lucide-react';
import type { Movie, RecommendationApiResponse, ViewerProfile } from '../shared/types';
import { KinopoiskExplorer } from './KinopoiskExplorer';
import { MovieDetailModal } from './MovieDetailModal';
import { MoviePoster } from './MoviePoster';

interface CinemaAppProps {
  movies: Movie[];
  viewers: ViewerProfile[];
  activeViewer: ViewerProfile;
  recResponse: RecommendationApiResponse | null;
  loadingRecs: boolean;
  onSelectViewer: (userId: string) => void;
  onRateMovie: (movieId: string, rating: number | null) => Promise<void>;
  onWatchProgress: (movieId: string, ratio: number, device: 'web' | 'smart_tv' | 'mobile') => Promise<void>;
  onToggleWatchlist: (movieId: string) => Promise<void>;
  onMovieImported: (movie: Movie) => void;
  onMoviesSynced: (movies: Movie[]) => void;
  onOpenDebugger: () => void;
  onOpenFavorites: () => void;
}

export function CinemaApp({
  movies,
  viewers,
  activeViewer,
  recResponse,
  loadingRecs,
  onSelectViewer,
  onRateMovie,
  onWatchProgress,
  onToggleWatchlist,
  onMovieImported,
  onMoviesSynced,
  onOpenDebugger,
  onOpenFavorites,
}: CinemaAppProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [genreFilter, setGenreFilter] = useState('Все');
  const [selectedMovieId, setSelectedMovieId] = useState<string | null>(null);
  const [modalInitialMode, setModalInitialMode] = useState<'trailer' | 'movie'>('trailer');

  const genreFilters = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of movies) {
      for (const g of m.genres) {
        counts.set(g, (counts.get(g) ?? 0) + 1);
      }
    }
    const topGenres = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([g]) => g);
    return ['Все', ...topGenres];
  }, [movies]);

  const heroRec = recResponse?.recommendations[0] ?? null;
  const heroMovie = heroRec?.movie ?? movies[0] ?? null;
  const shelfRecs = recResponse?.recommendations.slice(1, 9) ?? [];

  const openMovieModal = (movieId: string, mode: 'trailer' | 'movie' = 'trailer') => {
    setModalInitialMode(mode);
    setSelectedMovieId(movieId);
  };

  const watchlistMovies = useMemo(
    () => movies.filter(m => activeViewer.watchlist.includes(m.id)),
    [movies, activeViewer.watchlist]
  );

  const continueWatching = useMemo(
    () =>
      movies.filter(m => {
        const p = activeViewer.watchProgress[m.id] ?? 0;
        return p > 0 && p < 0.99;
      }),
    [movies, activeViewer.watchProgress]
  );

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return movies.filter(m => {
      if (m.ageRating > activeViewer.ageLimit) return false;
      if (genreFilter !== 'Все' && !m.genres.includes(genreFilter)) return false;
      if (q) {
        const match =
          m.title.toLowerCase().includes(q) ||
          m.originalTitle.toLowerCase().includes(q) ||
          m.director.toLowerCase().includes(q) ||
          m.tags.some(t => t.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });
  }, [movies, activeViewer.ageLimit, genreFilter, searchQuery]);

  const modalMovie = useMemo(
    () => (selectedMovieId ? movies.find(m => m.id === selectedMovieId) ?? null : null),
    [movies, selectedMovieId]
  );

  const modalRecInfo = useMemo(
    () =>
      selectedMovieId
        ? recResponse?.recommendations.find(r => r.movie.id === selectedMovieId)
        : undefined,
    [recResponse, selectedMovieId]
  );

  return (
    <div className="mx-auto max-w-[1440px] px-6 py-7 lg:px-10">
      {/* Viewer Switcher Bar */}
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4 dark:border-zinc-800/80">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Профиль зрителя:
          </span>
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-zinc-200/70 p-1 dark:bg-zinc-900">
            {viewers.map(v => {
              const active = v.id === activeViewer.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onSelectViewer(v.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-white text-zinc-950 shadow-sm dark:bg-[#F2B705] dark:text-zinc-950 dark:font-semibold'
                      : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  {v.name}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenDebugger}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 hover:underline whitespace-nowrap shrink-0 dark:text-[#F2B705]"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>Параметры алгоритма</span>
        </button>
      </div>

      {/* Cinematic Screening Marquee Hero */}
      {heroMovie && (
        <section
          aria-label="Главная рекомендация"
          className="relative mb-14 grid grid-cols-1 items-stretch overflow-hidden rounded-2xl border border-zinc-200 bg-[#070709] text-white lg:grid-cols-12 dark:border-zinc-800"
        >
          <div className="relative z-10 flex flex-col justify-between p-7 sm:p-11 lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#F2B705]">
                <span>
                  {recResponse?.isColdStart
                    ? 'Выбор кинотеатра · Холодный старт'
                    : 'Персональная премьера №1'}
                </span>
                {heroRec && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-code tabular-nums">
                      Совпадение {heroRec.finalScore.toFixed(1)}%
                    </span>
                  </>
                )}
              </div>

              <h1 className="mt-3 font-editorial text-3xl font-semibold leading-[1.1] tracking-tight text-white text-balance sm:text-5xl">
                {heroMovie.title}
              </h1>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-zinc-300">
                <span>{heroMovie.year}</span>
                <span aria-hidden="true">·</span>
                <span>{heroMovie.durationMin} мин</span>
                <span aria-hidden="true">·</span>
                <span>{heroMovie.genres.join(' · ')}</span>
                <span aria-hidden="true">·</span>
                <span>{heroMovie.ageRating}+</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-code text-[#F2B705]">IMDb {heroMovie.imdbRating}</span>
              </div>

              <p className="mt-5 max-w-xl text-sm leading-relaxed text-zinc-300 sm:text-base">
                {heroMovie.synopsis}
              </p>

              {heroRec && (
                <p className="mt-4 text-xs text-zinc-400">
                  {heroRec.explanation}
                </p>
              )}
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => openMovieModal(heroMovie.id, 'trailer')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#F2B705] px-5 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Смотреть трейлер</span>
              </button>

              <button
                type="button"
                onClick={() => openMovieModal(heroMovie.id, 'movie')}
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900/90 px-4 py-3 text-sm font-medium text-zinc-100 transition-colors hover:bg-zinc-800 whitespace-nowrap shrink-0"
              >
                <Info className="h-4 w-4" />
                <span>О фильме</span>
              </button>

              <button
                type="button"
                onClick={() => void onToggleWatchlist(heroMovie.id)}
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-800 bg-black/50 px-4 py-3 text-sm font-medium text-zinc-200 transition-colors hover:bg-zinc-900 whitespace-nowrap shrink-0"
              >
                {activeViewer.watchlist.includes(heroMovie.id) ? (
                  <>
                    <Check className="h-4 w-4 text-[#F2B705]" />
                    <span>В избранном</span>
                  </>
                ) : (
                  <>
                    <Heart className="h-4 w-4" />
                    <span>В избранное</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="relative min-h-[300px] lg:col-span-5">
            <MoviePoster movie={heroMovie} className="h-full w-full" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070709] via-transparent to-transparent hidden lg:block" />
          </div>
        </section>
      )}

      {/* Personalized Vertical Poster Shelf */}
      <section aria-labelledby="personal-shelf-heading" className="mb-14">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              id="personal-shelf-heading"
              className="font-editorial text-2xl font-semibold text-zinc-900 sm:text-3xl dark:text-zinc-50"
            >
              {recResponse?.isColdStart
                ? 'Популярное в онлайн-кинотеатре'
                : 'Персональная подборка для вас'}
            </h2>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              {recResponse?.isColdStart
                ? 'Посмотрите трейлер или оцените 1–2 картины в каталоге, чтобы включить персональное ранжирование.'
                : `Двухэтапный гибридный подбор · оценено фильмов: ${Object.keys(activeViewer.ratings).length} · отклик сервера ${recResponse?.latencyMs ?? 0} мс`}
            </p>
          </div>
        </div>

        {loadingRecs && shelfRecs.length === 0 ? (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map(i => (
              <div key={i} className="aspect-[3/4] animate-pulse rounded-xl bg-zinc-200 dark:bg-zinc-900" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {shelfRecs.map((rec, idx) => {
              const isFav = activeViewer.watchlist.includes(rec.movie.id);
              return (
                <article
                  key={rec.movie.id}
                  className="group flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white transition-colors hover:border-[#F2B705]/70 dark:border-zinc-800/90 dark:bg-[#111218]"
                >
                  <div className="relative aspect-[3/4] w-full overflow-hidden">
                    <MoviePoster movie={rec.movie} className="h-full w-full" />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />

                    <button
                      type="button"
                      onClick={() => void onToggleWatchlist(rec.movie.id)}
                      aria-label={
                        isFav
                          ? `Убрать ${rec.movie.title} из избранного`
                          : `Добавить ${rec.movie.title} в избранное`
                      }
                      aria-pressed={isFav}
                      className={`absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/70 transition-all hover:scale-105 ${
                        isFav ? 'text-[#F2B705]' : 'text-white/80 hover:text-[#F2B705]'
                      }`}
                    >
                      <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
                    </button>

                    {/* Play Trailer Overlay Button */}
                    <button
                      type="button"
                      onClick={() => openMovieModal(rec.movie.id, 'trailer')}
                      aria-label={`Смотреть трейлер ${rec.movie.title}`}
                      className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#F2B705] text-zinc-950 opacity-0 shadow-lg transition-all duration-200 group-hover:opacity-100 hover:scale-105 focus-visible:opacity-100"
                    >
                      <Play className="ml-0.5 h-5 w-5 fill-current" />
                    </button>

                    <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                      <div className="font-mono-code text-[11px] font-semibold text-[#F2B705] tabular-nums">
                        #{idx + 2} · {rec.finalScore.toFixed(1)}% совпадения
                      </div>
                      <button
                        type="button"
                        onClick={() => openMovieModal(rec.movie.id, 'trailer')}
                        className="mt-1 block text-left font-editorial text-lg font-semibold leading-snug text-white hover:text-[#F2B705]"
                      >
                        {rec.movie.title}
                      </button>
                      <div className="mt-1 text-xs text-zinc-300">
                        {rec.movie.year} · {rec.movie.genres.slice(0, 2).join(', ')}
                        {rec.movie.kinopoiskId ? ` · КП #${rec.movie.kinopoiskId}` : ''}
                      </div>
                    </div>
                  </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {rec.explanation}
                  </p>
                  <div className="mt-3 flex items-center justify-between border-t border-zinc-100 pt-3 text-xs dark:border-zinc-800/80">
                    <span className="font-mono-code text-[11px] text-zinc-500 dark:text-zinc-400">
                      IMDb {rec.movie.imdbRating}
                    </span>
                    <button
                      type="button"
                      onClick={() => openMovieModal(rec.movie.id, 'trailer')}
                      className="inline-flex items-center gap-1 font-semibold text-amber-700 hover:underline dark:text-[#F2B705]"
                    >
                      <Play className="h-3 w-3 fill-current" />
                      <span>Трейлер</span>
                    </button>
                  </div>
                </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Continue Watching & Watchlist */}
      {(continueWatching.length > 0 || watchlistMovies.length > 0) && (
        <section className="mb-14 grid grid-cols-1 gap-8 border-t border-zinc-200 pt-10 lg:grid-cols-2 dark:border-zinc-800/80">
          {continueWatching.length > 0 && (
            <div>
              <h2 className="mb-4 font-editorial text-xl font-semibold text-zinc-900 dark:text-zinc-50">
                Продолжить просмотр
              </h2>
              <div className="space-y-3">
                {continueWatching.map(m => {
                  const pct = Math.round((activeViewer.watchProgress[m.id] ?? 0) * 100);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => openMovieModal(m.id, 'movie')}
                      className="flex w-full items-center gap-4 rounded-xl border border-zinc-200 bg-white p-3 text-left transition-colors hover:border-[#F2B705] dark:border-zinc-800 dark:bg-[#111218]"
                    >
                      <MoviePoster movie={m} className="h-16 w-24 shrink-0 rounded-lg" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {m.title}
                        </div>
                        <div className="mt-0.5 font-mono-code text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                          Просмотрено {pct}% · {m.durationMin} мин
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                          <div
                            className="h-full rounded-full bg-[#F2B705]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {watchlistMovies.length > 0 && (
            <div>
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="font-editorial text-xl font-semibold text-zinc-900 dark:text-zinc-50">
                  Избранное ({watchlistMovies.length})
                </h2>
                <button
                  type="button"
                  onClick={onOpenFavorites}
                  className="text-xs font-medium text-amber-700 hover:underline dark:text-[#F2B705]"
                >
                  Открыть весь раздел →
                </button>
              </div>
              <div className="space-y-3">
                {watchlistMovies.map(m => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-[#111218]"
                  >
                    <button
                      type="button"
                      onClick={() => openMovieModal(m.id, 'trailer')}
                      className="flex min-w-0 flex-1 items-center gap-4 text-left"
                    >
                      <MoviePoster movie={m} className="h-16 w-24 shrink-0 rounded-lg" />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {m.title}
                        </div>
                        <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                          {m.year} · {m.genres.join(', ')} · {m.director}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void onToggleWatchlist(m.id)}
                      className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                      Убрать
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Full Searchable Catalog */}
      <section aria-labelledby="full-catalog-heading" className="border-t border-zinc-200 pt-10 dark:border-zinc-800/80">
        <div className="mb-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <h2
              id="full-catalog-heading"
              className="font-editorial text-2xl font-semibold text-zinc-900 sm:text-3xl dark:text-zinc-50"
            >
              Весь каталог кинотеатра
            </h2>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Запускайте трейлеры или оценивайте фильмы — рекомендации мгновенно обновляются на
              сервере.
            </p>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Название, режиссёр, тег..."
              className="w-full rounded-lg border border-zinc-300 bg-white py-2 pl-9 pr-3 text-sm text-zinc-900 focus:border-[#F2B705] focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </div>
        </div>

        <div className="mb-6 flex flex-wrap items-center gap-1 rounded-lg bg-zinc-200/70 p-1 dark:bg-zinc-900">
          {genreFilters.map(g => (
            <button
              key={g}
              type="button"
              onClick={() => setGenreFilter(g)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                genreFilter === g
                  ? 'bg-white text-zinc-950 shadow-sm dark:bg-[#F2B705] dark:text-zinc-950 dark:font-semibold'
                  : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              {g}
            </button>
          ))}
        </div>

        {filteredCatalog.length === 0 ? (
          <div className="rounded-xl border border-zinc-200 bg-white p-10 text-center dark:border-zinc-800 dark:bg-[#111218]">
            <p className="text-sm text-zinc-600 dark:text-zinc-300">
              По вашему запросу и возрастному фильтру ({activeViewer.ageLimit}+) фильмы не
              найдены.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setGenreFilter('Все');
              }}
              className="mt-4 rounded-lg bg-[#F2B705] px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
            >
              Сбросить фильтры
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {filteredCatalog.map(movie => {
              const userRating = activeViewer.ratings[movie.id] ?? 0;
              const isFav = activeViewer.watchlist.includes(movie.id);
              return (
                <article
                  key={movie.id}
                  className="group flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white transition-colors hover:border-zinc-300 dark:border-zinc-800/90 dark:bg-[#111218] dark:hover:border-zinc-700"
                >
                  <div className="relative aspect-[3/4] w-full overflow-hidden">
                    <MoviePoster movie={movie} className="h-full w-full" />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />

                    <button
                      type="button"
                      onClick={() => void onToggleWatchlist(movie.id)}
                      aria-label={
                        isFav
                          ? `Убрать ${movie.title} из избранного`
                          : `Добавить ${movie.title} в избранное`
                      }
                      aria-pressed={isFav}
                      className={`absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/70 transition-all hover:scale-105 ${
                        isFav ? 'text-[#F2B705]' : 'text-white/80 hover:text-[#F2B705]'
                      }`}
                    >
                      <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
                    </button>

                    <button
                      type="button"
                      onClick={() => openMovieModal(movie.id, 'trailer')}
                      aria-label={`Смотреть трейлер ${movie.title}`}
                      className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#F2B705] text-zinc-950 opacity-0 shadow-lg transition-all duration-200 group-hover:opacity-100 hover:scale-105 focus-visible:opacity-100"
                    >
                      <Play className="ml-0.5 h-5 w-5 fill-current" />
                    </button>

                    <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                      <button
                        type="button"
                        onClick={() => openMovieModal(movie.id, 'trailer')}
                        className="block text-left font-editorial text-lg font-semibold leading-snug text-white hover:text-[#F2B705]"
                      >
                        {movie.title}
                      </button>
                      <div className="mt-1 text-xs text-zinc-300">
                        {movie.year} · {movie.genres.slice(0, 2).join(', ')} · {movie.ageRating}+
                        {movie.kinopoiskId ? ` · КП #${movie.kinopoiskId}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <p className="line-clamp-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                      {movie.synopsis}
                    </p>

                    <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3 dark:border-zinc-800/80">
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map(val => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => void onRateMovie(movie.id, userRating === val ? null : val)}
                            aria-label={`Оценить ${movie.title} на ${val}`}
                            className="p-0.5 transition-transform hover:scale-110"
                          >
                            <Star
                              className={`h-3.5 w-3.5 ${
                                val <= userRating
                                  ? 'fill-[#F2B705] text-[#F2B705]'
                                  : 'text-zinc-300 hover:text-[#F2B705] dark:text-zinc-600'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => openMovieModal(movie.id, 'trailer')}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-700 hover:text-[#F2B705] dark:text-zinc-300"
                      >
                        <Play className="h-3 w-3" />
                        <span>Трейлер</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <KinopoiskExplorer
        existingMovies={movies}
        onMovieImported={onMovieImported}
        onCatalogSynced={onMoviesSynced}
      />

      {modalMovie && (
        <MovieDetailModal
          movie={modalMovie}
          viewer={activeViewer}
          recommendationInfo={modalRecInfo}
          initialMode={modalInitialMode}
          onClose={() => setSelectedMovieId(null)}
          onSelectMovie={next => openMovieModal(next.id, 'trailer')}
          onRateMovie={onRateMovie}
          onWatchProgress={onWatchProgress}
          onToggleWatchlist={onToggleWatchlist}
          onMovieHydrated={onMovieImported}
        />
      )}
    </div>
  );
}
