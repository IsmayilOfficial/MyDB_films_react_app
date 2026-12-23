import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { ActiveTab, DiscoverFilters, Genre, MovieDetail, MovieSummary } from './types/movie';
import { useWatchlist } from './hooks/useWatchlist';
import { useRecentSearches } from './hooks/useRecentSearches';
import { Navbar } from './components/Navbar';
import { HeroCarousel } from './components/HeroCarousel';
import { DiscoverFiltersBar } from './components/DiscoverFiltersBar';
import { MovieRow } from './components/MovieRow';
import { SearchOverlay } from './components/SearchOverlay';
import { MovieDetailModal } from './components/MovieDetailModal';
import { PersonModal } from './components/PersonModal';
import { WatchlistView } from './components/WatchlistView';
import { Footer } from './components/Footer';

interface ListResponse {
  source?: 'live' | 'catalog';
  results?: MovieSummary[];
}

const DEFAULT_FILTERS: DiscoverFilters = {
  genre: '',
  year: '',
  minRating: '',
  sort: 'popularity.desc',
};

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('discover');
  const [trending, setTrending] = useState<MovieSummary[]>([]);
  const [popular, setPopular] = useState<MovieSummary[]>([]);
  const [topRated, setTopRated] = useState<MovieSummary[]>([]);
  const [nowPlaying, setNowPlaying] = useState<MovieSummary[]>([]);
  const [upcoming, setUpcoming] = useState<MovieSummary[]>([]);
  const [genres, setGenres] = useState<Genre[]>([]);
  const [featured, setFeatured] = useState<MovieDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [selectedMovieId, setSelectedMovieId] = useState<number | null>(null);
  const [selectedPersonId, setSelectedPersonId] = useState<number | null>(null);
  const [autoPlayTrailer, setAutoPlayTrailer] = useState(false);
  const [catalogMode, setCatalogMode] = useState(false);

  const [filters, setFilters] = useState<DiscoverFilters>(DEFAULT_FILTERS);
  const [filteredMovies, setFilteredMovies] = useState<MovieSummary[]>([]);
  const [filterLoading, setFilterLoading] = useState(false);

  const watchlist = useWatchlist();
  const recentSearches = useRecentSearches();

  const hasActiveFilters = useMemo(
    () =>
      Boolean(filters.genre || filters.year || filters.minRating || filters.sort !== 'popularity.desc'),
    [filters]
  );

  // Open shared ?movie=<id> deep-link on initial load
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const movieParam = params.get('movie');
      if (movieParam && /^\d{1,10}$/.test(movieParam)) {
        setSelectedMovieId(Number(movieParam));
      }
    } catch {
      // Ignore malformed URLs
    }
  }, []);

  // Keep URL query parameter in sync with selected movie modal for shareable links
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      if (selectedMovieId !== null) {
        url.searchParams.set('movie', String(selectedMovieId));
      } else {
        url.searchParams.delete('movie');
      }
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // Ignore history API restrictions
    }
  }, [selectedMovieId]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadInitial() {
      setLoading(true);
      setError(null);
      try {
        const [trRes, popRes, topRes, npRes, upRes, genresRes] = await Promise.all([
          fetch('/api/movies/trending', { signal: controller.signal }),
          fetch('/api/movies/popular', { signal: controller.signal }),
          fetch('/api/movies/top-rated', { signal: controller.signal }),
          fetch('/api/movies/now-playing', { signal: controller.signal }),
          fetch('/api/movies/upcoming', { signal: controller.signal }),
          fetch('/api/movies/genres', { signal: controller.signal }),
        ]);

        if (!trRes.ok || !popRes.ok || !topRes.ok) {
          throw new Error('Could not load movie rows right now.');
        }

        const [trData, popData, topData, npData, upData, genresData] = (await Promise.all([
          trRes.json(),
          popRes.json(),
          topRes.json(),
          npRes.ok ? npRes.json() : Promise.resolve({ results: [] }),
          upRes.ok ? upRes.json() : Promise.resolve({ results: [] }),
          genresRes.ok ? genresRes.json() : Promise.resolve({ genres: [] }),
        ])) as [
          ListResponse,
          ListResponse,
          ListResponse,
          ListResponse,
          ListResponse,
          { genres?: Genre[] },
        ];

        const trendingList = Array.isArray(trData.results) ? trData.results : [];
        setTrending(trendingList);
        setPopular(Array.isArray(popData.results) ? popData.results : []);
        setTopRated(Array.isArray(topData.results) ? topData.results : []);
        setNowPlaying(Array.isArray(npData.results) ? npData.results : []);
        setUpcoming(Array.isArray(upData.results) ? upData.results : []);
        setGenres(Array.isArray(genresData.genres) ? genresData.genres : []);
        setCatalogMode(
          trData.source === 'catalog' || popData.source === 'catalog' || topData.source === 'catalog'
        );

        const heroId = trendingList[0]?.id;
        if (heroId) {
          const detailRes = await fetch(`/api/movies/${heroId}`, { signal: controller.signal });
          if (detailRes.ok) {
            const detailData = (await detailRes.json()) as { movie: MovieDetail };
            setFeatured(detailData.movie);
          }
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setError('Unable to load movies right now. Please refresh to try again.');
        }
      } finally {
        setLoading(false);
      }
    }

    loadInitial();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!hasActiveFilters) {
      setFilteredMovies([]);
      setFilterLoading(false);
      return;
    }

    const controller = new AbortController();
    setFilterLoading(true);

    const params = new URLSearchParams();
    if (filters.genre) params.set('genre', filters.genre);
    if (filters.year) params.set('year', filters.year);
    if (filters.minRating) params.set('minRating', filters.minRating);
    if (filters.sort) params.set('sort', filters.sort);

    fetch(`/api/movies/discover?${params.toString()}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.resolve({ results: [] })))
      .then((data: ListResponse) => {
        setFilteredMovies(Array.isArray(data.results) ? data.results : []);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setFilteredMovies([]);
        }
      })
      .finally(() => setFilterLoading(false));

    return () => controller.abort();
  }, [filters, hasActiveFilters]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setIsSearchOpen(true);
      } else if (!isInput && event.key === '/' && selectedMovieId === null && selectedPersonId === null) {
        event.preventDefault();
        setIsSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, [selectedMovieId, selectedPersonId]);

  const handleOpenDetails = useCallback((movieId: number, playTrailer = false) => {
    setSelectedPersonId(null);
    setAutoPlayTrailer(playTrailer);
    setSelectedMovieId(movieId);
  }, []);

  const handleOpenPerson = useCallback((personId: number) => {
    setSelectedMovieId(null);
    setSelectedPersonId(personId);
  }, []);

  const handleSelectGenre = useCallback((genreId: number) => {
    setSelectedMovieId(null);
    setSelectedPersonId(null);
    setActiveTab('discover');
    setFilters({ ...DEFAULT_FILTERS, genre: String(genreId) });
    window.scrollTo({ top: 520, behavior: 'smooth' });
  }, []);

  const handleSelectTab = useCallback((tab: ActiveTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const heroSlides = trending.slice(0, 5);

  return (
    <div className="flex min-h-screen flex-col bg-[#0A0A0B] text-[#F4F4F5]">
      <Navbar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onOpenSearch={() => setIsSearchOpen(true)}
        watchlistCount={watchlist.items.length}
      />

      <div className="no-scrollbar flex items-center gap-6 overflow-x-auto border-b border-[#26262C]/80 px-5 py-2.5 text-sm md:hidden">
        {(['discover', 'trending', 'popular', 'watchlist'] as ActiveTab[]).map((tab) => {
          const labels: Record<ActiveTab, string> = {
            discover: 'Discover',
            trending: 'Trending',
            popular: 'Popular',
            watchlist: watchlist.items.length > 0 ? `Watchlist (${watchlist.items.length})` : 'Watchlist',
          };
          const active = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => handleSelectTab(tab)}
              className={`whitespace-nowrap shrink-0 cursor-pointer font-medium transition-colors ${
                active ? 'text-[#A3E635]' : 'text-[#A1A1AA]'
              }`}
            >
              {labels[tab]}
            </button>
          );
        })}
      </div>

      <main className="flex-1">
        {activeTab === 'watchlist' ? (
          <WatchlistView
            items={watchlist.items}
            lists={watchlist.lists}
            onSelectMovie={(id) => handleOpenDetails(id, false)}
            onRemove={watchlist.remove}
            onToggleWatched={watchlist.setWatched}
            onCreateList={watchlist.createList}
            onDeleteList={watchlist.deleteList}
            onClearAll={watchlist.clear}
            onExplore={() => handleSelectTab('discover')}
          />
        ) : loading ? (
          <div className="flex min-h-[70vh] flex-col items-center justify-center gap-3 text-[#A1A1AA]">
            <Loader2 className="h-7 w-7 animate-spin text-[#A3E635]" />
            <p className="text-sm">Loading cinema catalog...</p>
          </div>
        ) : error ? (
          <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 text-center">
            <p className="text-base font-medium text-[#FCA5A5]">{error}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 h-10 cursor-pointer rounded-lg bg-[#A3E635] px-5 text-sm font-semibold text-[#0A0A0B] hover:bg-[#BEF264]"
            >
              Retry
            </button>
          </div>
        ) : activeTab === 'trending' ? (
          <div className="py-12">
            <MovieRow
              title="Trending This Week"
              subtitle="Most-watched films capturing audiences right now."
              movies={trending}
              layout="grid"
              isSaved={watchlist.isSaved}
              onToggleWatchlist={watchlist.toggle}
              onSelectMovie={(id) => handleOpenDetails(id, false)}
            />
          </div>
        ) : activeTab === 'popular' ? (
          <div className="py-12">
            <MovieRow
              title="Popular Now"
              subtitle="Top box office releases and crowd favorites."
              movies={popular}
              layout="grid"
              isSaved={watchlist.isSaved}
              onToggleWatchlist={watchlist.toggle}
              onSelectMovie={(id) => handleOpenDetails(id, false)}
            />
          </div>
        ) : (
          <>
            {heroSlides.length > 0 && (
              <HeroCarousel
                slides={heroSlides}
                featuredDetail={featured}
                isSaved={watchlist.isSaved}
                onToggleWatchlist={watchlist.toggle}
                onOpenDetails={handleOpenDetails}
              />
            )}

            {catalogMode && (
              <div className="mx-auto max-w-[1360px] px-5 pt-6 sm:px-8">
                <p className="text-xs text-[#A1A1AA]">
                  Showing the starter catalog. Set{' '}
                  <span className="font-data text-[#D4D4D8]">TMDB_API_KEY</span> in server secrets
                  for full live TMDb search, filmographies, and streaming availability.
                </p>
              </div>
            )}

            <DiscoverFiltersBar
              genres={genres}
              filters={filters}
              onChange={setFilters}
              onReset={() => setFilters(DEFAULT_FILTERS)}
              hasActiveFilters={hasActiveFilters}
            />

            <div className="space-y-14 py-10">
              {hasActiveFilters && (
                <div>
                  {filterLoading ? (
                    <div className="mx-auto flex max-w-[1360px] items-center gap-3 px-5 py-10 text-sm text-[#A1A1AA] sm:px-8">
                      <Loader2 className="h-5 w-5 animate-spin text-[#A3E635]" />
                      <span>Filtering films...</span>
                    </div>
                  ) : filteredMovies.length === 0 ? (
                    <div className="mx-auto max-w-[1360px] px-5 sm:px-8">
                      <div className="rounded-xl border border-[#26262C] bg-[#121215] px-6 py-12 text-center">
                        <p className="text-sm text-[#D4D4D8]">
                          No movies match these filters in the current catalog.
                        </p>
                        <button
                          type="button"
                          onClick={() => setFilters(DEFAULT_FILTERS)}
                          className="mt-4 h-9 cursor-pointer rounded-lg border border-[#3F3F46] px-4 text-xs font-medium text-[#F4F4F5] hover:border-[#A3E635]"
                        >
                          Clear Filters
                        </button>
                      </div>
                    </div>
                  ) : (
                    <MovieRow
                      title="Filtered Results"
                      subtitle={`${filteredMovies.length} ${filteredMovies.length === 1 ? 'film' : 'films'} matching your selection.`}
                      movies={filteredMovies}
                      layout="grid"
                      isSaved={watchlist.isSaved}
                      onToggleWatchlist={watchlist.toggle}
                      onSelectMovie={(id) => handleOpenDetails(id, false)}
                    />
                  )}
                </div>
              )}

              <MovieRow
                title="Trending This Week"
                subtitle="Films drawing the biggest momentum right now."
                movies={trending}
                isSaved={watchlist.isSaved}
                onToggleWatchlist={watchlist.toggle}
                onSelectMovie={(id) => handleOpenDetails(id, false)}
              />

              {nowPlaying.length > 0 && (
                <MovieRow
                  title="Now Playing"
                  subtitle="Currently showing in theaters."
                  movies={nowPlaying}
                  isSaved={watchlist.isSaved}
                  onToggleWatchlist={watchlist.toggle}
                  onSelectMovie={(id) => handleOpenDetails(id, false)}
                />
              )}

              <MovieRow
                title="Popular Now"
                subtitle="Widely watched releases across theaters and streaming."
                movies={popular}
                isSaved={watchlist.isSaved}
                onToggleWatchlist={watchlist.toggle}
                onSelectMovie={(id) => handleOpenDetails(id, false)}
              />

              {upcoming.length > 0 && (
                <MovieRow
                  title="Upcoming Releases"
                  subtitle="Anticipated films arriving soon."
                  movies={upcoming}
                  isSaved={watchlist.isSaved}
                  onToggleWatchlist={watchlist.toggle}
                  onSelectMovie={(id) => handleOpenDetails(id, false)}
                />
              )}

              {topRated.length > 0 && (
                <MovieRow
                  title="Critically Acclaimed"
                  subtitle="Highest-rated selections by audience score."
                  movies={topRated}
                  isSaved={watchlist.isSaved}
                  onToggleWatchlist={watchlist.toggle}
                  onSelectMovie={(id) => handleOpenDetails(id, false)}
                />
              )}
            </div>
          </>
        )}
      </main>

      <Footer />

      <SearchOverlay
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectMovie={(id) => handleOpenDetails(id, false)}
        suggestedMovies={trending.length > 0 ? trending : popular}
        recentSearches={recentSearches.recent}
        onSaveSearch={recentSearches.addSearch}
        onClearRecent={recentSearches.clearRecent}
      />

      <MovieDetailModal
        movieId={selectedMovieId}
        autoPlayTrailer={autoPlayTrailer}
        onClose={() => setSelectedMovieId(null)}
        onSelectMovie={(id) => handleOpenDetails(id, false)}
        onSelectPerson={handleOpenPerson}
        onSelectGenre={handleSelectGenre}
        isSaved={watchlist.isSaved}
        getEntry={watchlist.getEntry}
        lists={watchlist.lists}
        onToggleWatchlist={watchlist.toggle}
        onSetWatched={watchlist.setWatched}
        onSetPersonalRating={watchlist.setPersonalRating}
        onSetNote={watchlist.setNote}
        onToggleMovieInList={watchlist.toggleMovieInList}
      />

      <PersonModal
        personId={selectedPersonId}
        onClose={() => setSelectedPersonId(null)}
        onSelectMovie={(id) => handleOpenDetails(id, false)}
      />
    </div>
  );
}

export default App;
