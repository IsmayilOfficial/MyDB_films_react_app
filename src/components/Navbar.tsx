import { useEffect, useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  Bookmark,
  BookOpen,
  CalendarClock,
  CalendarDays,
  ChevronDown,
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
  Moon,
  Pin,
  Popcorn,
  Search,
  Sparkles,
  Sun,
  Target,
  Trophy,
  UserCheck,
  Wand2,
} from 'lucide-react';
import type { AccentColor, ActiveTab, CardDensity, CustomList, RatingScale } from '../types/movie';
import type { ThemeMode } from '../hooks/useTheme';
import { AppearancePopover } from './AppearancePopover';

interface NavbarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenSearch: () => void;
  onOpenShortcuts: () => void;
  watchlistCount: number;
  compareCount: number;
  theme: ThemeMode;
  onToggleTheme: () => void;
  accent?: AccentColor;
  density?: CardDensity;
  ratingScale?: RatingScale;
  heroAutoPlayTrailer?: boolean;
  spoilerFree?: boolean;
  showWatchedBadge?: boolean;
  showRatingBadge?: boolean;
  showEpisodeBadge?: boolean;
  onChangeAccent?: (accent: AccentColor) => void;
  onChangeDensity?: (density: CardDensity) => void;
  onChangeRatingScale?: (scale: RatingScale) => void;
  onToggleHeroAutoPlay?: () => void;
  onToggleSpoilerFree?: () => void;
  onToggleWatchedBadge?: () => void;
  onToggleRatingBadge?: () => void;
  onToggleEpisodeBadge?: () => void;
  onOpenMoodFinder?: () => void;
  onOpenIntermission?: () => void;
  pinnedLists?: CustomList[];
  onSelectPinnedList?: (listId: string) => void;
}

type MenuGroup = 'library' | 'play';

interface DropdownItem {
  id: ActiveTab;
  label: string;
  description: string;
  icon: typeof Bookmark;
}

const LIBRARY_ITEMS: DropdownItem[] = [
  { id: 'watchlist', label: 'Saved Watchlist', description: 'Live search, mood picks & club sheets', icon: Bookmark },
  { id: 'festival', label: 'Film Festival Hub', description: 'Custom schedules, poster PNG & guides', icon: Award },
  { id: 'passport', label: 'World Passport', description: 'Interactive map & country stamps', icon: Globe },
  { id: 'analytics', label: 'Box Office Analytics', description: 'Budgets, ROI multiples & scatter plots', icon: BarChart3 },
  { id: 'planner', label: 'Watch Planner', description: 'Weekly schedule, .ics & double features', icon: CalendarClock },
  { id: 'journal', label: 'Quotes & Notes Journal', description: 'Searchable quotes, reviews & spoilers', icon: BookOpen },
  { id: 'timeline', label: 'Cinema Timeline', description: 'Decade-by-decade poster explorer', icon: History },
  { id: 'roadmap', label: 'Universe Roadmaps', description: 'Watch-order paths & story chronologies', icon: GitBranch },
  { id: 'tracker', label: 'Franchises & Directors', description: 'Progress rings & watch time calculator', icon: Target },
  { id: 'challenges', label: 'Marathons & Challenges', description: 'Curated watch lists & progress', icon: Flag },
  { id: 'pairings', label: 'Double Features', description: 'Curated themed back-to-back movie bills', icon: Film },
  { id: 'diary', label: 'Viewing Diary', description: 'Calendar, charts & Year in Review', icon: CalendarDays },
  { id: 'tiers', label: 'Tier Lists', description: 'Rank favorites across S–D tiers', icon: Layers },
  { id: 'profile', label: 'Taste Profile & DNA', description: 'Radar chart PNG, Top 4 & match finder', icon: UserCheck },
];

