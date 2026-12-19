import { useEffect, useState } from 'react';
import { Bookmark, Check, ExternalLink, Loader2, Play, X } from 'lucide-react';
import type { MovieDetail, MovieSummary } from '../types/movie';
import {
  formatCurrency,
  formatRating,
  formatReleaseDate,
  formatRuntime,
  formatYear,
  safeExternalUrl,
  tmdbImageUrl,
} from '../lib/format';
import { SafeImage } from './SafeImage';

interface MovieDetailModalProps {
  movieId: number | null;
  autoPlayTrailer: boolean;
  onClose: () => void;
  isSaved: (id: number) => boolean;
  onToggleWatchlist: (movie: MovieSummary) => void;
}

export function MovieDetailModal({
  movieId,
  autoPlayTrailer,
  onClose,
  isSaved,
  onToggleWatchlist,
}: MovieDetailModalProps) {
  const [movie, setMovie] = useState<MovieDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showTrailer, setShowTrailer] = useState(false);

  useEffect(() => {
    if (movieId === null) {
      setMovie(null);
      setError(null);
      setShowTrailer(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setShowTrailer(autoPlayTrailer);

    fetch(`/api/movies/${movieId}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error || 'Could not load movie details.');
        }
        return res.json() as Promise<{ movie: MovieDetail }>;
      })
      .then((data) => {
        setMovie(data.movie);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError((err as Error).message || 'Could not load movie details.');
        }
      })
      .finally(() => {
        setLoading(false);
      });

    return () => controller.abort();
  }, [movieId, autoPlayTrailer]);

  useEffect(() => {
    if (movieId === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [movieId, onClose]);

  if (movieId === null) return null;

  const saved = movie ? isSaved(movie.id) : false;
  const backdropUrl = tmdbImageUrl(movie?.backdrop_path, 'w1280');
  const posterUrl = tmdbImageUrl(movie?.poster_path, 'w500');
  const officialSite = safeExternalUrl(movie?.homepage);
  const trailerKey =
    movie?.trailer && /^[A-Za-z0-9_-]{6,20}$/.test(movie.trailer.key)
      ? movie.trailer.key
      : null;

  const genresLine = movie?.genres.map((g) => g.name).join(' · ') ?? '';
  const countriesLine = movie?.production_countries.map((c) => c.name).join(', ') ?? '';
  const companiesLine = movie?.production_companies.map((c) => c.name).join(' · ') ?? '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={movie ? movie.title : 'Movie details'}
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-6"
    >
      <button
        type="button"
        aria-label="Close movie details"
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-black/80 backdrop-blur-sm"
      />

      <div className="relative z-10 flex max-h-screen w-full max-w-5xl flex-col overflow-hidden bg-[#121215] shadow-2xl animate-cinema-in sm:max-h-[90vh] sm:rounded-2xl sm:border sm:border-[#26262C]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-4 z-30 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#3F3F46]/80 bg-[#0A0A0B]/75 text-[#F4F4F5] backdrop-blur-md transition-colors hover:border-[#A3E635] hover:text-[#A3E635] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635]"
        >
          <X className="h-5 w-5" />
        </button>

        {loading && (
          <div className="flex min-h-[420px] flex-col items-center justify-center gap-3 p-10 text-[#A1A1AA]">
            <Loader2 className="h-7 w-7 animate-spin text-[#A3E635]" />
            <span className="text-sm">Loading film details...</span>
          </div>
        )}

        {!loading && error && (
          <div className="flex min-h-[360px] flex-col items-center justify-center gap-4 p-10 text-center">
            <p className="text-base font-medium text-[#FCA5A5]">{error}</p>
            <button
              type="button"
              onClick={onClose}
              className="h-10 cursor-pointer rounded-lg border border-[#3F3F46] px-5 text-sm font-medium text-[#F4F4F5] transition-colors hover:border-[#A3E635]"
            >
              Close
            </button>
          </div>
        )}

        {!loading && !error && movie && (
          <div className="overflow-y-auto">
            {showTrailer && trailerKey ? (
              <div className="relative aspect-video w-full bg-black">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${trailerKey}?autoplay=1&rel=0`}
                  title={movie.trailer?.name || `${movie.title} trailer`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              </div>
            ) : (
              <div className="relative aspect-[16/8] w-full overflow-hidden bg-[#0E0E12] sm:aspect-[16/7]">
                <SafeImage
                  src={backdropUrl}
                  alt={movie.title}
                  variant="backdrop"
                  loading="eager"
                  className="h-full w-full object-cover object-center"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#121215] via-[#121215]/35 to-transparent"
                />
              </div>
            )}

            <div className="px-6 pb-8 pt-6 sm:px-8 sm:pb-10">
              <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:gap-8">
                {!showTrailer && (
                  <div className="hidden w-[168px] shrink-0 overflow-hidden rounded-xl border border-[#26262C] bg-[#0E0E12] sm:block sm:-mt-24 relative z-20 shadow-xl">
                    <div className="aspect-[2/3]">
                      <SafeImage
                        src={posterUrl}
                        alt={`${movie.title} poster`}
                        label={movie.title}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  {genresLine && (
                    <p className="text-xs font-medium tracking-[0.08em] text-[#A3E635]">
                      {genresLine}
                    </p>
                  )}

                  <h2
                    className="font-display mt-1.5 text-3xl font-bold leading-tight tracking-tight text-[#F4F4F5] sm:text-4xl"
                    style={{ textWrap: 'balance' }}
                  >
                    {movie.title}
                    {formatYear(movie.release_date) && (
                      <span className="ml-2.5 text-2xl font-medium text-[#71717A] sm:text-3xl">
                        {formatYear(movie.release_date)}
                      </span>
                    )}
                  </h2>

                  {movie.tagline && (
                    <p className="mt-2 text-base text-[#D4D4D8]">{movie.tagline}</p>
                  )}

                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    {trailerKey && (
                      <button
                        type="button"
                        onClick={() => setShowTrailer((prev) => !prev)}
                        className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg bg-[#A3E635] px-4 text-sm font-semibold text-[#0A0A0B] transition-colors hover:bg-[#BEF264] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635]"
                      >
                        <Play className="h-4 w-4 fill-current" />
                        <span>{showTrailer ? 'Show Backdrop' : 'Watch Trailer'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onToggleWatchlist(movie)}
                      className={`inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] ${
                        saved
                          ? 'border-[#A3E635]/60 bg-[#A3E635]/12 text-[#BEF264] hover:bg-[#A3E635]/20'
                          : 'border-[#3F3F46] bg-[#1A1A1F] text-[#F4F4F5] hover:border-[#71717A]'
                      }`}
                    >
                      {saved ? <Check className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                      <span>{saved ? 'In Watchlist' : 'Add to Watchlist'}</span>
                    </button>

                    {officialSite && (
                      <a
                        href={officialSite}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[#3F3F46] px-4 text-sm font-medium text-[#D4D4D8] transition-colors hover:border-[#71717A] hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635]"
                      >
                        <span>Official Site</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-8 border-t border-[#26262C] pt-6">
                <p className="max-w-[70ch] text-[15px] leading-relaxed text-[#D4D4D8]">
                  {movie.overview || 'No synopsis available for this film.'}
                </p>

                <dl className="mt-6 grid grid-cols-2 gap-6 border-y border-[#26262C] py-5 sm:grid-cols-4">
                  <div>
                    <dt className="text-xs text-[#A1A1AA]">Release Date</dt>
                    <dd className="font-data mt-1 text-sm font-medium text-[#F4F4F5]">
                      {formatReleaseDate(movie.release_date)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#A1A1AA]">Runtime</dt>
                    <dd className="font-data mt-1 text-sm font-medium text-[#F4F4F5]">
                      {formatRuntime(movie.runtime)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#A1A1AA]">Box Office</dt>
                    <dd className="font-data mt-1 text-sm font-medium text-[#F4F4F5]">
                      {formatCurrency(movie.revenue)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#A1A1AA]">Rating</dt>
                    <dd className="font-data mt-1 text-sm font-medium text-[#A3E635]">
                      {formatRating(movie.vote_average)}
                    </dd>
                  </div>
                </dl>

                {(movie.director || companiesLine || countriesLine) && (
                  <div className="mt-5 space-y-2 text-sm text-[#A1A1AA]">
                    {movie.director && (
                      <p>
                        <span className="text-[#71717A]">Director: </span>
                        <span className="text-[#E4E4E7]">{movie.director}</span>
                      </p>
                    )}
                    {companiesLine && (
                      <p>
                        <span className="text-[#71717A]">Production: </span>
                        <span className="text-[#E4E4E7]">{companiesLine}</span>
                      </p>
                    )}
                    {countriesLine && (
                      <p>
                        <span className="text-[#71717A]">Country: </span>
                        <span className="text-[#E4E4E7]">{countriesLine}</span>
                      </p>
                    )}
                  </div>
                )}

                {movie.cast.length > 0 && (
                  <div className="mt-8">
                    <h3 className="font-display text-lg font-semibold text-[#F4F4F5]">
                      Top Cast
                    </h3>
                    <div className="no-scrollbar mt-4 flex gap-4 overflow-x-auto pb-2">
                      {movie.cast.map((member) => {
                        const profileUrl = tmdbImageUrl(member.profile_path, 'w185');
                        return (
                          <div key={member.id} className="w-[104px] shrink-0">
                            <div className="aspect-[3/4] w-full overflow-hidden rounded-lg border border-[#26262C] bg-[#1A1A1F]">
                              <SafeImage
                                src={profileUrl}
                                alt={member.name}
                                label={member.name}
                                variant="portrait"
                                className="h-full w-full object-cover object-top"
                              />
                            </div>
                            <p className="mt-2 truncate text-xs font-semibold text-[#F4F4F5]">
                              {member.name}
                            </p>
                            {member.character && (
                              <p className="truncate text-xs text-[#A1A1AA]">{member.character}</p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
