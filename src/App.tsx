import { useCallback, useEffect, useMemo, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import {
  createViewer,
  fetchKinopoiskStatus,
  fetchMovies,
  fetchRecommendations,
  fetchUsers,
  resetViewerProfile,
  submitMovieRating,
  submitWatchEvent,
} from './api/cinemaClient';
import { CinemaApp } from './components/CinemaApp';
import { FavoritesView } from './components/FavoritesView';
import { NewViewerModal } from './components/NewViewerModal';
import { SystemLab, SystemSubTab } from './components/SystemLab';
import { ActiveTab, TopBar } from './components/TopBar';
import type { Movie, RecParams, RecommendationApiResponse, ViewerProfile } from './shared/types';

const THEME_STORAGE_KEY = 'kinorec_theme_v2';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('cinema');
  const [systemSubTab, setSystemSubTab] = useState<SystemSubTab>('debugger');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light') return false;
      return true;
    } catch {
      return true;
    }
  });

  const [downloadingArchive, setDownloadingArchive] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [serverRuntime, setServerRuntime] = useState<'node' | 'netlify'>('node');

  const [movies, setMovies] = useState<Movie[]>([]);
  const [viewers, setViewers] = useState<ViewerProfile[]>([]);
  const [activeViewerId, setActiveViewerId] = useState<string>('u_scifi');
  const [recParams, setRecParams] = useState<RecParams>({
    mode: 'hybrid',
    alphaCF: 0.55,
    betaContent: 0.30,
    gammaNovelty: 0.15,
    topK: 8,
  });
  const [recResponse, setRecResponse] = useState<RecommendationApiResponse | null>(null);
  const [loadingBoot, setLoadingBoot] = useState(true);
  const [loadingRecs, setLoadingRecs] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);
  const [showNewViewerModal, setShowNewViewerModal] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore
    }
  }, [darkMode]);

  useEffect(() => {
    let cancelled = false;
    let pollTimer: number | null = null;
    setLoadingBoot(true);

    const checkBackgroundSync = () => {
      void fetchKinopoiskStatus()
        .then(st => {
          if (cancelled) return;
          if (st.runtime) setServerRuntime(st.runtime);
          if (!st.configured) return;
          if (st.syncing) {
            pollTimer = window.setTimeout(checkBackgroundSync, 1500);
          } else if (st.runtime !== 'netlify') {
            void fetchMovies().then(fresh => {
              if (!cancelled) setMovies(fresh);
            });
          }
        })
        .catch(() => {
          // Ignore
        });
    };

    Promise.all([fetchMovies(), fetchUsers()])
      .then(([moviesList, usersList]) => {
        if (cancelled) return;
        setMovies(moviesList);
        setViewers(usersList);
        if (usersList.length > 0 && !usersList.some(u => u.id === activeViewerId)) {
          setActiveViewerId(usersList[0].id);
        }
        checkBackgroundSync();
      })
      .catch(err => {
        if (!cancelled) {
          setBootError(err instanceof Error ? err.message : 'Ошибка загрузки данных сервера');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingBoot(false);
      });

    return () => {
      cancelled = true;
      if (pollTimer !== null) window.clearTimeout(pollTimer);
    };
  }, []);

  const refreshRecommendations = useCallback(async (userId: string, params: RecParams) => {
    if (!userId) return;
    setLoadingRecs(true);
    try {
      const res = await fetchRecommendations(userId, {
        mode: params.mode,
        alpha: params.alphaCF,
        beta: params.betaContent,
        gamma: params.gammaNovelty,
        k: params.topK,
      });
      setRecResponse(res);
    } catch {
      // Keep previous
    } finally {
      setLoadingRecs(false);
    }
  }, []);

  useEffect(() => {
    if (viewers.length === 0) return;
    void refreshRecommendations(activeViewerId, recParams);
  }, [activeViewerId, recParams, viewers, movies.length, refreshRecommendations]);

  const activeViewer = useMemo(
    () => viewers.find(v => v.id === activeViewerId) ?? viewers[0] ?? null,
    [viewers, activeViewerId]
  );

  const replaceViewerInState = (updated: ViewerProfile) => {
    setViewers(prev => prev.map(v => (v.id === updated.id ? updated : v)));
  };

  const handleRateMovie = async (movieId: string, rating: number | null) => {
    if (!activeViewer) return;
    const updated = await submitMovieRating(activeViewer.id, movieId, rating);
    replaceViewerInState(updated);
  };

  const handleWatchProgress = async (
    movieId: string,
    ratio: number,
    device: 'web' | 'smart_tv' | 'mobile'
  ) => {
    if (!activeViewer) return;
    const updated = await submitWatchEvent({
      userId: activeViewer.id,
      movieId,
      action: ratio >= 0.85 ? 'complete' : 'progress',
      watchRatio: ratio,
      deviceType: device,
    });
    replaceViewerInState(updated);
  };

  const handleToggleWatchlist = async (movieId: string) => {
    if (!activeViewer) return;
    const updated = await submitWatchEvent({
      userId: activeViewer.id,
      movieId,
      action: 'watchlist',
    });
    replaceViewerInState(updated);
  };

  const handleMovieUpsert = useCallback((upserted: Movie) => {
    setMovies(prev => {
      const exists = prev.some(m => m.id === upserted.id);
      if (exists) {
        return prev.map(m => (m.id === upserted.id ? upserted : m));
      }
      return [upserted, ...prev];
    });
  }, []);

  const handleCreateViewer = async (payload: {
    name: string;
    ageLimit: number;
    preferredGenres: string[];
    subscriptionTier: 'basic' | 'premium' | 'family';
  }) => {
    const created = await createViewer(payload);
    setViewers(prev => [...prev, created]);
    setActiveViewerId(created.id);
    setActiveTab('cinema');
  };

  const handleResetViewer = async (userId: string) => {
    const updated = await resetViewerProfile(userId);
    replaceViewerInState(updated);
  };

  const handleDownloadArchive = async () => {
    if (downloadingArchive) return;
    setDownloadingArchive(true);
    setArchiveError(null);
    try {
      const res = await fetch('/api/v1/project-archive', { credentials: 'same-origin' });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('zip')) {
        throw new Error('Не удалось получить архив проекта');
      }
      const blob = await res.blob();
      if (blob.size < 100) {
        throw new Error('Архив оказался пустым');
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'kinorec-project.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (err) {
      setArchiveError(err instanceof Error ? err.message : 'Ошибка скачивания архива');
    } finally {
      setDownloadingArchive(false);
    }
  };

  const handleSelectTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenSystemSubTab = (sub: SystemSubTab) => {
    setSystemSubTab(sub);
    handleSelectTab('system');
  };

  return (
    <div id="top" className="min-h-screen bg-stone-50 text-zinc-900 dark:bg-[#070709] dark:text-zinc-100">
      <TopBar
        activeTab={activeTab}
        favoritesCount={activeViewer?.watchlist.length ?? 0}
        onSelectTab={handleSelectTab}
        onNewViewer={() => setShowNewViewerModal(true)}
      />

      {/* Secondary Workspace Bar */}
      <div className="no-print border-b border-zinc-200/80 bg-zinc-100/70 dark:border-zinc-800/80 dark:bg-[#0B0C10]">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-6 py-2 text-xs lg:px-10">
          <div className="flex items-center gap-2 truncate text-zinc-500 dark:text-zinc-400">
            <span>Каталог Кинопоиска с двухэтапным модулем рекомендаций</span>
            {activeViewer && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-zinc-800 dark:text-zinc-200">
                  {activeViewer.name}
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setDarkMode(d => !d)}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 whitespace-nowrap shrink-0 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            {darkMode ? (
              <>
                <Sun className="h-3.5 w-3.5 text-[#F2B705]" />
                <span>Светлая бумага</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-zinc-600" />
                <span>Кинозал</span>
              </>
            )}
          </button>
        </div>
      </div>

      {loadingBoot ? (
        <div className="mx-auto max-w-[1440px] px-6 py-16 lg:px-10">
          <div className="h-72 animate-pulse rounded-2xl bg-zinc-200 dark:bg-zinc-900" />
        </div>
      ) : bootError || !activeViewer ? (
        <div className="mx-auto max-w-xl px-6 py-16 text-center">
          <p className="text-sm font-medium text-red-600 dark:text-red-400">
            {bootError ?? 'Не удалось загрузить профили зрителей'}
          </p>
        </div>
      ) : (
        <>
          {activeTab === 'cinema' && (
            <CinemaApp
              movies={movies}
              viewers={viewers}
              activeViewer={activeViewer}
              recResponse={recResponse}
              loadingRecs={loadingRecs}
              onSelectViewer={setActiveViewerId}
              onRateMovie={handleRateMovie}
              onWatchProgress={handleWatchProgress}
              onToggleWatchlist={handleToggleWatchlist}
              onMovieImported={handleMovieUpsert}
              onMoviesSynced={setMovies}
              onOpenDebugger={() => handleOpenSystemSubTab('debugger')}
              onOpenFavorites={() => handleSelectTab('favorites')}
            />
          )}

          {activeTab === 'favorites' && (
            <FavoritesView
              movies={movies}
              activeViewer={activeViewer}
              recResponse={recResponse}
              onRateMovie={handleRateMovie}
              onWatchProgress={handleWatchProgress}
              onToggleFavorite={handleToggleWatchlist}
              onGoToCatalog={() => handleSelectTab('cinema')}
            />
          )}

          {activeTab === 'system' && (
            <SystemLab
              subTab={systemSubTab}
              onSelectSubTab={setSystemSubTab}
              movies={movies}
              viewers={viewers}
              activeViewer={activeViewer}
              recParams={recParams}
              recResponse={recResponse}
              onSelectViewer={setActiveViewerId}
              onUpdateParams={setRecParams}
              onRateMovie={handleRateMovie}
              onResetViewer={handleResetViewer}
            />
          )}
        </>
      )}

      {showNewViewerModal && (
        <NewViewerModal
          onClose={() => setShowNewViewerModal(false)}
          onCreate={handleCreateViewer}
        />
      )}

      <footer className="no-print mt-12 border-t border-zinc-200 bg-white py-8 dark:border-zinc-800/80 dark:bg-[#070709]">
        <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-4 px-6 text-xs text-zinc-500 sm:flex-row sm:items-center lg:px-10 dark:text-zinc-400">
          <div>
            КиноРек · Онлайн-кинотеатр с рекомендательной системой ({new Date().getFullYear()})
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => handleSelectTab('cinema')}
              className="hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              Кинотеатр
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('favorites')}
              className="hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              Избранное
            </button>
            <button
              type="button"
              onClick={() => handleOpenSystemSubTab('debugger')}
              className="hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              Отладка API
            </button>
            {serverRuntime !== 'netlify' && (
              <button
                type="button"
                onClick={() => void handleDownloadArchive()}
                disabled={downloadingArchive}
                className="font-medium text-amber-700 hover:underline disabled:opacity-50 dark:text-[#F2B705]"
              >
                {downloadingArchive ? 'Формирование архива...' : 'Скачать проект (.ZIP)'}
              </button>
            )}
            {archiveError && (
              <span className="text-red-500">{archiveError}</span>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
