import { Bookmark, Columns2, Film, Search, Tv } from 'lucide-react';
import type { ActiveTab } from '../types/movie';

interface MobileBottomNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenSearch: () => void;
  watchlistCount: number;
}

export function MobileBottomNav({
  activeTab,
  onSelectTab,
  onOpenSearch,
  watchlistCount,
}: MobileBottomNavProps) {
  const navBtn = (tab: ActiveTab, label: string, Icon: typeof Film) => {
    const active = activeTab === tab;
    return (
      <button
        key={tab}
        type="button"
        onClick={() => onSelectTab(tab)}
        aria-current={active ? 'page' : undefined}
        className={`flex flex-1 cursor-pointer flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--cinema-accent)] ${
          active ? 'text-[var(--cinema-accent)]' : 'text-[var(--cinema-muted)]'
        }`}
      >
        <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.8} />
        <span className="whitespace-nowrap">
          {tab === 'watchlist' && watchlistCount > 0 ? `${label} (${watchlistCount})` : label}
        </span>
      </button>
    );
  };

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 flex h-[60px] items-stretch border-t border-[var(--cinema-border)] bg-[var(--cinema-surface)]/95 backdrop-blur-md md:hidden"
    >
      {navBtn('discover', 'Movies', Film)}
      {navBtn('tv', 'TV', Tv)}
      {navBtn('compare', 'Compare', Columns2)}
      {navBtn('watchlist', 'Saved', Bookmark)}
      <button
        type="button"
        onClick={onOpenSearch}
        className="flex flex-1 cursor-pointer flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium text-[var(--cinema-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--cinema-accent)]"
      >
        <Search className="h-5 w-5" strokeWidth={1.8} />
        <span>Search</span>
      </button>
    </nav>
  );
}
