import { useMemo, useState } from 'react';
import {
  Bookmark,
  CalendarPlus,
  Check,
  Clock,
  Film,
  Play,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import type { MediaType, MovieSummary, TrackerCatalogItem } from '../types/movie';
import { formatRuntime, formatYear, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

interface DoubleFeaturesViewProps {
  catalog: TrackerCatalogItem[];
  isSaved: (id: number, type: MediaType) => boolean;
  onToggleWatchlist: (movie: MovieSummary) => void;
  onOpenDetails: (id: number, type: MediaType) => void;
  onPlayTrailers: (title: string, items: MovieSummary[]) => void;
  onSchedulePair: (pair: MovieSummary[]) => void;
  onNotify?: (msg: string) => void;
}

interface Pairing {
  id: string;
  title: string;
  vibe: string;
  reason: string;
  first: TrackerCatalogItem;
  second: TrackerCatalogItem;
}

const VIBE_FILTERS = ['All', 'Sci-Fi & Mindbenders', 'Global Cinema', 'Action & Thrills', 'Acclaimed Drama'];

export function DoubleFeaturesView({
  catalog,
  isSaved,
  onToggleWatchlist,
  onOpenDetails,
  onPlayTrailers,
  onSchedulePair,
  onNotify,
}: DoubleFeaturesViewProps) {
  const [vibeFilter, setVibeFilter] = useState('All');
  const [shuffleSeed, setShuffleSeed] = useState(0);

  const movies = useMemo(() => catalog.filter((m) => m.media_type === 'movie'), [catalog]);

  const pairings = useMemo<Pairing[]>(() => {
    const pool = movies.length >= 4 ? movies : catalog;
    if (pool.length < 2) return [];

    const byGenre = (g: string) => pool.filter((m) => m.genres.some((x) => x.toLowerCase().includes(g)));
    const intl = pool.filter((m) =>
      (m.production_countries ?? []).some((c) => c.iso_3166_1 !== 'US')
    );

    const defs: Array<{ id: string; title: string; vibe: string; reason: string; list: TrackerCatalogItem[] }> = [
      {
        id: 'sci-fi',
        title: 'Cosmic & Mind-Bending',
        vibe: 'Sci-Fi & Mindbenders',
        reason: 'Big ideas, sweeping visuals, and unforgettable finales.',
        list: byGenre('sci'),
      },
      {
        id: 'global',
        title: 'Passport Double Bill',
        vibe: 'Global Cinema',
        reason: 'Two international standouts paired across borders and cultures.',
        list: intl,
      },
      {
        id: 'action',
        title: 'Adrenaline & Tension',
        vibe: 'Action & Thrills',
        reason: 'High-stakes momentum that keeps the couch locked in.',
        list: [...byGenre('action'), ...byGenre('thrill')],
      },
      {
        id: 'drama',
        title: 'Late-Night Prestige',
        vibe: 'Acclaimed Drama',
        reason: 'Sharp writing, towering performances, and lasting echoes.',
        list: byGenre('drama'),
      },
      {
        id: 'wild',
        title: 'Mystery Surprise Bill',
        vibe: 'Sci-Fi & Mindbenders',
        reason: 'An unexpected tonal contrast designed for post-credits discussion.',
        list: [...pool].sort((a, b) => ((a.id + shuffleSeed * 13) % 37) - ((b.id + shuffleSeed * 13) % 37)),
      },
      {
        id: 'acclaim',
        title: 'Critics’ Double Feature',
        vibe: 'Acclaimed Drama',
        reason: 'Top audience-rated films back to back for a golden movie night.',
        list: [...pool].sort((a, b) => b.vote_average - a.vote_average),
      },
    ];

    const result: Pairing[] = [];
    for (const def of defs) {
      // Deduplicate by id
      const uniq: TrackerCatalogItem[] = [];
      const seen = new Set<string>();
      for (const item of def.list) {
        const k = `${item.media_type}:${item.id}`;
        if (!seen.has(k)) {
          seen.add(k);
          uniq.push(item);
        }
      }
      if (uniq.length < 2) continue;
      const idxA = (shuffleSeed * 2) % uniq.length;
      const idxB = (idxA + 1) % uniq.length;
      result.push({
        id: def.id,
        title: def.title,
        vibe: def.vibe,
        reason: def.reason,
        first: uniq[idxA],
        second: uniq[idxB],
      });
    }
    return result;
  }, [movies, catalog, shuffleSeed]);

  const visible = vibeFilter === 'All' ? pairings : pairings.filter((p) => p.vibe === vibeFilter);

  const renderPoster = (item: TrackerCatalogItem) => {
    const saved = isSaved(item.id, item.media_type);
    return (
      <div className="flex flex-1 min-w-0 items-center gap-3 rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-3">
        <button
          type="button"
          onClick={() => onOpenDetails(item.id, item.media_type)}
          className="h-24 w-16 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-[var(--cinema-border)]"
        >
          <SafeImage
            src={tmdbImageUrl(item.poster_path, 'w185')}
            alt={item.title}
            label={item.title}
            className="h-full w-full object-cover"
          />
        </button>
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => onOpenDetails(item.id, item.media_type)}
            className="font-display block w-full cursor-pointer truncate text-left text-sm font-bold text-[var(--cinema-ink)] hover:text-[var(--cinema-accent)]"
          >
            {item.title}
          </button>
          <p className="font-data mt-0.5 text-[11px] text-[var(--cinema-muted)]">
            {formatYear(item.release_date) || '—'} · {item.runtime > 0 ? formatRuntime(item.runtime) : 'Series'}
          </p>
          <p className="mt-1 truncate text-[11px] text-[var(--cinema-faint)]">
            {item.genres.slice(0, 2).join(', ')}
          </p>
          <button
            type="button"
            onClick={() => onToggleWatchlist(item)}
            className={`mt-2 inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-[11px] font-semibold transition-colors ${
              saved
                ? 'border-[var(--cinema-accent)]/60 bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
            }`}
          >
            {saved ? <Check className="h-3 w-3" /> : <Bookmark className="h-3 w-3" />}
            <span>{saved ? 'Saved' : 'Save'}</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <section className="mx-auto max-w-[1180px] px-5 py-10 pb-24 sm:px-8 md:pb-14 animate-cinema-in">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--cinema-border)] pb-5">
        <div>
          <p className="font-data text-xs font-medium uppercase tracking-[0.14em] text-[var(--cinema-accent)]">
            Curated Bills
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
            Double-Feature Pairings
          </h1>
          <p className="mt-1.5 text-sm text-[var(--cinema-muted)]">
            Themed back-to-back movie nights matched by mood, era, and pacing. Shuffle anytime for fresh combinations.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShuffleSeed((s) => s + 1);
            onNotify?.('Shuffled fresh double-feature pairings!');
          }}
          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-[var(--cinema-accent)] px-4 text-xs font-semibold text-[var(--cinema-accent-ink)] hover:bg-[var(--cinema-accent-bright)]"
        >
          <Shuffle className="h-4 w-4" />
          <span>Shuffle Pairings</span>
        </button>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {VIBE_FILTERS.map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setVibeFilter(v)}
            className={`h-8 cursor-pointer rounded-lg border px-3 text-xs font-semibold transition-colors ${
              vibeFilter === v
                ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
            }`}
          >
            {v}
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {visible.map((p) => {
          const totalMin = (p.first.runtime || 110) + (p.second.runtime || 110);
          return (
            <article
              key={p.id}
              className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="font-data inline-flex items-center gap-1 rounded bg-[var(--cinema-accent-soft)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--cinema-accent)]">
                    <Sparkles className="h-3 w-3" />
                    <span>{p.vibe}</span>
                  </span>
                  <h2 className="font-display mt-1.5 text-xl font-bold text-[var(--cinema-ink)]">{p.title}</h2>
                  <p className="mt-0.5 text-xs text-[var(--cinema-muted)]">{p.reason}</p>
                </div>
                <span className="font-data inline-flex items-center gap-1 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--cinema-ink)]">
                  <Clock className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
                  <span>{formatRuntime(totalMin)} total</span>
                </span>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
                {renderPoster(p.first)}
                <div className="flex items-center justify-center text-[var(--cinema-accent)]">
                  <Film className="h-4 w-4" />
                </div>
                {renderPoster(p.second)}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onPlayTrailers(p.title, [p.first, p.second])}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3.5 text-xs font-semibold text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
                >
                  <Play className="h-3.5 w-3.5 fill-current text-[var(--cinema-accent)]" />
                  <span>Play Both Trailers</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSchedulePair([p.first, p.second])}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--cinema-accent)] px-3.5 text-xs font-semibold text-[var(--cinema-accent-ink)] hover:bg-[var(--cinema-accent-bright)]"
                >
                  <CalendarPlus className="h-3.5 w-3.5" />
                  <span>Schedule Tonight</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
