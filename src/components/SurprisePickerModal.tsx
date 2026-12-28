import { useEffect, useState } from 'react';
import { Info, Shuffle, X } from 'lucide-react';
import type { MediaType, MovieSummary } from '../types/movie';
import { formatYear, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

interface SurprisePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  poolCatalog: MovieSummary[];
  poolWatchlist: MovieSummary[];
  onOpenDetails: (id: number, type: MediaType) => void;
}

export function SurprisePickerModal({
  isOpen,
  onClose,
  poolCatalog,
  poolWatchlist,
  onOpenDetails,
}: SurprisePickerModalProps) {
  const [source, setSource] = useState<'catalog' | 'watchlist'>('catalog');
  const [picked, setPicked] = useState<MovieSummary | null>(null);

  const pickRandom = (mode: 'catalog' | 'watchlist', excludeId?: number) => {
    const pool = mode === 'watchlist' && poolWatchlist.length > 0 ? poolWatchlist : poolCatalog;
    if (pool.length === 0) {
      setPicked(null);
      return;
    }
    const candidates = pool.length > 1 ? pool.filter((item) => item.id !== excludeId) : pool;
    const choice = candidates[Math.floor(Math.random() * candidates.length)];
    setPicked(choice);
  };

  useEffect(() => {
    if (!isOpen) return;
    pickRandom(source);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, source]);

  if (!isOpen) return null;

  const poster = tmdbImageUrl(picked?.poster_path, 'w342');
  const mediaType: MediaType = picked?.media_type === 'tv' ? 'tv' : 'movie';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Surprise me picker"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <button
        type="button"
        aria-label="Close picker"
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-black/75 backdrop-blur-sm"
      />

      <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-6 shadow-2xl animate-cinema-in">
        <div className="flex items-center justify-between gap-4 border-b border-[var(--cinema-border)] pb-4">
          <h2 className="font-display flex items-center gap-2 text-xl font-bold text-[var(--cinema-ink)]">
            <Shuffle className="h-5 w-5 text-[var(--cinema-accent)]" />
            <span>Tonight&apos;s Pick</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[var(--cinema-muted)] hover:bg-[var(--cinema-surface-hover)] hover:text-[var(--cinema-ink)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => setSource('catalog')}
            className={`h-9 flex-1 cursor-pointer rounded-lg border text-xs font-medium transition-colors ${
              source === 'catalog'
                ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                : 'border-[var(--cinema-border)] text-[var(--cinema-muted)]'
            }`}
          >
            From Catalog ({poolCatalog.length})
          </button>
          <button
            type="button"
            disabled={poolWatchlist.length === 0}
            onClick={() => setSource('watchlist')}
            className={`h-9 flex-1 cursor-pointer rounded-lg border text-xs font-medium transition-colors disabled:opacity-40 ${
              source === 'watchlist'
                ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                : 'border-[var(--cinema-border)] text-[var(--cinema-muted)]'
            }`}
          >
            From Watchlist ({poolWatchlist.length})
          </button>
        </div>

        {picked && (
          <div className="mt-6 flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
            <div className="w-[140px] shrink-0 overflow-hidden rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface-subtle)]">
              <div className="aspect-[2/3]">
                <SafeImage src={poster} alt={picked.title} label={picked.title} className="h-full w-full object-cover" />
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium uppercase tracking-[0.08em] text-[var(--cinema-accent)]">
                {mediaType === 'tv' ? 'TV Series' : 'Movie'}
              </p>
              <h3 className="font-display mt-1 text-2xl font-bold text-[var(--cinema-ink)]">
                {picked.title}
              </h3>
              <p className="font-data mt-1 text-xs text-[var(--cinema-muted)]">
                {formatYear(picked.release_date) || '—'}
                {picked.vote_average > 0 ? ` · ${picked.vote_average.toFixed(1)} / 10` : ''}
              </p>
              <p className="mt-3 line-clamp-4 text-sm leading-relaxed text-[var(--cinema-muted)]">
                {picked.overview}
              </p>
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-wrap justify-end gap-2.5 border-t border-[var(--cinema-border)] pt-4">
          <button
            type="button"
            onClick={() => pickRandom(source, picked?.id)}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[var(--cinema-border)] px-4 text-sm font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
          >
            <Shuffle className="h-4 w-4" />
            <span>Pick Another</span>
          </button>
          {picked && (
            <button
              type="button"
              onClick={() => {
                onOpenDetails(picked.id, mediaType);
                onClose();
              }}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-[var(--cinema-accent)] px-5 text-sm font-semibold text-[var(--cinema-accent-ink)] hover:bg-[var(--cinema-accent-bright)]"
            >
              <Info className="h-4 w-4" />
              <span>View Details</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
