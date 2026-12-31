import { useEffect, useRef, useState } from 'react';
import { Bookmark, Check, ChevronLeft, ChevronRight, Info, Pause, Play, Shuffle, Volume2, VolumeX } from 'lucide-react';
import type { MediaType, MovieDetail, MovieSummary } from '../types/movie';
import { formatRating, formatRuntime, formatYear, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

interface HeroCarouselProps {
  slides: MovieSummary[];
  featuredDetail: MovieDetail | null;
  isSaved: (id: number, type: MediaType) => boolean;
  onToggleWatchlist: (movie: MovieSummary) => void;
  onOpenDetails: (id: number, type: MediaType, autoPlayTrailer?: boolean) => void;
  onSurpriseMe: () => void;
  autoPlayPreview?: boolean;
  onToggleAutoPlayPreview?: () => void;
  spoilerFree?: boolean;
}

export function HeroCarousel({
  slides,
  featuredDetail,
  isSaved,
  onToggleWatchlist,
  onOpenDetails,
  onSurpriseMe,
  autoPlayPreview = false,
  onToggleAutoPlayPreview,
  spoilerFree = false,
}: HeroCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [revealedPlotIds, setRevealedPlotIds] = useState<Record<number, boolean>>({});
  const [hoverPaused, setHoverPaused] = useState(false);
  const [manualPause, setManualPause] = useState(false);
  const touchStartXRef = useRef<number | null>(null);

  const count = slides.length;
  const safeIndex = count > 0 ? activeIndex % count : 0;
  const current = slides[safeIndex];
  const paused = hoverPaused || manualPause;

  useEffect(() => {
    if (count <= 1 || paused) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [count, paused]);

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    if (count <= 1 || touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX;
    if (typeof endX !== 'number') return;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(delta) >= 45) {
      setActiveIndex((prev) => (delta < 0 ? (prev + 1) % count : (prev - 1 + count) % count));
    }
  };

  if (!current) return null;

  const mediaType: MediaType = current.media_type === 'tv' ? 'tv' : 'movie';
  const detail =
    featuredDetail && featuredDetail.id === current.id && featuredDetail.media_type === mediaType
      ? featuredDetail
      : null;
  const backdropUrl = tmdbImageUrl(current.backdrop_path, 'w1280');
  const year = formatYear(current.release_date);
  const genreNames = detail ? detail.genres.slice(0, 3).map((g) => g.name).join(', ') : '';
  const metaParts = [
    mediaType === 'tv' ? 'TV Series' : 'Film',
    year,
    genreNames,
    detail && detail.runtime > 0 ? formatRuntime(detail.runtime) : '',
    current.vote_average > 0 ? formatRating(current.vote_average) : '',
  ].filter(Boolean);
  const saved = isSaved(current.id, mediaType);

  return (
    <section
      aria-label="Featured spotlight carousel"
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => setHoverPaused(false)}
      onFocus={() => setHoverPaused(true)}
      onBlur={() => setHoverPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative min-h-[520px] w-full overflow-hidden border-b border-[var(--cinema-border)] bg-[#0A0A0B] sm:min-h-[580px]"
    >
      <div className="absolute inset-0 bg-[#101014]">
        <SafeImage
          key={`${mediaType}-${current.id}`}
          src={backdropUrl}
          alt={current.title}
          variant="backdrop"
          loading="eager"
          className="h-full w-full object-cover object-center"
        />
        {autoPlayPreview &&
          detail?.trailer?.key &&
          /^[A-Za-z0-9_-]{6,20}$/.test(detail.trailer.key) && (
            <iframe
              key={`preview-${detail.trailer.key}`}
              title={`${current.title} trailer preview`}
              src={`https://www.youtube-nocookie.com/embed/${detail.trailer.key}?autoplay=1&mute=1&controls=0&loop=1&playlist=${detail.trailer.key}&modestbranding=1&rel=0`}
              allow="autoplay; encrypted-media"
              tabIndex={-1}
              className="pointer-events-none absolute inset-0 h-full w-full scale-[1.22] opacity-80"
            />
          )}
      </div>

      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#0A0A0B]/95 via-[#0A0A0B]/75 to-[#0A0A0B]/20"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#0A0A0B] via-[#0A0A0B]/30 to-[#0A0A0B]/25"
      />

      <div className="relative mx-auto flex min-h-[520px] max-w-[1360px] flex-col justify-end px-5 pb-14 pt-20 sm:min-h-[580px] sm:px-8 sm:pb-16">
        <div key={`${mediaType}-${current.id}`} className="max-w-2xl animate-cinema-in">
          <p className="mb-3 text-xs font-medium tracking-[0.14em] text-[#A3E635] uppercase">
            Trending Spotlight
          </p>

          <h1
            className="font-display text-4xl font-bold leading-[1.08] tracking-tight text-[#F4F4F5] sm:text-5xl lg:text-[58px]"
            style={{ textWrap: 'balance' }}
          >
            {current.title}
          </h1>

          {metaParts.length > 0 && (
            <p className="font-data mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#D4D4D8] sm:text-[13px]">
              {metaParts.map((part, idx) => (
                <span key={`${part}-${idx}`} className="inline-flex items-center gap-2.5">
                  {idx > 0 && <span aria-hidden="true" className="text-[#71717A]">·</span>}
                  <span>{part}</span>
                </span>
              ))}
            </p>
          )}

          {detail?.tagline && (
            <p className="mt-4 text-base font-medium text-[#E4E4E7]">{detail.tagline}</p>
          )}

          {spoilerFree && !revealedPlotIds[current.id] ? (
            <button
              type="button"
              onClick={() => setRevealedPlotIds((p) => ({ ...p, [current.id]: true }))}
              className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/25 bg-black/50 px-3.5 py-2 text-xs font-medium text-[#E4E4E7] backdrop-blur-sm hover:border-[#A3E635]"
            >
              <span>Spoiler-Free Mode — click to reveal synopsis</span>
            </button>
          ) : (
            <p className="mt-3 line-clamp-3 max-w-[62ch] text-[15px] leading-relaxed text-[#D4D4D8]/85 sm:text-base">
              {current.overview}
            </p>
          )}

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenDetails(current.id, mediaType, true)}
              className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg bg-[#A3E635] px-5 text-sm font-semibold text-[#0A0A0B] transition-colors hover:bg-[#BEF264] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635]"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Watch Trailer</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenDetails(current.id, mediaType, false)}
              className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-white/25 bg-black/50 px-5 text-sm font-medium text-[#F4F4F5] backdrop-blur-sm transition-colors hover:border-white/50 hover:bg-black/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635]"
            >
              <Info className="h-4 w-4" />
              <span>Full Details</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleWatchlist(current)}
              className={`inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border px-4 text-sm font-medium backdrop-blur-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] ${
                saved
                  ? 'border-[#A3E635]/70 bg-[#A3E635]/15 text-[#BEF264]'
                  : 'border-white/25 bg-black/50 text-[#F4F4F5] hover:border-white/50'
              }`}
            >
              {saved ? <Check className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
              <span>{saved ? 'In Watchlist' : 'Watchlist'}</span>
            </button>

            <button
              type="button"
              onClick={onSurpriseMe}
              className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-white/20 bg-black/40 px-4 text-sm font-medium text-[#E4E4E7] backdrop-blur-sm transition-colors hover:border-[#A3E635] hover:text-[#BEF264] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635]"
            >
              <Shuffle className="h-4 w-4" />
              <span>Surprise Me</span>
            </button>
          </div>
        </div>

        {count > 1 && (
          <div className="mt-10 flex items-center justify-between gap-4 sm:absolute sm:bottom-8 sm:right-8 sm:mt-0">
            <div className="flex items-center gap-2" role="tablist" aria-label="Spotlight slides">
              {slides.map((slide, idx) => (
                <button
                  key={`${slide.media_type ?? 'movie'}-${slide.id}`}
                  type="button"
                  role="tab"
                  aria-selected={idx === safeIndex}
                  aria-label={`Show slide ${idx + 1}: ${slide.title}`}
                  onClick={() => setActiveIndex(idx)}
                  className={`h-1.5 cursor-pointer rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] ${
                    idx === safeIndex ? 'w-8 bg-[#A3E635]' : 'w-3 bg-white/40 hover:bg-white/70'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              {onToggleAutoPlayPreview && (
                <button
                  type="button"
                  onClick={onToggleAutoPlayPreview}
                  aria-label={autoPlayPreview ? 'Turn off hero trailer preview' : 'Turn on hero trailer preview'}
                  aria-pressed={autoPlayPreview}
                  title={autoPlayPreview ? 'Disable muted trailer preview' : 'Enable muted trailer preview'}
                  className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border backdrop-blur-sm transition-colors ${
                    autoPlayPreview
                      ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent)]/20 text-[var(--cinema-accent)]'
                      : 'border-white/25 bg-black/55 text-[#F4F4F5] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-accent)]'
                  }`}
                >
                  {autoPlayPreview ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                </button>
              )}
              <button
                type="button"
                onClick={() => setManualPause((prev) => !prev)}
                aria-label={manualPause ? 'Resume auto-rotation' : 'Pause auto-rotation'}
                aria-pressed={manualPause}
                title={manualPause ? 'Resume slideshow' : 'Pause slideshow'}
                className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border backdrop-blur-sm transition-colors ${
                  manualPause
                    ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent)]/15 text-[var(--cinema-accent)]'
                    : 'border-white/25 bg-black/55 text-[#F4F4F5] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-accent)]'
                }`}
              >
                {manualPause ? <Play className="h-4 w-4 fill-current" /> : <Pause className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => setActiveIndex((prev) => (prev - 1 + count) % count)}
                aria-label="Previous featured title"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-white/25 bg-black/55 text-[#F4F4F5] backdrop-blur-sm transition-colors hover:border-[#A3E635] hover:text-[#A3E635]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveIndex((prev) => (prev + 1) % count)}
                aria-label="Next featured title"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-white/25 bg-black/55 text-[#F4F4F5] backdrop-blur-sm transition-colors hover:border-[#A3E635] hover:text-[#A3E635]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
