import { useMemo, useState } from 'react';
import { Check, Clock, Star } from 'lucide-react';
import { formatYear, tmdbImageUrl } from '../lib/format';
import type { MediaType, MovieSummary } from '../types/movie';
import { SafeImage } from './SafeImage';

interface TimelineViewProps {
  catalog: MovieSummary[];
  watchedKeys: Set<string>;
  onOpenDetails: (id: number, type: MediaType) => void;
}

interface DecadeGroup {
  label: string;
  startYear: number;
  items: MovieSummary[];
  avgRating: number;
}

function getDecadeInfo(dateStr: string): { label: string; startYear: number } {
  const y = Number((dateStr || '').slice(0, 4));
  if (!Number.isFinite(y) || y < 1900) return { label: 'Undated', startYear: 0 };
  if (y < 1990) return { label: '1980s & Earlier', startYear: 1980 };
  const start = Math.floor(y / 10) * 10;
  return { label: `${start}s`, startYear: start };
}

export function TimelineView({ catalog, watchedKeys, onOpenDetails }: TimelineViewProps) {
  const [mediaFilter, setMediaFilter] = useState<'all' | 'movie' | 'tv'>('all');

  const groups = useMemo<DecadeGroup[]>(() => {
    const map = new Map<string, { startYear: number; items: MovieSummary[] }>();
    const seen = new Set<string>();
    for (const item of catalog) {
      const t: MediaType = item.media_type === 'tv' ? 'tv' : 'movie';
      if (mediaFilter !== 'all' && t !== mediaFilter) continue;
      const k = `${t}:${item.id}`;
      if (seen.has(k)) continue;
      seen.add(k);
      const { label, startYear } = getDecadeInfo(item.release_date);
      const existing = map.get(label) ?? { startYear, items: [] };
      existing.items.push({ ...item, media_type: t });
      map.set(label, existing);
    }

    return [...map.entries()]
      .map(([label, data]) => {
        const sorted = data.items.sort((a, b) => (b.release_date || '').localeCompare(a.release_date || ''));
        const rated = sorted.filter((i) => i.vote_average > 0);
        const avgRating = rated.length > 0
          ? rated.reduce((s, i) => s + i.vote_average, 0) / rated.length
          : 0;
        return { label, startYear: data.startYear, items: sorted, avgRating };
      })
      .sort((a, b) => b.startYear - a.startYear);
  }, [catalog, mediaFilter]);

  const jumpTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section className="mx-auto max-w-6xl space-y-8 px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--cinema-border)] pb-6">
        <div>
          <p className="font-data text-xs uppercase tracking-[0.2em] text-[var(--cinema-accent)]">
            Chronological Explorer
          </p>
          <h1 className="font-display mt-2 text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
            Cinema Timeline
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-[var(--cinema-muted)]">
            Travel decade-by-decade through movies and TV series, compare average era scores, and spot classics you have already checked off.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-1">
          {(['all', 'movie', 'tv'] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setMediaFilter(opt)}
              className={`h-8 cursor-pointer rounded-lg px-3 text-xs font-semibold ${
                mediaFilter === opt
                  ? 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                  : 'text-[var(--cinema-muted)]'
              }`}
            >
              {opt === 'all' ? 'All' : opt === 'movie' ? 'Movies' : 'TV'}
            </button>
          ))}
        </div>
      </div>

      {/* Decade jump rail */}
      {groups.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {groups.map((g) => (
            <button
              key={g.label}
              type="button"
              onClick={() => jumpTo(`decade-${g.startYear}`)}
              className="font-data inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3 text-xs font-semibold text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-accent)]"
            >
              <span>{g.label}</span>
              <span className="text-[var(--cinema-faint)]">{g.items.length}</span>
            </button>
          ))}
        </div>
      )}

      {/* Timeline spine */}
      <div className="relative space-y-10 pl-6 sm:pl-10">
        <div
          aria-hidden="true"
          className="absolute bottom-2 left-2.5 top-2 w-px bg-[var(--cinema-border)] sm:left-4"
        />

        {groups.map((group) => (
          <div key={group.label} id={`decade-${group.startYear}`} className="relative scroll-mt-24">
            <span
              aria-hidden="true"
              className="absolute -left-[19px] top-2 h-3.5 w-3.5 rounded-full border-2 border-[var(--cinema-bg)] bg-[var(--cinema-accent)] sm:-left-[30px]"
            />

            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h2 className="font-display text-2xl font-bold text-[var(--cinema-ink)]">
                  {group.label}
                </h2>
                <span className="font-data rounded-md bg-[var(--cinema-surface)] px-2 py-0.5 text-xs text-[var(--cinema-muted)]">
                  {group.items.length} {group.items.length === 1 ? 'title' : 'titles'}
                </span>
              </div>

              {group.avgRating > 0 && (
                <div className="flex items-center gap-2 text-xs text-[var(--cinema-muted)]">
                  <Star className="h-3.5 w-3.5 fill-current text-[var(--cinema-accent)]" />
                  <span className="font-data font-semibold text-[var(--cinema-ink)]">
                    Avg {group.avgRating.toFixed(1)}
                  </span>
                  <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[var(--cinema-surface)]">
                    <div
                      className="h-full bg-[var(--cinema-accent)]"
                      style={{ width: `${Math.min(100, group.avgRating * 10)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="no-scrollbar flex gap-4 overflow-x-auto pb-2 snap-x">
              {group.items.map((item) => {
                const t: MediaType = item.media_type === 'tv' ? 'tv' : 'movie';
                const isWatched = watchedKeys.has(`${t}:${item.id}`);
                return (
                  <button
                    key={`${t}:${item.id}`}
                    type="button"
                    onClick={() => onOpenDetails(item.id, t)}
                    className="group w-[138px] shrink-0 snap-start cursor-pointer text-left sm:w-[156px]"
                  >
                    <div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] group-hover:border-[var(--cinema-accent)]">
                      <SafeImage
                        src={tmdbImageUrl(item.poster_path, 'w342')}
                        alt={item.title}
                        label={item.title}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      {isWatched && (
                        <span className="absolute left-2 top-2 inline-flex h-6 w-6 items-center justify-center rounded-md bg-emerald-500/90 text-black">
                          <Check className="h-3.5 w-3.5" strokeWidth={3} />
                        </span>
                      )}
                      {item.vote_average > 0 && (
                        <span className="font-data absolute bottom-2 right-2 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {item.vote_average.toFixed(1)}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 truncate text-xs font-semibold text-[var(--cinema-ink)] group-hover:text-[var(--cinema-accent)]">
                      {item.title}
                    </p>
                    <p className="font-data text-[10px] text-[var(--cinema-faint)]">
                      {formatYear(item.release_date) || '—'} · {t === 'tv' ? 'TV' : 'Film'}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {groups.length === 0 && (
          <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-6 py-14 text-center">
            <Clock className="mx-auto h-7 w-7 text-[var(--cinema-faint)]" />
            <p className="mt-2 text-sm text-[var(--cinema-muted)]">No titles available for this timeline filter.</p>
          </div>
        )}
      </div>
    </section>
  );
}
