import { Bookmark, Trash2 } from 'lucide-react';
import type { MovieSummary } from '../types/movie';
import { formatYear, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

interface WatchlistViewProps {
  items: MovieSummary[];
  onSelectMovie: (movieId: number) => void;
  onRemove: (movieId: number) => void;
  onClearAll: () => void;
  onExplore: () => void;
}

export function WatchlistView({
  items,
  onSelectMovie,
  onRemove,
  onClearAll,
  onExplore,
}: WatchlistViewProps) {
  return (
    <section className="mx-auto min-h-[65vh] w-full max-w-[1360px] px-5 py-12 sm:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#26262C] pb-6">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#F4F4F5] sm:text-4xl">
            Watchlist
          </h1>
          <p className="mt-2 text-sm text-[#A1A1AA]">
            {items.length === 0
              ? 'Save films to keep track of what you want to watch next.'
              : `${items.length} ${items.length === 1 ? 'film' : 'films'} saved in this browser.`}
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
      ) : (
        <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {items.map((movie) => {
            const posterUrl = tmdbImageUrl(movie.poster_path, 'w342');
            const year = formatYear(movie.release_date);
            const rating = movie.vote_average > 0 ? movie.vote_average.toFixed(1) : '';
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
                  <button
                    type="button"
                    onClick={() => onRemove(movie.id)}
                    aria-label={`Remove ${movie.title} from watchlist`}
                    className="absolute right-2.5 top-2.5 flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-[#3F3F46]/80 bg-[#0A0A0B]/80 text-[#D4D4D8] backdrop-blur-md transition-colors hover:border-[#FCA5A5] hover:text-[#FCA5A5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectMovie(movie.id)}
                  className="mt-3 block cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] rounded-sm"
                >
                  <h3 className="truncate text-[15px] font-semibold text-[#F4F4F5] group-hover:text-[#BEF264]">
                    {movie.title}
                  </h3>
                  <p className="font-data mt-1 flex items-center gap-2 text-xs text-[#A1A1AA]">
                    {year && <span>{year}</span>}
                    {year && rating && <span aria-hidden="true" className="text-[#52525B]">·</span>}
                    {rating && <span className="text-[#D4D4D8]">{rating}</span>}
                  </p>
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
