import { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  Compass,
  Eye,
  Globe,
  MapPin,
  Stamp,
  Star,
} from 'lucide-react';
import type { MediaType, MovieSummary, TrackerCatalogItem, WatchlistEntry } from '../types/movie';
import { formatYear, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

interface WorldPassportViewProps {
  catalog: TrackerCatalogItem[];
  watchlistItems: WatchlistEntry[];
  checkedKeys: Set<string>;
  isSaved: (id: number, type: MediaType) => boolean;
  onToggleWatchlist: (movie: MovieSummary) => void;
  onToggleWatched: (movie: MovieSummary) => void;
  onOpenDetails: (id: number, type: MediaType) => void;
}

type Continent = 'All' | 'Americas' | 'Europe' | 'Asia' | 'Oceania' | 'Middle East';

interface CountryMeta {
  continent: Exclude<Continent, 'All'>;
  x: number; // SVG 0..1000
  y: number; // SVG 0..460
}

const COUNTRY_COORDS: Record<string, CountryMeta> = {
  US: { continent: 'Americas', x: 205, y: 175 },
  CA: { continent: 'Americas', x: 205, y: 112 },
  MX: { continent: 'Americas', x: 185, y: 232 },
  BR: { continent: 'Americas', x: 315, y: 315 },
  AR: { continent: 'Americas', x: 295, y: 390 },
  GB: { continent: 'Europe', x: 472, y: 132 },
  FR: { continent: 'Europe', x: 486, y: 162 },
  ES: { continent: 'Europe', x: 468, y: 186 },
  DE: { continent: 'Europe', x: 515, y: 145 },
  IT: { continent: 'Europe', x: 518, y: 182 },
  PL: { continent: 'Europe', x: 545, y: 140 },
  SE: { continent: 'Europe', x: 536, y: 98 },
  DK: { continent: 'Europe', x: 512, y: 118 },
  IE: { continent: 'Europe', x: 454, y: 132 },
  AE: { continent: 'Middle East', x: 632, y: 222 },
  IR: { continent: 'Middle East', x: 625, y: 196 },
  TR: { continent: 'Middle East', x: 572, y: 185 },
  IN: { continent: 'Asia', x: 706, y: 234 },
  CN: { continent: 'Asia', x: 775, y: 178 },
  HK: { continent: 'Asia', x: 794, y: 228 },
  KR: { continent: 'Asia', x: 832, y: 182 },
  JP: { continent: 'Asia', x: 868, y: 176 },
  TH: { continent: 'Asia', x: 768, y: 256 },
  TW: { continent: 'Asia', x: 822, y: 224 },
  AU: { continent: 'Oceania', x: 838, y: 356 },
  NZ: { continent: 'Oceania', x: 902, y: 392 },
};

const CONTINENTS: Continent[] = ['All', 'Americas', 'Europe', 'Asia', 'Middle East', 'Oceania'];

function countryFlagEmoji(code: string): string {
  const upper = code.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper)) return '🌍';
  const offset = 0x1f1e6 - 65;
  return String.fromCodePoint(upper.charCodeAt(0) + offset, upper.charCodeAt(1) + offset);
}

interface CountryBucket {
  code: string;
  name: string;
  flag: string;
  continent: Exclude<Continent, 'All'>;
  x: number;
  y: number;
  items: TrackerCatalogItem[];
  watchedCount: number;
  stamped: boolean;
}

