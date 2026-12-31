import { useEffect, useState } from 'react';
import {
  Bookmark,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Copy,
  ExternalLink,
  Eye,
  Image as ImageIcon,
  Layers,
  Loader2,
  Play,
  Quote,
  Share2,
  SlidersHorizontal,
  Ticket,
  X,
} from 'lucide-react';
import type { AddDiaryPayload } from '../hooks/useViewingDiary';
import type {
  CollectionDetail,
  CustomList,
  EpisodeNote,
  MediaType,
  MovieDetail,
  MovieSummary,
  RatingRubric,
  SeasonSummary,
  WatchlistEntry,
  WatchProvider,
} from '../types/movie';
import {
  buildMediaShareUrl,
  formatCurrency,
  formatRating,
  formatReleaseDate,
  formatRoiMultiple,
  formatRuntime,
  formatYear,
  safeExternalUrl,
  STREAMING_REGIONS,
  tmdbImageUrl,
} from '../lib/format';
import { SafeImage } from './SafeImage';
import { SeasonEpisodeGuide } from './SeasonEpisodeGuide';
import { QuoteCardModal } from './QuoteCardModal';
import { TicketModal } from './TicketModal';

const DEFAULT_RUBRIC: RatingRubric = {
  story: 8,
  acting: 8,
  visuals: 8,
  sound: 8,
  rewatchability: 7,
};

const RUBRIC_FIELDS: Array<{ key: keyof RatingRubric; label: string }> = [
  { key: 'story', label: 'Story' },
  { key: 'acting', label: 'Acting' },
  { key: 'visuals', label: 'Visuals' },
  { key: 'sound', label: 'Sound' },
  { key: 'rewatchability', label: 'Rewatchability' },
];

function computeRubricAvg(r: RatingRubric): number {
  return Math.round(((r.story + r.acting + r.visuals + r.sound + r.rewatchability) / 5) * 10) / 10;
}

interface MovieDetailModalProps {
  movieId: number | null;
  mediaType: MediaType;
  region: string;
  onChangeRegion: (region: string) => void;
  autoPlayTrailer: boolean;
  onClose: () => void;
  onSelectMedia: (id: number, type: MediaType) => void;
  onSelectPerson: (personId: number) => void;
  onSelectGenre: (genreId: number, type: MediaType) => void;
  onToggleCompare: (movie: MovieSummary) => void;
  isCompared: (id: number, type: MediaType) => boolean;
  isSaved: (id: number, type: MediaType) => boolean;
  getEntry: (id: number, type: MediaType) => WatchlistEntry | null;
  lists: CustomList[];
  onToggleWatchlist: (movie: MovieSummary | MovieDetail) => void;
  onSetWatched: (movie: MovieSummary | MovieDetail, watched: boolean) => void;
  onSetPersonalRating: (movie: MovieSummary | MovieDetail, rating: number | null) => void;
  onSetRatingRubric?: (
    movie: MovieSummary | MovieDetail,
    rubric: RatingRubric | undefined,
    applyAvgAsRating?: boolean
  ) => void;
  onSetNote: (
    movie: MovieSummary | MovieDetail,
    note: string,
    options?: { isSpoiler?: boolean; favoriteQuote?: string }
  ) => void;
  onLogDiary: (movie: MovieSummary | MovieDetail, payload: AddDiaryPayload) => void;
  onToggleMovieInList: (movie: MovieSummary | MovieDetail, listId: string) => void;
  isEpisodeWatched: (tvId: number, seasonNumber: number, episodeNumber: number) => boolean;
  onToggleEpisode: (tvId: number, seasonNumber: number, episodeNumber: number) => void;
  onMarkSeason: (
    tvId: number,
    seasonNumber: number,
    episodeNumbers: number[],
    watched: boolean
  ) => void;
  getSeasonWatchedCount: (tvId: number, seasonNumber: number) => number;
  getShowWatchedCount: (tvId: number) => number;
  getNextEpisode: (
    tvId: number,
    seasons: SeasonSummary[]
  ) => { seasonNumber: number; episodeNumber: number } | null;
  getEpisodeNote?: (tvId: number, seasonNumber: number, episodeNumber: number) => EpisodeNote | null;
  onSetEpisodeNote?: (
    tvId: number,
    seasonNumber: number,
    episodeNumber: number,
    note: string,
    isSpoiler: boolean
  ) => void;
  onClearEpisodeNote?: (tvId: number, seasonNumber: number, episodeNumber: number) => void;
  onMediaLoaded?: (movie: MovieDetail) => void;
  accentHex?: string;
  spoilerFree?: boolean;
  onNotify?: (msg: string) => void;
}

