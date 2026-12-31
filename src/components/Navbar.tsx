import { Keyboard, Moon, Search, Sun } from 'lucide-react';
import type { ActiveTab } from '../types/movie';
import type { ThemeMode } from '../hooks/useTheme';

interface NavbarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenSearch: () => void;
  onOpenShortcuts: () => void;
  watchlistCount: number;
  compareCount: number;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string }> = [
  { id: 'discover', label: 'Discover' },
  { id: 'tv', label: 'TV' },
  { id: 'diary', label: 'Diary' },
  { id: 'tiers', label: 'Tiers' },
  { id: 'compare', label: 'Compare' },
  { id: 'wheel', label: 'Wheel' },
  { id: 'watchlist', label: 'Saved' },
];

export function Navbar({
  activeTab,
  onSelectTab,
  onOpenSearch,
  onOpenShortcuts,
  watchlistCount,
  compareCount,
  theme,
  onToggleTheme,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--cinema-border)] bg-[var(--cinema-bg)]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-4 px-5 sm:px-8">
        <button
          type="button"
          onClick={() => onSelectTab('discover')}
          className="font-display whitespace-nowrap shrink-0 cursor-pointer text-xl font-bold tracking-tight text-[var(--cinema-ink)] transition-colors hover:text-[var(--cinema-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cinema-accent)] rounded-sm"
        >
          FM Cinema
        </button>

        <nav aria-label="Primary" className="hidden md:flex items-center md:gap-4 lg:gap-6 text-sm font-medium">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            const count =
              item.id === 'watchlist' ? watchlistCount : item.id === 'compare' ? compareCount : 0;
            const displayLabel = count > 0 ? `${item.label} (${count})` : item.label;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative whitespace-nowrap shrink-0 cursor-pointer py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cinema-accent)] rounded-sm ${
                  isActive
                    ? 'text-[var(--cinema-ink)]'
                    : 'text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                }`}
              >
                {displayLabel}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 -bottom-[21px] h-[2px] bg-[var(--cinema-accent)] transition-opacity duration-200 ${
                    isActive ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenShortcuts}
            aria-label="Keyboard shortcuts"
            title="Keyboard shortcuts (?)"
            className="hidden sm:flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] transition-colors hover:text-[var(--cinema-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cinema-accent)]"
          >
            <Keyboard className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Light theme (T)' : 'Dark theme (T)'}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] transition-colors hover:text-[var(--cinema-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cinema-accent)]"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenSearch}
            className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg bg-[var(--cinema-accent)] px-4 text-sm font-semibold text-[var(--cinema-accent-ink)] transition-colors hover:bg-[var(--cinema-accent-bright)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cinema-accent)]"
          >
            <Search className="h-4 w-4 shrink-0" strokeWidth={2.25} />
            <span>Search</span>
          </button>
        </div>
      </div>
    </header>
  );
}
