import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { ActiveTab, MovieDetail, MovieSummary } from './types/movie';
import { useWatchlist } from './hooks/useWatchlist';
import { Navbar } from './components/Navbar';
import { HeroSpotlight } from './components/HeroSpotlight';
import { MovieRow } from './components/MovieRow';
import { SearchOverlay } from './components/SearchOverlay';
import { MovieDetailModal } from './components/MovieDetailModal';
import { WatchlistView } from './components/WatchlistView';
import { Footer } from './components/Footer';

interface ListResponse {
  source?: 'live' | 'catalog';
  results?: MovieSummary[];
}

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('discover');
  const [trending, setTrending] = useState<MovieSummary[]>([]);
  const [popular, setPopular] = useState<MovieSummary[]>([]);
  const [topRated, setTopRated] = useState<MovieSummary[]>([]);
  const [featured, setFeatured] = useState<MovieDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [selectedMovieId, setSelectedMovieId] = useState<number | null>(null);
  const [autoPlayTrailer, setAutoPlayTrailer] = useState(false);
  const [catalogMode, setCatalogMode] = useState(false);

  const watchlist = useWatchlist();

  useEffect(() => {
    const controller = new AbortController();

    async function loadInitial() {
      setLoading(true);
      setError(null);
      try {
        const [trRes, popRes, topRes] = await Promise.all([
          fetch('/api/movies/trending', { signal: controller.signal }),
          fetch('/api/movies/popular', { signal: controller.signal }),
          fetch('/api/movies/top-rated', { signal: controller.signal }),
        ]);

        if (!trRes.ok || !popRes.ok || !topRes.ok) {
          throw new Error('Could not load movie rows right now.');
        }

        const [trData, popData, topData] = (await Promise.all([
          trRes.json(),
          popRes.json(),
          topRes.json(),
        ])) as [ListResponse, ListResponse, ListResponse];

        const trendingList = Array.isArray(trData.results) ? trData.results : [];
        const popularList = Array.isArray(popData.results) ? popData.results : [];
        const topList = Array.isArray(topData.results) ? topData.results : [];

        setTrending(trendingList);
        setPopular(popularList);
        setTopRated(topList);
        setCatalogMode(
          trData.source === 'catalog' || popData.source === 'catalog' || topData.source === 'catalog'
        );

        const heroId = trendingList[0]?.id ?? popularList[0]?.id ?? topList[0]?.id;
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
    const handleShortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setIsSearchOpen(true);
      } else if (!isInput && event.key === '/' && selectedMovieId === null) {
        event.preventDefault();
        setIsSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, [selectedMovieId]);

  const handleOpenDetails = useCallback((movieId: number, playTrailer = false) => {
    setAutoPlayTrailer(playTrailer);
    setSelectedMovieId(movieId);
  }, []);

  const handleSelectTab = useCallback((tab: ActiveTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-[#0A0A0B] text-[#F4F4F5]">
      <Navbar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onOpenSearch={() => setIsSearchOpen(true)}
        watchlistCount={watchlist.items.length}
      />

      <div className="flex items-center gap-6 overflow-x-auto border-b border-[#26262C]/80 px-5 py-2.5 text-sm md:hidden no-scrollbar">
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
            onSelectMovie={(id) => handleOpenDetails(id, false)}
            onRemove={watchlist.remove}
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
            {featured && (
              <HeroSpotlight
                movie={featured}
                isSaved={watchlist.isSaved(featured.id)}
                onToggleWatchlist={watchlist.toggle}
                onOpenDetails={handleOpenDetails}
              />
            )}

            {catalogMode && (
              <div className="mx-auto max-w-[1360px] px-5 pt-8 sm:px-8">
                <p className="text-xs text-[#A1A1AA]">
                  Showing the starter catalog. Set <span className="font-data text-[#D4D4D8]">TMDB_API_KEY</span> in server secrets to enable live full-catalog TMDb search and updates.
                </p>
              </div>
            )}

            <div className="space-y-14 py-12">
              <MovieRow
                title="Trending This Week"
                subtitle="Films drawing the biggest momentum right now."
                movies={trending}
                isSaved={watchlist.isSaved}
                onToggleWatchlist={watchlist.toggle}
                onSelectMovie={(id) => handleOpenDetails(id, false)}
              />

              <MovieRow
                title="Popular Now"
                subtitle="Widely watched releases across theaters and streaming."
                movies={popular}
                isSaved={watchlist.isSaved}
                onToggleWatchlist={watchlist.toggle}
                onSelectMovie={(id) => handleOpenDetails(id, false)}
              />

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
      />

      <MovieDetailModal
        movieId={selectedMovieId}
        autoPlayTrailer={autoPlayTrailer}
        onClose={() => setSelectedMovieId(null)}
        isSaved={watchlist.isSaved}
        onToggleWatchlist={watchlist.toggle}
      />
    </div>
  );
}

export default App;
