import { useEffect, useRef, useState } from 'react';
import { Clock, Loader2, Search, X } from 'lucide-react';
import type { MovieSummary } from '../types/movie';
import { formatYear, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

interface SearchOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectMovie: (movieId: number) => void;
  suggestedMovies: MovieSummary[];
  recentSearches: string[];
  onSaveSearch: (query: string) => void;
  onClearRecent: () => void;
}

export function SearchOverlay({
  isOpen,
  onClose,
  onSelectMovie,
  suggestedMovies,
  recentSearches,
  onSaveSearch,
  onClearRecent,
}: SearchOverlayProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<MovieSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [dataSource, setDataSource] = useState<'live' | 'catalog' | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setResults([]);
      setError(null);
      setActiveIndex(-1);
      return;
    }
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setError(null);
      setLoading(false);
      setActiveIndex(-1);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/movies/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error('Search request failed');
        }
        const data = (await res.json()) as {
          source?: 'live' | 'catalog';
          results?: MovieSummary[];
        };
        setDataSource(data.source ?? null);
        setResults(Array.isArray(data.results) ? data.results : []);
        setActiveIndex(-1);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setError('Could not search movies right now. Please try again.');
        }
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      const list = query.trim() ? results : suggestedMovies.slice(0, 6);
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActiveIndex((prev) => (list.length === 0 ? -1 : (prev + 1) % list.length));
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActiveIndex((prev) => (list.length === 0 ? -1 : (prev - 1 + list.length) % list.length));
      } else if (event.key === 'Enter' && activeIndex >= 0 && list[activeIndex]) {
        event.preventDefault();
        if (query.trim()) onSaveSearch(query.trim());
        onSelectMovie(list[activeIndex].id);
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, query, results, suggestedMovies, activeIndex, onClose, onSelectMovie, onSaveSearch]);

  if (!isOpen) return null;

  const trimmed = query.trim();
  const displayList = trimmed ? results : suggestedMovies.slice(0, 6);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search movies"
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[10vh] sm:px-6"
    >
      <button
        type="button"
        aria-label="Close search"
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-black/75 backdrop-blur-sm"
      />

      <div className="relative z-10 w-full max-w-2xl overflow-hidden rounded-2xl border border-[#26262C] bg-[#121215] shadow-2xl animate-cinema-in">
        <div className="flex items-center gap-3 border-b border-[#26262C] px-5 py-4">
          {loading ? (
            <Loader2 className="h-5 w-5 shrink-0 animate-spin text-[#A3E635]" />
          ) : (
            <Search className="h-5 w-5 shrink-0 text-[#A1A1AA]" />
          )}
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by movie title, director, cast, or genre..."
            aria-label="Search movie title"
            className="w-full bg-transparent text-base text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              className="whitespace-nowrap shrink-0 cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-[#A1A1AA] transition-colors hover:text-[#F4F4F5]"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search overlay"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#A1A1AA] transition-colors hover:bg-[#1A1A1F] hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3">
          {!trimmed && recentSearches.length > 0 && (
            <div className="mb-3 border-b border-[#26262C]/80 px-3 pb-3">
              <div className="mb-2 flex items-center justify-between gap-3">
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#71717A]">
                  <Clock className="h-3.5 w-3.5" />
                  <span>Recent Searches</span>
                </p>
                <button
                  type="button"
                  onClick={onClearRecent}
                  className="cursor-pointer text-xs text-[#71717A] transition-colors hover:text-[#D4D4D8]"
                >
                  Clear
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {recentSearches.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setQuery(item);
                      inputRef.current?.focus();
                    }}
                    className="h-8 cursor-pointer whitespace-nowrap rounded-md border border-[#26262C] bg-[#1A1A1F] px-3 text-xs font-medium text-[#D4D4D8] transition-colors hover:border-[#A3E635]/60 hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635]"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          )}

          {error ? (
            <p className="px-4 py-10 text-center text-sm text-[#FCA5A5]">{error}</p>
          ) : trimmed && !loading && results.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-medium text-[#F4F4F5]">
                No movies matched &ldquo;{trimmed}&rdquo;
              </p>
              <p className="mt-1.5 text-xs text-[#A1A1AA]">
                {dataSource === 'catalog'
                  ? 'Try another title from the starter catalog, or set TMDB_API_KEY in server secrets for full live search.'
                  : 'Check your spelling or try a shorter keyword.'}
              </p>
            </div>
          ) : (
            <div>
              <p className="px-3 pb-2 pt-1 text-xs font-medium text-[#71717A]">
                {trimmed ? 'Search Results' : 'Trending Suggestions'}
              </p>
              <ul role="listbox" className="space-y-1">
                {displayList.map((movie, index) => {
                  const poster = tmdbImageUrl(movie.poster_path, 'w185');
                  const year = formatYear(movie.release_date);
                  const rating = movie.vote_average > 0 ? movie.vote_average.toFixed(1) : '';
                  const isActive = index === activeIndex;

                  return (
                    <li key={movie.id} role="option" aria-selected={isActive}>
                      <button
                        type="button"
                        onClick={() => {
                          if (trimmed) onSaveSearch(trimmed);
                          onSelectMovie(movie.id);
                          onClose();
                        }}
                        onMouseEnter={() => setActiveIndex(index)}
                        className={`flex w-full cursor-pointer items-center gap-4 rounded-xl px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] ${
                          isActive ? 'bg-[#1F1F26]' : 'hover:bg-[#1A1A1F]'
                        }`}
                      >
                        <div className="h-16 w-11 shrink-0 overflow-hidden rounded-md bg-[#1A1A1F]">
                          <SafeImage
                            src={poster}
                            alt={movie.title}
                            label=""
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[15px] font-semibold text-[#F4F4F5]">
                            {movie.title}
                          </p>
                          <p className="font-data mt-0.5 flex items-center gap-2 text-xs text-[#A1A1AA]">
                            {year && <span>{year}</span>}
                            {year && rating && (
                              <span aria-hidden="true" className="text-[#52525B]">
                                ·
                              </span>
                            )}
                            {rating && <span className="text-[#D4D4D8]">{rating} / 10</span>}
                          </p>
                          {movie.overview && (
                            <p className="mt-1 line-clamp-1 text-xs text-[#71717A]">
                              {movie.overview}
                            </p>
                          )}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
