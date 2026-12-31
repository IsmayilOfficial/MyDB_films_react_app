import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type {
  ActiveTab,
  DiscoverFilters,
  Genre,
  MediaType,
  MovieDetail,
  MovieSummary,
} from './types/movie';
import { useWatchlist } from './hooks/useWatchlist';
import { useEpisodeTracker } from './hooks/useEpisodeTracker';
import { useViewingDiary } from './hooks/useViewingDiary';
import { useTierLists } from './hooks/useTierLists';
import { useRecentSearches } from './hooks/useRecentSearches';
import { useRecentlyViewed } from './hooks/useRecentlyViewed';
import { useQuizStats } from './hooks/useQuizStats';
import { useTheme } from './hooks/useTheme';
import { parseTierParam, parseWheelParam } from './lib/format';
import type { MoodPreset } from './lib/moods';
import { Navbar } from './components/Navbar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { HeroCarousel } from './components/HeroCarousel';
import { ContinueWatchingShelf } from './components/ContinueWatchingShelf';
import { MoodPresetsBar } from './components/MoodPresetsBar';
import { DiscoverFiltersBar } from './components/DiscoverFiltersBar';
import { MovieRow, type CardBadgeMeta } from './components/MovieRow';
import { SearchOverlay, type QuickCommand } from './components/SearchOverlay';
import { MovieDetailModal } from './components/MovieDetailModal';
import { PersonModal } from './components/PersonModal';
import { DiaryView } from './components/DiaryView';
import { TierListView } from './components/TierListView';
import { QuizView } from './components/QuizView';
import { ProfileView } from './components/ProfileView';
import { CompareView } from './components/CompareView';
import { MovieNightWheelView } from './components/MovieNightWheelView';
import { SurprisePickerModal } from './components/SurprisePickerModal';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { WatchlistView } from './components/WatchlistView';
import { Footer } from './components/Footer';

interface ListResponse {
  source?: 'live' | 'catalog';
  page?: number;
  hasMore?: boolean;
  results?: MovieSummary[];
}

interface CompareRef {
  id: number;
  media_type: MediaType;
}

const DEFAULT_FILTERS: DiscoverFilters = {
  genre: '',
  year: '',
  minRating: '',
  sort: 'popularity.desc',
};

const REGION_STORAGE_KEY = 'fm_cinema_region_v1';