function ProviderStrip({ label, providers }: { label: string; providers: WatchProvider[] }) {
  if (providers.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="w-16 shrink-0 text-xs font-medium text-[var(--cinema-muted)]">{label}</span>
      <div className="flex flex-wrap items-center gap-2.5">
        {providers.map((provider) => {
          const logoUrl = tmdbImageUrl(provider.logo_path, 'w92');
          return (
            <div
              key={`${label}-${provider.id}`}
              title={provider.name}
              className="flex items-center gap-2 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface-hover)] px-2.5 py-1.5"
            >
              {logoUrl && (
                <img src={logoUrl} alt="" referrerPolicy="no-referrer" className="h-5 w-5 rounded object-cover" />
              )}
              <span className="text-xs font-medium text-[var(--cinema-ink)]">{provider.name}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function MovieDetailModal({
  movieId,
  mediaType,
  region,
  onChangeRegion,
  autoPlayTrailer,
  onClose,
  onSelectMedia,
  onSelectPerson,
  onSelectGenre,
  onToggleCompare,
  isCompared,
  isSaved,
  getEntry,
  lists,
  onToggleWatchlist,
  onSetWatched,
  onSetPersonalRating,
  onSetRatingRubric,
  onSetNote,
  onLogDiary,
  onToggleMovieInList,
  isEpisodeWatched,
  onToggleEpisode,
  onMarkSeason,
  getSeasonWatchedCount,
  getShowWatchedCount,
  getNextEpisode,
  getEpisodeNote,
  onSetEpisodeNote,
  onClearEpisodeNote,
  onMediaLoaded,
  accentHex,
  spoilerFree = false,
  onNotify,
}: MovieDetailModalProps) {
  const [movie, setMovie] = useState<MovieDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showTrailer, setShowTrailer] = useState(false);
  const [activeVideoKey, setActiveVideoKey] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [expandedReviews, setExpandedReviews] = useState<Record<string, boolean>>({});
  const [collection, setCollection] = useState<CollectionDetail | null>(null);
  const [collectionLoading, setCollectionLoading] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [noteSpoilerDraft, setNoteSpoilerDraft] = useState(false);
  const [quoteDraft, setQuoteDraft] = useState('');
  const [showNoteEditor, setShowNoteEditor] = useState(false);
  const [showQuoteCard, setShowQuoteCard] = useState(false);
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [showRubricEditor, setShowRubricEditor] = useState(false);
  const [synopsisRevealed, setSynopsisRevealed] = useState(false);
  const [rubricDraft, setRubricDraft] = useState<RatingRubric>(DEFAULT_RUBRIC);
  const [showDiaryLogger, setShowDiaryLogger] = useState(false);
  const [diaryDate, setDiaryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [diaryRewatch, setDiaryRewatch] = useState(false);
  const [diaryLoggedNotice, setDiaryLoggedNotice] = useState(false);

  const entry = movie ? getEntry(movie.id, movie.media_type) : null;

  useEffect(() => {
    setNoteDraft(entry?.note ?? '');
    setNoteSpoilerDraft(Boolean(entry?.noteIsSpoiler));
    setQuoteDraft(entry?.favoriteQuote ?? '');
    setRubricDraft(entry?.ratingRubric ?? DEFAULT_RUBRIC);
  }, [movie?.id, movie?.media_type, entry?.note, entry?.noteIsSpoiler, entry?.favoriteQuote, entry?.ratingRubric]);

  useEffect(() => {
    if (movieId === null) {
      setMovie(null);
      setError(null);
      setShowTrailer(false);
      setActiveVideoKey(null);
      setLightboxIndex(null);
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
    setLightboxIndex(null);
    setCollection(null);
    setExpandedReviews({});
    setShowNoteEditor(false);
    setSynopsisRevealed(false);
    setCopied(false);

    const endpoint = mediaType === 'tv' ? `/api/tv/${movieId}` : `/api/movies/${movieId}`;
    fetch(`${endpoint}?region=${encodeURIComponent(region)}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error || 'Could not load details.');
        }
        return res.json() as Promise<{ movie: MovieDetail }>;
      })
      .then((data) => {
        setMovie(data.movie);
        onMediaLoaded?.(data.movie);
        const firstVideo = data.movie.videos?.[0]?.key ?? data.movie.trailer?.key ?? null;
        setActiveVideoKey(firstVideo);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError((err as Error).message || 'Could not load details.');
        }
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [movieId, mediaType, region, autoPlayTrailer]);

  useEffect(() => {
    if (movieId === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (lightboxIndex !== null) {
          setLightboxIndex(null);
        } else {
          onClose();
        }
      } else if (lightboxIndex !== null && movie?.backdrops.length) {
        if (event.key === 'ArrowRight') {
          setLightboxIndex((lightboxIndex + 1) % movie.backdrops.length);
        } else if (event.key === 'ArrowLeft') {
          setLightboxIndex((lightboxIndex - 1 + movie.backdrops.length) % movie.backdrops.length);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [movieId, lightboxIndex, movie?.backdrops.length, onClose]);

  const handleCopyShareLink = async () => {
    if (!movie) return;
    try {
      await navigator.clipboard.writeText(buildMediaShareUrl(movie.id, movie.media_type));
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
      // ignore
    } finally {
      setCollectionLoading(false);
    }
  };

  if (movieId === null) return null;

  const saved = movie ? isSaved(movie.id, movie.media_type) : false;
  const compared = movie ? isCompared(movie.id, movie.media_type) : false;
  const backdropUrl = tmdbImageUrl(movie?.backdrop_path, 'w1280');
  const posterUrl = tmdbImageUrl(movie?.poster_path, 'w500');
  const officialSite = safeExternalUrl(movie?.homepage);
  const providerLink = safeExternalUrl(movie?.watchProviders?.link);

  const videos = movie?.videos ?? [];
  const validActiveKey =
    activeVideoKey && /^[A-Za-z0-9_-]{6,20}$/.test(activeVideoKey)
      ? activeVideoKey
      : movie?.trailer?.key && /^[A-Za-z0-9_-]{6,20}$/.test(movie.trailer.key)
      ? movie.trailer.key
      : null;

  const countriesLine = movie?.production_countries.map((c) => c.name).join(', ') ?? '';
  const companiesLine = movie?.production_companies.map((c) => c.name).join(' · ') ?? '';
  const networksLine = movie?.networks?.map((n) => n.name).join(' · ') ?? '';

  const hasFinancialBar = Boolean(movie && movie.media_type === 'movie' && movie.budget > 0 && movie.revenue > 0);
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
      aria-label={movie ? movie.title : 'Details'}
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-6"
    >
      <button
        type="button"
        aria-label="Close details"
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-black/80 backdrop-blur-sm"
      />

      <div className="relative z-10 flex max-h-screen w-full max-w-5xl flex-col overflow-hidden bg-[var(--cinema-surface)] shadow-2xl animate-cinema-in sm:max-h-[92vh] sm:rounded-2xl sm:border sm:border-[var(--cinema-border)]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-4 z-30 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/70 text-white backdrop-blur-md hover:border-[#A3E635] hover:text-[#A3E635]"
        >
          <X className="h-5 w-5" />
        </button>

        {loading && (
          <div className="flex min-h-[420px] flex-col items-center justify-center gap-3 p-10 text-[var(--cinema-muted)]">
            <Loader2 className="h-7 w-7 animate-spin text-[var(--cinema-accent)]" />
            <span className="text-sm">Loading details...</span>
          </div>
        )}

        {!loading && error && (
          <div className="flex min-h-[360px] flex-col items-center justify-center gap-4 p-10 text-center">
            <p className="text-base font-medium text-red-400">{error}</p>
            <button
              type="button"
              onClick={onClose}
              className="h-10 cursor-pointer rounded-lg border border-[var(--cinema-border)] px-5 text-sm font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
            >
              Close
            </button>
          </div>
        )}

        {!loading && !error && movie && (
          <div className="overflow-y-auto">
            {showTrailer && validActiveKey ? (
              <div className="bg-black">
                <div className="relative aspect-video w-full">
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${validActiveKey}?autoplay=1&rel=0`}
                    title={`${movie.title} video`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="h-full w-full border-0"
                  />
                </div>
                {videos.length > 1 && (
                  <div className="no-scrollbar flex items-center gap-2 overflow-x-auto border-t border-white/10 bg-[#0E0E12] px-5 py-3">
                    {videos.map((v) => (
                      <button
                        key={v.key}
                        type="button"
                        onClick={() => setActiveVideoKey(v.key)}
                        className={`shrink-0 cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                          validActiveKey === v.key
                            ? 'bg-[#A3E635] text-[#0A0A0B]'
                            : 'bg-white/10 text-zinc-300 hover:bg-white/20'
                        }`}
                      >
                        {v.type}: {v.name}
                      </button>
                    ))}
                  </div>
                )}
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
                  className="absolute inset-0 bg-gradient-to-t from-[var(--cinema-surface)] via-[var(--cinema-surface)]/25 to-transparent"
                />
              </div>
            )}

            <div className="px-6 pb-10 pt-6 sm:px-8">
              <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:gap-8">
                {!showTrailer && (
                  <div className="relative z-20 hidden w-[168px] shrink-0 overflow-hidden rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface-subtle)] shadow-xl sm:-mt-24 sm:block">
                    <div className="aspect-[2/3]">
                      <SafeImage src={posterUrl} alt={`${movie.title} poster`} label={movie.title} className="h-full w-full object-cover" />
                    </div>
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium tracking-[0.06em] text-[var(--cinema-accent)]">
                    <span>{movie.media_type === 'tv' ? 'TV Series' : 'Movie'}</span>
                    {movie.genres.map((genre) => (
                      <span key={genre.id} className="inline-flex items-center gap-2">
                        <span aria-hidden="true" className="text-[var(--cinema-faint)]">·</span>
                        <button
                          type="button"
                          onClick={() => onSelectGenre(genre.id, movie.media_type)}
                          className="cursor-pointer hover:underline"
                        >
                          {genre.name}
                        </button>
                      </span>
                    ))}
                  </div>

                  <h2
                    className="font-display mt-1.5 text-3xl font-bold leading-tight tracking-tight text-[var(--cinema-ink)] sm:text-4xl"
                    style={{ textWrap: 'balance' }}
                  >
                    {movie.title}
                    {formatYear(movie.release_date) && (
                      <span className="ml-2.5 text-2xl font-medium text-[var(--cinema-faint)] sm:text-3xl">
                        {formatYear(movie.release_date)}
                      </span>
                    )}
                  </h2>

                  {movie.tagline && (
                    <p className="mt-2 text-base text-[var(--cinema-muted)]">{movie.tagline}</p>
                  )}

                  <div className="mt-5 flex flex-wrap items-center gap-2.5">
                    {validActiveKey && (
                      <button
                        type="button"
                        onClick={() => setShowTrailer((prev) => !prev)}
                        className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg bg-[var(--cinema-accent)] px-4 text-sm font-semibold text-[var(--cinema-accent-ink)] hover:bg-[var(--cinema-accent-bright)]"
                      >
                        <Play className="h-4 w-4 fill-current" />
                        <span>{showTrailer ? 'Show Backdrop' : videos.length > 1 ? `Trailers (${videos.length})` : 'Watch Trailer'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onToggleWatchlist(movie)}
                      className={`inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border px-4 text-sm font-medium transition-colors ${
                        saved
                          ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                          : 'border-[var(--cinema-border)] bg-[var(--cinema-surface-hover)] text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]'
                      }`}
                    >
                      {saved ? <Check className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                      <span>{saved ? 'In Watchlist' : 'Watchlist'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSetWatched(movie, !entry?.watched)}
                      className={`inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border px-3.5 text-sm font-medium transition-colors ${
                        entry?.watched
                          ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                          : 'border-[var(--cinema-border)] bg-[var(--cinema-surface-hover)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                      }`}
                    >
                      <Eye className="h-4 w-4" />
                      <span>{entry?.watched ? 'Watched' : 'Mark Watched'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleCompare(movie)}
                      className={`inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border px-3.5 text-sm font-medium transition-colors ${
                        compared
                          ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                          : 'border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                      }`}
                    >
                      <Columns2 className="h-4 w-4" />
                      <span>{compared ? 'In Compare' : 'Compare'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyShareLink}
                      className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--cinema-border)] px-3.5 text-sm font-medium text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]"
                    >
                      {copied ? <Copy className="h-4 w-4 text-[var(--cinema-accent)]" /> : <Share2 className="h-4 w-4" />}
                      <span>{copied ? 'Link Copied' : 'Share'}</span>
                    </button>

                    {officialSite && (
                      <a
                        href={officialSite}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--cinema-border)] px-3.5 text-sm font-medium text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]"
                      >
                        <span>Official Site</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-8 border-t border-[var(--cinema-border)] pt-6">
                {spoilerFree && !synopsisRevealed && movie.overview ? (
                  <button
                    type="button"
                    onClick={() => setSynopsisRevealed(true)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-4 py-3 text-sm font-medium text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]"
                  >
                    <Eye className="h-4 w-4 text-[var(--cinema-accent)]" />
                    <span>Spoiler-Free Mode is active — click to reveal synopsis</span>
                  </button>
                ) : (
                  <p className="max-w-[70ch] text-[15px] leading-relaxed text-[var(--cinema-ink)]/90">
                    {movie.overview || 'No synopsis available.'}
                  </p>
                )}

                <dl className="mt-6 grid grid-cols-2 gap-6 border-y border-[var(--cinema-border)] py-5 sm:grid-cols-4">
                  <div>
                    <dt className="text-xs text-[var(--cinema-faint)]">
                      {movie.media_type === 'tv' ? 'First Aired' : 'Release Date'}
                    </dt>
                    <dd className="font-data mt-1 text-sm font-medium text-[var(--cinema-ink)]">
                      {formatReleaseDate(movie.release_date)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--cinema-faint)]">
                      {movie.media_type === 'tv' ? 'Seasons / Episodes' : 'Runtime'}
                    </dt>
                    <dd className="font-data mt-1 text-sm font-medium text-[var(--cinema-ink)]">
                      {movie.media_type === 'tv'
                        ? `${movie.number_of_seasons ?? 0}s · ${movie.number_of_episodes ?? 0}e`
                        : formatRuntime(movie.runtime)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--cinema-faint)]">
                      {movie.media_type === 'tv' ? 'Status' : 'Box Office'}
                    </dt>
                    <dd className="font-data mt-1 text-sm font-medium text-[var(--cinema-ink)]">
                      {movie.media_type === 'tv' ? movie.status || '—' : formatCurrency(movie.revenue)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--cinema-faint)]">Rating</dt>
                    <dd className="font-data mt-1 text-sm font-medium text-[var(--cinema-accent)]">
                      {formatRating(movie.vote_average)}
                    </dd>
                  </div>
                </dl>

                {hasFinancialBar && (
                  <div className="mt-6 space-y-3 border-b border-[var(--cinema-border)] pb-6">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-xs font-medium uppercase tracking-[0.08em] text-[var(--cinema-faint)]">
                        Budget vs. Box Office
                      </h3>
                      {roiLabel && <span className="font-data text-xs font-medium text-[var(--cinema-accent)]">{roiLabel}</span>}
                    </div>
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-4">
                        <span className="w-20 shrink-0 text-xs text-[var(--cinema-muted)]">Budget</span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--cinema-surface-subtle)]">
                          <div className="h-full rounded-full bg-zinc-500" style={{ width: `${Math.max((movie.budget / maxFinancial) * 100, 4)}%` }} />
                        </div>
                        <span className="font-data w-20 shrink-0 text-right text-xs text-[var(--cinema-muted)]">{formatCurrency(movie.budget)}</span>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="w-20 shrink-0 text-xs text-[var(--cinema-muted)]">Revenue</span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--cinema-surface-subtle)]">
                          <div className="h-full rounded-full bg-[var(--cinema-accent)]" style={{ width: `${Math.max((movie.revenue / maxFinancial) * 100, 4)}%` }} />
                        </div>
                        <span className="font-data w-20 shrink-0 text-right text-xs text-[var(--cinema-ink)]">{formatCurrency(movie.revenue)}</span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--cinema-border)] pb-6">
                  <div className="flex flex-wrap items-center gap-3">
                    <label htmlFor="personal-rating" className="text-xs font-medium text-[var(--cinema-muted)]">
                      Your Rating
                    </label>
                    <select
                      id="personal-rating"
                      value={entry?.personalRating ?? ''}
                      onChange={(e) => onSetPersonalRating(movie, e.target.value ? Number(e.target.value) : null)}
                      className="font-data h-9 cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface-hover)] px-3 text-xs text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
                    >
                      <option value="">Not rated</option>
                      {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>{n} / 10</option>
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
                              ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                              : 'border-[var(--cinema-border)] bg-[var(--cinema-surface-hover)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                          }`}
                        >
                          {inList ? `✓ ${list.name}` : `+ ${list.name}`}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {onSetRatingRubric && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowRubricEditor((prev) => !prev);
                          setShowNoteEditor(false);
                          setShowDiaryLogger(false);
                        }}
                        className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[var(--cinema-ink)] hover:text-[var(--cinema-accent)]"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
                        <span>
                          {entry?.ratingRubric
                            ? `Rubric ${computeRubricAvg(entry.ratingRubric).toFixed(1)}`
                            : showRubricEditor
                            ? 'Hide Rubric'
                            : 'Score Rubric'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setShowDiaryLogger((prev) => !prev);
                        setShowNoteEditor(false);
                        setShowRubricEditor(false);
                      }}
                      className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[var(--cinema-ink)] hover:text-[var(--cinema-accent)]"
                    >
                      <CalendarPlus className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
                      <span>{diaryLoggedNotice ? 'Logged!' : showDiaryLogger ? 'Close Logger' : 'Log to Diary'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowNoteEditor((prev) => !prev);
                        setShowDiaryLogger(false);
                        setShowRubricEditor(false);
                      }}
                      className="cursor-pointer text-xs font-medium text-[var(--cinema-accent)] hover:underline"
                    >
                      {showNoteEditor ? 'Hide Note' : entry?.note || entry?.favoriteQuote ? 'Edit Note / Quote' : 'Add Note / Quote'}
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowQuoteCard(true)}
                      className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[var(--cinema-ink)] hover:text-[var(--cinema-accent)]"
                    >
                      <Share2 className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
                      <span>Share Card</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowTicketModal(true)}
                      className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[var(--cinema-ink)] hover:text-[var(--cinema-accent)]"
                    >
                      <Ticket className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
                      <span>Ticket PNG</span>
                    </button>
                  </div>
                </div>

                {showRubricEditor && onSetRatingRubric && (
                  <div className="mt-4 space-y-4 rounded-xl border border-[var(--cinema-accent)]/40 bg-[var(--cinema-bg)] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-display text-sm font-bold text-[var(--cinema-ink)]">
                          5-Part Rating Rubric
                        </h4>
                        <p className="text-xs text-[var(--cinema-muted)]">
                          Score each craft pillar from 1 to 10.
                        </p>
                      </div>
                      <div className="rounded-lg border border-[var(--cinema-accent)]/40 bg-[var(--cinema-accent-soft)] px-3 py-1.5 text-right">
                        <p className="font-data text-[10px] uppercase tracking-wider text-[var(--cinema-accent)]">
                          Rubric Avg
                        </p>
                        <p className="font-data text-base font-bold text-[var(--cinema-ink)]">
                          {computeRubricAvg(rubricDraft).toFixed(1)} / 10
                        </p>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      {RUBRIC_FIELDS.map(({ key, label }) => (
                        <label key={key} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-[var(--cinema-ink)]">{label}</span>
                            <span className="font-data font-semibold text-[var(--cinema-accent)]">
                              {rubricDraft[key]} / 10
                            </span>
                          </div>
                          <input
                            type="range"
                            min={1}
                            max={10}
                            step={1}
                            value={rubricDraft[key]}
                            onChange={(e) =>
                              setRubricDraft((prev) => ({
                                ...prev,
                                [key]: Number(e.target.value),
                              }))
                            }
                            className="w-full cursor-pointer accent-[var(--cinema-accent)]"
                          />
                        </label>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onSetRatingRubric(movie, rubricDraft, false);
                            onNotify?.(`Saved rubric (${computeRubricAvg(rubricDraft).toFixed(1)}/10) for "${movie.title}".`);
                            setShowRubricEditor(false);
                          }}
                          className="h-9 cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3.5 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
                        >
                          Save Rubric
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onSetRatingRubric(movie, rubricDraft, true);
                            onNotify?.(`Applied average rating (${Math.round(computeRubricAvg(rubricDraft))}/10) to "${movie.title}".`);
                            setShowRubricEditor(false);
                          }}
                          className="h-9 cursor-pointer rounded-lg bg-[var(--cinema-accent)] px-4 text-xs font-semibold text-[var(--cinema-accent-ink)]"
                        >
                          Save &amp; Apply Average
                        </button>
                      </div>
                      {entry?.ratingRubric && (
                        <button
                          type="button"
                          onClick={() => {
                            onSetRatingRubric(movie, undefined, false);
                            setRubricDraft(DEFAULT_RUBRIC);
                            onNotify?.(`Cleared rubric for "${movie.title}".`);
                          }}
                          className="cursor-pointer text-xs font-medium text-[var(--cinema-muted)] hover:text-red-400"
                        >
                          Clear Rubric
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {showDiaryLogger && (
                  <div className="mt-4 space-y-3 rounded-xl border border-[var(--cinema-accent)]/40 bg-[var(--cinema-bg)] p-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="text-xs text-[var(--cinema-muted)]">
                        Date:
                        <input
                          type="date"
                          value={diaryDate}
                          onChange={(e) => setDiaryDate(e.target.value)}
                          className="font-data ml-2 h-8 rounded-md border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-2 text-xs text-[var(--cinema-ink)]"
                        />
                      </label>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[var(--cinema-muted)]">
                        <input
                          type="checkbox"
                          checked={diaryRewatch}
                          onChange={(e) => setDiaryRewatch(e.target.checked)}
                          className="accent-[var(--cinema-accent)]"
                        />
                        <span>Rewatch</span>
                      </label>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[var(--cinema-muted)]">
                        <input
                          type="checkbox"
                          checked={noteSpoilerDraft}
                          onChange={(e) => setNoteSpoilerDraft(e.target.checked)}
                          className="accent-[var(--cinema-accent)]"
                        />
                        <span>Spoiler note</span>
                      </label>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        maxLength={400}
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="Quick diary thought (optional)..."
                        className="h-9 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3 text-xs text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
                      />
                      <input
                        type="text"
                        maxLength={280}
                        value={quoteDraft}
                        onChange={(e) => setQuoteDraft(e.target.value)}
                        placeholder="Favorite quote (optional)..."
                        className="h-9 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3 text-xs text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onLogDiary(movie, {
                          watchedDate: diaryDate,
                          rating: entry?.personalRating ?? null,
                          rewatch: diaryRewatch,
                          note: noteDraft,
                          noteIsSpoiler: noteSpoilerDraft,
                          favoriteQuote: quoteDraft,
                        });
                        setShowDiaryLogger(false);
                        setDiaryLoggedNotice(true);
                        window.setTimeout(() => setDiaryLoggedNotice(false), 2500);
                      }}
                      className="h-9 cursor-pointer rounded-lg bg-[var(--cinema-accent)] px-4 text-xs font-semibold text-[var(--cinema-accent-ink)]"
                    >
                      Save to Diary
                    </button>
                  </div>
                )}

                {showNoteEditor && (
                  <div className="mt-4 space-y-3 border-b border-[var(--cinema-border)] pb-6">
                    <textarea
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      rows={2}
                      maxLength={400}
                      placeholder="Write a quick personal note or takeaway..."
                      className="w-full rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface-hover)] p-3 text-sm text-[var(--cinema-ink)] placeholder:text-[var(--cinema-faint)] focus:border-[var(--cinema-accent)] focus:outline-none"
                    />
                    <div className="flex items-center gap-2 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface-hover)] px-3 py-2">
                      <Quote className="h-3.5 w-3.5 shrink-0 text-[var(--cinema-accent)]" />
                      <input
                        type="text"
                        value={quoteDraft}
                        onChange={(e) => setQuoteDraft(e.target.value)}
                        maxLength={280}
                        placeholder="Favorite quote (optional)..."
                        className="w-full bg-transparent text-xs text-[var(--cinema-ink)] placeholder:text-[var(--cinema-faint)] focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--cinema-muted)]">
                        <input
                          type="checkbox"
                          checked={noteSpoilerDraft}
                          onChange={(e) => setNoteSpoilerDraft(e.target.checked)}
                          className="accent-[var(--cinema-accent)]"
                        />
                        <span>Mark note as spoiler (hidden by default in watchlist)</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          onSetNote(movie, noteDraft.trim(), {
                            isSpoiler: noteSpoilerDraft,
                            favoriteQuote: quoteDraft.trim(),
                          });
                          setShowNoteEditor(false);
                        }}
                        className="h-9 shrink-0 cursor-pointer rounded-lg bg-[var(--cinema-accent)] px-4 text-xs font-semibold text-[var(--cinema-accent-ink)]"
                      >
                        Save Note &amp; Quote
                      </button>
                    </div>
                  </div>
                )}

                <div className="mt-6 space-y-3 border-b border-[var(--cinema-border)] pb-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-display text-lg font-semibold text-[var(--cinema-ink)]">
                      Where to Watch
                    </h3>
                    <div className="flex items-center gap-3">
                      <select
                        aria-label="Streaming availability region"
                        value={region}
                        onChange={(e) => onChangeRegion(e.target.value)}
                        className="h-9 cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface-hover)] px-2.5 text-xs text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
                      >
                        {STREAMING_REGIONS.map((r) => (
                          <option key={r.code} value={r.code}>
                            {r.label} ({r.code})
                          </option>
                        ))}
                      </select>
                      {providerLink && (
                        <a
                          href={providerLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-[var(--cinema-muted)] hover:text-[var(--cinema-accent)]"
                        >
                          <span>All Options</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                  {hasProviders && movie.watchProviders ? (
                    <div className="space-y-2.5">
                      <ProviderStrip label="Stream" providers={movie.watchProviders.flatrate} />
                      <ProviderStrip label="Rent" providers={movie.watchProviders.rent} />
                      <ProviderStrip label="Buy" providers={movie.watchProviders.buy} />
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--cinema-muted)]">
                      No streaming or rental listings found for {region}. Try another region above.
                    </p>
                  )}
                </div>

                {movie.media_type === 'tv' && (movie.seasons?.length ?? 0) > 0 && (
                  <SeasonEpisodeGuide
                    tvId={movie.id}
                    tvTitle={movie.title}
                    seasons={movie.seasons ?? []}
                    totalEpisodes={movie.number_of_episodes}
                    spoilerFree={spoilerFree}
                    isEpisodeWatched={isEpisodeWatched}
                    onToggleEpisode={onToggleEpisode}
                    onMarkSeason={onMarkSeason}
                    getSeasonWatchedCount={getSeasonWatchedCount}
                    getShowWatchedCount={getShowWatchedCount}
                    getNextEpisode={getNextEpisode}
                    getEpisodeNote={getEpisodeNote}
                    onSetEpisodeNote={onSetEpisodeNote}
                    onClearEpisodeNote={onClearEpisodeNote}
                    onEnsureTracked={() => {
                      if (!isSaved(movie.id, 'tv')) {
                        onToggleWatchlist(movie);
                      }
                    }}
                  />
                )}

                {(movie.backdrops?.length ?? 0) > 0 && (
                  <div className="mt-6 border-b border-[var(--cinema-border)] pb-6">
                    <h3 className="font-display flex items-center gap-2 text-lg font-semibold text-[var(--cinema-ink)]">
                      <ImageIcon className="h-4 w-4 text-[var(--cinema-accent)]" />
                      <span>Stills &amp; Gallery ({movie.backdrops.length})</span>
                    </h3>
                    <div className="no-scrollbar mt-4 flex gap-3 overflow-x-auto pb-2">
                      {movie.backdrops.map((still, idx) => {
                        const thumbUrl = tmdbImageUrl(still.file_path, 'w500');
                        return (
                          <button
                            key={still.file_path}
                            type="button"
                            onClick={() => setLightboxIndex(idx)}
                            className="group relative aspect-video w-[220px] shrink-0 cursor-pointer overflow-hidden rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface-subtle)] hover:border-[var(--cinema-accent)]"
                          >
                            <SafeImage
                              src={thumbUrl}
                              alt={`${movie.title} still ${idx + 1}`}
                              variant="backdrop"
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {(movie.director || companiesLine || networksLine || countriesLine || movie.collection) && (
                  <div className="mt-6 space-y-2 text-sm text-[var(--cinema-muted)]">
                    {movie.director && (
                      <p>
                        <span className="text-[var(--cinema-faint)]">
                          {movie.media_type === 'tv' ? 'Creator: ' : 'Director: '}
                        </span>
                        {movie.director_id ? (
                          <button
                            type="button"
                            onClick={() => onSelectPerson(movie.director_id!)}
                            className="cursor-pointer font-medium text-[var(--cinema-ink)] hover:text-[var(--cinema-accent)] hover:underline"
                          >
                            {movie.director}
                          </button>
                        ) : (
                          <span className="text-[var(--cinema-ink)]">{movie.director}</span>
                        )}
                      </p>
                    )}
                    {networksLine && (
                      <p>
                        <span className="text-[var(--cinema-faint)]">Network: </span>
                        <span className="text-[var(--cinema-ink)]">{networksLine}</span>
                      </p>
                    )}
                    {companiesLine && (
                      <p>
                        <span className="text-[var(--cinema-faint)]">Production: </span>
                        <span className="text-[var(--cinema-ink)]">{companiesLine}</span>
                      </p>
                    )}
                    {countriesLine && (
                      <p>
                        <span className="text-[var(--cinema-faint)]">Country: </span>
                        <span className="text-[var(--cinema-ink)]">{countriesLine}</span>
                      </p>
                    )}
                    {movie.collection && (
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={handleLoadCollection}
                          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface-hover)] px-4 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
                        >
                          <Layers className="h-4 w-4 text-[var(--cinema-accent)]" />
                          <span>
                            Part of {movie.collection.name}
                            {collection ? ' (Hide)' : ' — View Series'}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {collectionLoading && <p className="mt-4 text-xs text-[var(--cinema-muted)]">Loading collection...</p>}
                {collection && collection.parts.length > 0 && (
                  <div className="mt-5 rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-4">
                    <h4 className="font-display text-base font-semibold text-[var(--cinema-ink)]">{collection.name}</h4>
                    <div className="no-scrollbar mt-3 flex gap-4 overflow-x-auto pb-1">
                      {collection.parts.map((part) => (
                        <button
                          key={part.id}
                          type="button"
                          onClick={() => onSelectMedia(part.id, 'movie')}
                          className="group w-[112px] shrink-0 cursor-pointer text-left"
                        >
                          <div className={`aspect-[2/3] overflow-hidden rounded-lg border bg-[var(--cinema-surface-subtle)] ${part.id === movie.id ? 'border-[var(--cinema-accent)]' : 'border-[var(--cinema-border)] group-hover:border-[var(--cinema-accent)]/60'}`}>
                            <SafeImage src={tmdbImageUrl(part.poster_path, 'w185')} alt={part.title} label={part.title} className="h-full w-full object-cover" />
                          </div>
                          <p className="mt-1.5 truncate text-xs font-medium text-[var(--cinema-ink)]">{part.title}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {movie.cast.length > 0 && (
                  <div className="mt-8">
                    <h3 className="font-display text-lg font-semibold text-[var(--cinema-ink)]">Top Cast</h3>
                    <div className="no-scrollbar mt-4 flex gap-4 overflow-x-auto pb-2">
                      {movie.cast.map((member) => (
                        <button
                          key={member.id}
                          type="button"
                          onClick={() => onSelectPerson(member.id)}
                          className="group w-[104px] shrink-0 cursor-pointer text-left"
                        >
                          <div className="aspect-[3/4] w-full overflow-hidden rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface-subtle)] group-hover:border-[var(--cinema-accent)]/60">
                            <SafeImage
                              src={tmdbImageUrl(member.profile_path, 'w185')}
                              alt={member.name}
                              label={member.name}
                              variant="portrait"
                              className="h-full w-full object-cover object-top"
                            />
                          </div>
                          <p className="mt-2 truncate text-xs font-semibold text-[var(--cinema-ink)] group-hover:text-[var(--cinema-accent)]">{member.name}</p>
                          {member.character && <p className="truncate text-xs text-[var(--cinema-muted)]">{member.character}</p>}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {movie.reviews.length > 0 && (
                  <div className="mt-8 border-t border-[var(--cinema-border)] pt-6">
                    <h3 className="font-display text-lg font-semibold text-[var(--cinema-ink)]">Audience Reviews</h3>
                    <div className="mt-4 divide-y divide-[var(--cinema-border)]">
                      {movie.reviews.map((review) => {
                        const isExpanded = Boolean(expandedReviews[review.id]);
                        const isLong = review.content.length > 260;
                        const text = isExpanded || !isLong ? review.content : `${review.content.slice(0, 260).trimEnd()}…`;
                        return (
                          <article key={review.id} className="py-4 first:pt-0">
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                              <span className="font-semibold text-[var(--cinema-ink)]">{review.author}</span>
                              {review.rating !== null && (
                                <span className="font-data text-[var(--cinema-accent)]">· {review.rating} / 10</span>
                              )}
                              {review.created_at && (
                                <span className="font-data text-[var(--cinema-faint)]">· {formatReleaseDate(review.created_at)}</span>
                              )}
                            </div>
                            <p className="mt-2 max-w-[72ch] whitespace-pre-line text-sm leading-relaxed text-[var(--cinema-muted)]">{text}</p>
                            {isLong && (
                              <button
                                type="button"
                                onClick={() => setExpandedReviews((prev) => ({ ...prev, [review.id]: !prev[review.id] }))}
                                className="mt-2 cursor-pointer text-xs font-medium text-[var(--cinema-accent)] hover:underline"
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
                  <div className="mt-8 border-t border-[var(--cinema-border)] pt-6">
                    <h3 className="font-display text-lg font-semibold text-[var(--cinema-ink)]">
                      Similar &amp; Recommended
                    </h3>
                    <div className="no-scrollbar mt-4 flex gap-4 overflow-x-auto pb-2">
                      {movie.recommendations.map((rec) => {
                        const recType: MediaType = rec.media_type ?? movie.media_type;
                        return (
                          <button
                            key={`${recType}-${rec.id}`}
                            type="button"
                            onClick={() => onSelectMedia(rec.id, recType)}
                            className="group w-[138px] shrink-0 cursor-pointer text-left"
                          >
                            <div className="aspect-[2/3] overflow-hidden rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface-subtle)] group-hover:border-[var(--cinema-accent)]/60">
                              <SafeImage src={tmdbImageUrl(rec.poster_path, 'w342')} alt={rec.title} label={rec.title} className="h-full w-full object-cover" />
                            </div>
                            <p className="mt-2 truncate text-xs font-semibold text-[var(--cinema-ink)] group-hover:text-[var(--cinema-accent)]">{rec.title}</p>
                            <p className="font-data mt-0.5 text-[11px] text-[var(--cinema-muted)]">
                              {formatYear(rec.release_date) || '—'}
                              {rec.vote_average > 0 ? ` · ${rec.vote_average.toFixed(1)}` : ''}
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

      {lightboxIndex !== null && movie?.backdrops[lightboxIndex] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Image gallery lightbox"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/95 p-4"
        >
          <button
            type="button"
            aria-label="Close lightbox"
            onClick={() => setLightboxIndex(null)}
            className="absolute right-5 top-5 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/70 text-white hover:border-[#A3E635]"
          >
            <X className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Previous still"
            onClick={() => setLightboxIndex((lightboxIndex - 1 + movie.backdrops.length) % movie.backdrops.length)}
            className="absolute left-4 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/70 text-white hover:border-[#A3E635]"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <img
            src={tmdbImageUrl(movie.backdrops[lightboxIndex].file_path, 'w1280') ?? ''}
            alt={`${movie.title} still ${lightboxIndex + 1}`}
            referrerPolicy="no-referrer"
            className="max-h-[85vh] max-w-[90vw] rounded-lg object-contain"
          />
          <button
            type="button"
            aria-label="Next still"
            onClick={() => setLightboxIndex((lightboxIndex + 1) % movie.backdrops.length)}
            className="absolute right-4 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/70 text-white hover:border-[#A3E635]"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
          <span className="font-data absolute bottom-5 text-xs text-zinc-300">
            {lightboxIndex + 1} / {movie.backdrops.length}
          </span>
        </div>
      )}

      {showQuoteCard && movie && (
        <QuoteCardModal
          title={movie.title}
          mediaType={mediaType}
          releaseDate={movie.release_date}
          posterPath={movie.poster_path}
          initialRating={entry?.personalRating ?? null}
          initialQuoteOrNote={entry?.favoriteQuote || entry?.note || movie.tagline || ''}
          initialSpoiler={Boolean(entry?.noteIsSpoiler)}
          accentHex={accentHex}
          onClose={() => setShowQuoteCard(false)}
          onExported={onNotify}
        />
      )}

      {showTicketModal && movie && (
        <TicketModal
          title={movie.title}
          mediaType={mediaType}
          releaseDate={movie.release_date}
          posterPath={movie.poster_path}
          accentHex={accentHex}
          onClose={() => setShowTicketModal(false)}
          onExported={onNotify}
        />
      )}
    </div>
  );
}
