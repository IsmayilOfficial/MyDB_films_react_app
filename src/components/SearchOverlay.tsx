import { useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, Clock, Command, Film, Loader2, Search, Tv, User, X } from 'lucide-react';
import type { MediaType, MovieSummary, PersonSearchResult } from '../types/movie';
import { formatYear, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

export interface QuickCommand {
  id: string;
  label: string;
  hint?: string;
  keywords: string;
  shortcut?: string;
  run: () => void;
}

interface SearchOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectMedia: (id: number, type: MediaType) => void;
  onSelectPerson: (personId: number) => void;
  suggestedMovies: MovieSummary[];
  recentSearches: string[];
  onSaveSearch: (query: string) => void;
  onClearRecent: () => void;
  recentlyViewed: MovieSummary[];
  onClearRecentlyViewed: () => void;
  commands?: QuickCommand[];
  isSaved?: (id: number, type: MediaType) => boolean;
  onToggleWatchlist?: (movie: MovieSummary) => void;
}

type FlatResult =
  | { kind: 'command'; item: QuickCommand }
  | { kind: 'media'; mediaType: MediaType; item: MovieSummary }
  | { kind: 'person'; item: PersonSearchResult };

export function SearchOverlay({
  isOpen,
  onClose,
  onSelectMedia,
  onSelectPerson,
  suggestedMovies,
  recentSearches,
  onSaveSearch,
  onClearRecent,
  recentlyViewed,
  onClearRecentlyViewed,
  commands = [],
  isSaved,
  onToggleWatchlist,
}: SearchOverlayProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [movies, setMovies] = useState<MovieSummary[]>([]);
  const [tv, setTv] = useState<MovieSummary[]>([]);
  const [people, setPeople] = useState<PersonSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [dataSource, setDataSource] = useState<'live' | 'catalog' | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setMovies([]);
      setTv([]);
      setPeople([]);
      setError(null);
      setActiveIndex(-1);
      return;
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setMovies([]);
      setTv([]);
      setPeople([]);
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
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error('Search request failed');
        const data = (await res.json()) as {
          source?: 'live' | 'catalog';
          movies?: MovieSummary[];
          tv?: MovieSummary[];
          people?: PersonSearchResult[];
        };
        setDataSource(data.source ?? null);
        setMovies(Array.isArray(data.movies) ? data.movies : []);
        setTv(Array.isArray(data.tv) ? data.tv : []);
        setPeople(Array.isArray(data.people) ? data.people : []);
        setActiveIndex(-1);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setError('Could not search right now. Please try again.');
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

  const trimmed = query.trim();

  const matchingCommands = useMemo(() => {
    if (commands.length === 0) return [];
    if (!trimmed) return commands.slice(0, 5);
    const q = trimmed.toLowerCase();
    return commands
      .filter((c) => c.label.toLowerCase().includes(q) || c.keywords.toLowerCase().includes(q))
      .slice(0, 4);
  }, [commands, trimmed]);

  const flatList: FlatResult[] = useMemo(() => {
    if (!trimmed) {
      return [
        ...matchingCommands.map((item) => ({ kind: 'command' as const, item })),
        ...suggestedMovies.slice(0, 6).map((item) => ({
          kind: 'media' as const,
          mediaType: (item.media_type === 'tv' ? 'tv' : 'movie') as MediaType,
          item,
        })),
      ];
    }
    return [
      ...matchingCommands.map((item) => ({ kind: 'command' as const, item })),
      ...movies.map((item) => ({ kind: 'media' as const, mediaType: 'movie' as MediaType, item })),
      ...tv.map((item) => ({ kind: 'media' as const, mediaType: 'tv' as MediaType, item })),
      ...people.map((item) => ({ kind: 'person' as const, item })),
    ];
  }, [trimmed, matchingCommands, suggestedMovies, movies, tv, people]);

  const chooseResult = (result: FlatResult) => {
    if (result.kind === 'command') {
      result.item.run();
      onClose();
      return;
    }
    if (trimmed) onSaveSearch(trimmed);
    if (result.kind === 'person') {
      onSelectPerson(result.item.id);
    } else {
      onSelectMedia(result.item.id, result.mediaType);
    }
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActiveIndex((prev) => (flatList.length === 0 ? -1 : (prev + 1) % flatList.length));
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActiveIndex((prev) =>
          flatList.length === 0 ? -1 : (prev - 1 + flatList.length) % flatList.length
        );
      } else if (event.key === 'Enter' && activeIndex >= 0 && flatList[activeIndex]) {
        event.preventDefault();
        chooseResult(flatList[activeIndex]);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  if (!isOpen) return null;

  let runningIndex = 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search movies, TV shows, and people"
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[8vh] sm:px-6"
    >
      <button
        type="button"
        aria-label="Close search"
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-black/70 backdrop-blur-sm"
      />

      <div className="relative z-10 w-full max-w-2xl overflow-hidden rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] shadow-2xl animate-cinema-in">
        <div className="flex items-center gap-3 border-b border-[var(--cinema-border)] px-5 py-4">
          {loading ? (
            <Loader2 className="h-5 w-5 shrink-0 animate-spin text-[var(--cinema-accent)]" />
          ) : (
            <Search className="h-5 w-5 shrink-0 text-[var(--cinema-muted)]" />
          )}
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search movies, TV shows, people, or actions..."
            aria-label="Search movies, TV shows, or people"
            className="w-full bg-transparent text-base text-[var(--cinema-ink)] placeholder:text-[var(--cinema-faint)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              className="whitespace-nowrap shrink-0 cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search overlay"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--cinema-muted)] hover:bg-[var(--cinema-surface-hover)] hover:text-[var(--cinema-ink)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[66vh] overflow-y-auto p-3">
          {matchingCommands.length > 0 && (
            <div className="mb-3 border-b border-[var(--cinema-border)] pb-3">
              <p className="flex items-center gap-1.5 px-3 pb-2 pt-1 text-xs font-medium text-[var(--cinema-faint)]">
                <Command className="h-3.5 w-3.5" />
                <span>Quick Actions</span>
              </p>
              <div className="space-y-1">
                {matchingCommands.map((cmd) => {
                  const idx = runningIndex++;
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={`cmd-${cmd.id}`}
                      type="button"
                      onClick={() => chooseResult({ kind: 'command', item: cmd })}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors ${
                        isActive ? 'bg-[var(--cinema-surface-subtle)]' : 'hover:bg-[var(--cinema-surface-hover)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[var(--cinema-ink)]">{cmd.label}</p>
                        {cmd.hint && (
                          <p className="truncate text-xs text-[var(--cinema-muted)]">{cmd.hint}</p>
                        )}
                      </div>
                      {cmd.shortcut && (
                        <kbd className="font-data shrink-0 rounded-md border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--cinema-accent)]">
                          {cmd.shortcut}
                        </kbd>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {!trimmed && recentSearches.length > 0 && (
            <div className="mb-3 border-b border-[var(--cinema-border)] px-3 pb-3">
              <div className="mb-2 flex items-center justify-between gap-3">
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--cinema-faint)]">
                  <Clock className="h-3.5 w-3.5" />
                  <span>Recent Searches</span>
                </p>
                <button
                  type="button"
                  onClick={onClearRecent}
                  className="cursor-pointer text-xs text-[var(--cinema-faint)] hover:text-[var(--cinema-ink)]"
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
                    className="h-8 cursor-pointer whitespace-nowrap rounded-md border border-[var(--cinema-border)] bg-[var(--cinema-surface-hover)] px-3 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!trimmed && recentlyViewed.length > 0 && (
            <div className="mb-3 border-b border-[var(--cinema-border)] px-3 pb-3.5">
              <div className="mb-2.5 flex items-center justify-between gap-3">
                <p className="text-xs font-medium text-[var(--cinema-faint)]">Recently Viewed</p>
                <button
                  type="button"
                  onClick={onClearRecentlyViewed}
                  className="cursor-pointer text-xs text-[var(--cinema-faint)] hover:text-[var(--cinema-ink)]"
                >
                  Clear
                </button>
              </div>
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {recentlyViewed.map((item) => {
                  const type: MediaType = item.media_type === 'tv' ? 'tv' : 'movie';
                  const poster = tmdbImageUrl(item.poster_path, 'w185');
                  const year = formatYear(item.release_date);
                  return (
                    <button
                      key={`rv-${type}-${item.id}`}
                      type="button"
                      onClick={() => {
                        onSelectMedia(item.id, type);
                        onClose();
                      }}
                      className="group w-[78px] shrink-0 cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cinema-accent)] rounded-lg"
                    >
                      <div className="aspect-[2/3] w-full overflow-hidden rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface-subtle)] transition-colors group-hover:border-[var(--cinema-accent)]">
                        <SafeImage
                          src={poster}
                          alt={item.title}
                          label={item.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <p className="mt-1.5 truncate text-[11px] font-medium text-[var(--cinema-ink)] group-hover:text-[var(--cinema-accent)]">
                        {item.title}
                      </p>
                      {year && (
                        <p className="font-data text-[10px] text-[var(--cinema-faint)]">{year}</p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {error ? (
            <p className="px-4 py-10 text-center text-sm text-red-400">{error}</p>
          ) : trimmed && !loading && flatList.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-medium text-[var(--cinema-ink)]">
                No results matched &ldquo;{trimmed}&rdquo;
              </p>
              <p className="mt-1.5 text-xs text-[var(--cinema-muted)]">
                {dataSource === 'catalog'
                  ? 'Try another title or person from the starter catalog, or set TMDB_API_KEY for full live multi-search.'
                  : 'Check your spelling or try a shorter keyword.'}
              </p>
            </div>
          ) : !trimmed ? (
            <div>
              <p className="px-3 pb-2 pt-1 text-xs font-medium text-[var(--cinema-faint)]">
                Trending Suggestions
              </p>
              <ul role="listbox" className="space-y-1">
                {suggestedMovies.slice(0, 6).map((movie) => {
                  const entry: FlatResult = {
                    kind: 'media',
                    mediaType: movie.media_type === 'tv' ? 'tv' : 'movie',
                    item: movie,
                  };
                  const index = runningIndex++;
                  const poster = tmdbImageUrl(movie.poster_path, 'w185');
                  const year = formatYear(movie.release_date);
                  const rating = movie.vote_average > 0 ? movie.vote_average.toFixed(1) : '';
                  const isActive = index === activeIndex;
                  return (
                    <li key={`${entry.mediaType}-${movie.id}`} role="option" aria-selected={isActive}>
                      <div
                        className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 transition-colors ${
                          isActive
                            ? 'bg-[var(--cinema-surface-subtle)]'
                            : 'hover:bg-[var(--cinema-surface-hover)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => chooseResult(entry)}
                          onMouseEnter={() => setActiveIndex(index)}
                          className="flex min-w-0 flex-1 cursor-pointer items-center gap-4 text-left"
                        >
                          <div className="h-14 w-10 shrink-0 overflow-hidden rounded-md bg-[var(--cinema-surface-subtle)]">
                            <SafeImage src={poster} alt={movie.title} label="" className="h-full w-full object-cover" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-[var(--cinema-ink)]">{movie.title}</p>
                            <p className="font-data mt-0.5 flex items-center gap-2 text-xs text-[var(--cinema-muted)]">
                              <span>{entry.mediaType === 'tv' ? 'TV' : 'Movie'}</span>
                              {year && <span>· {year}</span>}
                              {rating && <span>· {rating}</span>}
                            </p>
                          </div>
                        </button>
                        {onToggleWatchlist && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleWatchlist({ ...movie, media_type: entry.mediaType });
                            }}
                            aria-label={isSaved?.(movie.id, entry.mediaType) ? `Remove ${movie.title} from Watchlist` : `Save ${movie.title} to Watchlist`}
                            title={isSaved?.(movie.id, entry.mediaType) ? 'Remove from Watchlist' : 'Quick save to Watchlist'}
                            className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                              isSaved?.(movie.id, entry.mediaType)
                                ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                                : 'border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]'
                            }`}
                          >
                            <Bookmark className="h-3.5 w-3.5" fill={isSaved?.(movie.id, entry.mediaType) ? 'currentColor' : 'none'} />
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <div className="space-y-4">
              {movies.length > 0 && (
                <div>
                  <p className="flex items-center gap-1.5 px-3 pb-2 pt-1 text-xs font-medium text-[var(--cinema-faint)]">
                    <Film className="h-3.5 w-3.5" />
                    <span>Movies ({movies.length})</span>
                  </p>
                  <ul className="space-y-1">
                    {movies.map((movie) => {
                      const idx = runningIndex++;
                      const isActive = idx === activeIndex;
                      const poster = tmdbImageUrl(movie.poster_path, 'w185');
                      const year = formatYear(movie.release_date);
                      return (
                        <li key={`movie-${movie.id}`}>
                          <div
                            className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 transition-colors ${
                              isActive ? 'bg-[var(--cinema-surface-subtle)]' : 'hover:bg-[var(--cinema-surface-hover)]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => chooseResult({ kind: 'media', mediaType: 'movie', item: movie })}
                              onMouseEnter={() => setActiveIndex(idx)}
                              className="flex min-w-0 flex-1 cursor-pointer items-center gap-3.5 text-left"
                            >
                              <div className="h-14 w-10 shrink-0 overflow-hidden rounded-md bg-[var(--cinema-surface-subtle)]">
                                <SafeImage src={poster} alt={movie.title} label="" className="h-full w-full object-cover" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-semibold text-[var(--cinema-ink)]">{movie.title}</p>
                                <p className="font-data mt-0.5 text-xs text-[var(--cinema-muted)]">
                                  {year || '—'}
                                  {movie.vote_average > 0 ? ` · ${movie.vote_average.toFixed(1)} / 10` : ''}
                                </p>
                              </div>
                            </button>
                            {onToggleWatchlist && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onToggleWatchlist({ ...movie, media_type: 'movie' });
                                }}
                                aria-label={isSaved?.(movie.id, 'movie') ? `Remove ${movie.title} from Watchlist` : `Save ${movie.title} to Watchlist`}
                                title={isSaved?.(movie.id, 'movie') ? 'Remove from Watchlist' : 'Quick save to Watchlist'}
                                className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                                  isSaved?.(movie.id, 'movie')
                                    ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                                    : 'border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]'
                                }`}
                              >
                                <Bookmark className="h-3.5 w-3.5" fill={isSaved?.(movie.id, 'movie') ? 'currentColor' : 'none'} />
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {tv.length > 0 && (
                <div className="border-t border-[var(--cinema-border)] pt-3">
                  <p className="flex items-center gap-1.5 px-3 pb-2 text-xs font-medium text-[var(--cinema-faint)]">
                    <Tv className="h-3.5 w-3.5" />
                    <span>TV Shows ({tv.length})</span>
                  </p>
                  <ul className="space-y-1">
                    {tv.map((show) => {
                      const idx = runningIndex++;
                      const isActive = idx === activeIndex;
                      const poster = tmdbImageUrl(show.poster_path, 'w185');
                      const year = formatYear(show.release_date);
                      return (
                        <li key={`tv-${show.id}`}>
                          <div
                            className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 transition-colors ${
                              isActive ? 'bg-[var(--cinema-surface-subtle)]' : 'hover:bg-[var(--cinema-surface-hover)]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => chooseResult({ kind: 'media', mediaType: 'tv', item: show })}
                              onMouseEnter={() => setActiveIndex(idx)}
                              className="flex min-w-0 flex-1 cursor-pointer items-center gap-3.5 text-left"
                            >
                              <div className="h-14 w-10 shrink-0 overflow-hidden rounded-md bg-[var(--cinema-surface-subtle)]">
                                <SafeImage src={poster} alt={show.title} label="" className="h-full w-full object-cover" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-semibold text-[var(--cinema-ink)]">{show.title}</p>
                                <p className="font-data mt-0.5 text-xs text-[var(--cinema-muted)]">
                                  {year || '—'}
                                  {show.vote_average > 0 ? ` · ${show.vote_average.toFixed(1)} / 10` : ''}
                                </p>
                              </div>
                            </button>
                            {onToggleWatchlist && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onToggleWatchlist({ ...show, media_type: 'tv' });
                                }}
                                aria-label={isSaved?.(show.id, 'tv') ? `Remove ${show.title} from Watchlist` : `Save ${show.title} to Watchlist`}
                                title={isSaved?.(show.id, 'tv') ? 'Remove from Watchlist' : 'Quick save to Watchlist'}
                                className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                                  isSaved?.(show.id, 'tv')
                                    ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                                    : 'border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]'
                                }`}
                              >
                                <Bookmark className="h-3.5 w-3.5" fill={isSaved?.(show.id, 'tv') ? 'currentColor' : 'none'} />
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {people.length > 0 && (
                <div className="border-t border-[var(--cinema-border)] pt-3">
                  <p className="flex items-center gap-1.5 px-3 pb-2 text-xs font-medium text-[var(--cinema-faint)]">
                    <User className="h-3.5 w-3.5" />
                    <span>Actors &amp; Directors ({people.length})</span>
                  </p>
                  <ul className="space-y-1">
                    {people.map((person) => {
                      const idx = runningIndex++;
                      const isActive = idx === activeIndex;
                      const avatar = tmdbImageUrl(person.profile_path, 'w185');
                      return (
                        <li key={`person-${person.id}`}>
                          <button
                            type="button"
                            onClick={() => chooseResult({ kind: 'person', item: person })}
                            onMouseEnter={() => setActiveIndex(idx)}
                            className={`flex w-full cursor-pointer items-center gap-3.5 rounded-xl px-3 py-2 text-left transition-colors ${
                              isActive ? 'bg-[var(--cinema-surface-subtle)]' : 'hover:bg-[var(--cinema-surface-hover)]'
                            }`}
                          >
                            <div className="h-12 w-10 shrink-0 overflow-hidden rounded-md bg-[var(--cinema-surface-subtle)]">
                              <SafeImage
                                src={avatar}
                                alt={person.name}
                                label={person.name}
                                variant="portrait"
                                className="h-full w-full object-cover object-top"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-[var(--cinema-ink)]">{person.name}</p>
                              <p className="mt-0.5 truncate text-xs text-[var(--cinema-muted)]">
                                {person.known_for_department}
                                {person.known_for.length > 0 ? ` · ${person.known_for.join(', ')}` : ''}
                              </p>
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
