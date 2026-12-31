import { useEffect, useMemo, useState } from 'react';
import { Columns2, Eye, EyeOff, Loader2, Plus, Trophy, Users, X } from 'lucide-react';
import type { MediaType, MovieDetail, MovieSummary, TrackerCatalogItem } from '../types/movie';
import {
  formatCurrency,
  formatRating,
  formatReleaseDate,
  formatRoiMultiple,
  formatRuntime,
  tmdbImageUrl,
} from '../lib/format';
import { SafeImage } from './SafeImage';

export interface CompareSlotRef {
  id: number;
  media_type: MediaType;
}

interface CompareViewProps {
  compareItems: Array<CompareSlotRef | null>;
  region: string;
  suggestions: MovieSummary[];
  trackerCatalog?: TrackerCatalogItem[];
  spoilerFree?: boolean;
  onSetSlot: (index: number, ref: CompareSlotRef | null) => void;
  onClear: () => void;
  onOpenDetails: (id: number, type: MediaType) => void;
}

const MAX_SLOTS = 4;

interface DirectorProfile {
  name: string;
  items: TrackerCatalogItem[];
  avgRating: number;
  totalRevenue: number;
  avgRuntime: number;
  topGenre: string;
  bestFilm: TrackerCatalogItem | null;
}

export function CompareView({
  compareItems,
  region,
  suggestions,
  trackerCatalog = [],
  spoilerFree = false,
  onSetSlot,
  onClear,
  onOpenDetails,
}: CompareViewProps) {
  const [mode, setMode] = useState<'titles' | 'directors'>('titles');
  const [slotCount, setSlotCount] = useState(() => {
    const filled = compareItems.reduce((last, item, idx) => (item ? idx + 1 : last), 2);
    return Math.min(MAX_SLOTS, Math.max(2, filled));
  });
  const [details, setDetails] = useState<Array<MovieDetail | null>>([null, null, null, null]);
  const [loading, setLoading] = useState<boolean[]>([false, false, false, false]);
  const [revealedPlot, setRevealedPlot] = useState<Record<number, boolean>>({});

  // Director vs Director state
  const directors = useMemo<DirectorProfile[]>(() => {
    const map = new Map<string, TrackerCatalogItem[]>();
    for (const item of trackerCatalog) {
      if (!item.director) continue;
      const list = map.get(item.director) ?? [];
      list.push(item);
      map.set(item.director, list);
    }
    return [...map.entries()]
      .map(([name, items]) => {
        const avgRating = items.reduce((s, m) => s + (m.vote_average || 0), 0) / items.length;
        const totalRevenue = items.reduce((s, m) => s + (m.revenue || 0), 0);
        const rtItems = items.filter((m) => m.runtime > 0);
        const avgRuntime =
          rtItems.length > 0
            ? Math.round(rtItems.reduce((s, m) => s + m.runtime, 0) / rtItems.length)
            : 0;
        const gc = new Map<string, number>();
        for (const m of items) {
          for (const g of m.genres) gc.set(g, (gc.get(g) ?? 0) + 1);
        }
        const topGenre = [...gc.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '—';
        const bestFilm = [...items].sort((a, b) => b.vote_average - a.vote_average)[0] ?? null;
        return { name, items, avgRating, totalRevenue, avgRuntime, topGenre, bestFilm };
      })
      .sort((a, b) => b.items.length - a.items.length || b.avgRating - a.avgRating);
  }, [trackerCatalog]);

  const [dirAName, setDirAName] = useState('');
  const [dirBName, setDirBName] = useState('');

  useEffect(() => {
    if (!dirAName && directors[0]) setDirAName(directors[0].name);
    if (!dirBName && directors[1]) setDirBName(directors[1].name);
  }, [directors, dirAName, dirBName]);

  const dirA = directors.find((d) => d.name === dirAName) ?? null;
  const dirB = directors.find((d) => d.name === dirBName) ?? null;

  const slotKeySig = compareItems
    .slice(0, MAX_SLOTS)
    .map((c) => (c ? `${c.media_type}:${c.id}` : 'empty'))
    .join('|');

  useEffect(() => {
    const controllers: Array<AbortController | null> = [null, null, null, null];
    for (let slot = 0; slot < MAX_SLOTS; slot += 1) {
      const ref = compareItems[slot] ?? null;
      if (!ref) {
        setDetails((prev) => prev.map((d, i) => (i === slot ? null : d)));
        setLoading((prev) => prev.map((l, i) => (i === slot ? false : l)));
        continue;
      }

      const controller = new AbortController();
      controllers[slot] = controller;
      setLoading((prev) => prev.map((l, i) => (i === slot ? true : l)));

      const endpoint = ref.media_type === 'tv' ? `/api/tv/${ref.id}` : `/api/movies/${ref.id}`;
      fetch(`${endpoint}?region=${encodeURIComponent(region)}`, { signal: controller.signal })
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Failed'))))
        .then((data: { movie: MovieDetail }) => {
          setDetails((prev) => prev.map((d, i) => (i === slot ? data.movie : d)));
        })
        .catch(() => {
          // keep empty
        })
        .finally(() => {
          setLoading((prev) => prev.map((l, i) => (i === slot ? false : l)));
        });
    }

    return () => {
      controllers.forEach((c) => c?.abort());
    };
  }, [slotKeySig, region]);

  const activeIndices = Array.from({ length: slotCount }, (_, i) => i);
  const loadedDetails = activeIndices.map((i) => details[i]);
  const anyLoaded = loadedDetails.some(Boolean);

  const findBestIndex = (getter: (m: MovieDetail) => number): number | null => {
    let bestIdx: number | null = null;
    let bestVal = -Infinity;
    let ties = 0;
    loadedDetails.forEach((item, idx) => {
      if (!item) return;
      const v = getter(item);
      if (v <= 0) return;
      if (v > bestVal) {
        bestVal = v;
        bestIdx = idx;
        ties = 1;
      } else if (v === bestVal) {
        ties += 1;
      }
    });
    return ties === 1 ? bestIdx : null;
  };

  const rows: Array<{
    label: string;
    values: string[];
    bestIdx?: number | null;
  }> = anyLoaded
    ? [
        {
          label: 'TMDb Rating',
          values: loadedDetails.map((d) => (d ? formatRating(d.vote_average) : '—')),
          bestIdx: findBestIndex((d) => d.vote_average || 0),
        },
        {
          label: 'Release Date',
          values: loadedDetails.map((d) => (d ? formatReleaseDate(d.release_date) : '—')),
        },
        {
          label: 'Runtime / Ep.',
          values: loadedDetails.map((d) => (d ? formatRuntime(d.runtime) : '—')),
        },
        {
          label: 'Seasons / Eps',
          values: loadedDetails.map((d) =>
            d?.media_type === 'tv'
              ? `${d.number_of_seasons ?? 0}s · ${d.number_of_episodes ?? 0}e`
              : d
              ? 'Feature film'
              : '—'
          ),
        },
        {
          label: 'Budget',
          values: loadedDetails.map((d) => (d?.budget ? formatCurrency(d.budget) : '—')),
        },
        {
          label: 'Box Office',
          values: loadedDetails.map((d) => (d?.revenue ? formatCurrency(d.revenue) : '—')),
          bestIdx: findBestIndex((d) => d.revenue || 0),
        },
        {
          label: 'Return Multiple',
          values: loadedDetails.map((d) => (d ? formatRoiMultiple(d.budget, d.revenue) ?? '—' : '—')),
          bestIdx: findBestIndex((d) => (d.budget > 0 && d.revenue > 0 ? d.revenue / d.budget : 0)),
        },
        {
          label: 'Genres',
          values: loadedDetails.map((d) => (d ? d.genres.map((g) => g.name).join(', ') || '—' : '—')),
        },
        {
          label: 'Director / Creator',
          values: loadedDetails.map((d) => d?.director || '—'),
        },
        {
          label: `Streaming (${region})`,
          values: loadedDetails.map(
            (d) => d?.watchProviders?.flatrate.map((p) => p.name).join(', ') || '—'
          ),
        },
      ]
    : [];

  const gridColsClass =
    slotCount === 2
      ? 'md:grid-cols-2'
      : slotCount === 3
      ? 'md:grid-cols-3'
      : 'md:grid-cols-2 xl:grid-cols-4';

  const rowGridStyle = {
    gridTemplateColumns: `160px repeat(${slotCount}, minmax(0, 1fr))`,
  };

  return (
    <section className="mx-auto min-h-[65vh] w-full max-w-[1360px] px-5 py-12 pb-24 sm:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--cinema-border)] pb-6">
        <div>
          <h1 className="font-display flex items-center gap-3 text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
            <Columns2 className="h-8 w-8 text-[var(--cinema-accent)]" />
            <span>Compare &amp; Showdown</span>
          </h1>
          <p className="mt-2 text-sm text-[var(--cinema-muted)]">
            Compare up to 4 movies or TV shows side by side, or pit two directors head to head.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-1">
            <button
              type="button"
              onClick={() => setMode('titles')}
              className={`h-8 cursor-pointer rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                mode === 'titles'
                  ? 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                  : 'text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
              }`}
            >
              Titles (up to 4)
            </button>
            <button
              type="button"
              onClick={() => setMode('directors')}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                mode === 'directors'
                  ? 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                  : 'text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Director vs Director</span>
            </button>
          </div>
        </div>
      </div>

      {mode === 'titles' ? (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {slotCount < MAX_SLOTS && (
                <button
                  type="button"
                  onClick={() => setSlotCount((c) => Math.min(MAX_SLOTS, c + 1))}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-accent)]/60 bg-[var(--cinema-accent-soft)] px-3.5 text-xs font-semibold text-[var(--cinema-accent)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Column ({slotCount}/4)</span>
                </button>
              )}
              {slotCount > 2 && (
                <button
                  type="button"
                  onClick={() => {
                    onSetSlot(slotCount - 1, null);
                    setSlotCount((c) => Math.max(2, c - 1));
                  }}
                  className="h-9 cursor-pointer rounded-lg border border-[var(--cinema-border)] px-3 text-xs font-medium text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]"
                >
                  Remove Last Column
                </button>
              )}
            </div>

            {compareItems.some(Boolean) && (
              <button
                type="button"
                onClick={onClear}
                className="h-9 cursor-pointer rounded-lg border border-[var(--cinema-border)] px-4 text-xs font-medium text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]"
              >
                Clear All
              </button>
            )}
          </div>

          <div className={`grid gap-4 ${gridColsClass}`}>
            {activeIndices.map((slot) => {
              const item = details[slot];
              const isLoading = loading[slot];
              if (isLoading) {
                return (
                  <div
                    key={slot}
                    className="flex min-h-[240px] flex-col items-center justify-center rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-6"
                  >
                    <Loader2 className="h-6 w-6 animate-spin text-[var(--cinema-accent)]" />
                  </div>
                );
              }

              if (!item) {
                return (
                  <div
                    key={slot}
                    className="flex min-h-[240px] flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5 text-center"
                  >
                    <Plus className="h-6 w-6 text-[var(--cinema-faint)]" />
                    <p className="mt-2 text-sm font-medium text-[var(--cinema-ink)]">
                      Slot #{slot + 1}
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
                      className="mt-3 h-10 w-full cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-xs text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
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
              const isHidden = spoilerFree && !revealedPlot[item.id];
              return (
                <div
                  key={slot}
                  className="relative flex flex-col gap-3 rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4"
                >
                  <button
                    type="button"
                    aria-label={`Remove ${item.title} from comparison`}
                    onClick={() => onSetSlot(slot, null)}
                    className="absolute right-3 top-3 flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:border-red-400 hover:text-red-400"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>

                  <div className="flex gap-3 pr-8">
                    <button
                      type="button"
                      onClick={() => onOpenDetails(item.id, item.media_type)}
                      className="w-[72px] shrink-0 cursor-pointer overflow-hidden rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface-subtle)]"
                    >
                      <div className="aspect-[2/3]">
                        <SafeImage src={poster} alt={item.title} label={item.title} className="h-full w-full object-cover" />
                      </div>
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--cinema-accent)]">
                        {item.media_type === 'tv' ? 'TV Series' : 'Movie'}
                      </p>
                      <button
                        type="button"
                        onClick={() => onOpenDetails(item.id, item.media_type)}
                        className="font-display mt-0.5 cursor-pointer text-left text-lg font-bold leading-tight text-[var(--cinema-ink)] hover:text-[var(--cinema-accent)] line-clamp-2"
                      >
                        {item.title}
                      </button>
                    </div>
                  </div>

                  {isHidden ? (
                    <button
                      type="button"
                      onClick={() => setRevealedPlot((p) => ({ ...p, [item.id]: true }))}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 py-2 text-xs text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]"
                    >
                      <Eye className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
                      <span>Spoiler-free — click to reveal synopsis</span>
                    </button>
                  ) : (
                    <div className="space-y-1">
                      <p className="line-clamp-3 text-xs text-[var(--cinema-muted)]">{item.overview}</p>
                      {spoilerFree && (
                        <button
                          type="button"
                          onClick={() => setRevealedPlot((p) => ({ ...p, [item.id]: false }))}
                          className="inline-flex cursor-pointer items-center gap-1 text-[10px] text-[var(--cinema-faint)] hover:text-[var(--cinema-ink)]"
                        >
                          <EyeOff className="h-3 w-3" />
                          <span>Hide synopsis</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {rows.length > 0 && (
            <div className="mt-8 overflow-x-auto rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)]">
              <div className="min-w-[640px] divide-y divide-[var(--cinema-border)]">
                {rows.map((row) => (
                  <div key={row.label} className="grid items-center gap-4 px-5 py-3.5" style={rowGridStyle}>
                    <span className="text-xs font-medium text-[var(--cinema-faint)]">{row.label}</span>
                    {row.values.map((val, i) => (
                      <span
                        key={i}
                        className={`font-data text-xs sm:text-sm ${
                          row.bestIdx === i
                            ? 'font-bold text-[var(--cinema-accent)]'
                            : 'text-[var(--cinema-ink)]'
                        }`}
                      >
                        {val}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        /* Director vs Director Showdown */
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            {[
              { label: 'Corner A', value: dirAName, set: setDirAName, profile: dirA },
              { label: 'Corner B', value: dirBName, set: setDirBName, profile: dirB },
            ].map((side) => (
              <div
                key={side.label}
                className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5"
              >
                <p className="font-data text-[10px] uppercase tracking-[0.18em] text-[var(--cinema-accent)]">
                  {side.label}
                </p>
                <select
                  value={side.value}
                  onChange={(e) => side.set(e.target.value)}
                  className="font-display mt-2 h-11 w-full cursor-pointer rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-base font-bold text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
                >
                  {directors.map((d) => (
                    <option key={d.name} value={d.name}>
                      {d.name} ({d.items.length} {d.items.length === 1 ? 'title' : 'titles'})
                    </option>
                  ))}
                </select>

                {side.profile && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {side.profile.items.map((m) => (
                      <button
                        key={`${m.media_type}:${m.id}`}
                        type="button"
                        onClick={() => onOpenDetails(m.id, m.media_type)}
                        className="group w-14 cursor-pointer overflow-hidden rounded-lg border border-[var(--cinema-border)] hover:border-[var(--cinema-accent)]"
                        title={m.title}
                      >
                        <div className="aspect-[2/3]">
                          <SafeImage
                            src={tmdbImageUrl(m.poster_path, 'w185')}
                            alt={m.title}
                            label=""
                            className="h-full w-full object-cover"
                          />
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {dirA && dirB && (
            <div className="overflow-hidden rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)]">
              <div className="divide-y divide-[var(--cinema-border)]">
                {[
                  {
                    label: 'Catalog Titles',
                    aVal: dirA.items.length,
                    bVal: dirB.items.length,
                    aText: String(dirA.items.length),
                    bText: String(dirB.items.length),
                  },
                  {
                    label: 'Avg TMDb Rating',
                    aVal: dirA.avgRating,
                    bVal: dirB.avgRating,
                    aText: dirA.avgRating.toFixed(2),
                    bText: dirB.avgRating.toFixed(2),
                  },
                  {
                    label: 'Total Box Office',
                    aVal: dirA.totalRevenue,
                    bVal: dirB.totalRevenue,
                    aText: dirA.totalRevenue > 0 ? formatCurrency(dirA.totalRevenue) : '—',
                    bText: dirB.totalRevenue > 0 ? formatCurrency(dirB.totalRevenue) : '—',
                  },
                  {
                    label: 'Avg Runtime',
                    aVal: dirA.avgRuntime,
                    bVal: dirB.avgRuntime,
                    aText: dirA.avgRuntime > 0 ? `${dirA.avgRuntime} min` : '—',
                    bText: dirB.avgRuntime > 0 ? `${dirB.avgRuntime} min` : '—',
                  },
                  {
                    label: 'Signature Genre',
                    aVal: 0,
                    bVal: 0,
                    aText: dirA.topGenre,
                    bText: dirB.topGenre,
                  },
                  {
                    label: 'Highest-Rated Work',
                    aVal: 0,
                    bVal: 0,
                    aText: dirA.bestFilm?.title ?? '—',
                    bText: dirB.bestFilm?.title ?? '—',
                  },
                ].map((stat) => {
                  const aWins = stat.aVal > stat.bVal && stat.aVal > 0;
                  const bWins = stat.bVal > stat.aVal && stat.bVal > 0;
                  return (
                    <div key={stat.label} className="grid grid-cols-[1fr_140px_1fr] items-center gap-4 px-5 py-4 text-sm">
                      <span
                        className={`font-data flex items-center justify-end gap-1.5 text-right ${
                          aWins ? 'font-bold text-[var(--cinema-accent)]' : 'text-[var(--cinema-ink)]'
                        }`}
                      >
                        {aWins && <Trophy className="h-3.5 w-3.5" />}
                        <span>{stat.aText}</span>
                      </span>
                      <span className="text-center text-xs font-medium text-[var(--cinema-faint)]">
                        {stat.label}
                      </span>
                      <span
                        className={`font-data flex items-center gap-1.5 ${
                          bWins ? 'font-bold text-[var(--cinema-accent)]' : 'text-[var(--cinema-ink)]'
                        }`}
                      >
                        <span>{stat.bText}</span>
                        {bWins && <Trophy className="h-3.5 w-3.5" />}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
