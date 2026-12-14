import { UserPlus } from 'lucide-react';

export type ActiveTab = 'cinema' | 'favorites' | 'system';

interface TopBarProps {
  activeTab: ActiveTab;
  favoritesCount: number;
  onSelectTab: (tab: ActiveTab) => void;
  onNewViewer: () => void;
}

export function TopBar({ activeTab, favoritesCount, onSelectTab, onNewViewer }: TopBarProps) {
  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'cinema', label: 'Кинотеатр' },
    { id: 'favorites', label: `Избранное (${favoritesCount})` },
    { id: 'system', label: 'Система' },
  ];

  return (
    <header className="no-print sticky top-0 z-40 border-b border-zinc-200 bg-white/95 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#070709]/95">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-6 lg:px-10">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="#top"
          onClick={e => {
            e.preventDefault();
            onSelectTab('cinema');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="font-editorial text-xl font-semibold tracking-tight text-zinc-900 whitespace-nowrap shrink-0 dark:text-zinc-50"
        >
          КиноРек
        </a>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav aria-label="Разделы программы" className="hidden md:flex items-center gap-7">
          {navItems.map(item => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F2B705] ${
                  isActive
                    ? 'text-amber-700 dark:text-[#F2B705]'
                    : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-amber-600 dark:bg-[#F2B705]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary CTA */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onNewViewer}
            className="inline-flex items-center gap-2 rounded-lg bg-[#F2B705] px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2B705] whitespace-nowrap shrink-0"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Новый зритель</span>
          </button>
        </div>
      </div>

      {/* Compact mobile nav */}
      <nav
        aria-label="Мобильная навигация"
        className="flex md:hidden items-center justify-between gap-2 overflow-x-auto border-t border-zinc-100 px-4 py-1.5 dark:border-zinc-800/80"
      >
        {navItems.map(item => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 rounded-md transition-colors ${
                isActive
                  ? 'bg-amber-100 text-amber-900 dark:bg-[#F2B705]/20 dark:text-[#F2B705]'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
