import type { Movie, RecParams, RecommendationApiResponse, ViewerProfile } from '../shared/types';
import { ArchitectureExplorer } from './ArchitectureExplorer';
import { MetricsLab } from './MetricsLab';
import { RecSysSimulator } from './RecSysSimulator';

export type SystemSubTab = 'debugger' | 'architecture' | 'metrics';

interface SystemLabProps {
  subTab: SystemSubTab;
  onSelectSubTab: (tab: SystemSubTab) => void;
  movies: Movie[];
  viewers: ViewerProfile[];
  activeViewer: ViewerProfile;
  recParams: RecParams;
  recResponse: RecommendationApiResponse | null;
  onSelectViewer: (userId: string) => void;
  onUpdateParams: (params: RecParams) => void;
  onRateMovie: (movieId: string, rating: number | null) => Promise<void>;
  onResetViewer: (userId: string) => Promise<void>;
}

const SUB_TABS: Array<{ id: SystemSubTab; label: string }> = [
  { id: 'debugger', label: 'Отладка API' },
  { id: 'architecture', label: 'Архитектура' },
  { id: 'metrics', label: 'Метрики и оценка' },
];

export function SystemLab({
  subTab,
  onSelectSubTab,
  movies,
  viewers,
  activeViewer,
  recParams,
  recResponse,
  onSelectViewer,
  onUpdateParams,
  onRateMovie,
  onResetViewer,
}: SystemLabProps) {
  return (
    <div>
      <div className="border-b border-zinc-200 bg-white dark:border-zinc-800/80 dark:bg-[#0D0E12]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-6 py-3 lg:px-10">
          <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Инженерная лаборатория модуля рекомендаций
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-zinc-200/70 p-1 dark:bg-zinc-900">
            {SUB_TABS.map(item => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSubTab(item.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  subTab === item.id
                    ? 'bg-white text-zinc-950 shadow-sm dark:bg-[#F2B705] dark:text-zinc-950 dark:font-semibold'
                    : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {subTab === 'debugger' && (
        <RecSysSimulator
          movies={movies}
          viewers={viewers}
          activeViewer={activeViewer}
          recParams={recParams}
          recResponse={recResponse}
          onSelectViewer={onSelectViewer}
          onUpdateParams={onUpdateParams}
          onRateMovie={onRateMovie}
          onResetViewer={onResetViewer}
        />
      )}

      {subTab === 'architecture' && <ArchitectureExplorer />}
      {subTab === 'metrics' && <MetricsLab />}
    </div>
  );
}
