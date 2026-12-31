import { useEffect, useState } from 'react';
import {
  Award,
  BarChart3,
  Bookmark,
  BookOpen,
  CalendarClock,
  CalendarDays,
  Columns2,
  Compass,
  Film,
  Flag,
  GitBranch,
  Globe,
  Grid3x3,
  HelpCircle,
  History,
  Keyboard,
  Layers,
  Menu,
  Moon,
  Sun,
  Target,
  Trophy,
  Tv,
  UserCheck,
  Wand2,
  X,
} from 'lucide-react';
import type { ActiveTab } from '../types/movie';
import type { ThemeMode } from '../hooks/useTheme';

interface MobileBottomNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  watchlistCount: number;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  onOpenShortcuts?: () => void;
}

const MORE_ITEMS: Array<{ id: ActiveTab; label: string; icon: typeof Flag }> = [
  { id: 'festival', label: 'Film Festival', icon: Award },
  { id: 'roadmap', label: 'Universe Roadmaps', icon: GitBranch },
  { id: 'mashup', label: 'Mashup Pitch', icon: Wand2 },
  { id: 'bingo', label: 'Bingo & Awards', icon: Grid3x3 },
  { id: 'pairings', label: 'Double Features', icon: Film },
  { id: 'passport', label: 'World Passport', icon: Globe },
  { id: 'analytics', label: 'Box Office Stats', icon: BarChart3 },
  { id: 'bracket', label: 'Bracket Cup', icon: Trophy },
  { id: 'planner', label: 'Watch Planner', icon: CalendarClock },
  { id: 'journal', label: 'Quotes & Notes', icon: BookOpen },
  { id: 'timeline', label: 'Cinema Timeline', icon: History },
  { id: 'tracker', label: 'Franchises & Directors', icon: Target },
  { id: 'diary', label: 'Viewing Diary', icon: CalendarDays },
  { id: 'tiers', label: 'Tier Lists', icon: Layers },
  { id: 'profile', label: 'Taste Profile & DNA', icon: UserCheck },
  { id: 'quiz', label: 'Trivia & Games', icon: HelpCircle },
  { id: 'compare', label: 'Compare & Showdown', icon: Columns2 },
  { id: 'wheel', label: 'Decision Wheel', icon: Compass },
];

export function MobileBottomNav({
  activeTab,
  onSelectTab,
  watchlistCount,
  theme = 'dark',
  onToggleTheme,
  onOpenShortcuts,
}: MobileBottomNavProps) {
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moreOpen]);

  const isMoreActive = MORE_ITEMS.some((item) => item.id === activeTab);

  const navBtn = (tab: ActiveTab, label: string, Icon: typeof Film) => {
    const active = activeTab === tab && !moreOpen;
    return (
      <button
        key={tab}
        type="button"
        onClick={() => {
          setMoreOpen(false);
          onSelectTab(tab);
        }}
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
    <>
      {moreOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="More navigation options"
          className="fixed inset-0 z-50 md:hidden"
        >
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMoreOpen(false)}
            className="fixed inset-0 cursor-default bg-black/65 backdrop-blur-sm"
          />
          <div className="fixed inset-x-0 bottom-[60px] z-10 rounded-t-2xl border-t border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5 shadow-2xl animate-cinema-in">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[var(--cinema-ink)]">
                Explore FM Cinema
              </h2>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {MORE_ITEMS.map(({ id, label, icon: Icon }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onSelectTab(id);
                    }}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-3 text-left text-xs font-semibold transition-colors ${
                      active
                        ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                        : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]/60'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </div>

            {(onToggleTheme || onOpenShortcuts) && (
              <div className="mt-4 flex gap-2.5 border-t border-[var(--cinema-border)] pt-4">
                {onToggleTheme && (
                  <button
                    type="button"
                    onClick={() => {
                      onToggleTheme();
                      setMoreOpen(false);
                    }}
                    className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] py-2.5 text-xs font-medium text-[var(--cinema-ink)]"
                  >
                    {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                    <span>{theme === 'dark' ? 'Light Theme' : 'Dark Theme'}</span>
                  </button>
                )}
                {onOpenShortcuts && (
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onOpenShortcuts();
                    }}
                    className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] py-2.5 text-xs font-medium text-[var(--cinema-ink)]"
                  >
                    <Keyboard className="h-4 w-4" />
                    <span>Shortcuts</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 flex h-[60px] items-stretch border-t border-[var(--cinema-border)] bg-[var(--cinema-surface)]/95 backdrop-blur-md md:hidden"
      >
        {navBtn('discover', 'Movies', Film)}
        {navBtn('tv', 'TV', Tv)}
        {navBtn('challenges', 'Marathons', Flag)}
        {navBtn('watchlist', 'Saved', Bookmark)}
        <button
          type="button"
          onClick={() => setMoreOpen((prev) => !prev)}
          aria-expanded={moreOpen}
          aria-label="Open more navigation options"
          className={`flex flex-1 cursor-pointer flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--cinema-accent)] ${
            moreOpen || isMoreActive ? 'text-[var(--cinema-accent)]' : 'text-[var(--cinema-muted)]'
          }`}
        >
          {moreOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          <span className="whitespace-nowrap">More</span>
        </button>
      </nav>
    </>
  );
}