export function App() {
  const { theme, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<ActiveTab>('discover');
  const [region, setRegion] = useState<string>(() => {
    try {
      return window.localStorage.getItem(REGION_STORAGE_KEY) || 'US';
    } catch {
      return 'US';
    }
  });

  const [trending, setTrending] = useState<MovieSummary[]>([]);
  const [popular, setPopular] = useState<MovieSummary[]>([]);
  const [popularPage, setPopularPage] = useState(1);
  const [popularHasMore, setPopularHasMore] = useState(false);
  const [popularLoadingMore, setPopularLoadingMore] = useState(false);

  const [topRated, setTopRated] = useState<MovieSummary[]>([]);
  const [nowPlaying, setNowPlaying] = useState<MovieSummary[]>([]);
  const [upcoming, setUpcoming] = useState<MovieSummary[]>([]);
  const [movieGenres, setMovieGenres] = useState<Genre[]>([]);

  const [tvTrending, setTvTrending] = useState<MovieSummary[]>([]);
  const [tvPopular, setTvPopular] = useState<MovieSummary[]>([]);
  const [tvPopularPage, setTvPopularPage] = useState(1);
  const [tvPopularHasMore, setTvPopularHasMore] = useState(false);
  const [tvPopularLoadingMore, setTvPopularLoadingMore] = useState(false);
  const [tvTopRated, setTvTopRated] = useState<MovieSummary[]>([]);
  const [tvGenres, setTvGenres] = useState<Genre[]>([]);

  const [featured, setFeatured] = useState<MovieDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [catalogMode, setCatalogMode] = useState(false);

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isSurpriseOpen, setIsSurpriseOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState<{ id: number; type: MediaType } | null>(null);
  const [selectedPersonId, setSelectedPersonId] = useState<number | null>(null);
  const [autoPlayTrailer, setAutoPlayTrailer] = useState(false);

  const [movieFilters, setMovieFilters] = useState<DiscoverFilters>(DEFAULT_FILTERS);
  const [tvFilters, setTvFilters] = useState<DiscoverFilters>(DEFAULT_FILTERS);
  const [movieMoodId, setMovieMoodId] = useState<string | null>(null);
  const [tvMoodId, setTvMoodId] = useState<string | null>(null);
  const [filteredResults, setFilteredResults] = useState<MovieSummary[]>([]);
  const [filterPage, setFilterPage] = useState(1);
  const [filterHasMore, setFilterHasMore] = useState(false);
  const [filterLoading, setFilterLoading] = useState(false);
  const [filterLoadingMore, setFilterLoadingMore] = useState(false);

  const [compareSlots, setCompareSlots] = useState<[CompareRef | null, CompareRef | null]>([null, null]);
  const [wheelItems, setWheelItems] = useState<MovieSummary[]>([]);
  const wheelSeededRef = useRef(false);
  const tierHydratedRef = useRef(false);

  const watchlist = useWatchlist();
  const episodeTracker = useEpisodeTracker();
  const diary = useViewingDiary();
  const tierLists = useTierLists();
  const recentSearches = useRecentSearches();
  const recentlyViewed = useRecentlyViewed();
  const quizStats = useQuizStats();

  const currentMediaType: MediaType = activeTab === 'tv' ? 'tv' : 'movie';
  const currentFilters = activeTab === 'tv' ? tvFilters : movieFilters;
  const setCurrentFilters = activeTab === 'tv' ? setTvFilters : setMovieFilters;
  const currentMoodId = activeTab === 'tv' ? tvMoodId : movieMoodId;
  const setCurrentMoodId = activeTab === 'tv' ? setTvMoodId : setMovieMoodId;

  const hasActiveFilters = useMemo(
    () =>
      Boolean(
        currentFilters.genre ||
          currentFilters.year ||
          currentFilters.minRating ||
          currentFilters.sort !== 'popularity.desc'
      ),
    [currentFilters]
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(REGION_STORAGE_KEY, region);
    } catch {
      // ignore
    }
  }, [region]);

  // Read ?movie=<id>, ?tv=<id>, or ?wheel=... deep-link on initial load
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const tvParam = params.get('tv');
      const movieParam = params.get('movie');
      const wheelParam = params.get('wheel');
      if (tvParam && /^\d{1,10}$/.test(tvParam)) {
        setSelectedMedia({ id: Number(tvParam), type: 'tv' });
      } else if (movieParam && /^\d{1,10}$/.test(movieParam)) {
        setSelectedMedia({ id: Number(movieParam), type: 'movie' });
      }

      const refs = parseWheelParam(wheelParam);
      if (refs.length > 0) {
        setActiveTab('wheel');
        Promise.all(
          refs.map(async (ref) => {
            const ep = ref.media_type === 'tv' ? `/api/tv/${ref.id}` : `/api/movies/${ref.id}`;
            const res = await fetch(ep);
            if (!res.ok) return null;
            const data = (await res.json()) as { movie?: MovieDetail };
            return data.movie ? ({ ...data.movie, media_type: ref.media_type } as MovieSummary) : null;
          })
        )
          .then((loaded) => {
            const valid = loaded.filter((x): x is MovieSummary => x !== null);
            if (valid.length > 0) setWheelItems(valid);
          })
          .catch(() => {
            // Ignore failed wheel hydration
          });
      }

      const sharedTiers = parseTierParam(params.get('tier'));
      if (sharedTiers.length > 0 && !tierHydratedRef.current) {
        tierHydratedRef.current = true;
        setActiveTab('tiers');
        const sharedTitle = (params.get('tierTitle') || 'Shared Ranking').slice(0, 48);
        Promise.all(
          sharedTiers.map(async (row, idx) => {
            const items = await Promise.all(
              row.refs.map(async (ref) => {
                const ep = ref.media_type === 'tv' ? `/api/tv/${ref.id}` : `/api/movies/${ref.id}`;
                const res = await fetch(ep);
                if (!res.ok) return null;
                const data = (await res.json()) as { movie?: MovieDetail };
                return data.movie ? ({ ...data.movie, media_type: ref.media_type } as MovieSummary) : null;
              })
            );
            return {
              id: `shared_${idx}`,
              label: row.label,
              color: row.color,
              items: items.filter((x): x is MovieSummary => x !== null),
            };
          })
        )
          .then((hydratedRows) => {
            tierLists.createList(sharedTitle, { tiers: hydratedRows, unranked: [] });
          })
          .catch(() => {
            // Ignore failed shared tier hydration
          });
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('movie');
      url.searchParams.delete('tv');
      if (selectedMedia) {
        url.searchParams.set(selectedMedia.type, String(selectedMedia.id));
      }
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // ignore
    }
  }, [selectedMedia]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadInitial() {
      setLoading(true);
      setError(null);
      try {
        const [trRes, popRes, topRes, npRes, upRes, gRes, tvTrRes, tvPopRes, tvTopRes, tvGRes] =
          await Promise.all([
            fetch('/api/movies/trending', { signal: controller.signal }),
            fetch('/api/movies/popular?page=1', { signal: controller.signal }),
            fetch('/api/movies/top-rated', { signal: controller.signal }),
            fetch('/api/movies/now-playing', { signal: controller.signal }),
            fetch('/api/movies/upcoming', { signal: controller.signal }),
            fetch('/api/movies/genres', { signal: controller.signal }),
            fetch('/api/tv/trending', { signal: controller.signal }),
            fetch('/api/tv/popular?page=1', { signal: controller.signal }),
            fetch('/api/tv/top-rated', { signal: controller.signal }),
            fetch('/api/tv/genres', { signal: controller.signal }),
          ]);

        if (!trRes.ok || !popRes.ok) {
          throw new Error('Failed to load catalog.');
        }

        const [trD, popD, topD, npD, upD, gD, tvTrD, tvPopD, tvTopD, tvGD] = (await Promise.all([
          trRes.json(),
          popRes.json(),
          topRes.ok ? topRes.json() : Promise.resolve({ results: [] }),
          npRes.ok ? npRes.json() : Promise.resolve({ results: [] }),
          upRes.ok ? upRes.json() : Promise.resolve({ results: [] }),
          gRes.ok ? gRes.json() : Promise.resolve({ genres: [] }),
          tvTrRes.ok ? tvTrRes.json() : Promise.resolve({ results: [] }),
          tvPopRes.ok ? tvPopRes.json() : Promise.resolve({ results: [] }),
          tvTopRes.ok ? tvTopRes.json() : Promise.resolve({ results: [] }),
          tvGRes.ok ? tvGRes.json() : Promise.resolve({ genres: [] }),
        ])) as [
          ListResponse,
          ListResponse,
          ListResponse,
          ListResponse,
          ListResponse,
          { genres?: Genre[] },
          ListResponse,
          ListResponse,
          ListResponse,
          { genres?: Genre[] },
        ];

        setTrending(trD.results ?? []);
        setPopular(popD.results ?? []);
        setPopularHasMore(Boolean(popD.hasMore));
        setTopRated(topD.results ?? []);
        setNowPlaying(npD.results ?? []);
        setUpcoming(upD.results ?? []);
        setMovieGenres(gD.genres ?? []);

        setTvTrending(tvTrD.results ?? []);
        setTvPopular(tvPopD.results ?? []);
        setTvPopularHasMore(Boolean(tvPopD.hasMore));
        setTvTopRated(tvTopD.results ?? []);
        setTvGenres(tvGD.genres ?? []);

        setCatalogMode(trD.source === 'catalog' || popD.source === 'catalog');

        const heroId = trD.results?.[0]?.id;
        if (heroId) {
          const detailRes = await fetch(`/api/movies/${heroId}?region=${region}`, {
            signal: controller.signal,
          });
          if (detailRes.ok) {
            const detailData = (await detailRes.json()) as { movie: MovieDetail };
            setFeatured(detailData.movie);
          }
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setError('Unable to load movies and TV shows right now. Please refresh to try again.');
        }
      } finally {
        setLoading(false);
      }
    }

    loadInitial();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if ((activeTab !== 'discover' && activeTab !== 'tv') || !hasActiveFilters) {
      setFilteredResults([]);
      setFilterHasMore(false);
      setFilterPage(1);
      setFilterLoading(false);
      return;
    }

    const controller = new AbortController();
    setFilterLoading(true);
    setFilterPage(1);

    const params = new URLSearchParams({
      mediaType: currentMediaType,
      page: '1',
      sort: currentFilters.sort,
    });
    if (currentFilters.genre) params.set('genre', currentFilters.genre);
    if (currentFilters.year) params.set('year', currentFilters.year);
    if (currentFilters.minRating) params.set('minRating', currentFilters.minRating);

    fetch(`/api/discover?${params.toString()}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.resolve({ results: [], hasMore: false })))
      .then((data: ListResponse) => {
        setFilteredResults(Array.isArray(data.results) ? data.results : []);
        setFilterHasMore(Boolean(data.hasMore));
      })
      .catch(() => {
        setFilteredResults([]);
      })
      .finally(() => setFilterLoading(false));

    return () => controller.abort();
  }, [activeTab, currentMediaType, currentFilters, hasActiveFilters]);

  const handleLoadMoreFiltered = async () => {
    const nextPage = filterPage + 1;
    setFilterLoadingMore(true);
    try {
      const params = new URLSearchParams({
        mediaType: currentMediaType,
        page: String(nextPage),
        sort: currentFilters.sort,
      });
      if (currentFilters.genre) params.set('genre', currentFilters.genre);
      if (currentFilters.year) params.set('year', currentFilters.year);
      if (currentFilters.minRating) params.set('minRating', currentFilters.minRating);

      const res = await fetch(`/api/discover?${params.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as ListResponse;
        setFilteredResults((prev) => [...prev, ...(data.results ?? [])]);
        setFilterPage(nextPage);
        setFilterHasMore(Boolean(data.hasMore));
      }
    } finally {
      setFilterLoadingMore(false);
    }
  };

  const handleLoadMorePopularMovies = async () => {
    const nextPage = popularPage + 1;
    setPopularLoadingMore(true);
    try {
      const res = await fetch(`/api/movies/popular?page=${nextPage}`);
      if (res.ok) {
        const data = (await res.json()) as ListResponse;
        setPopular((prev) => [...prev, ...(data.results ?? [])]);
        setPopularPage(nextPage);
        setPopularHasMore(Boolean(data.hasMore));
      }
    } finally {
      setPopularLoadingMore(false);
    }
  };

  const handleLoadMorePopularTv = async () => {
    const nextPage = tvPopularPage + 1;
    setTvPopularLoadingMore(true);
    try {
      const res = await fetch(`/api/tv/popular?page=${nextPage}`);
      if (res.ok) {
        const data = (await res.json()) as ListResponse;
        setTvPopular((prev) => [...prev, ...(data.results ?? [])]);
        setTvPopularPage(nextPage);
        setTvPopularHasMore(Boolean(data.hasMore));
      }
    } finally {
      setTvPopularLoadingMore(false);
    }
  };

  useEffect(() => {
    const tabMap: Record<string, ActiveTab> = {
      '1': 'discover',
      '2': 'tv',
      '3': 'diary',
      '4': 'tiers',
      '5': 'quiz',
      '6': 'compare',
      '7': 'wheel',
      '8': 'watchlist',
      '9': 'profile',
    };

    const handleShortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setIsSearchOpen(true);
        return;
      }
      if (isInput || event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === '?' || (event.shiftKey && event.key === '/')) {
        event.preventDefault();
        setIsShortcutsOpen((prev) => !prev);
      } else if (event.key === '/' && !selectedMedia && selectedPersonId === null) {
        event.preventDefault();
        setIsSearchOpen(true);
      } else if (event.key.toLowerCase() === 't' && !selectedMedia && selectedPersonId === null) {
        toggleTheme();
      } else if (tabMap[event.key] && !selectedMedia && selectedPersonId === null && !isSearchOpen) {
        setActiveTab(tabMap[event.key]);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, [selectedMedia, selectedPersonId, isSearchOpen, toggleTheme]);

  const handleOpenDetails = useCallback((id: number, type: MediaType, playTrailer = false) => {
    setSelectedPersonId(null);
    setAutoPlayTrailer(playTrailer);
    setSelectedMedia({ id, type });
  }, []);

  const handleOpenPerson = useCallback((personId: number) => {
    setSelectedMedia(null);
    setSelectedPersonId(personId);
  }, []);

  const handleSelectGenre = useCallback((genreId: number, type: MediaType) => {
    setSelectedMedia(null);
    setSelectedPersonId(null);
    if (type === 'tv') {
      setActiveTab('tv');
      setTvMoodId(null);
      setTvFilters({ ...DEFAULT_FILTERS, genre: String(genreId) });
    } else {
      setActiveTab('discover');
      setMovieMoodId(null);
      setMovieFilters({ ...DEFAULT_FILTERS, genre: String(genreId) });
    }
    window.scrollTo({ top: 480, behavior: 'smooth' });
  }, []);

  const handleSelectMood = useCallback(
    (preset: MoodPreset | null) => {
      if (!preset) {
        setCurrentMoodId(null);
        setCurrentFilters(DEFAULT_FILTERS);
        return;
      }
      setCurrentMoodId(preset.id);
      setCurrentFilters(preset.filters);
    },
    [setCurrentMoodId, setCurrentFilters]
  );

  const handleAddWheelItem = useCallback((movie: MovieSummary) => {
    const type: MediaType = movie.media_type === 'tv' ? 'tv' : 'movie';
    setWheelItems((prev) => {
      if (prev.length >= 12) return prev;
      if (prev.some((i) => i.id === movie.id && (i.media_type === 'tv' ? 'tv' : 'movie') === type)) {
        return prev;
      }
      return [...prev, { ...movie, media_type: type }];
    });
  }, []);

  const handleRemoveWheelItem = useCallback((id: number, type: MediaType) => {
    setWheelItems((prev) =>
      prev.filter((i) => !(i.id === id && (i.media_type === 'tv' ? 'tv' : 'movie') === type))
    );
  }, []);

  const isCompared = useCallback(
    (id: number, type: MediaType) =>
      compareSlots.some((slot) => slot && slot.id === id && slot.media_type === type),
    [compareSlots]
  );

  const toggleCompare = useCallback((movie: MovieSummary) => {
    const type: MediaType = movie.media_type === 'tv' ? 'tv' : 'movie';
    setCompareSlots((prev) => {
      const existingIdx = prev.findIndex((s) => s && s.id === movie.id && s.media_type === type);
      if (existingIdx !== -1) {
        const next: [CompareRef | null, CompareRef | null] = [prev[0], prev[1]];
        next[existingIdx] = null;
        return next;
      }
      if (!prev[0]) return [{ id: movie.id, media_type: type }, prev[1]];
      if (!prev[1]) return [prev[0], { id: movie.id, media_type: type }];
      return [prev[0], { id: movie.id, media_type: type }];
    });
  }, []);

  const compareCount = (compareSlots[0] ? 1 : 0) + (compareSlots[1] ? 1 : 0);

  const combinedCatalog = useMemo(() => {
    const map = new Map<string, MovieSummary>();
    for (const item of [...trending, ...popular, ...topRated, ...nowPlaying, ...tvTrending, ...tvPopular]) {
      const type: MediaType = item.media_type === 'tv' ? 'tv' : 'movie';
      map.set(`${type}:${item.id}`, { ...item, media_type: type });
    }
    return [...map.values()];
  }, [trending, popular, topRated, nowPlaying, tvTrending, tvPopular]);

  // Seed wheel with 6 diverse picks once catalog loads (if not loaded from a shared link)
  useEffect(() => {
    if (wheelSeededRef.current || combinedCatalog.length < 6) return;
    wheelSeededRef.current = true;
    const params = new URLSearchParams(window.location.search);
    if (!params.get('wheel')) {
      setWheelItems(combinedCatalog.slice(0, 6));
    }
  }, [combinedCatalog]);

  const handleSelectTab = useCallback((tab: ActiveTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const getCardMeta = useCallback(
    (id: number, type: MediaType): CardBadgeMeta | null => {
      const entry = watchlist.getEntry(id, type);
      const episodesWatched = type === 'tv' ? episodeTracker.getShowWatchedCount(id) : 0;
      if (!entry && episodesWatched === 0) return null;
      return {
        watched: Boolean(entry?.watched),
        personalRating: entry?.personalRating ?? null,
        episodesWatched,
      };
    },
    [watchlist, episodeTracker]
  );

  const upcomingReleases = useMemo(() => {
    const todayStr = diary.todayIso();
    const savedFuture = watchlist.items.filter(
      (item) => item.release_date && item.release_date >= todayStr
    );
    return [...upcoming, ...savedFuture];
  }, [upcoming, watchlist.items, diary]);

  const quickCommands: QuickCommand[] = useMemo(
    () => [
      {
        id: 'go-profile',
        label: 'Open Taste Profile & Badges',
        hint: 'Cinema DNA, stats card PNG & friend match finder',
        keywords: 'profile dna stats badges taste card match overlap friend',
        shortcut: '9',
        run: () => handleSelectTab('profile'),
      },
      {
        id: 'go-quiz',
        label: 'Play Cinema Trivia Quiz',
        hint: 'Daily challenge, streak calendar & leaderboard',
        keywords: 'quiz trivia game daily challenge streak leaderboard',
        shortcut: '5',
        run: () => handleSelectTab('quiz'),
      },
      {
        id: 'toggle-theme',
        label: theme === 'dark' ? 'Switch to Light Cinema Theme' : 'Switch to Dark Cinema Theme',
        hint: 'Change appearance across the app',
        keywords: 'theme light dark mode toggle appearance',
        shortcut: 'T',
        run: toggleTheme,
      },
      {
        id: 'open-surprise',
        label: 'Surprise Me Picker',
        hint: 'Pick a random movie or show to watch tonight',
        keywords: 'surprise random picker decide tonight',
        run: () => setIsSurpriseOpen(true),
      },
      {
        id: 'go-diary',
        label: 'Open Viewing Diary',
        hint: 'Calendar, upcoming releases & printable Year in Review',
        keywords: 'diary calendar log review print pdf upcoming',
        shortcut: '3',
        run: () => handleSelectTab('diary'),
      },
      {
        id: 'go-wheel',
        label: 'Spin Movie Night Wheel',
        hint: 'Settle group picks with the decision wheel',
        keywords: 'wheel spin movie night decision',
        shortcut: '7',
        run: () => handleSelectTab('wheel'),
      },
      {
        id: 'go-tiers',
        label: 'Open Tier List Maker',
        hint: 'Rank movies and TV shows across S–D tiers',
        keywords: 'tier list rank export png',
        shortcut: '4',
        run: () => handleSelectTab('tiers'),
      },
      {
        id: 'go-compare',
        label: 'Compare Titles Side by Side',
        hint: 'Inspect ratings, runtimes & cast together',
        keywords: 'compare vs side by side',
        shortcut: '6',
        run: () => handleSelectTab('compare'),
      },
      {
        id: 'go-saved',
        label: 'Open Saved Watchlist',
        hint: 'Manage lists, stats & JSON/CSV backups',
        keywords: 'saved watchlist library backup export import',
        shortcut: '8',
        run: () => handleSelectTab('watchlist'),
      },
      {
        id: 'open-shortcuts',
        label: 'Show Keyboard Shortcuts',
        hint: 'View all navigation and quiz hotkeys',
        keywords: 'shortcuts keyboard help keys',
        shortcut: '?',
        run: () => setIsShortcutsOpen(true),
      },
    ],
    [handleSelectTab, theme, toggleTheme]
  );

  return (
    <div className="flex min-h-screen flex-col bg-[var(--cinema-bg)] text-[var(--cinema-ink)] transition-colors duration-200">
      <Navbar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenShortcuts={() => setIsShortcutsOpen(true)}
        watchlistCount={watchlist.items.length}
        compareCount={compareCount}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      <main className="flex-1">
        {activeTab === 'watchlist' ? (
          <WatchlistView
            items={watchlist.items}
            lists={watchlist.lists}
            onSelectMedia={(id, type) => handleOpenDetails(id, type, false)}
            onRemove={watchlist.remove}
            onToggleWatched={watchlist.setWatched}
            onCreateList={watchlist.createList}
            onDeleteList={watchlist.deleteList}
            onClearAll={watchlist.clear}
            onExplore={() => handleSelectTab('discover')}
            onExportJson={() =>
              watchlist.exportJson({
                episodeProgress: episodeTracker.progress,
                diaryEntries: diary.entries,
                tierLists: tierLists.lists,
                quizStats: quizStats.stats,
              })
            }
            onExportCsv={watchlist.exportCsv}
            onImportJson={(file) =>
              watchlist.importJson(file, {
                onImportEpisodes: episodeTracker.importProgress,
                onImportDiary: diary.importEntries,
                onImportTierLists: tierLists.importTierLists,
                onImportQuizStats: quizStats.importQuizStats,
              })
            }
            onSurpriseMe={() => setIsSurpriseOpen(true)}
            getShowWatchedCount={episodeTracker.getShowWatchedCount}
          />
        ) : activeTab === 'profile' ? (
          <ProfileView
            watchlistItems={watchlist.items}
            lists={watchlist.lists}
            diaryEntries={diary.entries}
            episodeProgress={episodeTracker.progress}
            tierLists={tierLists.lists}
            quizStats={quizStats.stats}
            dailyStreakCurrent={quizStats.dailyStreaks.current}
            dailyStreakLongest={quizStats.dailyStreaks.longest}
            onOpenDetails={(id, type) => handleOpenDetails(id, type, false)}
            onSendMutualToWheel={(items) => {
              setWheelItems(items);
              handleSelectTab('wheel');
            }}
          />
        ) : activeTab === 'tiers' ? (
          <TierListView
            lists={tierLists.lists}
            activeList={tierLists.activeList}
            onSelectList={tierLists.setActiveId}
            onCreateList={(t) => tierLists.createList(t)}
            onDeleteList={tierLists.deleteList}
            onRenameList={tierLists.renameList}
            onUpdateTierRow={tierLists.updateTierRow}
            onAddTierRow={tierLists.addTierRow}
            onRemoveTierRow={tierLists.removeTierRow}
            onMoveItem={tierLists.moveItem}
            onAddUnrankedItems={tierLists.addUnrankedItems}
            onRemoveItem={tierLists.removeItem}
            onClearRanks={tierLists.clearRanks}
            catalogPool={combinedCatalog}
            watchlistItems={watchlist.items}
            genres={movieGenres}
            onOpenDetails={(id, type) => handleOpenDetails(id, type, false)}
          />
        ) : activeTab === 'quiz' ? (
          <QuizView
            stats={quizStats.stats}
            dailyStreakCurrent={quizStats.dailyStreaks.current}
            dailyStreakLongest={quizStats.dailyStreaks.longest}
            onRecordGame={quizStats.recordGame}
            onRecordDailyGame={quizStats.recordDailyGame}
            onResetStats={quizStats.resetStats}
            onOpenDetails={(id, type) => handleOpenDetails(id, type, false)}
          />
        ) : activeTab === 'diary' ? (
          <DiaryView
            entries={diary.entries}
            catalogPool={combinedCatalog}
            upcomingReleases={upcomingReleases}
            onAddEntry={diary.addEntry}
            onRemoveEntry={diary.removeEntry}
            onOpenDetails={(id, type) => handleOpenDetails(id, type, false)}
            todayIso={diary.todayIso}
          />
        ) : activeTab === 'wheel' ? (
          <MovieNightWheelView
            items={wheelItems}
            catalogPool={combinedCatalog}
            watchlistItems={watchlist.items}
            onAddItem={handleAddWheelItem}
            onRemoveItem={handleRemoveWheelItem}
            onSetItems={setWheelItems}
            onOpenDetails={(id, type) => handleOpenDetails(id, type, false)}
          />
        ) : activeTab === 'compare' ? (
          <CompareView
            compareItems={compareSlots}
            region={region}
            suggestions={combinedCatalog}
            onSetSlot={(idx, ref) =>
              setCompareSlots((prev) => (idx === 0 ? [ref, prev[1]] : [prev[0], ref]))
            }
            onClear={() => setCompareSlots([null, null])}
            onOpenDetails={(id, type) => handleOpenDetails(id, type, false)}
          />
        ) : loading ? (
          <div className="flex min-h-[70vh] flex-col items-center justify-center gap-3 text-[var(--cinema-muted)]">
            <Loader2 className="h-7 w-7 animate-spin text-[var(--cinema-accent)]" />
            <p className="text-sm">Loading cinema catalog...</p>
          </div>
        ) : error ? (
          <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 text-center">
            <p className="text-base font-medium text-red-400">{error}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 h-10 cursor-pointer rounded-lg bg-[var(--cinema-accent)] px-5 text-sm font-semibold text-[var(--cinema-accent-ink)]"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            <HeroCarousel
              slides={(activeTab === 'tv' ? tvTrending : trending).slice(0, 5)}
              featuredDetail={featured}
              isSaved={watchlist.isSaved}
              onToggleWatchlist={watchlist.toggle}
              onOpenDetails={handleOpenDetails}
              onSurpriseMe={() => setIsSurpriseOpen(true)}
            />

            {catalogMode && (
              <div className="mx-auto max-w-[1360px] px-5 pt-6 sm:px-8">
                <p className="text-xs text-[var(--cinema-muted)]">
                  Showing the starter movie &amp; TV catalog. Set{' '}
                  <span className="font-data text-[var(--cinema-ink)]">TMDB_API_KEY</span> in server
                  secrets for full live search, filmographies, pagination, and streaming regions.
                </p>
              </div>
            )}

            <MoodPresetsBar
              mediaType={currentMediaType}
              activeMoodId={currentMoodId}
              onSelectMood={handleSelectMood}
            />

            <DiscoverFiltersBar
              mediaType={currentMediaType}
              genres={activeTab === 'tv' ? tvGenres : movieGenres}
              filters={currentFilters}
              onChange={(next) => {
                setCurrentMoodId(null);
                setCurrentFilters(next);
              }}
              onReset={() => {
                setCurrentMoodId(null);
                setCurrentFilters(DEFAULT_FILTERS);
              }}
              hasActiveFilters={hasActiveFilters}
            />

            <div className="space-y-14 py-10">
              <ContinueWatchingShelf
                items={watchlist.items}
                mediaFilter={currentMediaType}
                getShowWatchedCount={episodeTracker.getShowWatchedCount}
                onSelectMedia={(id, type) => handleOpenDetails(id, type, false)}
              />

              {hasActiveFilters && (
                <div>
                  {filterLoading ? (
                    <div className="mx-auto flex max-w-[1360px] items-center gap-3 px-5 py-10 text-sm text-[var(--cinema-muted)] sm:px-8">
                      <Loader2 className="h-5 w-5 animate-spin text-[var(--cinema-accent)]" />
                      <span>Filtering catalog...</span>
                    </div>
                  ) : filteredResults.length === 0 ? (
                    <div className="mx-auto max-w-[1360px] px-5 sm:px-8">
                      <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-6 py-12 text-center">
                        <p className="text-sm text-[var(--cinema-ink)]">
                          No titles match these filters in the current catalog.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setCurrentMoodId(null);
                            setCurrentFilters(DEFAULT_FILTERS);
                          }}
                          className="mt-4 h-9 cursor-pointer rounded-lg border border-[var(--cinema-border)] px-4 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
                        >
                          Clear Filters
                        </button>
                      </div>
                    </div>
                  ) : (
                    <MovieRow
                      title="Filtered Results"
                      subtitle={`${filteredResults.length} matching ${currentMediaType === 'tv' ? 'TV shows' : 'movies'}.`}
                      movies={filteredResults}
                      defaultMediaType={currentMediaType}
                      layout="grid"
                      hasMore={filterHasMore}
                      loadingMore={filterLoadingMore}
                      onLoadMore={handleLoadMoreFiltered}
                      isSaved={watchlist.isSaved}
                      onToggleWatchlist={watchlist.toggle}
                      onSelectMovie={(id, type) => handleOpenDetails(id, type, false)}
                      onToggleCompare={toggleCompare}
                      isCompared={isCompared}
                      getCardMeta={getCardMeta}
                    />
                  )}
                </div>
              )}

              {activeTab === 'tv' ? (
                <>
                  <MovieRow
                    title="Trending TV Shows"
                    subtitle="Series capturing viewers this week."
                    movies={tvTrending}
                    defaultMediaType="tv"
                    isSaved={watchlist.isSaved}
                    onToggleWatchlist={watchlist.toggle}
                    onSelectMovie={(id, type) => handleOpenDetails(id, type, false)}
                    onToggleCompare={toggleCompare}
                    isCompared={isCompared}
                    getCardMeta={getCardMeta}
                  />
                  <MovieRow
                    title="Popular Series"
                    subtitle="Most-watched shows right now."
                    movies={tvPopular}
                    defaultMediaType="tv"
                    layout="grid"
                    hasMore={tvPopularHasMore}
                    loadingMore={tvPopularLoadingMore}
                    onLoadMore={handleLoadMorePopularTv}
                    isSaved={watchlist.isSaved}
                    onToggleWatchlist={watchlist.toggle}
                    onSelectMovie={(id, type) => handleOpenDetails(id, type, false)}
                    onToggleCompare={toggleCompare}
                    isCompared={isCompared}
                    getCardMeta={getCardMeta}
                  />
                  <MovieRow
                    title="Top Rated Series"
                    subtitle="Highest-rated television dramas and comedies."
                    movies={tvTopRated}
                    defaultMediaType="tv"
                    isSaved={watchlist.isSaved}
                    onToggleWatchlist={watchlist.toggle}
                    onSelectMovie={(id, type) => handleOpenDetails(id, type, false)}
                    onToggleCompare={toggleCompare}
                    isCompared={isCompared}
                    getCardMeta={getCardMeta}
                  />
                </>
              ) : (
                <>
                  <MovieRow
                    title="Trending This Week"
                    subtitle="Films drawing the biggest momentum right now."
                    movies={trending}
                    defaultMediaType="movie"
                    isSaved={watchlist.isSaved}
                    onToggleWatchlist={watchlist.toggle}
                    onSelectMovie={(id, type) => handleOpenDetails(id, type, false)}
                    onToggleCompare={toggleCompare}
                    isCompared={isCompared}
                    getCardMeta={getCardMeta}
                  />
                  {nowPlaying.length > 0 && (
                    <MovieRow
                      title="Now Playing"
                      subtitle="Currently showing in theaters."
                      movies={nowPlaying}
                      defaultMediaType="movie"
                      isSaved={watchlist.isSaved}
                      onToggleWatchlist={watchlist.toggle}
                      onSelectMovie={(id, type) => handleOpenDetails(id, type, false)}
                      onToggleCompare={toggleCompare}
                      isCompared={isCompared}
                      getCardMeta={getCardMeta}
                    />
                  )}
                  <MovieRow
                    title="Popular Now"
                    subtitle="Widely watched releases across theaters and streaming."
                    movies={popular}
                    defaultMediaType="movie"
                    layout="grid"
                    hasMore={popularHasMore}
                    loadingMore={popularLoadingMore}
                    onLoadMore={handleLoadMorePopularMovies}
                    isSaved={watchlist.isSaved}
                    onToggleWatchlist={watchlist.toggle}
                    onSelectMovie={(id, type) => handleOpenDetails(id, type, false)}
                    onToggleCompare={toggleCompare}
                    isCompared={isCompared}
                    getCardMeta={getCardMeta}
                  />
                  {upcoming.length > 0 && (
                    <MovieRow
                      title="Upcoming Releases"
                      subtitle="Anticipated films arriving soon."
                      movies={upcoming}
                      defaultMediaType="movie"
                      isSaved={watchlist.isSaved}
                      onToggleWatchlist={watchlist.toggle}
                      onSelectMovie={(id, type) => handleOpenDetails(id, type, false)}
                      onToggleCompare={toggleCompare}
                      isCompared={isCompared}
                      getCardMeta={getCardMeta}
                    />
                  )}
                  {topRated.length > 0 && (
                    <MovieRow
                      title="Critically Acclaimed"
                      subtitle="Highest-rated selections by audience score."
                      movies={topRated}
                      defaultMediaType="movie"
                      isSaved={watchlist.isSaved}
                      onToggleWatchlist={watchlist.toggle}
                      onSelectMovie={(id, type) => handleOpenDetails(id, type, false)}
                      onToggleCompare={toggleCompare}
                      isCompared={isCompared}
                      getCardMeta={getCardMeta}
                    />
                  )}
                </>
              )}
            </div>
          </>
        )}
      </main>

      <Footer />

      <MobileBottomNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        watchlistCount={watchlist.items.length}
      />

      <SearchOverlay
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectMedia={(id, type) => handleOpenDetails(id, type, false)}
        onSelectPerson={handleOpenPerson}
        suggestedMovies={activeTab === 'tv' ? tvTrending : trending}
        recentSearches={recentSearches.recent}
        onSaveSearch={recentSearches.addSearch}
        onClearRecent={recentSearches.clearRecent}
        recentlyViewed={recentlyViewed.items}
        onClearRecentlyViewed={recentlyViewed.clearViewed}
        commands={quickCommands}
      />

      <MovieDetailModal
        movieId={selectedMedia?.id ?? null}
        mediaType={selectedMedia?.type ?? 'movie'}
        region={region}
        onChangeRegion={setRegion}
        autoPlayTrailer={autoPlayTrailer}
        onClose={() => setSelectedMedia(null)}
        onSelectMedia={(id, type) => handleOpenDetails(id, type, false)}
        onSelectPerson={handleOpenPerson}
        onSelectGenre={handleSelectGenre}
        onToggleCompare={toggleCompare}
        isCompared={isCompared}
        isSaved={watchlist.isSaved}
        getEntry={watchlist.getEntry}
        lists={watchlist.lists}
        onToggleWatchlist={watchlist.toggle}
        onSetWatched={watchlist.setWatched}
        onSetPersonalRating={watchlist.setPersonalRating}
        onSetNote={watchlist.setNote}
        onLogDiary={diary.addEntry}
        onToggleMovieInList={watchlist.toggleMovieInList}
        isEpisodeWatched={episodeTracker.isEpisodeWatched}
        onToggleEpisode={episodeTracker.toggleEpisode}
        onMarkSeason={episodeTracker.markSeason}
        getSeasonWatchedCount={episodeTracker.getSeasonWatchedCount}
        getShowWatchedCount={episodeTracker.getShowWatchedCount}
        getNextEpisode={episodeTracker.getNextEpisode}
        onMediaLoaded={recentlyViewed.recordView}
      />

      <PersonModal
        personId={selectedPersonId}
        onClose={() => setSelectedPersonId(null)}
        onSelectMedia={(id, type) => handleOpenDetails(id, type, false)}
      />

      <SurprisePickerModal
        isOpen={isSurpriseOpen}
        onClose={() => setIsSurpriseOpen(false)}
        poolCatalog={combinedCatalog}
        poolWatchlist={watchlist.items}
        onOpenDetails={(id, type) => handleOpenDetails(id, type, false)}
      />

      <KeyboardShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />
    </div>
  );
}

export default App;
