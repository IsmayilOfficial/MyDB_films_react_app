import { Search } from 'lucide-react';
import type { ActiveTab } from '../types/movie';

interface NavbarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenSearch: () => void;
  watchlistCount: number;
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string }> = [
  { id: 'discover', label: 'Discover' },
  { id: 'trending', label: 'Trending' },
  { id: 'popular', label: 'Popular' },
  { id: 'watchlist', label: 'Watchlist' },
];

export function Navbar({ activeTab, onSelectTab, onOpenSearch, watchlistCount }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-[#26262C]/80 bg-[#0A0A0B]/88 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-8 px-5 sm:px-8">
        <button
          type="button"
          onClick={() => onSelectTab('discover')}
          className="font-display whitespace-nowrap shrink-0 cursor-pointer text-xl font-bold tracking-tight text-[#F4F4F5] transition-colors hover:text-[#A3E635] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0A0B] rounded-sm"
        >
          FM Cinema
        </button>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            const displayLabel =
              item.id === 'watchlist' && watchlistCount > 0
                ? `${item.label} (${watchlistCount})`
                : item.label;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative whitespace-nowrap shrink-0 cursor-pointer py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] rounded-sm ${
                  isActive ? 'text-[#F4F4F5]' : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                }`}
              >
                {displayLabel}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 -bottom-[21px] h-[2px] bg-[#A3E635] transition-opacity duration-200 ${
                    isActive ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onOpenSearch}
          className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg bg-[#A3E635] px-4 text-sm font-semibold text-[#0A0A0B] transition-colors hover:bg-[#BEF264] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0A0B]"
        >
          <Search className="h-4 w-4 shrink-0" strokeWidth={2.25} />
          <span>Search</span>
        </button>
      </div>
    </header>
  );
}
