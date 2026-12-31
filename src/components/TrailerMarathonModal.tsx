import { useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Info,
  Loader2,
  Play,
  Shuffle,
  X,
} from 'lucide-react';
import type { MediaType, MovieDetail, MovieSummary } from '../types/movie';
import { formatYear, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

interface TrailerMarathonModalProps {
  isOpen: boolean;
  title: string;
  items: MovieSummary[];
  isSaved: (id: number, type: MediaType) => boolean;
  onToggleWatchlist: (movie: MovieSummary) => void;
  onOpenDetails: (id: number, type: MediaType) => void;
  onClose: () => void;
}

export function TrailerMarathonModal({
  isOpen,
  title,
  items,
  isSaved,
  onToggleWatchlist,
  onOpenDetails,
  onClose,
}: TrailerMarathonModalProps) {
  const [queue, setQueue] = useState<MovieSummary[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [videoKey, setVideoKey] = useState<string | null>(null);
  const [videoName, setVideoName] = useState('');
  const [loadingTrailer, setLoadingTrailer] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setQueue(items);
    setCurrentIdx(0);
  }, [isOpen, items]);

  const current = queue[currentIdx] ?? null;
  const mediaType: MediaType = current?.media_type === 'tv' ? 'tv' : 'movie';

  useEffect(() => {
    if (!isOpen || !current) return;
    const controller = new AbortController();
    setLoadingTrailer(true);
    setVideoKey(null);
    setVideoName('');

    const ep = mediaType === 'tv' ? `/api/tv/${current.id}` : `/api/movies/${current.id}`;
    fetch(ep, { signal: controller.signal })
      .then((res) =>
        res.ok
          ? (res.json() as Promise<{ movie?: MovieDetail }>)
          : Promise.resolve<{ movie?: MovieDetail }>({})
      )
      .then((data) => {
        const picked = data.movie?.trailer ?? data.movie?.videos?.[0] ?? null;
        if (picked && /^[A-Za-z0-9_-]{6,20}$/.test(picked.key)) {
          setVideoKey(picked.key);
          setVideoName(picked.name || 'Official Trailer');
        }
      })
      .catch(() => {
        // Ignore abort / network errors
      })
      .finally(() => setLoadingTrailer(false));

    return () => controller.abort();
  }, [isOpen, current?.id, mediaType]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' && queue.length > 1) {
        setCurrentIdx((prev) => (prev + 1) % queue.length);
      } else if (e.key === 'ArrowLeft' && queue.length > 1) {
        setCurrentIdx((prev) => (prev - 1 + queue.length) % queue.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose, queue.length]);

  if (!isOpen || !current) return null;

  const saved = isSaved(current.id, mediaType);

  const shuffleQueue = () => {
    setQueue((prev) => {
      const copy = [...prev];
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    });
    setCurrentIdx(0);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${title} trailer marathon`}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
    >
      <button
        type="button"
        aria-label="Close trailer marathon"
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-black/85 backdrop-blur-sm"
      />

      <div className="relative z-10 flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] shadow-2xl animate-cinema-in">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--cinema-border)] px-5 py-3.5">
          <div className="min-w-0">
            <p className="font-data text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--cinema-accent)]">
              Trailer Marathon · {currentIdx + 1} / {queue.length}
            </p>
            <h2 className="font-display truncate text-base font-bold text-[var(--cinema-ink)] sm:text-lg">
              {title}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={shuffleQueue}
              title="Shuffle queue"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]"
            >
              <Shuffle className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close marathon"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="grid flex-1 overflow-y-auto lg:grid-cols-[1.65fr_1fr]">
          <div className="flex flex-col">
            <div className="relative aspect-video w-full bg-black">
              {loadingTrailer ? (
                <div className="flex h-full flex-col items-center justify-center gap-2 text-zinc-400">
                  <Loader2 className="h-7 w-7 animate-spin text-[#A3E635]" />
                  <span className="text-xs">Loading trailer...</span>
                </div>
              ) : videoKey ? (
                <iframe
                  key={videoKey}
                  src={`https://www.youtube-nocookie.com/embed/${videoKey}?autoplay=1&rel=0`}
                  title={`${current.title} - ${videoName}`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              ) : (
                <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden p-6 text-center">
                  <SafeImage
                    src={tmdbImageUrl(current.backdrop_path || current.poster_path, 'w780')}
                    alt={current.title}
                    variant="backdrop"
                    className="absolute inset-0 h-full w-full object-cover opacity-25"
                  />
                  <div className="relative z-10 space-y-2">
                    <p className="font-display text-lg font-bold text-white">{current.title}</p>
                    <p className="text-xs text-zinc-300">
                      No embedded YouTube trailer available for this title in the current catalog.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--cinema-border)] px-5 py-4">
              <div className="min-w-0 flex-1">
                <h3 className="font-display truncate text-lg font-bold text-[var(--cinema-ink)]">
                  {current.title}
                </h3>
                <p className="font-data text-xs text-[var(--cinema-muted)]">
                  {mediaType === 'tv' ? 'TV Series' : 'Movie'}
                  {formatYear(current.release_date) ? ` · ${formatYear(current.release_date)}` : ''}
                  {videoName ? ` · ${videoName}` : ''}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleWatchlist(current)}
                  className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold ${
                    saved
                      ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                      : 'border-[var(--cinema-border)] text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]'
                  }`}
                >
                  {saved ? <Check className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                  <span>{saved ? 'Saved' : 'Save'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenDetails(current.id, mediaType);
                  }}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] px-3 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
                >
                  <Info className="h-3.5 w-3.5" />
                  <span>Details</span>
                </button>
                <button
                  type="button"
                  aria-label="Previous trailer"
                  onClick={() => setCurrentIdx((prev) => (prev - 1 + queue.length) % queue.length)}
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next trailer"
                  onClick={() => setCurrentIdx((prev) => (prev + 1) % queue.length)}
                  className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg bg-[var(--cinema-accent)] px-3 text-xs font-semibold text-[var(--cinema-accent-ink)]"
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Up Next Queue */}
          <aside className="max-h-[340px] overflow-y-auto border-t border-[var(--cinema-border)] p-3 lg:max-h-[560px] lg:border-l lg:border-t-0">
            <p className="px-2 pb-2 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--cinema-faint)]">
              Up Next ({queue.length})
            </p>
            <ul className="space-y-1.5">
              {queue.map((item, idx) => {
                const t: MediaType = item.media_type === 'tv' ? 'tv' : 'movie';
                const active = idx === currentIdx;
                return (
                  <li key={`${t}-${item.id}-${idx}`}>
                    <button
                      type="button"
                      onClick={() => setCurrentIdx(idx)}
                      className={`flex w-full cursor-pointer items-center gap-3 rounded-xl p-2 text-left transition-colors ${
                        active
                          ? 'bg-[var(--cinema-accent-soft)] ring-1 ring-[var(--cinema-accent)]/60'
                          : 'hover:bg-[var(--cinema-surface-hover)]'
                      }`}
                    >
                      <div className="h-14 w-10 shrink-0 overflow-hidden rounded-md bg-[var(--cinema-surface-subtle)]">
                        <SafeImage
                          src={tmdbImageUrl(item.poster_path, 'w185')}
                          alt={item.title}
                          label=""
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className={`truncate text-xs font-semibold ${active ? 'text-[var(--cinema-accent)]' : 'text-[var(--cinema-ink)]'}`}>
                          {item.title}
                        </p>
                        <p className="font-data text-[10px] text-[var(--cinema-muted)]">
                          {t === 'tv' ? 'TV' : 'Movie'}
                          {formatYear(item.release_date) ? ` · ${formatYear(item.release_date)}` : ''}
                        </p>
                      </div>
                      {active && <Play className="h-3.5 w-3.5 shrink-0 fill-current text-[var(--cinema-accent)]" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>
        </div>
      </div>
    </div>
  );
}
