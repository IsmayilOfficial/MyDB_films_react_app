import { useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  Eye,
  Layers,
  Loader2,
  Play,
  Share2,
  X,
} from 'lucide-react';
import type {
  CollectionDetail,
  CustomList,
  MovieDetail,
  MovieSummary,
  WatchlistEntry,
  WatchProvider,
} from '../types/movie';
import {
  buildMovieShareUrl,
  formatCurrency,
  formatRating,
  formatReleaseDate,
  formatRoiMultiple,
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
  onSelectMovie: (movieId: number) => void;
  onSelectPerson: (personId: number) => void;
  onSelectGenre: (genreId: number) => void;
  isSaved: (id: number) => boolean;
  getEntry: (id: number) => WatchlistEntry | null;
  lists: CustomList[];
  onToggleWatchlist: (movie: MovieSummary) => void;
  onSetWatched: (movie: MovieSummary, watched: boolean) => void;
  onSetPersonalRating: (movie: MovieSummary, rating: number | null) => void;
  onSetNote: (movie: MovieSummary, note: string) => void;
  onToggleMovieInList: (movie: MovieSummary, listId: string) => void;
}

function ProviderStrip({ label, providers }: { label: string; providers: WatchProvider[] }) {
  if (providers.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="w-16 shrink-0 text-xs font-medium text-[#A1A1AA]">{label}</span>
      <div className="flex flex-wrap items-center gap-2.5">
        {providers.map((provider) => {
          const logoUrl = tmdbImageUrl(provider.logo_path, 'w92');
          return (
            <div
              key={`${label}-${provider.id}`}
              title={provider.name}
              className="flex items-center gap-2 rounded-lg border border-[#26262C] bg-[#1A1A1F] px-2.5 py-1.5"
            >
              {logoUrl && (
                <img
                  src={logoUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="h-5 w-5 rounded object-cover"
                />
              )}
              <span className="text-xs font-medium text-[#E4E4E7]">{provider.name}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function MovieDetailModal({
  movieId,
  autoPlayTrailer,
  onClose,
  onSelectMovie,
  onSelectPerson,
  onSelectGenre,
  isSaved,
  getEntry,
  lists,
  onToggleWatchlist,
  onSetWatched,
  onSetPersonalRating,
  onSetNote,
  onToggleMovieInList,
}: MovieDetailModalProps) {
  const [movie, setMovie] = useState<MovieDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showTrailer, setShowTrailer] = useState(false);
  const [copied, setCopied] = useState(false);
  const [expandedReviews, setExpandedReviews] = useState<Record<string, boolean>>({});
  const [collection, setCollection] = useState<CollectionDetail | null>(null);
  const [collectionLoading, setCollectionLoading] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [showNoteEditor, setShowNoteEditor] = useState(false);

  const entry = movie ? getEntry(movie.id) : null;

  useEffect(() => {
    setNoteDraft(entry?.note ?? '');
  }, [movie?.id, entry?.note]);

  useEffect(() => {
    if (movieId === null) {
      setMovie(null);
      setError(null);
      setShowTrailer(false);
      setCollection(null);
      setExpandedReviews({});
      setShowNoteEditor(false);
      setCopied(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setShowTrailer(autoPlayTrailer);
    setCollection(null);
    setExpandedReviews({});
    setShowNoteEditor(false);
    setCopied(false);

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

  const handleCopyShareLink = async () => {
    if (!movie) return;
    const shareUrl = buildMovieShareUrl(movie.id);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleLoadCollection = async () => {
    if (!movie?.collection || collectionLoading) return;
    if (collection) {
      setCollection(null);
      return;
    }
    setCollectionLoading(true);
    try {
      const res = await fetch(`/api/collections/${movie.collection.id}`);
      if (res.ok) {
        const data = (await res.json()) as { collection: CollectionDetail };
        setCollection(data.collection);
      }
    } catch {
      // Keep UI clean if collection endpoint unavailable
    } finally {
      setCollectionLoading(false);
    }
  };

  if (movieId === null) return null;

  const saved = movie ? isSaved(movie.id) : false;
  const backdropUrl = tmdbImageUrl(movie?.backdrop_path, 'w1280');
  const posterUrl = tmdbImageUrl(movie?.poster_path, 'w500');
  const officialSite = safeExternalUrl(movie?.homepage);
  const providerLink = safeExternalUrl(movie?.watchProviders?.link);
  const trailerKey =
    movie?.trailer && /^[A-Za-z0-9_-]{6,20}$/.test(movie.trailer.key)
      ? movie.trailer.key
      : null;

  const countriesLine = movie?.production_countries.map((c) => c.name).join(', ') ?? '';
  const companiesLine = movie?.production_companies.map((c) => c.name).join(' · ') ?? '';

  const hasFinancialBar = Boolean(movie && movie.budget > 0 && movie.revenue > 0);
  const maxFinancial = hasFinancialBar && movie ? Math.max(movie.budget, movie.revenue) : 1;
  const roiLabel = movie ? formatRoiMultiple(movie.budget, movie.revenue) : null;

  const hasProviders = Boolean(
    movie?.watchProviders &&
      (movie.watchProviders.flatrate.length > 0 ||
        movie.watchProviders.rent.length > 0 ||
        movie.watchProviders.buy.length > 0)
  );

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

      <div className="relative z-10 flex max-h-screen w-full max-w-5xl flex-col overflow-hidden bg-[#121215] shadow-2xl animate-cinema-in sm:max-h-[92vh] sm:rounded-2xl sm:border sm:border-[#26262C]">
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

            <div className="px-6 pb-10 pt-6 sm:px-8">
              <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:gap-8">
                {!showTrailer && (
                  <div className="relative z-20 hidden w-[168px] shrink-0 overflow-hidden rounded-xl border border-[#26262C] bg-[#0E0E12] shadow-xl sm:-mt-24 sm:block">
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
                  {movie.genres.length > 0 && (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium tracking-[0.06em] text-[#A3E635]">
                      {movie.genres.map((genre, idx) => (
                        <span key={genre.id} className="inline-flex items-center gap-2">
                          {idx > 0 && (
                            <span aria-hidden="true" className="text-[#52525B]">
                              ·
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => onSelectGenre(genre.id)}
                            className="cursor-pointer transition-colors hover:text-[#ECFCCB] hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#A3E635] rounded-sm"
                          >
                            {genre.name}
                          </button>
                        </span>
                      ))}
                    </div>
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

                  <div className="mt-5 flex flex-wrap items-center gap-2.5">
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
                      <span>{saved ? 'In Watchlist' : 'Watchlist'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSetWatched(movie, !entry?.watched)}
                      className={`inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] ${
                        entry?.watched
                          ? 'border-[#A3E635]/60 bg-[#A3E635]/12 text-[#BEF264]'
                          : 'border-[#3F3F46] bg-[#1A1A1F] text-[#D4D4D8] hover:border-[#71717A] hover:text-[#F4F4F5]'
                      }`}
                    >
                      <Eye className="h-4 w-4" />
                      <span>{entry?.watched ? 'Watched' : 'Mark Watched'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyShareLink}
                      className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[#3F3F46] px-3.5 text-sm font-medium text-[#D4D4D8] transition-colors hover:border-[#71717A] hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635]"
                    >
                      {copied ? <Copy className="h-4 w-4 text-[#A3E635]" /> : <Share2 className="h-4 w-4" />}
                      <span>{copied ? 'Link Copied' : 'Share'}</span>
                    </button>

                    {officialSite && (
                      <a
                        href={officialSite}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#3F3F46] px-3.5 text-sm font-medium text-[#D4D4D8] transition-colors hover:border-[#71717A] hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635]"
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

                {hasFinancialBar && (
                  <div className="mt-6 space-y-3 border-b border-[#26262C] pb-6">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-xs font-medium uppercase tracking-[0.08em] text-[#A1A1AA]">
                        Budget vs. Box Office
                      </h3>
                      {roiLabel && (
                        <span className="font-data text-xs font-medium text-[#A3E635]">
                          {roiLabel}
                        </span>
                      )}
                    </div>
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-4">
                        <span className="w-20 shrink-0 text-xs text-[#A1A1AA]">Budget</span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#1E1E24]">
                          <div
                            className="h-full rounded-full bg-[#52525B]"
                            style={{ width: `${Math.max((movie.budget / maxFinancial) * 100, 4)}%` }}
                          />
                        </div>
                        <span className="font-data w-20 shrink-0 text-right text-xs text-[#D4D4D8]">
                          {formatCurrency(movie.budget)}
                        </span>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="w-20 shrink-0 text-xs text-[#A1A1AA]">Revenue</span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#1E1E24]">
                          <div
                            className="h-full rounded-full bg-[#A3E635]"
                            style={{ width: `${Math.max((movie.revenue / maxFinancial) * 100, 4)}%` }}
                          />
                        </div>
                        <span className="font-data w-20 shrink-0 text-right text-xs text-[#F4F4F5]">
                          {formatCurrency(movie.revenue)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#26262C] pb-6">
                  <div className="flex flex-wrap items-center gap-3">
                    <label htmlFor="personal-rating" className="text-xs font-medium text-[#A1A1AA]">
                      Your Rating
                    </label>
                    <select
                      id="personal-rating"
                      value={entry?.personalRating ?? ''}
                      onChange={(e) =>
                        onSetPersonalRating(movie, e.target.value ? Number(e.target.value) : null)
                      }
                      className="font-data h-9 cursor-pointer rounded-lg border border-[#26262C] bg-[#1A1A1F] px-3 text-xs text-[#F4F4F5] focus:border-[#A3E635] focus:outline-none"
                    >
                      <option value="">Not rated</option>
                      {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>
                          {n} / 10
                        </option>
                      ))}
                    </select>

                    {lists.map((list) => {
                      const inList = entry?.listIds.includes(list.id) ?? false;
                      return (
                        <button
                          key={list.id}
                          type="button"
                          onClick={() => onToggleMovieInList(movie, list.id)}
                          className={`h-9 cursor-pointer whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors ${
                            inList
                              ? 'border-[#A3E635]/60 bg-[#A3E635]/12 text-[#BEF264]'
                              : 'border-[#26262C] bg-[#1A1A1F] text-[#A1A1AA] hover:border-[#52525B] hover:text-[#F4F4F5]'
                          }`}
                        >
                          {inList ? `✓ ${list.name}` : `+ ${list.name}`}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowNoteEditor((prev) => !prev)}
                    className="cursor-pointer text-xs font-medium text-[#A3E635] hover:text-[#BEF264]"
                  >
                    {showNoteEditor ? 'Hide Note' : entry?.note ? 'Edit Note' : 'Add Note'}
                  </button>
                </div>

                {showNoteEditor && (
                  <div className="mt-4 flex flex-col gap-2 border-b border-[#26262C] pb-6 sm:flex-row">
                    <textarea
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      rows={2}
                      maxLength={400}
                      placeholder="Write a quick personal note or takeaway..."
                      className="flex-1 rounded-lg border border-[#26262C] bg-[#1A1A1F] p-3 text-sm text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#A3E635] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onSetNote(movie, noteDraft.trim());
                        setShowNoteEditor(false);
                      }}
                      className="h-10 shrink-0 cursor-pointer self-end rounded-lg bg-[#A3E635] px-4 text-xs font-semibold text-[#0A0A0B] hover:bg-[#BEF264]"
                    >
                      Save Note
                    </button>
                  </div>
                )}

                {hasProviders && movie.watchProviders && (
                  <div className="mt-6 space-y-3 border-b border-[#26262C] pb-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-semibold text-[#F4F4F5]">
                        Where to Watch
                      </h3>
                      {providerLink && (
                        <a
                          href={providerLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-[#A1A1AA] hover:text-[#A3E635]"
                        >
                          <span>All Options</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                    <div className="space-y-2.5">
                      <ProviderStrip label="Stream" providers={movie.watchProviders.flatrate} />
                      <ProviderStrip label="Rent" providers={movie.watchProviders.rent} />
                      <ProviderStrip label="Buy" providers={movie.watchProviders.buy} />
                    </div>
                  </div>
                )}

                {(movie.director || companiesLine || countriesLine || movie.collection) && (
                  <div className="mt-6 space-y-2 text-sm text-[#A1A1AA]">
                    {movie.director && (
                      <p>
                        <span className="text-[#71717A]">Director: </span>
                        {movie.director_id ? (
                          <button
                            type="button"
                            onClick={() => onSelectPerson(movie.director_id!)}
                            className="cursor-pointer font-medium text-[#E4E4E7] underline-offset-2 transition-colors hover:text-[#A3E635] hover:underline"
                          >
                            {movie.director}
                          </button>
                        ) : (
                          <span className="text-[#E4E4E7]">{movie.director}</span>
                        )}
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
                    {movie.collection && (
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={handleLoadCollection}
                          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[#26262C] bg-[#1A1A1F] px-4 text-xs font-medium text-[#E4E4E7] transition-colors hover:border-[#A3E635] hover:text-[#A3E635]"
                        >
                          <Layers className="h-4 w-4 text-[#A3E635]" />
                          <span>
                            Part of {movie.collection.name}
                            {collection ? ' (Hide)' : ' — View Series'}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {collectionLoading && (
                  <p className="mt-4 text-xs text-[#A1A1AA]">Loading collection films...</p>
                )}

                {collection && collection.parts.length > 0 && (
                  <div className="mt-5 rounded-xl border border-[#26262C] bg-[#0E0E12] p-4">
                    <h4 className="font-display text-base font-semibold text-[#F4F4F5]">
                      {collection.name}
                    </h4>
                    <div className="no-scrollbar mt-3 flex gap-4 overflow-x-auto pb-1">
                      {collection.parts.map((part) => {
                        const partPoster = tmdbImageUrl(part.poster_path, 'w185');
                        return (
                          <button
                            key={part.id}
                            type="button"
                            onClick={() => onSelectMovie(part.id)}
                            className="group w-[112px] shrink-0 cursor-pointer text-left"
                          >
                            <div
                              className={`aspect-[2/3] overflow-hidden rounded-lg border bg-[#1A1A1F] ${
                                part.id === movie.id
                                  ? 'border-[#A3E635]'
                                  : 'border-[#26262C] group-hover:border-[#A3E635]/60'
                              }`}
                            >
                              <SafeImage
                                src={partPoster}
                                alt={part.title}
                                label={part.title}
                                className="h-full w-full object-cover"
                              />
                            </div>
                            <p className="mt-1.5 truncate text-xs font-medium text-[#F4F4F5] group-hover:text-[#BEF264]">
                              {part.title}
                            </p>
                            <p className="font-data text-[11px] text-[#71717A]">
                              {formatYear(part.release_date)}
                            </p>
                          </button>
                        );
                      })}
                    </div>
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
                          <button
                            key={member.id}
                            type="button"
                            onClick={() => onSelectPerson(member.id)}
                            className="group w-[104px] shrink-0 cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] rounded-lg"
                          >
                            <div className="aspect-[3/4] w-full overflow-hidden rounded-lg border border-[#26262C] bg-[#1A1A1F] transition-colors group-hover:border-[#A3E635]/60">
                              <SafeImage
                                src={profileUrl}
                                alt={member.name}
                                label={member.name}
                                variant="portrait"
                                className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                              />
                            </div>
                            <p className="mt-2 truncate text-xs font-semibold text-[#F4F4F5] group-hover:text-[#BEF264]">
                              {member.name}
                            </p>
                            {member.character && (
                              <p className="truncate text-xs text-[#A1A1AA]">{member.character}</p>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {movie.reviews.length > 0 && (
                  <div className="mt-8 border-t border-[#26262C] pt-6">
                    <h3 className="font-display text-lg font-semibold text-[#F4F4F5]">
                      Audience Reviews
                    </h3>
                    <div className="mt-4 divide-y divide-[#26262C]">
                      {movie.reviews.map((review) => {
                        const isExpanded = Boolean(expandedReviews[review.id]);
                        const isLong = review.content.length > 260;
                        const text =
                          isExpanded || !isLong
                            ? review.content
                            : `${review.content.slice(0, 260).trimEnd()}…`;
                        return (
                          <article key={review.id} className="py-4 first:pt-0">
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                              <span className="font-semibold text-[#F4F4F5]">{review.author}</span>
                              {review.rating !== null && (
                                <>
                                  <span aria-hidden="true" className="text-[#52525B]">
                                    ·
                                  </span>
                                  <span className="font-data text-[#A3E635]">
                                    {review.rating} / 10
                                  </span>
                                </>
                              )}
                              {review.created_at && (
                                <>
                                  <span aria-hidden="true" className="text-[#52525B]">
                                    ·
                                  </span>
                                  <span className="font-data text-[#71717A]">
                                    {formatReleaseDate(review.created_at)}
                                  </span>
                                </>
                              )}
                            </div>
                            <p className="mt-2 max-w-[72ch] whitespace-pre-line text-sm leading-relaxed text-[#D4D4D8]">
                              {text}
                            </p>
                            {isLong && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedReviews((prev) => ({
                                    ...prev,
                                    [review.id]: !prev[review.id],
                                  }))
                                }
                                className="mt-2 cursor-pointer text-xs font-medium text-[#A3E635] hover:text-[#BEF264]"
                              >
                                {isExpanded ? 'Show less' : 'Read more'}
                              </button>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  </div>
                )}

                {movie.recommendations.length > 0 && (
                  <div className="mt-8 border-t border-[#26262C] pt-6">
                    <h3 className="font-display text-lg font-semibold text-[#F4F4F5]">
                      Similar &amp; Recommended
                    </h3>
                    <div className="no-scrollbar mt-4 flex gap-4 overflow-x-auto pb-2">
                      {movie.recommendations.map((rec) => {
                        const recPoster = tmdbImageUrl(rec.poster_path, 'w342');
                        const recYear = formatYear(rec.release_date);
                        const recRating = rec.vote_average > 0 ? rec.vote_average.toFixed(1) : '';
                        return (
                          <button
                            key={rec.id}
                            type="button"
                            onClick={() => onSelectMovie(rec.id)}
                            className="group w-[138px] shrink-0 cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] rounded-lg"
                          >
                            <div className="aspect-[2/3] overflow-hidden rounded-xl border border-[#26262C] bg-[#1A1A1F] transition-colors group-hover:border-[#A3E635]/60">
                              <SafeImage
                                src={recPoster}
                                alt={rec.title}
                                label={rec.title}
                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                              />
                            </div>
                            <p className="mt-2 truncate text-xs font-semibold text-[#F4F4F5] group-hover:text-[#BEF264]">
                              {rec.title}
                            </p>
                            <p className="font-data mt-0.5 flex items-center gap-1.5 text-[11px] text-[#A1A1AA]">
                              {recYear && <span>{recYear}</span>}
                              {recYear && recRating && (
                                <span aria-hidden="true" className="text-[#52525B]">
                                  ·
                                </span>
                              )}
                              {recRating && <span>{recRating}</span>}
                            </p>
                          </button>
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
