import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Sliders } from 'lucide-react';
import type {
  ActiveTab,
  DiscoverFilters,
  Genre,
  MediaType,
  MovieDetail,
  MovieSummary,
  RuntimeBucket,
  TrackerCatalogItem,
} from './types/movie';
import { useWatchlist } from './hooks/useWatchlist';
import { useEpisodeTracker } from './hooks/useEpisodeTracker';
import { useViewingDiary } from './hooks/useViewingDiary';
import { useTierLists } from './hooks/useTierLists';
import { useRecentSearches } from './hooks/useRecentSearches';
import { useRecentlyViewed } from './hooks/useRecentlyViewed';
import { useQuizStats } from './hooks/useQuizStats';
import { useChallenges } from './hooks/useChallenges';
import { usePreferences, sortShelves, ACCENT_OPTIONS } from './hooks/usePreferences';
import { useTracker } from './hooks/useTracker';
import { useBracketHistory } from './hooks/useBracketHistory';
import { useWatchPlanner } from './hooks/useWatchPlanner';
import { useTopFour } from './hooks/useTopFour';
import { useBingoAwards } from './hooks/useBingoAwards';
import { useFestival } from './hooks/useFestival';
import { useWatchGoals } from './hooks/useWatchGoals';
import { useMashupPitches } from './hooks/useMashupPitches';
import { useTheme } from './hooks/useTheme';
import { parseChallengeParam, parseTierParam, parseWheelParam } from './lib/format';
import { computeSmartPicks } from './lib/recommendations';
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
import { ChallengesView } from './components/ChallengesView';
import { TrackerView } from './components/TrackerView';
import { ShelfCustomizerModal } from './components/ShelfCustomizerModal';
import { TrailerMarathonModal } from './components/TrailerMarathonModal';
import { CompareView } from './components/CompareView';
import { MovieNightWheelView } from './components/MovieNightWheelView';
import { SurprisePickerModal } from './components/SurprisePickerModal';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { WatchlistView } from './components/WatchlistView';
import { BracketView } from './components/BracketView';
import { PlannerView } from './components/PlannerView';
import { MoodFinderModal } from './components/MoodFinderModal';
import { JournalView } from './components/JournalView';
import { TimelineView } from './components/TimelineView';
import { WorldPassportView } from './components/WorldPassportView';
import { AnalyticsView } from './components/AnalyticsView';
import { WrappedModal } from './components/WrappedModal';
import { BingoAwardsView } from './components/BingoAwardsView';
import { DoubleFeaturesView } from './components/DoubleFeaturesView';
import { FestivalView } from './components/FestivalView';
import { RoadmapView } from './components/RoadmapView';
import { MashupPitchView } from './components/MashupPitchView';
import { IntermissionTimerModal } from './components/IntermissionTimerModal';
import { OnboardingModal, ONBOARDING_STORAGE_KEY } from './components/OnboardingModal';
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

  const [compareSlots, setCompareSlots] = useState<Array<CompareRef | null>>([null, null, null, null]);
  const [wheelItems, setWheelItems] = useState<MovieSummary[]>([]);
  const [selectedDecade, setSelectedDecade] = useState('');
  const [maxRuntime, setMaxRuntime] = useState<number | null>(null);
  const [runtimeBucket, setRuntimeBucket] = useState<RuntimeBucket>('');
  const [selectedProvider, setSelectedProvider] = useState('');
  const [isMoodFinderOpen, setIsMoodFinderOpen] = useState(false);
  const [wrappedYear, setWrappedYear] = useState<number | null>(null);
  const [pendingWatchlistListId, setPendingWatchlistListId] = useState<string | null>(null);
  const [isIntermissionOpen, setIsIntermissionOpen] = useState(false);
  const [marathonModal, setMarathonModal] = useState<{ title: string; items: MovieSummary[] } | null>(null);
  const [isShelfModalOpen, setIsShelfModalOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(() => {
    try {
      return !window.localStorage.getItem(ONBOARDING_STORAGE_KEY);
    } catch {
      return false;
    }
  });
  const [trackerCatalog, setTrackerCatalog] = useState<TrackerCatalogItem[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const wheelSeededRef = useRef(false);
  const tierHydratedRef = useRef(false);
  const challengeHydratedRef = useRef(false);
  const focusedCardIdxRef = useRef<number>(-1);

  const watchlist = useWatchlist();
  const episodeTracker = useEpisodeTracker();
  const diary = useViewingDiary();
  const tierLists = useTierLists();
  const recentSearches = useRecentSearches();
  const recentlyViewed = useRecentlyViewed();
  const quizStats = useQuizStats();
  const challenges = useChallenges();
  const preferences = usePreferences();
  const tracker = useTracker();
  const bracketHistory = useBracketHistory();
  const planner = useWatchPlanner();
  const topFour = useTopFour();
  const bingoAwards = useBingoAwards();
  const festival = useFestival();
  const watchGoals = useWatchGoals();
  const mashupPitches = useMashupPitches();

  const accentHex = useMemo(
    () => ACCENT_OPTIONS.find((opt) => opt.id === preferences.accent)?.swatch ?? '#A3E635',
    [preferences.accent]
  );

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

      const sharedChallenge = parseChallengeParam(
        params.get('challenge'),
        params.get('cTitle'),
        params.get('cDesc')
      );
      if (sharedChallenge && !challengeHydratedRef.current) {
        challengeHydratedRef.current = true;
        setActiveTab('challenges');
        challenges.createCustomChallenge(
          sharedChallenge.title,
          sharedChallenge.description,
          sharedChallenge.refs
        );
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
        const [trRes, popRes, topRes, npRes, upRes, gRes, tvTrRes, tvPopRes, tvTopRes, tvGRes, trackRes] =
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
            fetch('/api/tracker/catalog', { signal: controller.signal }),
          ]);

        if (!trRes.ok || !popRes.ok) {
          throw new Error('Failed to load catalog.');
        }

        const [trD, popD, topD, npD, upD, gD, tvTrD, tvPopD, tvTopD, tvGD, trackD] = (await Promise.all([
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
          trackRes.ok ? trackRes.json() : Promise.resolve({ items: [] }),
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
          { items?: TrackerCatalogItem[] },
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
        setTrackerCatalog(trackD.items ?? []);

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
      '0': 'challenges',
      c: 'tracker',
      C: 'tracker',
      b: 'bracket',
      B: 'bracket',
      p: 'planner',
      P: 'planner',
      n: 'journal',
      N: 'journal',
      l: 'timeline',
      L: 'timeline',
      w: 'passport',
      W: 'passport',
      a: 'analytics',
      A: 'analytics',
      g: 'bingo',
      G: 'bingo',
      d: 'pairings',
      D: 'pairings',
      e: 'festival',
      E: 'festival',
      r: 'roadmap',
      R: 'roadmap',
      m: 'mashup',
      M: 'mashup',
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
      } else if (event.key === '/' && !selectedMedia && selectedPersonId === null && !isMoodFinderOpen) {
        event.preventDefault();
        setIsSearchOpen(true);
      } else if (event.key.toLowerCase() === 'f' && !selectedMedia && selectedPersonId === null && !isSearchOpen) {
        event.preventDefault();
        setIsMoodFinderOpen((prev) => !prev);
      } else if (event.key.toLowerCase() === 't' && !selectedMedia && selectedPersonId === null && !isMoodFinderOpen) {
        toggleTheme();
      } else if (
        tabMap[event.key] &&
        !selectedMedia &&
        selectedPersonId === null &&
        !isSearchOpen &&
        !isMoodFinderOpen
      ) {
        setActiveTab(tabMap[event.key]);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, [selectedMedia, selectedPersonId, isSearchOpen, isMoodFinderOpen, toggleTheme]);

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
        return prev.map((s, i) => (i === existingIdx ? null : s));
      }
      const emptyIdx = prev.findIndex((s) => s === null);
      if (emptyIdx !== -1) {
        return prev.map((s, i) => (i === emptyIdx ? { id: movie.id, media_type: type } : s));
      }
      return prev.map((s, i) => (i === 3 ? { id: movie.id, media_type: type } : s));
    });
  }, []);

  const compareCount = compareSlots.filter(Boolean).length;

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

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const handleToggleWatchlistToast = useCallback(
    (movie: MovieSummary | MovieDetail) => {
      const type: MediaType = movie.media_type === 'tv' ? 'tv' : 'movie';
      const wasSaved = watchlist.isSaved(movie.id, type);
      watchlist.toggle(movie);
      showToast(wasSaved ? `Removed "${movie.title}" from Watchlist.` : `Saved "${movie.title}" to Watchlist.`);
    },
    [watchlist, showToast]
  );

  const handleQuickToggleWatched = useCallback(
    (movie: MovieSummary) => {
      const type: MediaType = movie.media_type === 'tv' ? 'tv' : 'movie';
      const entry = watchlist.getEntry(movie.id, type);
      const next = !entry?.watched;
      watchlist.setWatched({ ...movie, media_type: type }, next);
      showToast(next ? `Marked "${movie.title}" as watched.` : `Marked "${movie.title}" as unwatched.`);
    },
    [watchlist, showToast]
  );

  const handleQuickLogDiary = useCallback(
    (movie: MovieSummary) => {
      const type: MediaType = movie.media_type === 'tv' ? 'tv' : 'movie';
      diary.addEntry(
        { ...movie, media_type: type },
        { watchedDate: diary.todayIso(), rewatch: false }
      );
      showToast(`Logged "${movie.title}" to today's diary.`);
    },
    [diary, showToast]
  );

  const handleQuickAddToWheel = useCallback(
    (movie: MovieSummary) => {
      handleAddWheelItem(movie);
      showToast(`Added "${movie.title}" to Decision Wheel.`);
    },
    [handleAddWheelItem, showToast]
  );

  const handleQuickRateMovie = useCallback(
    (movie: MovieSummary, rating: number | null) => {
      const type: MediaType = movie.media_type === 'tv' ? 'tv' : 'movie';
      watchlist.setPersonalRating({ ...movie, media_type: type }, rating);
      showToast(rating ? `Rated "${movie.title}" (${rating}/10).` : `Cleared rating for "${movie.title}".`);
    },
    [watchlist, showToast]
  );

  const handlePlayTrailers = useCallback((title: string, items: MovieSummary[]) => {
    if (items.length === 0) return;
    setMarathonModal({ title, items });
  }, []);

  const runtimeByKey = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of trackerCatalog) {
      if (item.runtime && item.runtime > 0) {
        map.set(`${item.media_type}:${item.id}`, item.runtime);
      }
    }
    for (const entry of watchlist.items) {
      if (entry.runtime && entry.runtime > 0) {
        map.set(`${entry.media_type}:${entry.id}`, entry.runtime);
      }
    }
    return map;
  }, [trackerCatalog, watchlist.items]);

  const providerByKey = useMemo(() => {
    const map = new Map<string, Record<string, string[]>>();
    for (const item of trackerCatalog) {
      if (item.providers) {
        map.set(`${item.media_type}:${item.id}`, item.providers);
      }
    }
    return map;
  }, [trackerCatalog]);

  const applyRefinements = useCallback(
    (items: MovieSummary[], mediaType: MediaType): MovieSummary[] => {
      if (!selectedDecade && !(mediaType === 'movie' && (maxRuntime || runtimeBucket)) && !selectedProvider) {
        return items;
      }
      const decadeStart = selectedDecade ? Number(selectedDecade) : null;
      return items.filter((item) => {
        const itemType: MediaType = item.media_type === 'tv' ? 'tv' : 'movie';
        if (decadeStart) {
          const year = Number((item.release_date || '').slice(0, 4));
          if (!year || year < decadeStart || year > decadeStart + 9) return false;
        }
        if (mediaType === 'movie' && (maxRuntime || runtimeBucket)) {
          const rt =
            ('runtime' in item && typeof (item as { runtime?: unknown }).runtime === 'number'
              ? (item as { runtime: number }).runtime
              : undefined) ?? runtimeByKey.get(`${itemType}:${item.id}`);
          if (maxRuntime && rt && rt > maxRuntime) return false;
          if (runtimeBucket) {
            if (!rt || rt <= 0) return false;
            if (runtimeBucket === 'short' && rt >= 90) return false;
            if (runtimeBucket === 'standard' && (rt < 90 || rt > 120)) return false;
            if (runtimeBucket === 'epic' && rt <= 120) return false;
          }
        }
        if (selectedProvider) {
          const provMap = providerByKey.get(`${itemType}:${item.id}`);
          const regional = provMap?.[region] ?? [];
          if (!regional.includes(selectedProvider)) return false;
        }
        return true;
      });
    },
    [selectedDecade, maxRuntime, runtimeBucket, runtimeByKey, selectedProvider, providerByKey, region]
  );

  const hasDisplayFilters =
    hasActiveFilters ||
    Boolean(selectedDecade) ||
    Boolean(selectedProvider) ||
    (currentMediaType === 'movie' && (maxRuntime !== null || Boolean(runtimeBucket)));

  const filteredDisplayResults = useMemo(
    () => applyRefinements(filteredResults, currentMediaType),
    [applyRefinements, filteredResults, currentMediaType]
  );
  const displayTvTrending = useMemo(() => applyRefinements(tvTrending, 'tv'), [applyRefinements, tvTrending]);
  const displayTvPopular = useMemo(() => applyRefinements(tvPopular, 'tv'), [applyRefinements, tvPopular]);
  const displayTvTopRated = useMemo(() => applyRefinements(tvTopRated, 'tv'), [applyRefinements, tvTopRated]);
  const displayTrending = useMemo(() => applyRefinements(trending, 'movie'), [applyRefinements, trending]);
  const displayNowPlaying = useMemo(() => applyRefinements(nowPlaying, 'movie'), [applyRefinements, nowPlaying]);
  const displayPopular = useMemo(() => applyRefinements(popular, 'movie'), [applyRefinements, popular]);
  const displayUpcoming = useMemo(() => applyRefinements(upcoming, 'movie'), [applyRefinements, upcoming]);
  const displayTopRated = useMemo(() => applyRefinements(topRated, 'movie'), [applyRefinements, topRated]);

  // J / K / S / Enter / Escape keyboard navigation across poster cards on Discover & TV
  useEffect(() => {
    const clearFocus = () => {
      document
        .querySelectorAll<HTMLElement>('[data-poster-card="true"][data-kb-focused="true"]')
        .forEach((el) => el.removeAttribute('data-kb-focused'));
      focusedCardIdxRef.current = -1;
    };

    clearFocus();
    if (activeTab !== 'discover' && activeTab !== 'tv') return;

    const handleGridNav = (event: KeyboardEvent) => {
      if (selectedMedia || selectedPersonId !== null || isSearchOpen || isMoodFinderOpen || isShortcutsOpen || isShelfModalOpen) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const key = event.key.toLowerCase();
      if (key !== 'j' && key !== 'k' && key !== 's' && key !== 'enter' && key !== 'escape') return;

      const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-poster-card="true"]'));
      if (cards.length === 0) return;

      if (key === 'escape') {
        if (focusedCardIdxRef.current >= 0) clearFocus();
        return;
      }

      if (key === 'j' || key === 'k') {
        event.preventDefault();
        const current = focusedCardIdxRef.current;
        const next =
          key === 'j'
            ? current < cards.length - 1
              ? current + 1
              : 0
            : current > 0
            ? current - 1
            : cards.length - 1;
        cards.forEach((el) => el.removeAttribute('data-kb-focused'));
        const el = cards[next];
        el.setAttribute('data-kb-focused', 'true');
        el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
        focusedCardIdxRef.current = next;
        return;
      }

      const idx = focusedCardIdxRef.current;
      if (idx < 0 || idx >= cards.length) return;
      const focusedEl = cards[idx];
      const mediaId = Number(focusedEl.getAttribute('data-media-id'));
      const mediaTypeAttr: MediaType = focusedEl.getAttribute('data-media-type') === 'tv' ? 'tv' : 'movie';
      if (!Number.isFinite(mediaId) || mediaId <= 0) return;

      if (key === 's') {
        event.preventDefault();
        const found = combinedCatalog.find(
          (m) => m.id === mediaId && (m.media_type === 'tv' ? 'tv' : 'movie') === mediaTypeAttr
        );
        if (found) {
          handleToggleWatchlistToast(found);
        }
      } else if (key === 'enter' && target?.tagName !== 'BUTTON' && target?.tagName !== 'A') {
        event.preventDefault();
        handleOpenDetails(mediaId, mediaTypeAttr, false);
      }
    };

    window.addEventListener('keydown', handleGridNav);
    return () => window.removeEventListener('keydown', handleGridNav);
  }, [
    activeTab,
    selectedMedia,
    selectedPersonId,
    isSearchOpen,
    isMoodFinderOpen,
    isShortcutsOpen,
    isShelfModalOpen,
    combinedCatalog,
    handleToggleWatchlistToast,
    handleOpenDetails,
  ]);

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
        id: 'open-mood-finder',
        label: 'What to Watch Mood Finder',
        hint: '4-step wizard matched to company, vibe, time & era',
        keywords: 'mood finder wizard pick for me recommend tonight what to watch',
        shortcut: 'F',
        run: () => setIsMoodFinderOpen(true),
      },
      {
        id: 'go-journal',
        label: 'Open Quotes & Notes Journal',
        hint: 'Searchable wall of saved quotes, notes & rubric averages',
        keywords: 'journal quotes notes spoilers log wall',
        shortcut: 'N',
        run: () => handleSelectTab('journal'),
      },
      {
        id: 'go-timeline',
        label: 'Open Cinema Timeline',
        hint: 'Explore movies & TV decade by decade',
        keywords: 'timeline decade history eras filmstrip',
        shortcut: 'L',
        run: () => handleSelectTab('timeline'),
      },
      {
        id: 'go-passport',
        label: 'Open Cinema World Passport',
        hint: 'Interactive country map, flags & regional stamps',
        keywords: 'world passport map country atlas global international stamps',
        shortcut: 'W',
        run: () => handleSelectTab('passport'),
      },
      {
        id: 'go-analytics',
        label: 'Open Box Office & ROI Analytics',
        hint: 'Revenue, budget, ROI charts & runtime vs rating plot',
        keywords: 'analytics box office roi budget revenue runtime scatter chart stats',
        shortcut: 'A',
        run: () => handleSelectTab('analytics'),
      },
      {
        id: 'go-bingo',
        label: 'Open Cinema Bingo & Awards',
        hint: '5×5 challenge cards, seasonal awards ballot & PNG exports',
        keywords: 'bingo awards ballot oscars challenge card png',
        shortcut: 'G',
        run: () => handleSelectTab('bingo'),
      },
      {
        id: 'go-pairings',
        label: 'Browse Double-Feature Pairings',
        hint: 'Themed back-to-back movie bills with shuffle & trailers',
        keywords: 'double feature pairings bill back to back tonight',
        shortcut: 'D',
        run: () => handleSelectTab('pairings'),
      },
      {
        id: 'open-intermission',
        label: 'Intermission Timer & Snack Checklist',
        hint: 'Countdown break timer with chime & movie night prep list',
        keywords: 'intermission timer break countdown snack popcorn checklist',
        run: () => setIsIntermissionOpen(true),
      },
      {
        id: 'play-wrapped',
        label: 'Play Year-in-Review Wrapped',
        hint: 'Animated story slides summarizing your year in cinema',
        keywords: 'wrapped year in review story slides recap archetype',
        run: () => setWrappedYear(new Date().getFullYear()),
      },
      {
        id: 'go-challenges',
        label: 'Open Marathons & Challenges',
        hint: 'Curated watch lists, custom playlists & progress',
        keywords: 'marathons challenges playlist progress curated list',
        shortcut: '0',
        run: () => handleSelectTab('challenges'),
      },
      {
        id: 'play-trending-trailers',
        label: 'Play Trending Trailers Queue',
        hint: 'Watch back-to-back trailers in marathon mode',
        keywords: 'trailers queue marathon play watch video',
        run: () =>
          handlePlayTrailers(
            activeTab === 'tv' ? 'Trending TV Trailers' : 'Trending Movie Trailers',
            activeTab === 'tv' ? tvTrending : trending
          ),
      },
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
        id: 'go-tracker',
        label: 'Open Franchises & Directors Tracker',
        hint: 'Completion rings, filmography checklists & watch calculator',
        keywords: 'tracker franchise collection director actor progress watch time calculator',
        shortcut: 'C',
        run: () => handleSelectTab('tracker'),
      },
      {
        id: 'customize-shelves',
        label: 'Customize Home Shelves',
        hint: 'Pin, hide, or reorder Discover & TV rows',
        keywords: 'customize shelves order pin hide layout',
        run: () => setIsShelfModalOpen(true),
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
        id: 'go-bracket',
        label: 'Launch Cinema Bracket Cup',
        hint: '8- or 16-title head-to-head tournament & PNG export',
        keywords: 'bracket tournament cup vs showdown champion png',
        shortcut: 'B',
        run: () => handleSelectTab('bracket'),
      },
      {
        id: 'go-planner',
        label: 'Open Weekly Watch Planner',
        hint: '7-day schedule, .ics calendar export & double feature',
        keywords: 'planner schedule calendar ics double feature roulette',
        shortcut: 'P',
        run: () => handleSelectTab('planner'),
      },
      {
        id: 'go-festival',
        label: 'Open Custom Film Festival Hub',
        hint: 'Multi-day screening schedule, lineup PNG & Movie Club sheet',
        keywords: 'festival schedule lineup poster png movie club discussion',
        shortcut: 'E',
        run: () => handleSelectTab('festival'),
      },
      {
        id: 'go-roadmap',
        label: 'Open Franchise & Universe Roadmaps',
        hint: 'Release vs chronological watch order, Next Up & batch progress',
        keywords: 'roadmap franchise universe watch order saga marathon',
        shortcut: 'R',
        run: () => handleSelectTab('roadmap'),
      },
      {
        id: 'go-mashup',
        label: 'Launch Movie Mashup Pitch Studio',
        hint: 'Fuse two titles into pitch cards, loglines & greenlight scores',
        keywords: 'mashup pitch generator remix studio logline',
        shortcut: 'M',
        run: () => handleSelectTab('mashup'),
      },
      {
        id: 'go-saved',
        label: 'Open Saved Watchlist',
        hint: 'Cover banners, rating histogram, ticket stubs & v13 backups',
        keywords: 'saved watchlist library backup export import collage tags print cleanup ticket stubs',
        shortcut: '8',
        run: () => handleSelectTab('watchlist'),
      },
      {
        id: 'open-tour',
        label: 'Take Quick Start Tour',
        hint: 'Replay the 3-step FM Cinema walkthrough',
        keywords: 'onboarding tour help guide welcome',
        run: () => setIsOnboardingOpen(true),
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
    [handleSelectTab, theme, toggleTheme, handlePlayTrailers, activeTab, tvTrending, trending]
  );

  const movieSmartPicks = useMemo(
    () => computeSmartPicks(trackerCatalog, watchlist.items, 'movie', 10),
    [trackerCatalog, watchlist.items]
  );
  const tvSmartPicks = useMemo(
    () => computeSmartPicks(trackerCatalog, watchlist.items, 'tv', 10),
    [trackerCatalog, watchlist.items]
  );

  const isTitleCompleted = useCallback(
    (id: number, type: MediaType) =>
      tracker.isManuallyChecked(id, type) || Boolean(watchlist.getEntry(id, type)?.watched),
    [tracker, watchlist]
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
        accent={preferences.accent}
        density={preferences.density}
        ratingScale={preferences.ratingScale}
        heroAutoPlayTrailer={preferences.heroAutoPlayTrailer}
        spoilerFree={preferences.spoilerFree}
        showWatchedBadge={preferences.showWatchedBadge}
        showRatingBadge={preferences.showRatingBadge}
        showEpisodeBadge={preferences.showEpisodeBadge}
        onChangeAccent={preferences.setAccent}
        onChangeDensity={preferences.setDensity}
        onChangeRatingScale={preferences.setRatingScale}
        onToggleHeroAutoPlay={() => preferences.setHeroAutoPlayTrailer(!preferences.heroAutoPlayTrailer)}
        onToggleSpoilerFree={() => preferences.setSpoilerFree(!preferences.spoilerFree)}
        onToggleWatchedBadge={() => preferences.setShowWatchedBadge(!preferences.showWatchedBadge)}
        onToggleRatingBadge={() => preferences.setShowRatingBadge(!preferences.showRatingBadge)}
        onToggleEpisodeBadge={() => preferences.setShowEpisodeBadge(!preferences.showEpisodeBadge)}
        onOpenIntermission={() => setIsIntermissionOpen(true)}
        pinnedLists={watchlist.lists.filter((l) => l.pinned)}
        onSelectPinnedList={(id) => {
          setPendingWatchlistListId(id);
          handleSelectTab('watchlist');
        }}
        onOpenMoodFinder={() => setIsMoodFinderOpen(true)}
      />

      <main className="flex-1">
        {activeTab === 'watchlist' ? (
          <WatchlistView
            items={watchlist.items}
            lists={watchlist.lists}
            catalogPool={combinedCatalog}
            lastBackupAt={watchlist.lastBackupAt}
            onSelectMedia={(id, type) => handleOpenDetails(id, type, false)}
            onRemove={watchlist.remove}
            onToggleWatched={watchlist.setWatched}
            onCreateList={watchlist.createList}
            onDeleteList={watchlist.deleteList}
            onClearAll={watchlist.clear}
            onExplore={() => handleSelectTab('discover')}
            onExportJson={() => {
              watchlist.exportJson({
                episodeProgress: episodeTracker.progress,
                episodeNotes: episodeTracker.episodeNotes,
                diaryEntries: diary.entries,
                tierLists: tierLists.lists,
                quizStats: quizStats.stats,
                challenges: challenges.state,
                preferences: preferences.prefs,
                tracker: tracker.state,
                brackets: bracketHistory.history,
                planner: planner.items,
                topFour: topFour.byYear,
                bingoAwards: bingoAwards.state,
                festival: festival.state,
                watchGoals: watchGoals.goals,
                mashupPitches: mashupPitches.pitches,
              });
              showToast('Auto-saved v13 JSON backup downloaded.');
            }}
            onExportCsv={() => {
              watchlist.exportCsv();
              showToast('Watchlist CSV backup downloaded.');
            }}
            onImportJson={async (file) => {
              const res = await watchlist.importJson(file, {
                onImportEpisodes: episodeTracker.importProgress,
                onImportEpisodeNotes: episodeTracker.importEpisodeNotes,
                onImportDiary: diary.importEntries,
                onImportTierLists: tierLists.importTierLists,
                onImportQuizStats: quizStats.importQuizStats,
                onImportChallenges: challenges.importChallenges,
                onImportPreferences: preferences.importPreferences,
                onImportTracker: tracker.importTracker,
                onImportBrackets: bracketHistory.importHistory,
                onImportPlanner: planner.importPlanner,
                onImportTopFour: topFour.importTopFour,
                onImportBingoAwards: bingoAwards.importBingoAwards,
                onImportFestival: festival.importFestival,
                onImportWatchGoals: watchGoals.importWatchGoals,
                onImportMashupPitches: mashupPitches.importPitches,
              });
              showToast(res.message);
              return res;
            }}
            onAddMany={watchlist.addManyEntries}
            onBulkSetWatched={watchlist.bulkSetWatched}
            onBulkAssignList={watchlist.bulkAssignList}
            onBulkRemove={watchlist.bulkRemove}
            onPlayTrailers={handlePlayTrailers}
            onPlayTrailerSingle={(id, type) => handleOpenDetails(id, type, true)}
            onOpenBracket={() => handleSelectTab('bracket')}
            onOpenTour={() => setIsOnboardingOpen(true)}
            onSendToWheel={(items) => {
              setWheelItems(items.slice(0, 12));
              handleSelectTab('wheel');
            }}
            onSurpriseMe={() => setIsSurpriseOpen(true)}
            getShowWatchedCount={episodeTracker.getShowWatchedCount}
            trackerCatalog={trackerCatalog}
            onToggleTag={watchlist.toggleTag}
            onTogglePinList={watchlist.togglePinList}
            onUpdateListMeta={watchlist.updateListMeta}
            initialListId={pendingWatchlistListId}
            onConsumeInitialListId={() => setPendingWatchlistListId(null)}
            ratingScale={preferences.ratingScale}
          />
        ) : activeTab === 'bracket' ? (
          <BracketView
            catalog={combinedCatalog}
            watchlistItems={watchlist.items}
            history={bracketHistory.history}
            accentHex={accentHex}
            onRecordChampion={bracketHistory.recordChampion}
            onDeleteHistory={bracketHistory.deleteRecord}
            onOpenDetails={(id, type) => handleOpenDetails(id, type, false)}
            onNotify={showToast}
          />
        ) : activeTab === 'planner' ? (
          <PlannerView
            items={planner.items}
            watchlistItems={watchlist.items}
            catalog={combinedCatalog}
            accentHex={accentHex}
            onScheduleItem={planner.scheduleItem}
            onRemoveItem={planner.removeItem}
            onMoveItem={planner.moveItem}
            onClearWeek={planner.clearWeek}
            onOpenDetails={(id, type) => handleOpenDetails(id, type, false)}
            onPlayTrailers={(pair) => handlePlayTrailers('Double Feature Trailers', pair)}
            onNotify={showToast}
          />
        ) : activeTab === 'journal' ? (
          <JournalView
            watchlistItems={watchlist.items}
            diaryEntries={diary.entries}
            accentHex={accentHex}
            onOpenDetails={(id, type) => handleOpenDetails(id, type, false)}
            onExplore={() => handleSelectTab('discover')}
            onNotify={showToast}
          />
        ) : activeTab === 'timeline' ? (
          <TimelineView
            catalog={combinedCatalog}
            watchedKeys={
              new Set(
                watchlist.items
                  .filter((i) => i.watched)
                  .map((i) => `${i.media_type}:${i.id}`)
              )
            }
            onOpenDetails={(id, type) => handleOpenDetails(id, type, false)}
          />
        ) : activeTab === 'passport' ? (
          <WorldPassportView
            catalog={trackerCatalog}
            watchlistItems={watchlist.items}
            checkedKeys={new Set(tracker.checkedKeys)}
            isSaved={watchlist.isSaved}
            onToggleWatchlist={handleToggleWatchlistToast}
            onToggleWatched={handleQuickToggleWatched}
            onOpenDetails={(id, type) => handleOpenDetails(id, type, false)}
          />
        ) : activeTab === 'analytics' ? (
          <AnalyticsView
            catalog={trackerCatalog}
            watchlistItems={watchlist.items}
            diaryEntries={diary.entries}
            onOpenDetails={(id, type) => handleOpenDetails(id, type, false)}
          />
        ) : activeTab === 'bingo' ? (
          <BingoAwardsView
            catalog={trackerCatalog}
            watchlistItems={watchlist.items}
            stampedCells={bingoAwards.stampedCells}
            cellNotes={bingoAwards.cellNotes}
            customCards={bingoAwards.customCards}
            awardsByYear={bingoAwards.awardsByYear}
            accentHex={accentHex}
            onToggleStamp={bingoAwards.toggleStamp}
            onSetCellNote={bingoAwards.setCellNote}
            onResetCard={bingoAwards.resetCard}
            onCreateCustomCard={bingoAwards.createCustomCard}
            onDeleteCustomCard={bingoAwards.deleteCustomCard}
            onSetAwardWinner={bingoAwards.setAwardWinner}
            onOpenDetails={(id, type) => handleOpenDetails(id, type, false)}
            onNotify={showToast}
          />
        ) : activeTab === 'pairings' ? (
          <DoubleFeaturesView
            catalog={trackerCatalog}
            isSaved={watchlist.isSaved}
            onToggleWatchlist={handleToggleWatchlistToast}
            onOpenDetails={(id, type) => handleOpenDetails(id, type, false)}
            onPlayTrailers={handlePlayTrailers}
            onSchedulePair={(pair) => {
              const today = diary.todayIso();
              pair.forEach((m, idx) => planner.scheduleItem(m, today, { startHour: 19 + idx * 2 }));
              showToast('Scheduled double feature for tonight!');
              handleSelectTab('planner');
            }}
            onNotify={showToast}
          />
        ) : activeTab === 'festival' ? (
          <FestivalView
            festivals={festival.festivals}
            activeFestival={festival.activeFestival}
            catalog={trackerCatalog}
            watchlistItems={watchlist.items}
            accentHex={accentHex}
            onSelectFestival={festival.selectFestival}
            onCreateFestival={festival.createFestival}
            onDeleteFestival={festival.deleteFestival}
            onUpdateMeta={festival.updateFestivalMeta}
            onAddSlot={festival.addSlot}
            onUpdateSlot={festival.updateSlot}
            onRemoveSlot={festival.removeSlot}
            onOpenDetails={(id, type) => handleOpenDetails(id, type, false)}
            onNotify={showToast}
          />
        ) : activeTab === 'roadmap' ? (
          <RoadmapView
            catalog={trackerCatalog}
            watchlistItems={watchlist.items}
            checkedKeys={tracker.checkedKeys}
            isSaved={watchlist.isSaved}
            onToggleWatchlist={handleToggleWatchlistToast}
            onToggleChecked={tracker.toggleChecked}
            onBatchSetChecked={tracker.batchSetChecked}
            onOpenDetails={(id, type) => handleOpenDetails(id, type, false)}
            onPlayTrailers={handlePlayTrailers}
            onAddManyToWatchlist={watchlist.addManyEntries}
            onNotify={showToast}
          />
        ) : activeTab === 'mashup' ? (
          <MashupPitchView
            catalog={trackerCatalog}
            pitches={mashupPitches.pitches}
            onSavePitch={mashupPitches.savePitch}
            onDeletePitch={mashupPitches.deletePitch}
            onOpenDetails={(id, type) => handleOpenDetails(id, type, false)}
            onNotify={showToast}
          />
        ) : activeTab === 'tracker' ? (
          <TrackerView
            catalog={trackerCatalog}
            watchlistItems={watchlist.items}
            checkedKeys={tracker.checkedKeys}
            pinnedFranchises={tracker.pinnedFranchises}
            pinnedPeople={tracker.pinnedPeople}
            paceHoursPerDay={tracker.paceHoursPerDay}
            onToggleChecked={tracker.toggleChecked}
            onBatchSetChecked={tracker.batchSetChecked}
            onTogglePinFranchise={tracker.togglePinFranchise}
            onTogglePinPerson={tracker.togglePinPerson}
            onChangePace={tracker.setPaceHoursPerDay}
            onOpenDetails={(id, type) => handleOpenDetails(id, type, false)}
            onOpenPerson={handleOpenPerson}
            onPlayTrailers={handlePlayTrailers}
            getShowWatchedCount={episodeTracker.getShowWatchedCount}
          />
        ) : activeTab === 'challenges' ? (
          <ChallengesView
            customChallenges={challenges.customChallenges}
            isChecked={(cid, id, type) =>
              challenges.isChecked(cid, id, type) || Boolean(watchlist.getEntry(id, type)?.watched)
            }
            onToggleCheck={challenges.toggleCheck}
            onCreateChallenge={(title, subtitle, refs, color) => {
              challenges.createCustomChallenge(title, subtitle, refs, color);
              showToast(`Created marathon "${title}".`);
            }}
            onDeleteChallenge={challenges.deleteCustomChallenge}
            catalogPool={combinedCatalog}
            watchlistItems={watchlist.items}
            onOpenDetails={(id, type) => handleOpenDetails(id, type, false)}
            onPlayTrailers={handlePlayTrailers}
            onSendToWheel={(items) => {
              setWheelItems(items.slice(0, 12));
              handleSelectTab('wheel');
            }}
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
            topFourByYear={topFour.byYear}
            catalogPool={combinedCatalog}
            onSetTopFourItem={topFour.setYearItem}
            onAutoFillTopFour={topFour.setYearAll}
            accentHex={accentHex}
            watchGoals={watchGoals.goals}
            onUpdateWatchGoals={watchGoals.updateGoals}
            trackerCatalog={trackerCatalog}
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
            trackerCatalog={trackerCatalog}
            onNotify={showToast}
          />
        ) : activeTab === 'diary' ? (
          <DiaryView
            entries={diary.entries}
            catalogPool={combinedCatalog}
            upcomingReleases={upcomingReleases}
            onAddEntry={diary.addEntry}
            onRemoveEntry={diary.removeEntry}
            onOpenDetails={(id, type) => handleOpenDetails(id, type, false)}
            onPlayWrapped={(yr) => setWrappedYear(yr)}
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
            trackerCatalog={trackerCatalog}
            spoilerFree={preferences.spoilerFree}
            onSetSlot={(idx, ref) =>
              setCompareSlots((prev) => prev.map((s, i) => (i === idx ? ref : s)))
            }
            onClear={() => setCompareSlots([null, null, null, null])}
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
              autoPlayPreview={preferences.heroAutoPlayTrailer}
              spoilerFree={preferences.spoilerFree}
              onToggleAutoPlayPreview={() =>
                preferences.setHeroAutoPlayTrailer(!preferences.heroAutoPlayTrailer)
              }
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
              selectedDecade={selectedDecade}
              onChangeDecade={setSelectedDecade}
              maxRuntime={maxRuntime}
              onChangeMaxRuntime={setMaxRuntime}
              runtimeBucket={runtimeBucket}
              onChangeRuntimeBucket={setRuntimeBucket}
              selectedProvider={selectedProvider}
              onChangeProvider={setSelectedProvider}
              region={region}
              onChangeRegion={setRegion}
              onChange={(next) => {
                setCurrentMoodId(null);
                setCurrentFilters(next);
              }}
              onReset={() => {
                setCurrentMoodId(null);
                setCurrentFilters(DEFAULT_FILTERS);
                setSelectedDecade('');
                setMaxRuntime(null);
                setRuntimeBucket('');
                setSelectedProvider('');
              }}
              hasActiveFilters={hasDisplayFilters}
            />

            <div className="space-y-14 py-10">
              <div className="mx-auto flex w-full max-w-[1360px] items-center justify-end px-5 -mb-8 sm:px-8">
                <button
                  type="button"
                  onClick={() => setIsShelfModalOpen(true)}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3 text-xs font-medium text-[var(--cinema-muted)] transition-colors hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]"
                >
                  <Sliders className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
                  <span>Customize Shelves</span>
                </button>
              </div>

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
                  ) : filteredDisplayResults.length === 0 ? (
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
                            setSelectedDecade('');
                            setMaxRuntime(null);
                            setRuntimeBucket('');
                            setSelectedProvider('');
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
                      subtitle={`${filteredDisplayResults.length} matching ${currentMediaType === 'tv' ? 'TV shows' : 'movies'}.`}
                      movies={filteredDisplayResults}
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
                      onToggleWatched={handleQuickToggleWatched}
                      onQuickLogDiary={handleQuickLogDiary}
                      onAddToWheel={handleQuickAddToWheel}
                      onRateMovie={handleQuickRateMovie}
                      ratingScale={preferences.ratingScale}
                      showWatchedBadge={preferences.showWatchedBadge}
                      showRatingBadge={preferences.showRatingBadge}
                      showEpisodeBadge={preferences.showEpisodeBadge}
                      onPlayRowTrailers={handlePlayTrailers}
                      getCardMeta={getCardMeta}
                      density={preferences.density}
                    />
                  )}
                </div>
              )}

              {activeTab === 'tv'
                ? sortShelves(preferences.tvShelves).map((shelf) => {
                    if (shelf.id === 'tv-smart-picks' && tvSmartPicks.length > 0) {
                      return (
                        <MovieRow
                          key={shelf.id}
                          title="What Next? For You"
                          subtitle={tvSmartPicks[0]?.reason || 'Personalized TV picks based on your ratings.'}
                          badge={shelf.pinned ? 'Pinned' : 'Smart Pick'}
                          movies={tvSmartPicks.map((p) => p.item)}
                          defaultMediaType="tv"
                          density={preferences.density}
                          isSaved={watchlist.isSaved}
                          onToggleWatchlist={watchlist.toggle}
                          onSelectMovie={(id, type) => handleOpenDetails(id, type, false)}
                          onToggleCompare={toggleCompare}
                          isCompared={isCompared}
                          onToggleWatched={handleQuickToggleWatched}
                          onQuickLogDiary={handleQuickLogDiary}
                          onAddToWheel={handleQuickAddToWheel}
                          onRateMovie={handleQuickRateMovie}
                          ratingScale={preferences.ratingScale}
                      showWatchedBadge={preferences.showWatchedBadge}
                      showRatingBadge={preferences.showRatingBadge}
                      showEpisodeBadge={preferences.showEpisodeBadge}
                          onPlayRowTrailers={handlePlayTrailers}
                          getCardMeta={getCardMeta}
                        />
                      );
                    }
                    if (shelf.id === 'tv-trending') {
                      return (
                        <MovieRow
                          key={shelf.id}
                          title="Trending TV Shows"
                          subtitle="Series capturing viewers this week."
                          badge={shelf.pinned ? 'Pinned' : undefined}
                          movies={displayTvTrending}
                          defaultMediaType="tv"
                          density={preferences.density}
                          isSaved={watchlist.isSaved}
                          onToggleWatchlist={watchlist.toggle}
                          onSelectMovie={(id, type) => handleOpenDetails(id, type, false)}
                          onToggleCompare={toggleCompare}
                          isCompared={isCompared}
                          onToggleWatched={handleQuickToggleWatched}
                          onQuickLogDiary={handleQuickLogDiary}
                          onAddToWheel={handleQuickAddToWheel}
                          onRateMovie={handleQuickRateMovie}
                          ratingScale={preferences.ratingScale}
                      showWatchedBadge={preferences.showWatchedBadge}
                      showRatingBadge={preferences.showRatingBadge}
                      showEpisodeBadge={preferences.showEpisodeBadge}
                          onPlayRowTrailers={handlePlayTrailers}
                          getCardMeta={getCardMeta}
                        />
                      );
                    }
                    if (shelf.id === 'tv-popular') {
                      return (
                        <MovieRow
                          key={shelf.id}
                          title="Popular Series"
                          subtitle="Most-watched shows right now."
                          badge={shelf.pinned ? 'Pinned' : undefined}
                          movies={displayTvPopular}
                          defaultMediaType="tv"
                          layout="grid"
                          density={preferences.density}
                          hasMore={tvPopularHasMore}
                          loadingMore={tvPopularLoadingMore}
                          onLoadMore={handleLoadMorePopularTv}
                          isSaved={watchlist.isSaved}
                          onToggleWatchlist={watchlist.toggle}
                          onSelectMovie={(id, type) => handleOpenDetails(id, type, false)}
                          onToggleCompare={toggleCompare}
                          isCompared={isCompared}
                          onToggleWatched={handleQuickToggleWatched}
                          onQuickLogDiary={handleQuickLogDiary}
                          onAddToWheel={handleQuickAddToWheel}
                          onRateMovie={handleQuickRateMovie}
                          ratingScale={preferences.ratingScale}
                      showWatchedBadge={preferences.showWatchedBadge}
                      showRatingBadge={preferences.showRatingBadge}
                      showEpisodeBadge={preferences.showEpisodeBadge}
                          onPlayRowTrailers={handlePlayTrailers}
                          getCardMeta={getCardMeta}
                        />
                      );
                    }
                    if (shelf.id === 'tv-top-rated') {
                      return (
                        <MovieRow
                          key={shelf.id}
                          title="Top Rated Series"
                          subtitle="Highest-rated television dramas and comedies."
                          badge={shelf.pinned ? 'Pinned' : undefined}
                          movies={displayTvTopRated}
                          defaultMediaType="tv"
                          density={preferences.density}
                          isSaved={watchlist.isSaved}
                          onToggleWatchlist={watchlist.toggle}
                          onSelectMovie={(id, type) => handleOpenDetails(id, type, false)}
                          onToggleCompare={toggleCompare}
                          isCompared={isCompared}
                          onToggleWatched={handleQuickToggleWatched}
                          onQuickLogDiary={handleQuickLogDiary}
                          onAddToWheel={handleQuickAddToWheel}
                          onRateMovie={handleQuickRateMovie}
                          ratingScale={preferences.ratingScale}
                      showWatchedBadge={preferences.showWatchedBadge}
                      showRatingBadge={preferences.showRatingBadge}
                      showEpisodeBadge={preferences.showEpisodeBadge}
                          onPlayRowTrailers={handlePlayTrailers}
                          getCardMeta={getCardMeta}
                        />
                      );
                    }
                    return null;
                  })
                : sortShelves(preferences.movieShelves).map((shelf) => {
                    if (shelf.id === 'smart-picks' && movieSmartPicks.length > 0) {
                      return (
                        <MovieRow
                          key={shelf.id}
                          title="What Next? For You"
                          subtitle={movieSmartPicks[0]?.reason || 'Personalized picks based on your ratings.'}
                          badge={shelf.pinned ? 'Pinned' : 'Smart Pick'}
                          movies={movieSmartPicks.map((p) => p.item)}
                          defaultMediaType="movie"
                          density={preferences.density}
                          isSaved={watchlist.isSaved}
                          onToggleWatchlist={watchlist.toggle}
                          onSelectMovie={(id, type) => handleOpenDetails(id, type, false)}
                          onToggleCompare={toggleCompare}
                          isCompared={isCompared}
                          onToggleWatched={handleQuickToggleWatched}
                          onQuickLogDiary={handleQuickLogDiary}
                          onAddToWheel={handleQuickAddToWheel}
                          onRateMovie={handleQuickRateMovie}
                          ratingScale={preferences.ratingScale}
                      showWatchedBadge={preferences.showWatchedBadge}
                      showRatingBadge={preferences.showRatingBadge}
                      showEpisodeBadge={preferences.showEpisodeBadge}
                          onPlayRowTrailers={handlePlayTrailers}
                          getCardMeta={getCardMeta}
                        />
                      );
                    }
                    if (shelf.id === 'trending') {
                      return (
                        <MovieRow
                          key={shelf.id}
                          title="Trending This Week"
                          subtitle="Films drawing the biggest momentum right now."
                          badge={shelf.pinned ? 'Pinned' : undefined}
                          movies={displayTrending}
                          defaultMediaType="movie"
                          density={preferences.density}
                          isSaved={watchlist.isSaved}
                          onToggleWatchlist={watchlist.toggle}
                          onSelectMovie={(id, type) => handleOpenDetails(id, type, false)}
                          onToggleCompare={toggleCompare}
                          isCompared={isCompared}
                          onToggleWatched={handleQuickToggleWatched}
                          onQuickLogDiary={handleQuickLogDiary}
                          onAddToWheel={handleQuickAddToWheel}
                          onRateMovie={handleQuickRateMovie}
                          ratingScale={preferences.ratingScale}
                      showWatchedBadge={preferences.showWatchedBadge}
                      showRatingBadge={preferences.showRatingBadge}
                      showEpisodeBadge={preferences.showEpisodeBadge}
                          onPlayRowTrailers={handlePlayTrailers}
                          getCardMeta={getCardMeta}
                        />
                      );
                    }
                    if (shelf.id === 'now-playing' && displayNowPlaying.length > 0) {
                      return (
                        <MovieRow
                          key={shelf.id}
                          title="Now Playing"
                          subtitle="Currently showing in theaters."
                          badge={shelf.pinned ? 'Pinned' : undefined}
                          movies={displayNowPlaying}
                          defaultMediaType="movie"
                          density={preferences.density}
                          isSaved={watchlist.isSaved}
                          onToggleWatchlist={watchlist.toggle}
                          onSelectMovie={(id, type) => handleOpenDetails(id, type, false)}
                          onToggleCompare={toggleCompare}
                          isCompared={isCompared}
                          onToggleWatched={handleQuickToggleWatched}
                          onQuickLogDiary={handleQuickLogDiary}
                          onAddToWheel={handleQuickAddToWheel}
                          onRateMovie={handleQuickRateMovie}
                          ratingScale={preferences.ratingScale}
                      showWatchedBadge={preferences.showWatchedBadge}
                      showRatingBadge={preferences.showRatingBadge}
                      showEpisodeBadge={preferences.showEpisodeBadge}
                          onPlayRowTrailers={handlePlayTrailers}
                          getCardMeta={getCardMeta}
                        />
                      );
                    }
                    if (shelf.id === 'popular') {
                      return (
                        <MovieRow
                          key={shelf.id}
                          title="Popular Now"
                          subtitle="Widely watched releases across theaters and streaming."
                          badge={shelf.pinned ? 'Pinned' : undefined}
                          movies={displayPopular}
                          defaultMediaType="movie"
                          layout="grid"
                          density={preferences.density}
                          hasMore={popularHasMore}
                          loadingMore={popularLoadingMore}
                          onLoadMore={handleLoadMorePopularMovies}
                          isSaved={watchlist.isSaved}
                          onToggleWatchlist={watchlist.toggle}
                          onSelectMovie={(id, type) => handleOpenDetails(id, type, false)}
                          onToggleCompare={toggleCompare}
                          isCompared={isCompared}
                          onToggleWatched={handleQuickToggleWatched}
                          onQuickLogDiary={handleQuickLogDiary}
                          onAddToWheel={handleQuickAddToWheel}
                          onRateMovie={handleQuickRateMovie}
                          ratingScale={preferences.ratingScale}
                      showWatchedBadge={preferences.showWatchedBadge}
                      showRatingBadge={preferences.showRatingBadge}
                      showEpisodeBadge={preferences.showEpisodeBadge}
                          onPlayRowTrailers={handlePlayTrailers}
                          getCardMeta={getCardMeta}
                        />
                      );
                    }
                    if (shelf.id === 'upcoming' && displayUpcoming.length > 0) {
                      return (
                        <MovieRow
                          key={shelf.id}
                          title="Upcoming Releases"
                          subtitle="Anticipated films arriving soon."
                          badge={shelf.pinned ? 'Pinned' : undefined}
                          movies={displayUpcoming}
                          defaultMediaType="movie"
                          density={preferences.density}
                          isSaved={watchlist.isSaved}
                          onToggleWatchlist={watchlist.toggle}
                          onSelectMovie={(id, type) => handleOpenDetails(id, type, false)}
                          onToggleCompare={toggleCompare}
                          isCompared={isCompared}
                          onToggleWatched={handleQuickToggleWatched}
                          onQuickLogDiary={handleQuickLogDiary}
                          onAddToWheel={handleQuickAddToWheel}
                          onRateMovie={handleQuickRateMovie}
                          ratingScale={preferences.ratingScale}
                      showWatchedBadge={preferences.showWatchedBadge}
                      showRatingBadge={preferences.showRatingBadge}
                      showEpisodeBadge={preferences.showEpisodeBadge}
                          onPlayRowTrailers={handlePlayTrailers}
                          getCardMeta={getCardMeta}
                        />
                      );
                    }
                    if (shelf.id === 'top-rated' && displayTopRated.length > 0) {
                      return (
                        <MovieRow
                          key={shelf.id}
                          title="Critically Acclaimed"
                          subtitle="Highest-rated selections by audience score."
                          badge={shelf.pinned ? 'Pinned' : undefined}
                          movies={displayTopRated}
                          defaultMediaType="movie"
                          density={preferences.density}
                          isSaved={watchlist.isSaved}
                          onToggleWatchlist={watchlist.toggle}
                          onSelectMovie={(id, type) => handleOpenDetails(id, type, false)}
                          onToggleCompare={toggleCompare}
                          isCompared={isCompared}
                          onToggleWatched={handleQuickToggleWatched}
                          onQuickLogDiary={handleQuickLogDiary}
                          onAddToWheel={handleQuickAddToWheel}
                          onRateMovie={handleQuickRateMovie}
                          ratingScale={preferences.ratingScale}
                      showWatchedBadge={preferences.showWatchedBadge}
                      showRatingBadge={preferences.showRatingBadge}
                      showEpisodeBadge={preferences.showEpisodeBadge}
                          onPlayRowTrailers={handlePlayTrailers}
                          getCardMeta={getCardMeta}
                        />
                      );
                    }
                    return null;
                  })}
            </div>
          </>
        )}
      </main>

      <Footer />

      <MobileBottomNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        watchlistCount={watchlist.items.length}
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenShortcuts={() => setIsShortcutsOpen(true)}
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
        isSaved={watchlist.isSaved}
        onToggleWatchlist={handleToggleWatchlistToast}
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
        onToggleWatchlist={handleToggleWatchlistToast}
        onSetWatched={watchlist.setWatched}
        onSetPersonalRating={watchlist.setPersonalRating}
        onSetRatingRubric={watchlist.setRatingRubric}
        onSetNote={watchlist.setNote}
        onLogDiary={diary.addEntry}
        onToggleMovieInList={watchlist.toggleMovieInList}
        isEpisodeWatched={episodeTracker.isEpisodeWatched}
        onToggleEpisode={episodeTracker.toggleEpisode}
        onMarkSeason={episodeTracker.markSeason}
        getSeasonWatchedCount={episodeTracker.getSeasonWatchedCount}
        getShowWatchedCount={episodeTracker.getShowWatchedCount}
        getNextEpisode={episodeTracker.getNextEpisode}
        getEpisodeNote={episodeTracker.getEpisodeNote}
        onSetEpisodeNote={episodeTracker.setEpisodeNote}
        onClearEpisodeNote={episodeTracker.clearEpisodeNote}
        onMediaLoaded={recentlyViewed.recordView}
        accentHex={accentHex}
        spoilerFree={preferences.spoilerFree}
        onNotify={showToast}
      />

      <PersonModal
        personId={selectedPersonId}
        onClose={() => setSelectedPersonId(null)}
        onSelectMedia={(id, type) => handleOpenDetails(id, type, false)}
        isCreditWatched={isTitleCompleted}
        onToggleCreditWatched={tracker.toggleChecked}
      />

      <ShelfCustomizerModal
        isOpen={isShelfModalOpen}
        mediaType={currentMediaType}
        shelves={currentMediaType === 'tv' ? preferences.tvShelves : preferences.movieShelves}
        onChange={(next) => preferences.updateShelves(currentMediaType, next)}
        onReset={() => preferences.resetShelves(currentMediaType)}
        onClose={() => setIsShelfModalOpen(false)}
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

      <TrailerMarathonModal
        isOpen={marathonModal !== null}
        title={marathonModal?.title ?? 'Trailer Queue'}
        items={marathonModal?.items ?? []}
        isSaved={watchlist.isSaved}
        onToggleWatchlist={handleToggleWatchlistToast}
        onOpenDetails={(id, type) => {
          setMarathonModal(null);
          handleOpenDetails(id, type, false);
        }}
        onClose={() => setMarathonModal(null)}
      />

      <MoodFinderModal
        isOpen={isMoodFinderOpen}
        onClose={() => setIsMoodFinderOpen(false)}
        catalog={trackerCatalog}
        watchlistItems={watchlist.items}
        isSaved={watchlist.isSaved}
        onToggleWatchlist={handleToggleWatchlistToast}
        onOpenDetails={(id, type, playTrailer) => {
          setIsMoodFinderOpen(false);
          handleOpenDetails(id, type, Boolean(playTrailer));
        }}
        onScheduleTonight={(movie) => {
          planner.scheduleItem(movie, diary.todayIso(), { startHour: 20 });
          showToast(`Scheduled "${movie.title}" for tonight at 8:00 PM!`);
        }}
      />

      {isOnboardingOpen && (
        <OnboardingModal
          onClose={() => setIsOnboardingOpen(false)}
          onJumpTo={(tab) => handleSelectTab(tab)}
        />
      )}

      {wrappedYear !== null && (
        <WrappedModal
          year={wrappedYear}
          diaryEntries={diary.entries}
          watchlistItems={watchlist.items}
          catalog={trackerCatalog}
          onClose={() => setWrappedYear(null)}
        />
      )}

      <IntermissionTimerModal
        isOpen={isIntermissionOpen}
        onClose={() => setIsIntermissionOpen(false)}
        onNotify={showToast}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-[var(--cinema-accent)]/60 bg-[var(--cinema-surface)] px-4 py-2.5 text-xs font-semibold text-[var(--cinema-ink)] shadow-2xl md:bottom-6 animate-cinema-in"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default App;
