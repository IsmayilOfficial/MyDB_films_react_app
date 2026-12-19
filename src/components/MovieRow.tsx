import { useRef } from 'react';
import { Bookmark, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import type { MovieSummary } from '../types/movie';
import { formatYear, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

interface MovieRowProps {
  title: string;
  subtitle?: string;
  movies: MovieSummary[];
  isSaved: (id: number) => boolean;
  onToggleWatchlist: (movie: MovieSummary) => void;
  onSelectMovie: (movieId: number) => void;
  layout?: 'row' | 'grid';
}

export function MovieRow({
  title,
  subtitle,
  movies,
  isSaved,
  onToggleWatchlist,
  onSelectMovie,
  layout = 'row',
}: MovieRowProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  const scrollRow = (direction: 'left' | 'right') => {
    const node = scrollerRef.current;
    if (!node) return;
    const distance = Math.max(node.clientWidth * 0.78, 320);
    node.scrollBy({ left: direction === 'left' ? -distance : distance, behavior: 'smooth' });
  };

  if (movies.length === 0) return null;

  return (
    <section className="mx-auto w-full max-w-[1360px] px-5 sm:px-8">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-[#F4F4F5] sm:text-[28px]">
            {title}
          </h2>
          {subtitle && <p className="mt-1 text-sm text-[#A1A1AA]">{subtitle}</p>}
        </div>

        {layout === 'row' && (
          <div className="hidden sm:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => scrollRow('left')}
              aria-label={`Scroll ${title} left`}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-[#26262C] bg-[#121215] text-[#D4D4D8] transition-colors hover:border-[#52525B] hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635]"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => scrollRow('right')}
              aria-label={`Scroll ${title} right`}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-[#26262C] bg-[#121215] text-[#D4D4D8] transition-colors hover:border-[#52525B] hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635]"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        )}
      </div>

      <div
        ref={layout === 'row' ? scrollerRef : undefined}
        className={
          layout === 'row'
            ? 'no-scrollbar flex gap-5 overflow-x-auto pb-2 snap-x snap-mandatory'
            : 'grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5'
        }
      >
        {movies.map((movie) => {
          const saved = isSaved(movie.id);
          const posterUrl = tmdbImageUrl(movie.poster_path, 'w342');
          const year = formatYear(movie.release_date);
          const rating = movie.vote_average > 0 ? movie.vote_average.toFixed(1) : '';

          return (
            <article
              key={movie.id}
              className={`group relative flex flex-col ${
                layout === 'row' ? 'w-[172px] shrink-0 snap-start sm:w-[196px] lg:w-[210px]' : 'w-full'
              }`}
            >
              <div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl bg-[#121215] border border-[#26262C]/80 transition-colors duration-200 group-hover:border-[#A3E635]/50">
                <button
                  type="button"
                  onClick={() => onSelectMovie(movie.id)}
                  className="block h-full w-full cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#A3E635]"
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
                  onClick={() => onToggleWatchlist(movie)}
                  aria-label={saved ? `Remove ${movie.title} from watchlist` : `Save ${movie.title} to watchlist`}
                  className={`absolute right-2.5 top-2.5 flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border backdrop-blur-md transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] ${
                    saved
                      ? 'border-[#A3E635]/70 bg-[#0A0A0B]/85 text-[#A3E635] opacity-100'
                      : 'border-[#3F3F46]/80 bg-[#0A0A0B]/70 text-[#F4F4F5] opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 hover:border-[#A3E635] hover:text-[#A3E635]'
                  }`}
                >
                  {saved ? <Check className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                </button>
              </div>

              <button
                type="button"
                onClick={() => onSelectMovie(movie.id)}
                className="mt-3 block cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] rounded-sm"
              >
                <h3 className="truncate text-[15px] font-semibold text-[#F4F4F5] transition-colors group-hover:text-[#BEF264]">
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
    </section>
  );
}
