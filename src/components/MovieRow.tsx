import { useRef, useState } from 'react';
import {
  Bookmark,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Compass,
  Eye,
  Loader2,
  Play,
  Star,
} from 'lucide-react';
import type { CardDensity, MediaType, MovieSummary, RatingScale } from '../types/movie';
import { formatPersonalRating, formatYear, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

export interface CardBadgeMeta {
  watched: boolean;
  personalRating: number | null;
  episodesWatched: number;
}

interface MovieRowProps {
  title: string;
  subtitle?: string;
  movies: MovieSummary[];
  defaultMediaType?: MediaType;
  isSaved: (id: number, type: MediaType) => boolean;
  onToggleWatchlist: (movie: MovieSummary) => void;
  onSelectMovie: (id: number, type: MediaType) => void;
  onToggleCompare?: (movie: MovieSummary) => void;
  isCompared?: (id: number, type: MediaType) => boolean;
  onToggleWatched?: (movie: MovieSummary) => void;
  onQuickLogDiary?: (movie: MovieSummary) => void;
  onAddToWheel?: (movie: MovieSummary) => void;
  onPlayRowTrailers?: (title: string, items: MovieSummary[]) => void;
  onRateMovie?: (movie: MovieSummary, rating: number | null) => void;
  ratingScale?: RatingScale;
  showWatchedBadge?: boolean;
  showRatingBadge?: boolean;
  showEpisodeBadge?: boolean;
  getCardMeta?: (id: number, type: MediaType) => CardBadgeMeta | null;
  layout?: 'row' | 'grid';
  density?: CardDensity;
  badge?: string;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
}

export function MovieRow({
  title,
  subtitle,
  movies,
  defaultMediaType = 'movie',
  isSaved,
  onToggleWatchlist,
  onSelectMovie,
  onToggleCompare,
  isCompared,
  onToggleWatched,
  onQuickLogDiary,
  onAddToWheel,
  onPlayRowTrailers,
  onRateMovie,
  ratingScale = '10',
  showWatchedBadge = true,
  showRatingBadge = true,
  showEpisodeBadge = true,
  getCardMeta,
  layout = 'row',
  density = 'comfortable',
  badge,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
}: MovieRowProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [ratingCardKey, setRatingCardKey] = useState<string | null>(null);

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
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[var(--cinema-ink)] sm:text-[28px]">
              {title}
            </h2>
            {badge && (
              <span className="font-data rounded-md bg-[var(--cinema-accent-soft)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--cinema-accent)]">
                {badge}
              </span>
            )}
          </div>
          {subtitle && <p className="mt-1 text-sm text-[var(--cinema-muted)]">{subtitle}</p>}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {onPlayRowTrailers && movies.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onPlayRowTrailers(
                  title,
                  movies.map((m) => ({ ...m, media_type: m.media_type ?? defaultMediaType })),
                )
              }
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3 text-xs font-semibold text-[var(--cinema-ink)] transition-colors hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-accent)]"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span className="hidden sm:inline">Trailers</span>
            </button>
          )}
          {layout === 'row' && (
            <div className="hidden sm:flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => scrollRow('left')}
                aria-label={`Scroll ${title} left`}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] transition-colors hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => scrollRow('right')}
                aria-label={`Scroll ${title} right`}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] transition-colors hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          )}
        </div>
      </div>

      <div
        ref={layout === 'row' ? scrollerRef : undefined}
        className={
          layout === 'row'
            ? `no-scrollbar flex overflow-x-auto pb-2 snap-x snap-mandatory ${
                density === 'compact' ? 'gap-3.5' : 'gap-5'
              }`
            : density === 'compact'
            ? 'grid grid-cols-3 gap-x-3.5 gap-y-6 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6'
            : 'grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5'
        }
      >
        {movies.map((movie) => {
          const mediaType: MediaType = movie.media_type ?? defaultMediaType;
          const saved = isSaved(movie.id, mediaType);
          const compared = isCompared ? isCompared(movie.id, mediaType) : false;
          const meta = getCardMeta ? getCardMeta(movie.id, mediaType) : null;
          const posterUrl = tmdbImageUrl(movie.poster_path, 'w342');
          const year = formatYear(movie.release_date);
          const rating = movie.vote_average > 0 ? movie.vote_average.toFixed(1) : '';

          return (
            <article
              key={`${mediaType}-${movie.id}`}
              data-poster-card="true"
              data-media-id={movie.id}
              data-media-type={mediaType}
              data-media-title={movie.title}
              className={`group relative flex flex-col rounded-xl transition-shadow focus-within:ring-2 focus-within:ring-[var(--cinema-accent)] ${
                layout === 'row'
                  ? density === 'compact'
                    ? 'w-[140px] shrink-0 snap-start sm:w-[158px] lg:w-[168px]'
                    : 'w-[172px] shrink-0 snap-start sm:w-[196px] lg:w-[210px]'
                  : 'w-full'
              }`}
            >
              <div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] transition-colors duration-200 group-hover:border-[var(--cinema-accent)]/60">
                <button
                  type="button"
                  onClick={() => onSelectMovie(movie.id, mediaType)}
                  className="block h-full w-full cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--cinema-accent)]"
                  aria-label={`View details for ${movie.title}`}
                >
                  <SafeImage
                    src={posterUrl}
                    alt={`${movie.title} poster`}
                    label={movie.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </button>

                {meta && ((showWatchedBadge && meta.watched) || (showEpisodeBadge && !meta.watched && meta.episodesWatched > 0)) && (
                  <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-col items-start gap-1">
                    {showWatchedBadge && meta.watched && (
                      <span
                        title="Watched"
                        className="font-data inline-flex items-center gap-1 rounded-md border border-emerald-400/50 bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400 backdrop-blur-md"
                      >
                        <Check className="h-3 w-3" strokeWidth={2.5} />
                        <span>Watched</span>
                      </span>
                    )}
                    {showEpisodeBadge && !meta.watched && meta.episodesWatched > 0 && (
                      <span className="font-data inline-flex items-center rounded-md border border-sky-400/50 bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-sky-300 backdrop-blur-md">
                        {meta.episodesWatched} ep{meta.episodesWatched === 1 ? '' : 's'}
                      </span>
                    )}
                  </div>
                )}

                {showRatingBadge && meta?.personalRating !== null && meta?.personalRating !== undefined && (
                  <div className="pointer-events-none absolute bottom-2.5 left-2.5">
                    <span className="font-data inline-flex items-center gap-1 rounded-md border border-[#A3E635]/60 bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-[#A3E635] backdrop-blur-md">
                      <Star className="h-2.5 w-2.5 fill-current" />
                      <span>{formatPersonalRating(meta.personalRating, ratingScale)}</span>
                    </span>
                  </div>
                )}

                <div className="absolute right-2.5 top-2.5 flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToggleWatchlist({ ...movie, media_type: mediaType })}
                    aria-label={saved ? `Remove ${movie.title} from watchlist` : `Save ${movie.title} to watchlist`}
                    title={saved ? 'In Watchlist' : 'Add to Watchlist'}
                    className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border backdrop-blur-md transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] ${
                      saved
                        ? 'border-[#A3E635]/80 bg-black/80 text-[#A3E635] opacity-100'
                        : 'border-white/25 bg-black/65 text-white opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 hover:border-[#A3E635] hover:text-[#A3E635]'
                    }`}
                  >
                    {saved ? <Check className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                  </button>

                  {onToggleCompare && (
                    <button
                      type="button"
                      onClick={() => onToggleCompare({ ...movie, media_type: mediaType })}
                      aria-label={compared ? `Remove ${movie.title} from comparison` : `Compare ${movie.title}`}
                      title="Compare"
                      className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border backdrop-blur-md transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] ${
                        compared
                          ? 'border-[#A3E635]/80 bg-black/80 text-[#A3E635] opacity-100'
                          : 'border-white/25 bg-black/65 text-white opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 hover:border-[#A3E635] hover:text-[#A3E635]'
                      }`}
                    >
                      <Columns2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {(onToggleWatched || onQuickLogDiary || onAddToWheel) && (
                  <div className="absolute inset-x-2 bottom-2 flex items-center justify-end gap-1.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
                    {onToggleWatched && (
                      <button
                        type="button"
                        onClick={() => onToggleWatched({ ...movie, media_type: mediaType })}
                        aria-label={meta?.watched ? `Mark ${movie.title} unwatched` : `Mark ${movie.title} watched`}
                        title={meta?.watched ? 'Mark unwatched' : 'Mark watched'}
                        className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border backdrop-blur-md transition-colors ${
                          meta?.watched
                            ? 'border-emerald-400/70 bg-black/80 text-emerald-400'
                            : 'border-white/25 bg-black/70 text-white hover:border-emerald-400 hover:text-emerald-300'
                        }`}
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {onQuickLogDiary && (
                      <button
                        type="button"
                        onClick={() => onQuickLogDiary({ ...movie, media_type: mediaType })}
                        aria-label={`Log ${movie.title} to viewing diary today`}
                        title="Quick log to Diary (today)"
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/25 bg-black/70 text-white backdrop-blur-md transition-colors hover:border-[#A3E635] hover:text-[#A3E635]"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {onRateMovie && (
                      <button
                        type="button"
                        onClick={() => {
                          const k = `${mediaType}:${movie.id}`;
                          setRatingCardKey((prev) => (prev === k ? null : k));
                        }}
                        aria-label={`Rate ${movie.title}`}
                        title="Quick rate"
                        className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border backdrop-blur-md transition-colors ${
                          meta?.personalRating
                            ? 'border-amber-400/70 bg-black/80 text-amber-300'
                            : 'border-white/25 bg-black/70 text-white hover:border-amber-400 hover:text-amber-300'
                        }`}
                      >
                        <Star className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {onAddToWheel && (
                      <button
                        type="button"
                        onClick={() => onAddToWheel({ ...movie, media_type: mediaType })}
                        aria-label={`Add ${movie.title} to decision wheel`}
                        title="Add to Decision Wheel"
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/25 bg-black/70 text-white backdrop-blur-md transition-colors hover:border-[#A3E635] hover:text-[#A3E635]"
                      >
                        <Compass className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}

                {onRateMovie && ratingCardKey === `${mediaType}:${movie.id}` && (
                  <div className="absolute inset-x-1.5 bottom-11 z-20 rounded-xl border border-white/20 bg-black/92 p-2 shadow-xl backdrop-blur-md">
                    <div className="mb-1 flex items-center justify-between px-0.5">
                      <span className="font-data text-[9px] font-bold uppercase tracking-wider text-white/75">
                        Rate ({ratingScale === '5' ? '5★' : ratingScale === '100' ? '100pt' : '10pt'})
                      </span>
                      {meta?.personalRating && (
                        <button
                          type="button"
                          onClick={() => {
                            onRateMovie({ ...movie, media_type: mediaType }, null);
                            setRatingCardKey(null);
                          }}
                          className="cursor-pointer text-[9px] font-semibold text-red-400 hover:text-red-300"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-5 gap-1">
                      {[2, 4, 6, 8, 10].map((val) => {
                        const active = meta?.personalRating === val;
                        const label = ratingScale === '5' ? `${val / 2}★` : ratingScale === '100' ? `${val * 10}` : `${val}`;
                        return (
                          <button
                            key={val}
                            type="button"
                            onClick={() => {
                              onRateMovie({ ...movie, media_type: mediaType }, val);
                              setRatingCardKey(null);
                            }}
                            className={`font-data h-6 cursor-pointer rounded text-[10px] font-bold transition-colors ${
                              active
                                ? 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                                : 'bg-white/10 text-white hover:bg-[var(--cinema-accent)] hover:text-black'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => onSelectMovie(movie.id, mediaType)}
                className="mt-3 block cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cinema-accent)] rounded-sm"
              >
                <h3 className="truncate text-[15px] font-semibold text-[var(--cinema-ink)] transition-colors group-hover:text-[var(--cinema-accent)]">
                  {movie.title}
                </h3>
                <p className="font-data mt-1 flex items-center gap-2 text-xs text-[var(--cinema-muted)]">
                  {year && <span>{year}</span>}
                  {year && rating && <span aria-hidden="true" className="opacity-50">·</span>}
                  {rating && <span className="text-[var(--cinema-ink)]/85">{rating}</span>}
                </p>
              </button>
            </article>
          );
        })}
      </div>

      {hasMore && onLoadMore && (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            disabled={loadingMore}
            onClick={onLoadMore}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-6 text-sm font-medium text-[var(--cinema-ink)] transition-colors hover:border-[var(--cinema-accent)] disabled:opacity-60"
          >
            {loadingMore && <Loader2 className="h-4 w-4 animate-spin text-[var(--cinema-accent)]" />}
            <span>{loadingMore ? 'Loading more...' : 'Load More'}</span>
          </button>
        </div>
      )}
    </section>
  );
}
