import { useCallback, useEffect, useState } from 'react';
import type { AccentColor, CardDensity, MediaType, RatingScale, ShelfPreference } from '../types/movie';

const PREFS_KEY = 'fm_cinema_preferences_v1';

export const ACCENT_OPTIONS: Array<{ id: AccentColor; label: string; swatch: string }> = [
  { id: 'lime', label: 'Lime', swatch: '#A3E635' },
  { id: 'amber', label: 'Amber', swatch: '#FBBF24' },
  { id: 'cyan', label: 'Cyan', swatch: '#22D3EE' },
  { id: 'rose', label: 'Rose', swatch: '#FB7185' },
  { id: 'violet', label: 'Violet', swatch: '#A78BFA' },
];

export const DEFAULT_MOVIE_SHELVES: ShelfPreference[] = [
  { id: 'smart-picks', label: 'Smart Picks For You', hidden: false, pinned: true },
  { id: 'trending', label: 'Trending This Week', hidden: false, pinned: false },
  { id: 'now-playing', label: 'Now Playing', hidden: false, pinned: false },
  { id: 'popular', label: 'Popular Now', hidden: false, pinned: false },
  { id: 'upcoming', label: 'Upcoming Releases', hidden: false, pinned: false },
  { id: 'top-rated', label: 'Critically Acclaimed', hidden: false, pinned: false },
];

export const DEFAULT_TV_SHELVES: ShelfPreference[] = [
  { id: 'tv-smart-picks', label: 'Smart Picks For You', hidden: false, pinned: true },
  { id: 'tv-trending', label: 'Trending TV Shows', hidden: false, pinned: false },
  { id: 'tv-popular', label: 'Popular Series', hidden: false, pinned: false },
  { id: 'tv-top-rated', label: 'Top Rated Series', hidden: false, pinned: false },
];

export interface AppPreferences {
  accent: AccentColor;
  density: CardDensity;
  ratingScale: RatingScale;
  heroAutoPlayTrailer: boolean;
  spoilerFree: boolean;
  showWatchedBadge: boolean;
  showRatingBadge: boolean;
  showEpisodeBadge: boolean;
  movieShelves: ShelfPreference[];
  tvShelves: ShelfPreference[];
}

const DEFAULT_PREFS: AppPreferences = {
  accent: 'lime',
  density: 'comfortable',
  ratingScale: '10',
  heroAutoPlayTrailer: false,
  spoilerFree: false,
  showWatchedBadge: true,
  showRatingBadge: true,
  showEpisodeBadge: true,
  movieShelves: DEFAULT_MOVIE_SHELVES,
  tvShelves: DEFAULT_TV_SHELVES,
};

const VALID_ACCENTS = new Set<AccentColor>(['lime', 'amber', 'cyan', 'rose', 'violet']);

function mergeShelfDefaults(raw: unknown, defaults: ShelfPreference[]): ShelfPreference[] {
  if (!Array.isArray(raw)) return defaults;
  const defaultMap = new Map(defaults.map((d) => [d.id, d]));
  const result: ShelfPreference[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as Partial<ShelfPreference>;
    if (typeof candidate.id !== 'string' || !defaultMap.has(candidate.id) || seen.has(candidate.id)) continue;
    seen.add(candidate.id);
    const base = defaultMap.get(candidate.id)!;
    result.push({
      id: base.id,
      label: base.label,
      hidden: Boolean(candidate.hidden),
      pinned: Boolean(candidate.pinned),
    });
  }
  for (const d of defaults) {
    if (!seen.has(d.id)) result.push(d);
  }
  return result;
}

function sanitizePreferences(raw: unknown): AppPreferences {
  if (!raw || typeof raw !== 'object') return DEFAULT_PREFS;
  const p = raw as Partial<AppPreferences>;
  const accent: AccentColor =
    typeof p.accent === 'string' && VALID_ACCENTS.has(p.accent as AccentColor)
      ? (p.accent as AccentColor)
      : 'lime';
  const density: CardDensity = p.density === 'compact' ? 'compact' : 'comfortable';
  const ratingScale: RatingScale =
    p.ratingScale === '5' || p.ratingScale === '100' ? p.ratingScale : '10';
  const heroAutoPlayTrailer = Boolean(p.heroAutoPlayTrailer);
  const spoilerFree = Boolean(p.spoilerFree);
  const showWatchedBadge = p.showWatchedBadge !== false;
  const showRatingBadge = p.showRatingBadge !== false;
  const showEpisodeBadge = p.showEpisodeBadge !== false;
  return {
    accent,
    density,
    ratingScale,
    heroAutoPlayTrailer,
    spoilerFree,
    showWatchedBadge,
    showRatingBadge,
    showEpisodeBadge,
    movieShelves: mergeShelfDefaults(p.movieShelves, DEFAULT_MOVIE_SHELVES),
    tvShelves: mergeShelfDefaults(p.tvShelves, DEFAULT_TV_SHELVES),
  };
}

