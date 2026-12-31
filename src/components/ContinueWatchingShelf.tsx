import { PlayCircle } from 'lucide-react';
import type { MediaType, WatchlistEntry } from '../types/movie';
import { formatYear, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

interface ContinueWatchingShelfProps {
  items: WatchlistEntry[];
  mediaFilter: MediaType;
  getShowWatchedCount: (tvId: number) => number;
  onSelectMedia: (id: number, type: MediaType) => void;
}

export function ContinueWatchingShelf({
  items,
  mediaFilter,
  getShowWatchedCount,
  onSelectMedia,
}: ContinueWatchingShelfProps) {
  const candidates = items
    .filter((entry) => {
      if (entry.watched) return false;
      if (mediaFilter === 'tv') return entry.media_type === 'tv';
      return entry.media_type === 'movie' || getShowWatchedCount(entry.id) > 0;
    })
    .sort((a, b) => {
      const aProgress = a.media_type === 'tv' ? getShowWatchedCount(a.id) : 0;
      const bProgress = b.media_type === 'tv' ? getShowWatchedCount(b.id) : 0;
      if (aProgress !== bProgress) return bProgress - aProgress;
      return (b.addedAt || '').localeCompare(a.addedAt || '');
    })
    .slice(0, 8);

  if (candidates.length === 0) return null;

  return (
    <section aria-label="Continue watching" className="mx-auto w-full max-w-[1360px] px-5 sm:px-8">
      <div className="mb-4 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display flex items-center gap-2 text-xl font-semibold tracking-tight text-[var(--cinema-ink)] sm:text-2xl">
            <PlayCircle className="h-5 w-5 text-[var(--cinema-accent)]" />
            <span>Continue Watching</span>
          </h2>
          <p className="mt-1 text-xs text-[var(--cinema-muted)]">
            Jump right back into saved {mediaFilter === 'tv' ? 'series in progress' : 'titles and ongoing shows'}.
          </p>
        </div>
      </div>

      <div className="no-scrollbar flex gap-4 overflow-x-auto pb-2">
        {candidates.map((item) => {
          const type: MediaType = item.media_type === 'tv' ? 'tv' : 'movie';
          const watchedEps = type === 'tv' ? getShowWatchedCount(item.id) : 0;
          const totalEps = type === 'tv' ? item.totalEpisodes ?? 0 : 0;
          const pct = totalEps > 0 ? Math.min(100, Math.round((watchedEps / totalEps) * 100)) : 0;
          const img = tmdbImageUrl(item.backdrop_path || item.poster_path, 'w500');

          return (
            <button
              key={`${type}-${item.id}`}
              type="button"
              onClick={() => onSelectMedia(item.id, type)}
              className="group flex w-[260px] shrink-0 cursor-pointer flex-col overflow-hidden rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-left transition-colors hover:border-[var(--cinema-accent)]/70"
            >
              <div className="relative aspect-video w-full overflow-hidden bg-[var(--cinema-surface-subtle)]">
                <SafeImage
                  src={img}
                  alt={item.title}
                  label={item.title}
                  variant="backdrop"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent"
                />
                {type === 'tv' && watchedEps > 0 && totalEps > 0 && (
                  <div className="absolute inset-x-0 bottom-0 h-1.5 bg-black/70">
                    <div
                      className="h-full bg-[#A3E635] transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                )}
              </div>
              <div className="px-3.5 py-3">
                <p className="truncate text-sm font-semibold text-[var(--cinema-ink)] group-hover:text-[var(--cinema-accent)]">
                  {item.title}
                </p>
                <p className="font-data mt-0.5 text-xs text-[var(--cinema-muted)]">
                  {type === 'tv'
                    ? watchedEps > 0
                      ? `${watchedEps}${totalEps > 0 ? `/${totalEps}` : ''} eps watched`
                      : `TV · ${formatYear(item.release_date) || 'Saved'}`
                    : `Movie · ${formatYear(item.release_date) || 'Saved'}`}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
