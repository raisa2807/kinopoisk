import { useEffect, useState } from 'react';
import { Check, Film, Play, Plus, RefreshCw, Search, X } from 'lucide-react';
import {
  fetchKinopoiskCollections,
  fetchKinopoiskFilm,
  fetchKinopoiskStatus,
  importKinopoiskFilm,
  searchKinopoisk,
  syncAllKinopoiskMovies,
} from '../api/cinemaClient';
import type { KinopoiskFilmDetail, KinopoiskSearchItem, Movie } from '../shared/types';
import { KinopoiskVideoPlayer } from './KinopoiskVideoPlayer';

interface KinopoiskExplorerProps {
  existingMovies: Movie[];
  onMovieImported: (movie: Movie) => void;
  onCatalogSynced?: (movies: Movie[]) => void;
}

const COLLECTIONS = [
  { id: 'TOP_POPULAR_MOVIES', label: 'Популярное сейчас' },
  { id: 'TOP_250_MOVIES', label: 'Топ-250 Кинопоиска' },
  { id: 'COMICS_THEME', label: 'Фантастика и комиксы' },
];

export function KinopoiskExplorer({
  existingMovies,
  onMovieImported,
  onCatalogSynced,
}: KinopoiskExplorerProps) {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [collectionType, setCollectionType] = useState('TOP_POPULAR_MOVIES');
  const [searchInput, setSearchInput] = useState('');
  const [items, setItems] = useState<KinopoiskSearchItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncingAll, setSyncingAll] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [previewFilm, setPreviewFilm] = useState<KinopoiskFilmDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [importingId, setImportingId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchKinopoiskStatus()
      .then(st => {
        if (!cancelled) setConfigured(st.configured);
      })
      .catch(() => {
        if (!cancelled) setConfigured(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!configured) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchKinopoiskCollections(collectionType, 1)
      .then(res => {
        if (!cancelled) setItems(res);
      })
      .catch(err => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Ошибка загрузки');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [configured, collectionType]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configured) return;
    const q = searchInput.trim();
    if (!q) return;
    setLoading(true);
    setError(null);
    try {
      const res = await searchKinopoisk(q);
      setItems(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка поиска');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenPreview = async (kpId: number) => {
    setLoadingDetail(true);
    setError(null);
    try {
      const detail = await fetchKinopoiskFilm(kpId);
      setPreviewFilm(detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось загрузить детали фильма');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleImport = async (kpId: number) => {
    setImportingId(kpId);
    setError(null);
    try {
      const res = await importKinopoiskFilm(kpId);
      onMovieImported(res.movie);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось импортировать фильм');
    } finally {
      setImportingId(null);
    }
  };

  const handleSyncAll = async () => {
    setSyncingAll(true);
    setError(null);
    setSyncMessage(null);
    try {
      const res = await syncAllKinopoiskMovies();
      onCatalogSynced?.(res.movies);
      setSyncMessage(`Каталог обновлён с Кинопоиска: всего ${res.total} фильмов с постерами и трейлерами.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось синхронизировать каталог');
    } finally {
      setSyncingAll(false);
    }
  };

  const importedKpIds = new Set(existingMovies.map(m => m.kinopoiskId).filter(Boolean));

  if (configured === null) {
    return (
      <section className="mb-14 border-t border-zinc-200 pt-10 dark:border-zinc-800/80">
        <div className="h-32 animate-pulse rounded-xl bg-zinc-200 dark:bg-zinc-900" />
      </section>
    );
  }

  return (
    <section
      aria-labelledby="kinopoisk-api-heading"
      className="mb-14 border-t border-zinc-200 pt-10 dark:border-zinc-800/80"
    >
      <div className="mb-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <div className="text-xs font-medium text-amber-700 dark:text-[#F2B705]">
            Внешняя интеграция · Kinopoisk Unofficial API
          </div>
          <h2
            id="kinopoisk-api-heading"
            className="mt-1 font-editorial text-2xl font-semibold text-zinc-900 sm:text-3xl dark:text-zinc-50"
          >
            Каталог и трейлеры Кинопоиска
          </h2>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Поиск реальных фильмов, просмотр трейлеров из базы Кинопоиска и импорт в движок
            рекомендаций (с автоматическим расчётом латентных признаков).
          </p>
        </div>

        {configured && (
          <form onSubmit={handleSearch} className="flex w-full gap-2 lg:w-96">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                value={searchInput}
                onChange={e => setSearchInput(e.target.value)}
                placeholder="Поиск по базе Кинопоиска..."
                className="w-full rounded-lg border border-zinc-300 bg-white py-2 pl-9 pr-3 text-sm text-zinc-900 focus:border-[#F2B705] focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-[#F2B705] px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400 whitespace-nowrap shrink-0"
            >
              Найти
            </button>
          </form>
        )}
      </div>

      {!configured ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111218]">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                <Film className="h-4 w-4 text-[#F2B705]" />
                <span>Серверный прокси Kinopoisk API готов к работе</span>
              </div>
              <p className="max-w-2xl text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                Чтобы загружать реальные постеры, рейтинги и трейлеры с{' '}
                <code className="font-mono-code text-zinc-800 dark:text-zinc-200">
                  kinopoiskapiunofficial.tech
                </code>
                , добавьте секрет{' '}
                <code className="font-mono-code font-semibold text-amber-700 dark:text-[#F2B705]">
                  KINOPOISK_API_KEY
                </code>{' '}
                в панели Secrets (Настройки → Secrets) и перезапустите сервер. Ключ хранится строго
                на сервере и не передаётся в браузер.
              </p>
            </div>
            <span className="font-mono-code text-xs text-zinc-500 whitespace-nowrap shrink-0">
              GET /api/v1/kinopoisk/status → configured: false
            </span>
          </div>
        </div>
      ) : (
        <>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-zinc-200/70 p-1 dark:bg-zinc-900">
              {COLLECTIONS.map(col => (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setCollectionType(col.id);
                  }}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    collectionType === col.id && !searchInput
                      ? 'bg-white text-zinc-950 shadow-sm dark:bg-[#F2B705] dark:text-zinc-950 dark:font-semibold'
                      : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  {col.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={syncingAll}
              onClick={() => void handleSyncAll()}
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 disabled:opacity-60 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[#F2B705] ${syncingAll ? 'animate-spin' : ''}`} />
              <span>{syncingAll ? 'Синхронизация...' : 'Загрузить Топ-250 и Популярное в каталог'}</span>
            </button>
          </div>

          {syncMessage && (
            <div className="mb-5 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
              {syncMessage}
            </div>
          )}

          {error && (
            <div className="mb-5 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
              {error}
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-6">
              {[0, 1, 2, 3, 4, 5].map(i => (
                <div
                  key={i}
                  className="aspect-[3/4] animate-pulse rounded-xl bg-zinc-200 dark:bg-zinc-900"
                />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-[#111218] dark:text-zinc-400">
              По запросу ничего не найдено в базе Кинопоиска.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-6">
              {items.map(item => {
                const isImported = importedKpIds.has(item.kinopoiskId);
                return (
                  <article
                    key={item.kinopoiskId}
                    className="group flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#111218]"
                  >
                    <button
                      type="button"
                      onClick={() => void handleOpenPreview(item.kinopoiskId)}
                      className="relative aspect-[3/4] w-full overflow-hidden bg-zinc-900 text-left"
                    >
                      {item.posterUrl ? (
                        <img
                          src={item.posterUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs text-zinc-500">
                          Нет постера
                        </div>
                      )}
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
                      <div className="absolute inset-x-0 bottom-0 p-3 text-white">
                        {item.ratingKinopoisk && (
                          <div className="font-mono-code text-[11px] font-semibold text-[#F2B705]">
                            КП {item.ratingKinopoisk.toFixed(1)}
                          </div>
                        )}
                        <div className="mt-0.5 line-clamp-2 text-xs font-semibold leading-snug">
                          {item.title}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center justify-between gap-2 p-2.5">
                      <button
                        type="button"
                        onClick={() => void handleOpenPreview(item.kinopoiskId)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-700 hover:text-[#F2B705] dark:text-zinc-300"
                      >
                        <Play className="h-3 w-3" />
                        <span>Трейлер</span>
                      </button>

                      <button
                        type="button"
                        disabled={isImported || importingId === item.kinopoiskId}
                        onClick={() => void handleImport(item.kinopoiskId)}
                        className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold transition-colors ${
                          isImported
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'bg-[#F2B705] text-zinc-950 hover:bg-amber-400 disabled:opacity-60'
                        }`}
                      >
                        {isImported ? (
                          <>
                            <Check className="h-3 w-3" />
                            <span>В базе</span>
                          </>
                        ) : (
                          <>
                            <Plus className="h-3 w-3" />
                            <span>{importingId === item.kinopoiskId ? '...' : 'В каталог'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Kinopoisk Film & Trailer Preview Modal */}
      {(previewFilm || loadingDetail) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-zinc-800 bg-[#0D0E12] p-6 text-white shadow-2xl">
            <button
              type="button"
              onClick={() => setPreviewFilm(null)}
              aria-label="Закрыть"
              className="absolute right-4 top-4 rounded-full bg-zinc-900 p-2 text-zinc-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            {loadingDetail || !previewFilm ? (
              <div className="h-72 animate-pulse rounded-xl bg-zinc-900" />
            ) : (
              <div className="space-y-5">
                <div>
                  <div className="text-xs font-mono-code text-[#F2B705]">
                    KINOPOISK ID: {previewFilm.kinopoiskId}
                    {previewFilm.ratingKinopoisk ? ` · КП ${previewFilm.ratingKinopoisk}` : ''}
                    {previewFilm.ratingImdb ? ` · IMDb ${previewFilm.ratingImdb}` : ''}
                  </div>
                  <h3 className="mt-1 font-editorial text-2xl font-semibold text-white">
                    {previewFilm.title}
                  </h3>
                  <div className="mt-1 text-xs text-zinc-400">
                    {previewFilm.year ?? ''} · {previewFilm.genres.join(', ')}
                    {previewFilm.filmLength ? ` · ${previewFilm.filmLength} мин` : ''}
                  </div>
                </div>

                {(() => {
                  const embedSrc = previewFilm.videos.find(v => v.embedUrl)?.embedUrl;
                  return embedSrc ? (
                    <KinopoiskVideoPlayer
                      src={embedSrc}
                      title={previewFilm.title}
                      posterUrl={previewFilm.posterUrl ?? undefined}
                      autoPlay
                    />
                  ) : null;
                })() ?? (
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 text-xs text-zinc-400">
                    В ответе Kinopoisk API для этого фильма нет видеопотока трейлера.
                    Импортируйте фильм в каталог КиноРек, чтобы смотреть его в проигрывателе
                    приложения и получать рекомендации на его основе.
                  </div>
                )}

                <p className="text-sm leading-relaxed text-zinc-300">{previewFilm.description}</p>

                <div className="flex flex-wrap items-center justify-end gap-3 border-t border-zinc-800 pt-4">
                  <button
                    type="button"
                    disabled={
                      importedKpIds.has(previewFilm.kinopoiskId) ||
                      importingId === previewFilm.kinopoiskId
                    }
                    onClick={() => void handleImport(previewFilm.kinopoiskId)}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#F2B705] px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400 disabled:opacity-60"
                  >
                    <Plus className="h-4 w-4" />
                    <span>
                      {importedKpIds.has(previewFilm.kinopoiskId)
                        ? 'Уже в каталоге КиноРек'
                        : 'Импортировать в рекомендации'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