function readPreferences(): AppPreferences {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    return raw ? sanitizePreferences(JSON.parse(raw)) : DEFAULT_PREFS;
  } catch {
    return DEFAULT_PREFS;
  }
}

export function sortShelves(shelves: ShelfPreference[]): ShelfPreference[] {
  const pinned = shelves.filter((s) => s.pinned && !s.hidden);
  const rest = shelves.filter((s) => !s.pinned && !s.hidden);
  return [...pinned, ...rest];
}

export function usePreferences() {
  const [prefs, setPrefs] = useState<AppPreferences>(() => readPreferences());

  useEffect(() => {
    const root = document.documentElement;
    if (prefs.accent === 'lime') {
      root.removeAttribute('data-accent');
    } else {
      root.setAttribute('data-accent', prefs.accent);
    }
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage write errors
    }
  }, [prefs]);

  const setAccent = useCallback((accent: AccentColor) => {
    setPrefs((prev) => ({ ...prev, accent }));
  }, []);

  const setDensity = useCallback((density: CardDensity) => {
    setPrefs((prev) => ({ ...prev, density }));
  }, []);

  const setRatingScale = useCallback((ratingScale: RatingScale) => {
    setPrefs((prev) => ({ ...prev, ratingScale }));
  }, []);

  const setHeroAutoPlayTrailer = useCallback((enabled: boolean) => {
    setPrefs((prev) => ({ ...prev, heroAutoPlayTrailer: enabled }));
  }, []);

  const setSpoilerFree = useCallback((enabled: boolean) => {
    setPrefs((prev) => ({ ...prev, spoilerFree: enabled }));
  }, []);

  const setShowWatchedBadge = useCallback((enabled: boolean) => {
    setPrefs((prev) => ({ ...prev, showWatchedBadge: enabled }));
  }, []);

  const setShowRatingBadge = useCallback((enabled: boolean) => {
    setPrefs((prev) => ({ ...prev, showRatingBadge: enabled }));
  }, []);

  const setShowEpisodeBadge = useCallback((enabled: boolean) => {
    setPrefs((prev) => ({ ...prev, showEpisodeBadge: enabled }));
  }, []);

  const updateShelves = useCallback((mediaType: MediaType, next: ShelfPreference[]) => {
    setPrefs((prev) =>
      mediaType === 'tv' ? { ...prev, tvShelves: next } : { ...prev, movieShelves: next }
    );
  }, []);

  const resetShelves = useCallback((mediaType: MediaType) => {
    setPrefs((prev) =>
      mediaType === 'tv'
        ? { ...prev, tvShelves: DEFAULT_TV_SHELVES }
        : { ...prev, movieShelves: DEFAULT_MOVIE_SHELVES }
    );
  }, []);

  const importPreferences = useCallback((raw: unknown): number => {
    if (!raw || typeof raw !== 'object') return 0;
    const sanitized = sanitizePreferences(raw);
    setPrefs(sanitized);
    return 1;
  }, []);

  return {
    prefs,
    accent: prefs.accent,
    density: prefs.density,
    ratingScale: prefs.ratingScale,
    heroAutoPlayTrailer: prefs.heroAutoPlayTrailer,
    spoilerFree: prefs.spoilerFree,
    showWatchedBadge: prefs.showWatchedBadge,
    showRatingBadge: prefs.showRatingBadge,
    showEpisodeBadge: prefs.showEpisodeBadge,
    movieShelves: prefs.movieShelves,
    tvShelves: prefs.tvShelves,
    setAccent,
    setDensity,
    setRatingScale,
    setHeroAutoPlayTrailer,
    setSpoilerFree,
    setShowWatchedBadge,
    setShowRatingBadge,
    setShowEpisodeBadge,
    updateShelves,
    resetShelves,
    importPreferences,
  };
}
