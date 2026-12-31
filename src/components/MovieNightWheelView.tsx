import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Disc3,
  Plus,
  RotateCcw,
  Share2,
  Shuffle,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import type { MediaType, MovieSummary, WatchlistEntry } from '../types/movie';
import { buildWheelShareUrl, formatYear, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

interface MovieNightWheelViewProps {
  items: MovieSummary[];
  catalogPool: MovieSummary[];
  watchlistItems: WatchlistEntry[];
  onAddItem: (movie: MovieSummary) => void;
  onRemoveItem: (id: number, type: MediaType) => void;
  onSetItems: (items: MovieSummary[]) => void;
  onOpenDetails: (id: number, type: MediaType) => void;
}

const SLICE_PALETTE = [
  '#23281E',
  '#1C2129',
  '#2C261E',
  '#1E2A26',
  '#27202C',
  '#222B1B',
  '#1B2430',
  '#2F241F',
  '#1D2B22',
  '#28212D',
  '#262B1D',
  '#1E222B',
];

const MAX_ITEMS = 12;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeSlice(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

function shortenTitle(title: string, maxLen: number): string {
  const clean = title.trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

export function MovieNightWheelView({
  items,
  catalogPool,
  watchlistItems,
  onAddItem,
  onRemoveItem,
  onSetItems,
  onOpenDetails,
}: MovieNightWheelViewProps) {
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<MovieSummary | null>(null);
  const [copied, setCopied] = useState(false);
  const [selectedToAdd, setSelectedToAdd] = useState('');
  const spinTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current !== null) {
        window.clearTimeout(spinTimerRef.current);
      }
    };
  }, []);

  // Keep winner valid if user removes items
  useEffect(() => {
    if (winner && !items.some((i) => i.id === winner.id && (i.media_type ?? 'movie') === (winner.media_type ?? 'movie'))) {
      setWinner(null);
    }
  }, [items, winner]);

  const existingKeys = useMemo(
    () => new Set(items.map((i) => `${i.media_type === 'tv' ? 'tv' : 'movie'}:${i.id}`)),
    [items]
  );

  const availableToAdd = useMemo(() => {
    const merged = new Map<string, MovieSummary>();
    for (const entry of [...watchlistItems, ...catalogPool]) {
      const type: MediaType = entry.media_type === 'tv' ? 'tv' : 'movie';
      const key = `${type}:${entry.id}`;
      if (!existingKeys.has(key) && !merged.has(key)) {
        merged.set(key, { ...entry, media_type: type });
      }
    }
    return [...merged.values()].sort((a, b) => a.title.localeCompare(b.title));
  }, [watchlistItems, catalogPool, existingKeys]);

  const sliceAngle = items.length > 0 ? 360 / items.length : 360;
  const maxLabelLen = items.length >= 10 ? 12 : items.length >= 7 ? 15 : 18;

  const spinWheel = (poolOverride?: MovieSummary[]) => {
    const activePool = poolOverride ?? items;
    if (spinning || activePool.length < 2) return;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const count = activePool.length;
    const arc = 360 / count;
    const winnerIdx = Math.floor(Math.random() * count);
    const jitter = (Math.random() - 0.5) * arc * 0.45;
    const targetSliceCenter = (winnerIdx + 0.5) * arc + jitter;
    const desiredMod = (360 - (targetSliceCenter % 360) + 360) % 360;
    const currentMod = ((rotation % 360) + 360) % 360;
    const delta = (desiredMod - currentMod + 360) % 360;
    const nextRotation = rotation + (prefersReduced ? delta : 360 * 6 + delta);

    setWinner(null);
    setSpinning(true);
    setRotation(nextRotation);

    if (spinTimerRef.current !== null) window.clearTimeout(spinTimerRef.current);
    spinTimerRef.current = window.setTimeout(
      () => {
        setSpinning(false);
        setWinner(activePool[winnerIdx]);
      },
      prefersReduced ? 50 : 4200
    );
  };

  const handleRemoveWinnerAndSpin = () => {
    if (!winner) return;
    const wType: MediaType = winner.media_type === 'tv' ? 'tv' : 'movie';
    const remaining = items.filter(
      (i) => !(i.id === winner.id && (i.media_type === 'tv' ? 'tv' : 'movie') === wType)
    );
    onSetItems(remaining);
    setWinner(null);
    if (remaining.length >= 2) {
      window.setTimeout(() => spinWheel(remaining), 80);
    }
  };

  const handleCopyShareLink = async () => {
    const refs = items.map((i) => ({
      id: i.id,
      media_type: (i.media_type === 'tv' ? 'tv' : 'movie') as MediaType,
    }));
    try {
      await navigator.clipboard.writeText(buildWheelShareUrl(refs));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const handleAddSelected = () => {
    if (!selectedToAdd || items.length >= MAX_ITEMS) return;
    const [type, idStr] = selectedToAdd.split(':');
    const found = availableToAdd.find(
      (c) => (c.media_type === 'tv' ? 'tv' : 'movie') === type && String(c.id) === idStr
    );
    if (found) {
      onAddItem(found);
      setSelectedToAdd('');
    }
  };

  const handleLoadWatchlist = () => {
    const unwatched = watchlistItems.filter((i) => !i.watched);
    const source = unwatched.length >= 2 ? unwatched : watchlistItems;
    onSetItems(source.slice(0, 8));
    setWinner(null);
  };

  const handleRandomSix = () => {
    const shuffled = [...catalogPool].sort(() => Math.random() - 0.5).slice(0, 6);
    onSetItems(shuffled);
    setWinner(null);
  };

  const winnerType: MediaType = winner?.media_type === 'tv' ? 'tv' : 'movie';

  return (
    <section className="mx-auto min-h-[70vh] w-full max-w-[1360px] px-5 py-12 sm:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--cinema-border)] pb-6">
        <div>
          <h1 className="font-display flex items-center gap-3 text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
            <Disc3 className="h-8 w-8 text-[var(--cinema-accent)]" />
            <span>Movie Night Wheel</span>
          </h1>
          <p className="mt-2 max-w-[60ch] text-sm text-[var(--cinema-muted)]">
            Add up to {MAX_ITEMS} movies or TV shows, spin to settle the pick, or share the exact
            wheel link with friends.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRandomSix}
            className="inline-flex h-10 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3.5 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
          >
            <Shuffle className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
            <span>Random 6</span>
          </button>

          {watchlistItems.length >= 2 && (
            <button
              type="button"
              onClick={handleLoadWatchlist}
              className="inline-flex h-10 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3.5 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
            >
              <span>Load Watchlist</span>
            </button>
          )}

          {items.length > 0 && (
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="inline-flex h-10 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] px-3.5 text-xs font-semibold text-[var(--cinema-accent)] hover:bg-[var(--cinema-accent)] hover:text-[var(--cinema-accent-ink)]"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
              <span>{copied ? 'Wheel Link Copied' : 'Share Wheel'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        {/* Wheel Stage */}
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-6 py-10">
          {items.length < 2 ? (
            <div className="flex min-h-[340px] flex-col items-center justify-center text-center">
              <Disc3 className="h-12 w-12 text-[var(--cinema-faint)]" strokeWidth={1.3} />
              <p className="font-display mt-4 text-xl font-semibold text-[var(--cinema-ink)]">
                Add at least 2 titles to spin
              </p>
              <p className="mt-2 max-w-sm text-sm text-[var(--cinema-muted)]">
                Use the contender list or click Random 6 to fill your Movie Night wheel instantly.
              </p>
              <button
                type="button"
                onClick={handleRandomSix}
                className="mt-5 h-10 cursor-pointer rounded-lg bg-[var(--cinema-accent)] px-5 text-sm font-semibold text-[var(--cinema-accent-ink)]"
              >
                Populate Random 6
              </button>
            </div>
          ) : (
            <div className="relative flex w-full max-w-[440px] flex-col items-center">
              {/* Top Pointer */}
              <div
                aria-hidden="true"
                className="relative z-20 -mb-4 h-0 w-0 border-x-[14px] border-t-[26px] border-x-transparent border-t-[#A3E635] drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
              />

              {/* Rotating SVG Wheel */}
              <div className="relative aspect-square w-full">
                <svg
                  viewBox="0 0 400 400"
                  role="img"
                  aria-label={`Decision wheel with ${items.length} titles`}
                  className="h-full w-full drop-shadow-2xl"
                  style={{
                    transform: `rotate(${rotation}deg)`,
                    transition: spinning
                      ? 'transform 4.2s cubic-bezier(0.16, 1, 0.3, 1)'
                      : 'transform 0.1s linear',
                  }}
                >
                  <circle cx="200" cy="200" r="196" fill="#0B0B0D" stroke="#A3E635" strokeOpacity="0.4" strokeWidth="3" />
                  {items.map((item, idx) => {
                    const start = idx * sliceAngle;
                    const end = (idx + 1) * sliceAngle;
                    const mid = start + sliceAngle / 2;
                    const fill = SLICE_PALETTE[idx % SLICE_PALETTE.length];
                    const isWinnerSlice =
                      winner &&
                      winner.id === item.id &&
                      (winner.media_type ?? 'movie') === (item.media_type ?? 'movie');
                    const textAngle = mid - 90;
                    return (
                      <g key={`${item.media_type ?? 'movie'}-${item.id}`}>
                        <path
                          d={describeSlice(200, 200, 190, start, end)}
                          fill={isWinnerSlice ? '#A3E635' : fill}
                          stroke="#0A0A0B"
                          strokeWidth="2"
                        />
                        <g transform={`translate(200, 200) rotate(${textAngle})`}>
                          <text
                            x="114"
                            y="4"
                            textAnchor="middle"
                            fill={isWinnerSlice ? '#0A0A0B' : '#F4F4F5'}
                            fontSize={items.length >= 10 ? '11' : '12.5'}
                            fontWeight="600"
                            style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
                          >
                            {shortenTitle(item.title, maxLabelLen)}
                          </text>
                        </g>
                      </g>
                    );
                  })}
                  <circle cx="200" cy="200" r="38" fill="#0A0A0B" stroke="#A3E635" strokeWidth="2.5" />
                </svg>

                {/* Center Spin Trigger */}
                <button
                  type="button"
                  disabled={spinning}
                  onClick={() => spinWheel()}
                  className="font-display absolute left-1/2 top-1/2 flex h-[70px] w-[70px] -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-[var(--cinema-accent)] text-xs font-bold tracking-[0.12em] text-[var(--cinema-accent-ink)] shadow-lg transition-transform hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {spinning ? '...' : 'SPIN'}
                </button>
              </div>

              <button
                type="button"
                disabled={spinning}
                onClick={() => spinWheel()}
                className="mt-7 inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg bg-[var(--cinema-accent)] px-7 text-sm font-semibold text-[var(--cinema-accent-ink)] transition-colors hover:bg-[var(--cinema-accent-bright)] disabled:opacity-60"
              >
                <RotateCcw className={`h-4 w-4 ${spinning ? 'animate-spin' : ''}`} />
                <span>{spinning ? 'Spinning...' : winner ? 'Spin Again' : 'Spin the Wheel'}</span>
              </button>
            </div>
          )}

          {/* Winner Reveal */}
          {winner && !spinning && (
            <div className="mt-8 flex w-full max-w-lg flex-col gap-4 rounded-xl border border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] p-5 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() => onOpenDetails(winner.id, winnerType)}
                className="w-[74px] shrink-0 cursor-pointer overflow-hidden rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface-subtle)]"
              >
                <div className="aspect-[2/3]">
                  <SafeImage
                    src={tmdbImageUrl(winner.poster_path, 'w185')}
                    alt={winner.title}
                    label={winner.title}
                    className="h-full w-full object-cover"
                  />
                </div>
              </button>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--cinema-accent)]">
                  <Trophy className="h-3.5 w-3.5" />
                  <span>Tonight&apos;s Winner</span>
                </p>
                <h2 className="font-display mt-1 truncate text-xl font-bold text-[var(--cinema-ink)]">
                  {winner.title}
                </h2>
                <p className="font-data mt-0.5 text-xs text-[var(--cinema-muted)]">
                  {winnerType === 'tv' ? 'TV Series' : 'Movie'}
                  {formatYear(winner.release_date) ? ` · ${formatYear(winner.release_date)}` : ''}
                  {winner.vote_average > 0 ? ` · ${winner.vote_average.toFixed(1)} / 10` : ''}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenDetails(winner.id, winnerType)}
                    className="h-9 cursor-pointer rounded-lg bg-[var(--cinema-accent)] px-3.5 text-xs font-semibold text-[var(--cinema-accent-ink)]"
                  >
                    View Details
                  </button>
                  {items.length > 2 && (
                    <button
                      type="button"
                      onClick={handleRemoveWinnerAndSpin}
                      className="h-9 cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
                    >
                      Eliminate &amp; Spin
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Contenders Panel */}
        <aside className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--cinema-border)] pb-4">
            <h2 className="font-display text-lg font-semibold text-[var(--cinema-ink)]">
              Contenders ({items.length}/{MAX_ITEMS})
            </h2>
            {items.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onSetItems([]);
                  setWinner(null);
                }}
                className="inline-flex cursor-pointer items-center gap-1 text-xs text-[var(--cinema-muted)] hover:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>

          <div className="mt-4 flex gap-2">
            <select
              aria-label="Add title to decision wheel"
              value={selectedToAdd}
              disabled={items.length >= MAX_ITEMS}
              onChange={(e) => setSelectedToAdd(e.target.value)}
              className="h-10 min-w-0 flex-1 cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-xs text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none disabled:opacity-50"
            >
              <option value="">
                {items.length >= MAX_ITEMS ? 'Wheel is full (12 max)' : 'Add movie or TV show...'}
              </option>
              {availableToAdd.map((entry) => {
                const type: MediaType = entry.media_type === 'tv' ? 'tv' : 'movie';
                return (
                  <option key={`${type}:${entry.id}`} value={`${type}:${entry.id}`}>
                    {entry.title} ({type === 'tv' ? 'TV' : 'Movie'})
                  </option>
                );
              })}
            </select>
            <button
              type="button"
              disabled={!selectedToAdd || items.length >= MAX_ITEMS}
              onClick={handleAddSelected}
              aria-label="Add selected title"
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <ul className="mt-4 divide-y divide-[var(--cinema-border)]">
            {items.length === 0 ? (
              <li className="py-8 text-center text-xs text-[var(--cinema-muted)]">
                No contenders added yet.
              </li>
            ) : (
              items.map((item) => {
                const type: MediaType = item.media_type === 'tv' ? 'tv' : 'movie';
                return (
                  <li key={`${type}-${item.id}`} className="flex items-center gap-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => onOpenDetails(item.id, type)}
                      className="h-11 w-8 shrink-0 cursor-pointer overflow-hidden rounded bg-[var(--cinema-surface-subtle)]"
                    >
                      <SafeImage
                        src={tmdbImageUrl(item.poster_path, 'w185')}
                        alt={item.title}
                        label=""
                        className="h-full w-full object-cover"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenDetails(item.id, type)}
                      className="min-w-0 flex-1 cursor-pointer text-left"
                    >
                      <p className="truncate text-sm font-medium text-[var(--cinema-ink)] hover:text-[var(--cinema-accent)]">
                        {item.title}
                      </p>
                      <p className="font-data text-[11px] text-[var(--cinema-faint)]">
                        {type === 'tv' ? 'TV' : 'Movie'}
                        {formatYear(item.release_date) ? ` · ${formatYear(item.release_date)}` : ''}
                      </p>
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${item.title} from wheel`}
                      onClick={() => onRemoveItem(item.id, type)}
                      className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--cinema-faint)] hover:bg-red-500/10 hover:text-red-400"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </aside>
      </div>
    </section>
  );
}