const PLAY_ITEMS: DropdownItem[] = [
  { id: 'bingo', label: 'Bingo & Awards', description: '5×5 challenge cards, ballots & PNGs', icon: Grid3x3 },
  { id: 'bracket', label: 'Bracket Cup', description: '8/16-title tournament & PNG export', icon: Trophy },
  { id: 'quiz', label: 'Trivia & Games', description: 'Blind Rank, Six Degrees & Quote Guess', icon: HelpCircle },
  { id: 'mashup', label: 'Movie Mashup Studio', description: 'Fuse titles into pitch cards & loglines', icon: Wand2 },
  { id: 'compare', label: 'Compare & Showdown', description: 'Up to 4 titles or Director showdown', icon: Columns2 },
  { id: 'wheel', label: 'Decision Wheel', description: 'Spin to pick movie night winner', icon: Compass },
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
  accent = 'lime',
  density = 'comfortable',
  ratingScale = '10',
  heroAutoPlayTrailer = false,
  spoilerFree = false,
  showWatchedBadge = true,
  showRatingBadge = true,
  showEpisodeBadge = true,
  onChangeAccent,
  onChangeDensity,
  onChangeRatingScale,
  onToggleHeroAutoPlay,
  onToggleSpoilerFree,
  onToggleWatchedBadge,
  onToggleRatingBadge,
  onToggleEpisodeBadge,
  onOpenMoodFinder,
  onOpenIntermission,
  pinnedLists = [],
  onSelectPinnedList,
}: NavbarProps) {
  const [openMenu, setOpenMenu] = useState<MenuGroup | null>(null);
  const navRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenu]);

  const isLibraryActive = LIBRARY_ITEMS.some((i) => i.id === activeTab);
  const isPlayActive = PLAY_ITEMS.some((i) => i.id === activeTab);

  const selectAndClose = (tab: ActiveTab) => {
    setOpenMenu(null);
    onSelectTab(tab);
  };

  const renderDropdown = (group: MenuGroup, label: string, items: DropdownItem[], isGroupActive: boolean, badgeCount: number) => {
    const isOpen = openMenu === group;
    return (
      <div className="relative">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-haspopup="menu"
          onClick={() => setOpenMenu((prev) => (prev === group ? null : group))}
          className={`relative inline-flex whitespace-nowrap shrink-0 cursor-pointer items-center gap-1 py-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cinema-accent)] rounded-sm ${
            isGroupActive || isOpen
              ? 'text-[var(--cinema-ink)]'
              : 'text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
          }`}
        >
          <span>{badgeCount > 0 ? `${label} (${badgeCount})` : label}</span>
          <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`} />
          <span
            aria-hidden="true"
            className={`absolute inset-x-0 -bottom-[21px] h-[2px] bg-[var(--cinema-accent)] transition-opacity duration-200 ${
              isGroupActive ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </button>

        {isOpen && (
          <div
            role="menu"
            className="absolute left-0 top-[calc(100%+14px)] z-50 w-72 overflow-hidden rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-1.5 shadow-2xl animate-cinema-in"
          >
            {items.map((item) => {
              const Icon = item.icon;
              const isItemActive = activeTab === item.id;
              const count =
                item.id === 'watchlist' ? watchlistCount : item.id === 'compare' ? compareCount : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  onClick={() => selectAndClose(item.id)}
                  className={`flex w-full cursor-pointer items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${
                    isItemActive
                      ? 'bg-[var(--cinema-accent-soft)] text-[var(--cinema-ink)]'
                      : 'text-[var(--cinema-ink)] hover:bg-[var(--cinema-surface-hover)]'
                  }`}
                >
                  <div
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
                      isItemActive
                        ? 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                        : 'bg-[var(--cinema-surface-subtle)] text-[var(--cinema-muted)]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{item.label}</span>
                      {count > 0 && (
                        <span className="font-data rounded bg-[var(--cinema-accent)]/15 px-1.5 py-0.5 text-[10px] font-bold text-[var(--cinema-accent)]">
                          {count}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--cinema-muted)]">{item.description}</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--cinema-border)] bg-[var(--cinema-bg)]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-4 px-5 sm:px-8">
        <button
          type="button"
          onClick={() => selectAndClose('discover')}
          className="font-display whitespace-nowrap shrink-0 cursor-pointer text-xl font-bold tracking-tight text-[var(--cinema-ink)] transition-colors hover:text-[var(--cinema-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cinema-accent)] rounded-sm"
        >
          FM Cinema
        </button>

        <nav ref={navRef} aria-label="Primary" className="hidden md:flex items-center gap-7 text-sm font-medium">
          <button
            type="button"
            onClick={() => selectAndClose('discover')}
            className={`relative whitespace-nowrap shrink-0 cursor-pointer py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cinema-accent)] rounded-sm ${
              activeTab === 'discover'
                ? 'text-[var(--cinema-ink)]'
                : 'text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
            }`}
          >
            Discover
            <span
              aria-hidden="true"
              className={`absolute inset-x-0 -bottom-[21px] h-[2px] bg-[var(--cinema-accent)] transition-opacity duration-200 ${
                activeTab === 'discover' ? 'opacity-100' : 'opacity-0'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => selectAndClose('tv')}
            className={`relative whitespace-nowrap shrink-0 cursor-pointer py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cinema-accent)] rounded-sm ${
              activeTab === 'tv'
                ? 'text-[var(--cinema-ink)]'
                : 'text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
            }`}
          >
            TV Shows
            <span
              aria-hidden="true"
              className={`absolute inset-x-0 -bottom-[21px] h-[2px] bg-[var(--cinema-accent)] transition-opacity duration-200 ${
                activeTab === 'tv' ? 'opacity-100' : 'opacity-0'
              }`}
            />
          </button>

          {renderDropdown('library', 'Library', LIBRARY_ITEMS, isLibraryActive, watchlistCount)}
          {renderDropdown('play', 'Play', PLAY_ITEMS, isPlayActive, compareCount)}
          {pinnedLists.slice(0, 2).map((pl) => (
            <button
              key={pl.id}
              type="button"
              onClick={() => {
                setOpenMenu(null);
                onSelectPinnedList?.(pl.id);
              }}
              className="hidden xl:inline-flex whitespace-nowrap shrink-0 cursor-pointer items-center gap-1 rounded-md border border-[var(--cinema-accent)]/40 bg-[var(--cinema-accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--cinema-accent)] hover:border-[var(--cinema-accent)]"
            >
              <Pin className="h-3 w-3" />
              <span>{pl.name}</span>
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenMoodFinder && (
            <button
              type="button"
              onClick={onOpenMoodFinder}
              title="What to Watch Mood Finder (F)"
              aria-label="Open What to Watch Mood Finder"
              className="hidden lg:inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3 text-xs font-semibold text-[var(--cinema-ink)] transition-colors hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-accent)]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
              <span>Pick For Me</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => selectAndClose('profile')}
            aria-label="Open Taste Profile & Badges"
            title="Taste Profile & Badges (9)"
            className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cinema-accent)] ${
              activeTab === 'profile'
                ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
            }`}
          >
            <UserCheck className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onOpenShortcuts}
            aria-label="Keyboard shortcuts"
            title="Keyboard shortcuts (?)"
            className="hidden sm:flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] transition-colors hover:text-[var(--cinema-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cinema-accent)]"
          >
            <Keyboard className="h-4 w-4" />
          </button>

          {onOpenIntermission && (
            <button
              type="button"
              onClick={onOpenIntermission}
              aria-label="Intermission timer and snack checklist"
              title="Intermission Timer & Snacks"
              className="hidden sm:flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] transition-colors hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cinema-accent)]"
            >
              <Popcorn className="h-4 w-4" />
            </button>
          )}

          {onChangeAccent && onChangeDensity && onToggleHeroAutoPlay ? (
            <AppearancePopover
              theme={theme}
              accent={accent}
              density={density}
              ratingScale={ratingScale}
              heroAutoPlayTrailer={heroAutoPlayTrailer}
              spoilerFree={spoilerFree}
              showWatchedBadge={showWatchedBadge}
              showRatingBadge={showRatingBadge}
              showEpisodeBadge={showEpisodeBadge}
              onToggleTheme={onToggleTheme}
              onChangeAccent={onChangeAccent}
              onChangeDensity={onChangeDensity}
              onChangeRatingScale={onChangeRatingScale}
              onToggleHeroAutoPlay={onToggleHeroAutoPlay}
              onToggleSpoilerFree={onToggleSpoilerFree}
              onToggleWatchedBadge={onToggleWatchedBadge}
              onToggleRatingBadge={onToggleRatingBadge}
              onToggleEpisodeBadge={onToggleEpisodeBadge}
            />
          ) : (
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Light theme (T)' : 'Dark theme (T)'}
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] transition-colors hover:text-[var(--cinema-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cinema-accent)]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSearch}
            className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg bg-[var(--cinema-accent)] px-4 text-sm font-semibold text-[var(--cinema-accent-ink)] transition-colors hover:bg-[var(--cinema-accent-bright)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cinema-accent)]"
          >
            <Search className="h-4 w-4 shrink-0" strokeWidth={2.25} />
            <span className="hidden sm:inline">Search</span>
            <kbd className="font-data hidden lg:inline rounded bg-black/15 px-1.5 py-0.5 text-[10px] font-semibold">
              ⌘K
            </kbd>
          </button>
        </div>
      </div>
    </header>
  );
}
