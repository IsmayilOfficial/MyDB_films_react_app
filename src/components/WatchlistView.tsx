import { useMemo, useState } from 'react';
import { Bookmark, Eye, Plus, Trash2, X } from 'lucide-react';
import type { CustomList, MovieSummary, WatchlistEntry } from '../types/movie';
import { formatYear, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

interface WatchlistViewProps {
  items: WatchlistEntry[];
  lists: CustomList[];
  onSelectMovie: (movieId: number) => void;
  onRemove: (movieId: number) => void;
  onToggleWatched: (movie: MovieSummary, watched: boolean) => void;
  onCreateList: (name: string) => void;
  onDeleteList: (listId: string) => void;
  onClearAll: () => void;
  onExplore: () => void;
}

type StatusFilter = 'all' | 'unwatched' | 'watched';
type SortOption = 'added' | 'tmdb_rating' | 'my_rating' | 'year' | 'title';

export function WatchlistView({
  items,
  lists,
  onSelectMovie,
  onRemove,
  onToggleWatched,
  onCreateList,
  onDeleteList,
  onClearAll,
  onExplore,
}: WatchlistViewProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedListId, setSelectedListId] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('added');
  const [addingList, setAddingList] = useState(false);
  const [newListName, setNewListName] = useState('');

  const watchedCount = items.filter((item) => item.watched).length;
  const unwatchedCount = items.length - watchedCount;

  const visibleItems = useMemo(() => {
    const filtered = items.filter((item) => {
      if (statusFilter === 'watched' && !item.watched) return false;
      if (statusFilter === 'unwatched' && item.watched) return false;
      if (selectedListId !== 'all' && !item.listIds.includes(selectedListId)) return false;
      return true;
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'tmdb_rating':
          return b.vote_average - a.vote_average;
        case 'my_rating':
          return (b.personalRating ?? 0) - (a.personalRating ?? 0);
        case 'year':
          return (b.release_date || '').localeCompare(a.release_date || '');
        case 'title':
          return a.title.localeCompare(b.title);
        default:
          return (b.addedAt || '').localeCompare(a.addedAt || '');
      }
    });
  }, [items, statusFilter, selectedListId, sortBy]);

  const handleCreateList = (event: React.FormEvent) => {
    event.preventDefault();
    if (!newListName.trim()) return;
    onCreateList(newListName);
    setNewListName('');
    setAddingList(false);
  };

  return (
    <section className="mx-auto min-h-[65vh] w-full max-w-[1360px] px-5 py-12 sm:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[#26262C] pb-6">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#F4F4F5] sm:text-4xl">
            Watchlist
          </h1>
          <p className="mt-2 text-sm text-[#A1A1AA]">
            {items.length === 0
              ? 'Save films to track what to watch, mark watched titles, and organize custom lists.'
              : `${items.length} ${items.length === 1 ? 'film' : 'films'} saved · ${watchedCount} watched · ${unwatchedCount} to watch`}
          </p>
        </div>

        {items.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[#3F3F46] px-4 text-sm font-medium text-[#D4D4D8] transition-colors hover:border-[#71717A] hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635]"
          >
            <Trash2 className="h-4 w-4" />
            <span>Clear List</span>
          </button>
        )}
      </div>

      <div className="mb-8 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1 rounded-lg bg-[#121215] p-1 border border-[#26262C]">
            {(
              [
                { id: 'all', label: `All (${items.length})` },
                { id: 'unwatched', label: `To Watch (${unwatchedCount})` },
                { id: 'watched', label: `Watched (${watchedCount})` },
              ] as Array<{ id: StatusFilter; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`h-8 cursor-pointer whitespace-nowrap rounded-md px-3 text-xs font-medium transition-colors ${
                  statusFilter === tab.id
                    ? 'bg-[#A3E635] text-[#0A0A0B]'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Sort watchlist"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="h-10 cursor-pointer rounded-lg border border-[#26262C] bg-[#121215] px-3 text-sm text-[#F4F4F5] focus:border-[#A3E635] focus:outline-none"
          >
            <option value="added">Recently Added</option>
            <option value="tmdb_rating">TMDb Rating</option>
            <option value="my_rating">My Rating</option>
            <option value="year">Release Year</option>
            <option value="title">Title (A–Z)</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedListId('all')}
            className={`h-8 cursor-pointer whitespace-nowrap rounded-md border px-3 text-xs font-medium transition-colors ${
              selectedListId === 'all'
                ? 'border-[#A3E635]/60 bg-[#A3E635]/12 text-[#BEF264]'
                : 'border-[#26262C] bg-[#121215] text-[#A1A1AA] hover:text-[#F4F4F5]'
            }`}
          >
            All Saved
          </button>

          {lists.map((list) => {
            const count = items.filter((i) => i.listIds.includes(list.id)).length;
            const active = selectedListId === list.id;
            const isDefault = list.id === 'favorites' || list.id === 'weekend';
            return (
              <div key={list.id} className="inline-flex items-center">
                <button
                  type="button"
                  onClick={() => setSelectedListId(list.id)}
                  className={`h-8 cursor-pointer whitespace-nowrap rounded-md border px-3 text-xs font-medium transition-colors ${
                    active
                      ? 'border-[#A3E635]/60 bg-[#A3E635]/12 text-[#BEF264]'
                      : 'border-[#26262C] bg-[#121215] text-[#A1A1AA] hover:text-[#F4F4F5]'
                  } ${!isDefault ? 'rounded-r-none border-r-0' : ''}`}
                >
                  {list.name} {count > 0 ? `(${count})` : ''}
                </button>
                {!isDefault && (
                  <button
                    type="button"
                    aria-label={`Delete list ${list.name}`}
                    onClick={() => {
                      onDeleteList(list.id);
                      if (selectedListId === list.id) setSelectedListId('all');
                    }}
                    className="flex h-8 w-7 cursor-pointer items-center justify-center rounded-r-md border border-[#26262C] bg-[#121215] text-[#71717A] hover:text-[#FCA5A5]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            );
          })}

          {addingList ? (
            <form onSubmit={handleCreateList} className="inline-flex items-center gap-1.5">
              <input
                type="text"
                autoFocus
                maxLength={32}
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                placeholder="List name..."
                className="h-8 w-36 rounded-md border border-[#A3E635]/70 bg-[#121215] px-2.5 text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none"
              />
              <button
                type="submit"
                className="h-8 cursor-pointer rounded-md bg-[#A3E635] px-2.5 text-xs font-semibold text-[#0A0A0B]"
              >
                Add
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddingList(false);
                  setNewListName('');
                }}
                className="h-8 cursor-pointer rounded-md px-2 text-xs text-[#A1A1AA] hover:text-[#F4F4F5]"
              >
                Cancel
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAddingList(true)}
              className="inline-flex h-8 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-dashed border-[#3F3F46] px-3 text-xs font-medium text-[#A1A1AA] transition-colors hover:border-[#A3E635] hover:text-[#A3E635]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New List</span>
            </button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#26262C] bg-[#121215] px-6 py-20 text-center">
          <Bookmark className="h-9 w-9 text-[#52525B]" strokeWidth={1.5} />
          <h2 className="font-display mt-4 text-xl font-semibold text-[#F4F4F5]">
            Your watchlist is empty
          </h2>
          <p className="mt-2 max-w-md text-sm text-[#A1A1AA]">
            Browse trending and popular rows or search for a movie, then click the bookmark icon to
            save it here.
          </p>
          <button
            type="button"
            onClick={onExplore}
            className="mt-6 h-10 cursor-pointer whitespace-nowrap rounded-lg bg-[#A3E635] px-5 text-sm font-semibold text-[#0A0A0B] transition-colors hover:bg-[#BEF264] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635]"
          >
            Browse Movies
          </button>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="rounded-2xl border border-[#26262C] bg-[#121215] px-6 py-16 text-center">
          <p className="text-sm text-[#D4D4D8]">No saved movies match the current filter.</p>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('all');
              setSelectedListId('all');
            }}
            className="mt-4 h-9 cursor-pointer rounded-lg border border-[#3F3F46] px-4 text-xs font-medium text-[#F4F4F5] hover:border-[#A3E635]"
          >
            Show All Saved
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {visibleItems.map((movie) => {
            const posterUrl = tmdbImageUrl(movie.poster_path, 'w342');
            const year = formatYear(movie.release_date);
            const tmdbRating = movie.vote_average > 0 ? movie.vote_average.toFixed(1) : '';
            return (
              <article key={movie.id} className="group flex flex-col">
                <div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl border border-[#26262C] bg-[#121215] transition-colors group-hover:border-[#A3E635]/50">
                  <button
                    type="button"
                    onClick={() => onSelectMovie(movie.id)}
                    className="block h-full w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#A3E635]"
                    aria-label={`View details for ${movie.title}`}
                  >
                    <SafeImage
                      src={posterUrl}
                      alt={`${movie.title} poster`}
                      label={movie.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </button>

                  <div className="absolute right-2.5 top-2.5 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleWatched(movie, !movie.watched)}
                      aria-label={
                        movie.watched
                          ? `Mark ${movie.title} as unwatched`
                          : `Mark ${movie.title} as watched`
                      }
                      className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border backdrop-blur-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] ${
                        movie.watched
                          ? 'border-[#A3E635]/80 bg-[#0A0A0B]/85 text-[#A3E635]'
                          : 'border-[#3F3F46]/80 bg-[#0A0A0B]/75 text-[#D4D4D8] hover:border-[#A3E635] hover:text-[#A3E635]'
                      }`}
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemove(movie.id)}
                      aria-label={`Remove ${movie.title} from watchlist`}
                      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#3F3F46]/80 bg-[#0A0A0B]/75 text-[#D4D4D8] backdrop-blur-md transition-colors hover:border-[#FCA5A5] hover:text-[#FCA5A5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectMovie(movie.id)}
                  className="mt-3 block cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] rounded-sm"
                >
                  <h3 className="truncate text-[15px] font-semibold text-[#F4F4F5] group-hover:text-[#BEF264]">
                    {movie.title}
                  </h3>
                  <p className="font-data mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#A1A1AA]">
                    {year && <span>{year}</span>}
                    {year && tmdbRating && <span aria-hidden="true" className="text-[#52525B]">·</span>}
                    {tmdbRating && <span className="text-[#D4D4D8]">{tmdbRating}</span>}
                    {movie.personalRating !== null && (
                      <>
                        <span aria-hidden="true" className="text-[#52525B]">·</span>
                        <span className="text-[#A3E635]">Mine: {movie.personalRating}</span>
                      </>
                    )}
                    {movie.watched && (
                      <>
                        <span aria-hidden="true" className="text-[#52525B]">·</span>
                        <span className="text-[#BEF264]">Watched</span>
                      </>
                    )}
                  </p>
                  {movie.note && (
                    <p className="mt-1 line-clamp-1 text-xs text-[#71717A]">{movie.note}</p>
                  )}
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
