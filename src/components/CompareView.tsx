import { useEffect, useState } from 'react';
import { Columns2, Loader2, Plus, X } from 'lucide-react';
import type { MediaType, MovieDetail, MovieSummary } from '../types/movie';
import {
  formatCurrency,
  formatRating,
  formatReleaseDate,
  formatRoiMultiple,
  formatRuntime,
  tmdbImageUrl,
} from '../lib/format';
import { SafeImage } from './SafeImage';

interface CompareSlotRef {
  id: number;
  media_type: MediaType;
}

interface CompareViewProps {
  compareItems: [CompareSlotRef | null, CompareSlotRef | null];
  region: string;
  suggestions: MovieSummary[];
  onSetSlot: (index: 0 | 1, ref: CompareSlotRef | null) => void;
  onClear: () => void;
  onOpenDetails: (id: number, type: MediaType) => void;
}

export function CompareView({
  compareItems,
  region,
  suggestions,
  onSetSlot,
  onClear,
  onOpenDetails,
}: CompareViewProps) {
  const [details, setDetails] = useState<[MovieDetail | null, MovieDetail | null]>([null, null]);
  const [loading, setLoading] = useState<[boolean, boolean]>([false, false]);

  useEffect(() => {
    const controllers: Array<AbortController | null> = [null, null];

    ([0, 1] as const).forEach((slot) => {
      const ref = compareItems[slot];
      if (!ref) {
        setDetails((prev) => (slot === 0 ? [null, prev[1]] : [prev[0], null]));
        setLoading((prev) => (slot === 0 ? [false, prev[1]] : [prev[0], false]));
        return;
      }

      const controller = new AbortController();
      controllers[slot] = controller;
      setLoading((prev) => (slot === 0 ? [true, prev[1]] : [prev[0], true]));

      const endpoint = ref.media_type === 'tv' ? `/api/tv/${ref.id}` : `/api/movies/${ref.id}`;
      fetch(`${endpoint}?region=${encodeURIComponent(region)}`, { signal: controller.signal })
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Failed'))))
        .then((data: { movie: MovieDetail }) => {
          setDetails((prev) => (slot === 0 ? [data.movie, prev[1]] : [prev[0], data.movie]));
        })
        .catch(() => {
          // keep empty on error
        })
        .finally(() => {
          setLoading((prev) => (slot === 0 ? [false, prev[1]] : [prev[0], false]));
        });
    });

    return () => {
      controllers.forEach((c) => c?.abort());
    };
  }, [compareItems[0]?.id, compareItems[0]?.media_type, compareItems[1]?.id, compareItems[1]?.media_type, region]);

  const [left, right] = details;

  const renderSlotHeader = (slot: 0 | 1) => {
    const item = details[slot];
    const isLoading = loading[slot];
    if (isLoading) {
      return (
        <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-6">
          <Loader2 className="h-6 w-6 animate-spin text-[var(--cinema-accent)]" />
        </div>
      );
    }

    if (!item) {
      return (
        <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-6 text-center">
          <Plus className="h-7 w-7 text-[var(--cinema-faint)]" />
          <p className="mt-2 text-sm font-medium text-[var(--cinema-ink)]">
            Choose {slot === 0 ? 'first' : 'second'} title
          </p>
          <select
            aria-label={`Select title ${slot + 1} to compare`}
            value=""
            onChange={(e) => {
              const val = e.target.value;
              if (!val) return;
              const [type, id] = val.split(':');
              onSetSlot(slot, { id: Number(id), media_type: type === 'tv' ? 'tv' : 'movie' });
            }}
            className="mt-4 h-10 w-full max-w-xs cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-sm text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
          >
            <option value="">Select from catalog...</option>
            {suggestions.map((s) => {
              const type: MediaType = s.media_type === 'tv' ? 'tv' : 'movie';
              return (
                <option key={`${type}-${s.id}`} value={`${type}:${s.id}`}>
                  {s.title} ({type === 'tv' ? 'TV' : 'Movie'})
                </option>
              );
            })}
          </select>
        </div>
      );
    }

    const poster = tmdbImageUrl(item.poster_path, 'w342');
    return (
      <div className="relative flex flex-col gap-4 rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5 sm:flex-row">
        <button
          type="button"
          aria-label={`Remove ${item.title} from comparison`}
          onClick={() => onSetSlot(slot, null)}
          className="absolute right-3 top-3 flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:border-red-400 hover:text-red-400"
        >
          <X className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => onOpenDetails(item.id, item.media_type)}
          className="w-[104px] shrink-0 cursor-pointer overflow-hidden rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface-subtle)]"
        >
          <div className="aspect-[2/3]">
            <SafeImage src={poster} alt={item.title} label={item.title} className="h-full w-full object-cover" />
          </div>
        </button>

        <div className="min-w-0 flex-1 pr-8">
          <p className="text-xs font-medium uppercase tracking-[0.08em] text-[var(--cinema-accent)]">
            {item.media_type === 'tv' ? 'TV Series' : 'Movie'}
          </p>
          <button
            type="button"
            onClick={() => onOpenDetails(item.id, item.media_type)}
            className="font-display mt-1 cursor-pointer text-left text-2xl font-bold leading-tight text-[var(--cinema-ink)] hover:text-[var(--cinema-accent)]"
          >
            {item.title}
          </button>
          <p className="mt-2 line-clamp-3 text-sm text-[var(--cinema-muted)]">{item.overview}</p>
        </div>
      </div>
    );
  };

  const rows: Array<{ label: string; a: string; b: string; highlight?: 'a' | 'b' | null }> =
    left || right
      ? [
          {
            label: 'TMDb Rating',
            a: left ? formatRating(left.vote_average) : '—',
            b: right ? formatRating(right.vote_average) : '—',
            highlight:
              left && right && left.vote_average !== right.vote_average
                ? left.vote_average > right.vote_average
                  ? 'a'
                  : 'b'
                : null,
          },
          {
            label: 'Release Date',
            a: left ? formatReleaseDate(left.release_date) : '—',
            b: right ? formatReleaseDate(right.release_date) : '—',
          },
          {
            label: 'Runtime / Ep. Length',
            a: left ? formatRuntime(left.runtime) : '—',
            b: right ? formatRuntime(right.runtime) : '—',
          },
          {
            label: 'Seasons / Episodes',
            a:
              left?.media_type === 'tv'
                ? `${left.number_of_seasons ?? 0} seasons · ${left.number_of_episodes ?? 0} eps`
                : left
                ? 'Feature film'
                : '—',
            b:
              right?.media_type === 'tv'
                ? `${right.number_of_seasons ?? 0} seasons · ${right.number_of_episodes ?? 0} eps`
                : right
                ? 'Feature film'
                : '—',
          },
          {
            label: 'Budget',
            a: left?.budget ? formatCurrency(left.budget) : '—',
            b: right?.budget ? formatCurrency(right.budget) : '—',
          },
          {
            label: 'Box Office',
            a: left?.revenue ? formatCurrency(left.revenue) : '—',
            b: right?.revenue ? formatCurrency(right.revenue) : '—',
            highlight:
              left && right && left.revenue > 0 && right.revenue > 0 && left.revenue !== right.revenue
                ? left.revenue > right.revenue
                  ? 'a'
                  : 'b'
                : null,
          },
          {
            label: 'Return Multiple',
            a: left ? formatRoiMultiple(left.budget, left.revenue) ?? '—' : '—',
            b: right ? formatRoiMultiple(right.budget, right.revenue) ?? '—' : '—',
          },
          {
            label: 'Genres',
            a: left ? left.genres.map((g) => g.name).join(', ') || '—' : '—',
            b: right ? right.genres.map((g) => g.name).join(', ') || '—' : '—',
          },
          {
            label: 'Director / Creator',
            a: left?.director || '—',
            b: right?.director || '—',
          },
          {
            label: `Streaming (${region})`,
            a: left?.watchProviders?.flatrate.map((p) => p.name).join(', ') || '—',
            b: right?.watchProviders?.flatrate.map((p) => p.name).join(', ') || '—',
          },
        ]
      : [];

  return (
    <section className="mx-auto min-h-[65vh] w-full max-w-[1360px] px-5 py-12 sm:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--cinema-border)] pb-6">
        <div>
          <h1 className="font-display flex items-center gap-3 text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
            <Columns2 className="h-8 w-8 text-[var(--cinema-accent)]" />
            <span>Side-by-Side Comparison</span>
          </h1>
          <p className="mt-2 text-sm text-[var(--cinema-muted)]">
            Compare any two movies or TV shows across ratings, runtime, box office, genres, and
            streaming availability.
          </p>
        </div>

        {(compareItems[0] || compareItems[1]) && (
          <button
            type="button"
            onClick={onClear}
            className="h-10 cursor-pointer rounded-lg border border-[var(--cinema-border)] px-4 text-sm font-medium text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]"
          >
            Clear Both
          </button>
        )}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {renderSlotHeader(0)}
        {renderSlotHeader(1)}
      </div>

      {rows.length > 0 && (
        <div className="mt-8 overflow-hidden rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)]">
          <div className="divide-y divide-[var(--cinema-border)]">
            {rows.map((row) => (
              <div key={row.label} className="grid grid-cols-1 gap-2 px-5 py-4 sm:grid-cols-[180px_1fr_1fr] sm:items-center sm:gap-6">
                <span className="text-xs font-medium text-[var(--cinema-faint)]">{row.label}</span>
                <span
                  className={`font-data text-sm ${
                    row.highlight === 'a'
                      ? 'font-semibold text-[var(--cinema-accent)]'
                      : 'text-[var(--cinema-ink)]'
                  }`}
                >
                  {row.a}
                </span>
                <span
                  className={`font-data text-sm ${
                    row.highlight === 'b'
                      ? 'font-semibold text-[var(--cinema-accent)]'
                      : 'text-[var(--cinema-ink)]'
                  }`}
                >
                  {row.b}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