export function WorldPassportView({
  catalog,
  watchlistItems,
  checkedKeys,
  isSaved,
  onToggleWatchlist,
  onToggleWatched,
  onOpenDetails,
}: WorldPassportViewProps) {
  const [continent, setContinent] = useState<Continent>('All');
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [stampFilter, setStampFilter] = useState<'all' | 'stamped' | 'unexplored'>('all');

  const watchedSet = useMemo(() => {
    const s = new Set<string>(checkedKeys);
    for (const w of watchlistItems) {
      if (w.watched) s.add(`${w.media_type}:${w.id}`);
    }
    return s;
  }, [checkedKeys, watchlistItems]);

  const buckets = useMemo<CountryBucket[]>(() => {
    const map = new Map<string, CountryBucket>();
    for (const item of catalog) {
      const countries = item.production_countries ?? [];
      for (const c of countries) {
        const code = c.iso_3166_1.toUpperCase();
        if (!/^[A-Z]{2}$/.test(code)) continue;
        const meta = COUNTRY_COORDS[code] ?? { continent: 'Europe', x: 520, y: 170 };
        const existing = map.get(code) ?? {
          code,
          name: c.name,
          flag: countryFlagEmoji(code),
          continent: meta.continent,
          x: meta.x,
          y: meta.y,
          items: [],
          watchedCount: 0,
          stamped: false,
        };
        if (!existing.items.some((x) => x.id === item.id && x.media_type === item.media_type)) {
          existing.items.push(item);
          if (watchedSet.has(`${item.media_type}:${item.id}`)) {
            existing.watchedCount += 1;
          }
        }
        existing.stamped = existing.watchedCount > 0;
        map.set(code, existing);
      }
    }
    return [...map.values()].sort((a, b) => {
      if (a.stamped !== b.stamped) return a.stamped ? -1 : 1;
      if (b.items.length !== a.items.length) return b.items.length - a.items.length;
      return a.name.localeCompare(b.name);
    });
  }, [catalog, watchedSet]);

  const filteredBuckets = useMemo(() => {
    return buckets.filter((b) => {
      if (continent !== 'All' && b.continent !== continent) return false;
      if (stampFilter === 'stamped' && !b.stamped) return false;
      if (stampFilter === 'unexplored' && b.stamped) return false;
      return true;
    });
  }, [buckets, continent, stampFilter]);

  const stampedCount = useMemo(() => buckets.filter((b) => b.stamped).length, [buckets]);
  const exploredContinents = useMemo(
    () => new Set(buckets.filter((b) => b.stamped).map((b) => b.continent)).size,
    [buckets]
  );
  const totalUniqueWatched = useMemo(() => {
    const keys = new Set<string>();
    for (const item of catalog) {
      const k = `${item.media_type}:${item.id}`;
      if (watchedSet.has(k) && (item.production_countries?.length ?? 0) > 0) keys.add(k);
    }
    return keys.size;
  }, [catalog, watchedSet]);

  const pct = buckets.length > 0 ? Math.round((stampedCount / buckets.length) * 100) : 0;

  const activeBucket = useMemo(
    () =>
      (selectedCode ? buckets.find((b) => b.code === selectedCode) : null) ??
      filteredBuckets[0] ??
      null,
    [selectedCode, buckets, filteredBuckets]
  );

  return (
    <section className="mx-auto min-h-[70vh] w-full max-w-[1360px] space-y-8 px-5 py-10 pb-24 sm:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--cinema-border)] pb-6">
        <div>
          <p className="font-data text-xs uppercase tracking-[0.2em] text-[var(--cinema-accent)]">
            Global Cinema Explorer
          </p>
          <h1 className="font-display mt-2 flex items-center gap-3 text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
            <Globe className="h-8 w-8 text-[var(--cinema-accent)]" />
            <span>Cinema World Passport</span>
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[var(--cinema-muted)]">
            Stamp your passport by watching films and series from around the globe. Click any glowing map pin or country card to explore its lineup.
          </p>
        </div>

        {/* Passport Progress Ring */}
        <div className="flex items-center gap-4 rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-5 py-3">
          <div className="relative h-14 w-14 shrink-0">
            <svg viewBox="0 0 64 64" className="h-14 w-14 -rotate-90">
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                stroke="var(--cinema-surface-subtle)"
                strokeWidth="6"
              />
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                stroke="var(--cinema-accent)"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={`${(pct / 100) * 163.4} 163.4`}
              />
            </svg>
            <span className="font-data absolute inset-0 flex items-center justify-center text-xs font-bold text-[var(--cinema-ink)]">
              {pct}%
            </span>
          </div>
          <div className="space-y-0.5">
            <p className="font-data text-xs font-bold text-[var(--cinema-ink)]">
              {stampedCount} / {buckets.length} Countries Stamped
            </p>
            <p className="text-[11px] text-[var(--cinema-muted)]">
              {exploredContinents} regions · {totalUniqueWatched} titles watched
            </p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {CONTINENTS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setContinent(c)}
              className={`h-8 cursor-pointer rounded-lg border px-3 text-xs font-semibold transition-colors ${
                continent === c
                  ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                  : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-0.5">
          {(['all', 'stamped', 'unexplored'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setStampFilter(mode)}
              className={`h-7 cursor-pointer rounded-md px-3 text-xs font-medium capitalize transition-colors ${
                stampFilter === mode
                  ? 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)] font-semibold'
                  : 'text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Stylized World Map */}
      <div className="overflow-hidden rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4 sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--cinema-muted)]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--cinema-ink)]">
            <MapPin className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
            <span>Interactive Origin Atlas</span>
          </span>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--cinema-accent)]" />
              Stamped
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full border border-[var(--cinema-muted)] bg-[var(--cinema-bg)]" />
              Unexplored
            </span>
          </div>
        </div>

        <div className="relative w-full overflow-x-auto rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)]">
          <svg
            viewBox="0 0 1000 460"
            className="h-auto w-full min-w-[680px]"
            role="img"
            aria-label="World map of cinema production countries"
          >
            {/* Subtle graticule lines */}
            {[92, 184, 276, 368].map((y) => (
              <line
                key={`lat-${y}`}
                x1="0"
                y1={y}
                x2="1000"
                y2={y}
                stroke="var(--cinema-border)"
                strokeDasharray="4 8"
                strokeOpacity="0.45"
              />
            ))}
            {[200, 400, 600, 800].map((x) => (
              <line
                key={`lon-${x}`}
                x1={x}
                y1="0"
                x2={x}
                y2="460"
                stroke="var(--cinema-border)"
                strokeDasharray="4 8"
                strokeOpacity="0.35"
              />
            ))}

            {/* Stylized continent silhouettes */}
            <g fill="var(--cinema-surface)" stroke="var(--cinema-border)" strokeWidth="1.5" opacity="0.92">
              {/* North America */}
              <path d="M90,90 L265,70 L325,110 L300,155 L260,185 L225,228 L195,252 L175,240 L145,195 L105,165 L78,125 Z" />
              {/* South America */}
              <path d="M250,268 L315,260 L355,305 L335,365 L298,425 L270,405 L258,340 L240,295 Z" />
              {/* Europe */}
              <path d="M440,95 L575,85 L590,130 L562,175 L515,195 L460,192 L438,155 Z" />
              {/* Africa */}
              <path d="M448,205 L545,205 L585,250 L565,335 L522,385 L490,360 L465,295 L438,245 Z" />
              {/* Middle East + Asia */}
              <path d="M565,180 L640,175 L665,120 L785,95 L865,135 L888,185 L852,225 L805,245 L770,275 L710,275 L675,235 L625,238 L580,220 Z" />
              {/* Japan island arc */}
              <path d="M858,158 L878,155 L882,190 L862,196 Z" />
              {/* Australia / Oceania */}
              <path d="M785,318 L868,315 L895,355 L865,392 L795,382 L772,350 Z" />
              <path d="M895,375 L912,375 L912,405 L895,405 Z" />
            </g>

            {/* Connecting route arcs between stamped countries */}
            {buckets
              .filter((b) => b.stamped)
              .slice(0, 8)
              .map((b, idx, arr) => {
                if (idx === 0) return null;
                const prev = arr[idx - 1];
                const midX = (prev.x + b.x) / 2;
                const midY = Math.min(prev.y, b.y) - 42;
                return (
                  <path
                    key={`arc-${prev.code}-${b.code}`}
                    d={`M${prev.x},${prev.y} Q${midX},${midY} ${b.x},${b.y}`}
                    fill="none"
                    stroke="var(--cinema-accent)"
                    strokeWidth="1.5"
                    strokeDasharray="4 6"
                    strokeOpacity="0.45"
                  />
                );
              })}

            {/* Country Pins */}
            {filteredBuckets.map((b) => {
              const isSelected = activeBucket?.code === b.code;
              return (
                <g
                  key={b.code}
                  transform={`translate(${b.x}, ${b.y})`}
                  onClick={() => setSelectedCode(b.code)}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={`${b.name}: ${b.watchedCount} of ${b.items.length} watched`}
                >
                  {b.stamped && (
                    <circle
                      r={isSelected ? 22 : 16}
                      fill="var(--cinema-accent)"
                      fillOpacity={isSelected ? 0.28 : 0.16}
                    />
                  )}
                  <circle
                    r={isSelected ? 10 : 8}
                    fill={b.stamped ? 'var(--cinema-accent)' : 'var(--cinema-bg)'}
                    stroke={isSelected ? 'var(--cinema-ink)' : b.stamped ? 'var(--cinema-accent)' : 'var(--cinema-muted)'}
                    strokeWidth={isSelected ? 2.5 : 1.75}
                  />
                  <text
                    y={-14}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="700"
                    fill={isSelected ? 'var(--cinema-accent)' : 'var(--cinema-ink)'}
                    className="font-data pointer-events-none select-none"
                  >
                    {b.code}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Passport Stamp Cards Grid */}
      <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {filteredBuckets.map((b) => {
          const isSelected = activeBucket?.code === b.code;
          const progress = b.items.length > 0 ? Math.round((b.watchedCount / b.items.length) * 100) : 0;
          return (
            <button
              key={b.code}
              type="button"
              onClick={() => setSelectedCode(b.code)}
              className={`group relative cursor-pointer overflow-hidden rounded-2xl border p-4 text-left transition-all ${
                isSelected
                  ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)]/50 shadow-lg'
                  : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] hover:border-[var(--cinema-accent)]/60'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="text-2xl leading-none" aria-hidden="true">
                    {b.flag}
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-display truncate text-sm font-bold text-[var(--cinema-ink)]">
                      {b.name}
                    </h3>
                    <p className="font-data text-[10px] uppercase tracking-wider text-[var(--cinema-faint)]">
                      {b.continent}
                    </p>
                  </div>
                </div>
                {b.stamped ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[var(--cinema-accent)]/50 bg-[var(--cinema-accent-soft)] px-1.5 py-0.5 font-data text-[9px] font-bold uppercase tracking-wider text-[var(--cinema-accent)] -rotate-3">
                    <Stamp className="h-2.5 w-2.5" />
                    Stamped
                  </span>
                ) : (
                  <span className="font-data shrink-0 rounded border border-[var(--cinema-border)] px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-[var(--cinema-faint)]">
                    New
                  </span>
                )}
              </div>

              <div className="mt-4 space-y-1.5">
                <div className="flex items-center justify-between font-data text-[11px]">
                  <span className="text-[var(--cinema-muted)]">
                    {b.watchedCount} / {b.items.length} watched
                  </span>
                  <span className={b.stamped ? 'font-bold text-[var(--cinema-accent)]' : 'text-[var(--cinema-faint)]'}>
                    {progress}%
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[var(--cinema-bg)]">
                  <div
                    className="h-full rounded-full bg-[var(--cinema-accent)] transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Country Lineup */}
      {activeBucket && (
        <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--cinema-border)] pb-4">
            <div className="flex items-center gap-3">
              <span className="text-3xl leading-none" aria-hidden="true">
                {activeBucket.flag}
              </span>
              <div>
                <h2 className="font-display text-xl font-bold text-[var(--cinema-ink)]">
                  Made in {activeBucket.name}
                </h2>
                <p className="text-xs text-[var(--cinema-muted)]">
                  {activeBucket.items.length} catalog {activeBucket.items.length === 1 ? 'title' : 'titles'} · {activeBucket.watchedCount} watched
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 font-data text-xs text-[var(--cinema-accent)]">
              <Compass className="h-3.5 w-3.5" />
              <span>{activeBucket.continent}</span>
            </span>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {activeBucket.items.map((item) => {
              const watched = watchedSet.has(`${item.media_type}:${item.id}`);
              const saved = isSaved(item.id, item.media_type);
              return (
                <div
                  key={`${item.media_type}:${item.id}`}
                  className="flex gap-3.5 rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-3"
                >
                  <button
                    type="button"
                    onClick={() => onOpenDetails(item.id, item.media_type)}
                    className="w-16 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface-subtle)]"
                  >
                    <div className="aspect-[2/3]">
                      <SafeImage
                        src={tmdbImageUrl(item.poster_path, 'w185')}
                        alt={item.title}
                        label={item.title}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  </button>
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <button
                        type="button"
                        onClick={() => onOpenDetails(item.id, item.media_type)}
                        className="font-display cursor-pointer text-left text-sm font-bold text-[var(--cinema-ink)] hover:text-[var(--cinema-accent)] line-clamp-2"
                      >
                        {item.title}
                      </button>
                      <p className="font-data mt-1 flex items-center gap-2 text-[11px] text-[var(--cinema-muted)]">
                        <span>{formatYear(item.release_date) || '—'}</span>
                        <span className="inline-flex items-center gap-0.5 text-[var(--cinema-accent)]">
                          <Star className="h-3 w-3 fill-current" />
                          {item.vote_average.toFixed(1)}
                        </span>
                      </p>
                    </div>
                    <div className="mt-2.5 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleWatched(item)}
                        className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors ${
                          watched
                            ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                            : 'border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                        }`}
                      >
                        {watched ? <Check className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                        <span>{watched ? 'Stamped' : 'Watched'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleWatchlist(item)}
                        className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors ${
                          saved
                            ? 'border-[var(--cinema-accent)] text-[var(--cinema-accent)]'
                            : 'border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                        }`}
                      >
                        <Bookmark className="h-3 w-3" />
                        <span>{saved ? 'Saved' : 'Save'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
