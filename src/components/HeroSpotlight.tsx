import { Bookmark, Check, Info, Play } from 'lucide-react';
import type { MovieDetail } from '../types/movie';
import { formatRating, formatRuntime, formatYear, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

interface HeroSpotlightProps {
  movie: MovieDetail;
  isSaved: boolean;
  onToggleWatchlist: (movie: MovieDetail) => void;
  onOpenDetails: (movieId: number, autoPlayTrailer?: boolean) => void;
}

export function HeroSpotlight({
  movie,
  isSaved,
  onToggleWatchlist,
  onOpenDetails,
}: HeroSpotlightProps) {
  const backdropUrl = tmdbImageUrl(movie.backdrop_path, 'w1280');
  const year = formatYear(movie.release_date);
  const genreNames = movie.genres.slice(0, 3).map((g) => g.name).join(', ');
  const metaParts = [
    year,
    genreNames,
    movie.runtime > 0 ? formatRuntime(movie.runtime) : '',
    movie.vote_average > 0 ? formatRating(movie.vote_average) : '',
  ].filter(Boolean);

  return (
    <section
      aria-label="Featured film"
      className="relative min-h-[540px] w-full overflow-hidden border-b border-[#26262C]/70 sm:min-h-[600px]"
    >
      <div className="absolute inset-0 bg-[#101014]">
        <SafeImage
          src={backdropUrl}
          alt={movie.title}
          variant="backdrop"
          loading="eager"
          className="h-full w-full object-cover object-center"
        />
      </div>

      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#0A0A0B] via-[#0A0A0B]/82 to-[#0A0A0B]/25"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#0A0A0B] via-[#0A0A0B]/35 to-[#0A0A0B]/30"
      />

      <div className="relative mx-auto flex min-h-[540px] max-w-[1360px] flex-col justify-end px-5 pb-14 pt-20 sm:min-h-[600px] sm:px-8 sm:pb-16">
        <div className="max-w-2xl animate-cinema-in">
          <p className="mb-3 text-xs font-medium tracking-[0.14em] text-[#A3E635] uppercase">
            Featured Film
          </p>

          <h1
            className="font-display text-4xl font-bold leading-[1.08] tracking-tight text-[#F4F4F5] sm:text-5xl lg:text-[58px]"
            style={{ textWrap: 'balance' }}
          >
            {movie.title}
          </h1>

          {metaParts.length > 0 && (
            <p className="font-data mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#D4D4D8] sm:text-[13px]">
              {metaParts.map((part, idx) => (
                <span key={`${part}-${idx}`} className="inline-flex items-center gap-2.5">
                  {idx > 0 && (
                    <span aria-hidden="true" className="text-[#52525B]">
                      ·
                    </span>
                  )}
                  <span>{part}</span>
                </span>
              ))}
            </p>
          )}

          {movie.tagline && (
            <p className="mt-4 text-base font-medium text-[#E4E4E7]">{movie.tagline}</p>
          )}

          <p className="mt-3 line-clamp-3 max-w-[62ch] text-[15px] leading-relaxed text-[#A1A1AA] sm:text-base">
            {movie.overview}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            {movie.trailer ? (
              <button
                type="button"
                onClick={() => onOpenDetails(movie.id, true)}
                className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg bg-[#A3E635] px-5 text-sm font-semibold text-[#0A0A0B] transition-colors hover:bg-[#BEF264] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0A0B]"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Watch Trailer</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenDetails(movie.id, false)}
                className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg bg-[#A3E635] px-5 text-sm font-semibold text-[#0A0A0B] transition-colors hover:bg-[#BEF264] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0A0B]"
              >
                <Info className="h-4 w-4" />
                <span>View Details</span>
              </button>
            )}

            {movie.trailer && (
              <button
                type="button"
                onClick={() => onOpenDetails(movie.id, false)}
                className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[#3F3F46] bg-[#121215]/80 px-5 text-sm font-medium text-[#F4F4F5] backdrop-blur-sm transition-colors hover:border-[#71717A] hover:bg-[#1A1A1F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635]"
              >
                <Info className="h-4 w-4" />
                <span>Full Details</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onToggleWatchlist(movie)}
              className={`inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] ${
                isSaved
                  ? 'border-[#A3E635]/60 bg-[#A3E635]/12 text-[#BEF264] hover:bg-[#A3E635]/20'
                  : 'border-[#3F3F46] bg-[#121215]/80 text-[#F4F4F5] backdrop-blur-sm hover:border-[#71717A] hover:bg-[#1A1A1F]'
              }`}
            >
              {isSaved ? <Check className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
              <span>{isSaved ? 'In Watchlist' : 'Watchlist'}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
