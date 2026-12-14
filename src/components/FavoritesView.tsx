import { useMemo, useState } from 'react';
import { Film, Heart, Play, Star } from 'lucide-react';
import type { Movie, RecommendationApiResponse, ViewerProfile } from '../shared/types';
import { MovieDetailModal } from './MovieDetailModal';
import { MoviePoster } from './MoviePoster';

interface FavoritesViewProps {
  movies: Movie[];
  activeViewer: ViewerProfile;
  recResponse: RecommendationApiResponse | null;
  onRateMovie: (movieId: string, rating: number | null) => Promise<void>;
  onWatchProgress: (movieId: string, ratio: number, device: 'web' | 'smart_tv' | 'mobile') => Promise<void>;
  onToggleFavorite: (movieId: string) => Promise<void>;
  onGoToCatalog: () => void;
}

function formatDuration(totalMin: number): string {
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hours === 0) return `${mins} мин`;
  return `${hours} ч ${mins} мин`;
}

export function FavoritesView({
  movies,
  activeViewer,
  recResponse,
  onRateMovie,
  onWatchProgress,
  onToggleFavorite,
  onGoToCatalog,
}: FavoritesViewProps) {
  const [selectedMovieId, setSelectedMovieId] = useState<string | null>(null);
  const [modalMode, setModalMode] = useState<'trailer' | 'movie'>('trailer');

  const favoriteMovies = useMemo(
    () => movies.filter(m => activeViewer.watchlist.includes(m.id)),
    [movies, activeViewer.watchlist]
  );

  const stats = useMemo(() => {
    const count = favoriteMovies.length;
    const totalMinutes = favoriteMovies.reduce((acc, m) => acc + m.durationMin, 0);
    const avgImdb =
      count > 0
        ? favoriteMovies.reduce((acc, m) => acc + m.imdbRating, 0) / count
        : 0;

    const genreCounts = new Map<string, number>();
    for (const m of favoriteMovies) {
      for (const g of m.genres) {
        genreCounts.set(g, (genreCounts.get(g) ?? 0) + 1);
      }
    }
    const topGenre =
      [...genreCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Не определён';

    return { count, totalMinutes, avgImdb, topGenre };
  }, [favoriteMovies]);

  const relatedRecs = useMemo(
    () =>
      (recResponse?.recommendations ?? [])
        .filter(r => !activeViewer.watchlist.includes(r.movie.id))
        .slice(0, 4),
    [recResponse, activeViewer.watchlist]
  );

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

  const openModal = (movieId: string, mode: 'trailer' | 'movie' = 'trailer') => {
    setModalMode(mode);
    setSelectedMovieId(movieId);
  };

  return (
    <div className="mx-auto max-w-[1440px] px-6 py-8 lg:px-10 lg:py-10">
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-zinc-200 pb-6 lg:flex-row lg:items-end dark:border-zinc-800">
        <div>
          <div className="text-xs font-medium text-amber-700 dark:text-[#F2B705]">
            Персональная коллекция · {activeViewer.name}
          </div>
          <h1 className="mt-1 font-editorial text-3xl font-semibold text-zinc-900 text-balance dark:text-zinc-50">
            Избранные фильмы Кинопоиска
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
            Каждый фильм в «Избранном» учитывается рекомендательным движком как сильный позитивный
            отклик и мгновенно уточняет персональную подборку.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onGoToCatalog}
            className="inline-flex items-center gap-2 rounded-lg bg-[#F2B705] px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0"
          >
            <Film className="h-3.5 w-3.5" />
            <span>Добавить из каталога</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Row */}
      <div className="mb-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111218]">
          <div className="text-xs text-zinc-500 dark:text-zinc-400">Фильмов в избранном</div>
          <div className="mt-1.5 font-mono-code text-2xl font-semibold text-zinc-900 tabular-nums dark:text-zinc-50">
            {stats.count}
          </div>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111218]">
          <div className="text-xs text-zinc-500 dark:text-zinc-400">Длительность марафона</div>
          <div className="mt-1.5 font-mono-code text-2xl font-semibold text-zinc-900 tabular-nums dark:text-zinc-50">
            {formatDuration(stats.totalMinutes)}
          </div>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111218]">
          <div className="text-xs text-zinc-500 dark:text-zinc-400">Средний рейтинг</div>
          <div className="mt-1.5 font-mono-code text-2xl font-semibold text-amber-700 tabular-nums dark:text-[#F2B705]">
            {stats.count > 0 ? stats.avgImdb.toFixed(1) : '—'}
          </div>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111218]">
          <div className="text-xs text-zinc-500 dark:text-zinc-400">Ведущий жанр</div>
          <div className="mt-1.5 truncate text-xl font-semibold text-zinc-900 dark:text-zinc-50">
            {stats.topGenre}
          </div>
        </div>
      </div>

      {favoriteMovies.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-12 text-center dark:border-zinc-800 dark:bg-[#111218]">
          <Heart className="mx-auto h-10 w-10 text-zinc-400 dark:text-zinc-600" />
          <h2 className="mt-4 font-editorial text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
            Список «Избранное» пока пуст
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
            Нажмите на значок сердечка на любой карточке фильма в каталоге или на главной странице,
            чтобы сохранить картину и настроить рекомендации под свой вкус.
          </p>
          <button
            type="button"
            onClick={onGoToCatalog}
            className="mt-6 rounded-lg bg-[#F2B705] px-5 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
          >
            Перейти к каталогу Кинопоиска
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {favoriteMovies.map(movie => {
            const userRating = activeViewer.ratings[movie.id] ?? 0;
            return (
              <article
                key={movie.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white transition-colors hover:border-[#F2B705]/70 dark:border-zinc-800/90 dark:bg-[#111218]"
              >
                <div className="relative aspect-[3/4] w-full overflow-hidden">
                  <MoviePoster movie={movie} className="h-full w-full" />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />

                  <button
                    type="button"
                    onClick={() => void onToggleFavorite(movie.id)}
                    aria-label={`Убрать ${movie.title} из избранного`}
                    aria-pressed="true"
                    className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/75 text-[#F2B705] transition-transform hover:scale-105"
                  >
                    <Heart className="h-4 w-4 fill-current" />
                  </button>

                  <button
                    type="button"
                    onClick={() => openModal(movie.id, 'trailer')}
                    aria-label={`Смотреть трейлер ${movie.title}`}
                    className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#F2B705] text-zinc-950 opacity-0 shadow-lg transition-all duration-200 group-hover:opacity-100 hover:scale-105 focus-visible:opacity-100"
                  >
                    <Play className="ml-0.5 h-5 w-5 fill-current" />
                  </button>

                  <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                    {movie.kinopoiskId && (
                      <div className="font-mono-code text-[11px] font-medium text-[#F2B705]">
                        КП #{movie.kinopoiskId} · {movie.imdbRating}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => openModal(movie.id, 'trailer')}
                      className="mt-0.5 block text-left font-editorial text-lg font-semibold leading-snug text-white hover:text-[#F2B705]"
                    >
                      {movie.title}
                    </button>
                    <div className="mt-1 text-xs text-zinc-300">
                      {movie.year} · {movie.durationMin} мин · {movie.genres.slice(0, 2).join(', ')}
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
                      onClick={() => openModal(movie.id, 'trailer')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:underline dark:text-[#F2B705]"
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

      {/* Related Recommendations based on Favorites */}
      {relatedRecs.length > 0 && (
        <section className="mt-14 border-t border-zinc-200 pt-10 dark:border-zinc-800/80">
          <div className="mb-6">
            <h2 className="font-editorial text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
              Рекомендации на основе вашего Избранного
            </h2>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Сервер подобрал эти картины с учётом жанров, режиссёров и латентных векторов ваших
              избранных фильмов.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {relatedRecs.map(rec => (
              <div
                key={rec.movie.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#111218]"
              >
                <div className="relative aspect-[3/4] w-full overflow-hidden">
                  <MoviePoster movie={rec.movie} className="h-full w-full" />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />

                  <button
                    type="button"
                    onClick={() => void onToggleFavorite(rec.movie.id)}
                    aria-label={`Добавить ${rec.movie.title} в избранное`}
                    className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/65 text-zinc-200 transition-colors hover:text-[#F2B705]"
                  >
                    <Heart className="h-4 w-4" />
                  </button>

                  <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                    <div className="font-mono-code text-[11px] font-semibold text-[#F2B705]">
                      Совпадение {rec.finalScore.toFixed(1)}%
                    </div>
                    <button
                      type="button"
                      onClick={() => openModal(rec.movie.id, 'trailer')}
                      className="mt-0.5 block text-left font-editorial text-lg font-semibold leading-snug text-white hover:text-[#F2B705]"
                    >
                      {rec.movie.title}
                    </button>
                  </div>
                </div>
                <div className="p-4 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {rec.explanation}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {modalMovie && (
        <MovieDetailModal
          movie={modalMovie}
          viewer={activeViewer}
          recommendationInfo={modalRecInfo}
          initialMode={modalMode}
          onClose={() => setSelectedMovieId(null)}
          onSelectMovie={next => openModal(next.id, 'trailer')}
          onRateMovie={onRateMovie}
          onWatchProgress={onWatchProgress}
          onToggleWatchlist={onToggleFavorite}
        />
      )}
    </div>
  );
}
