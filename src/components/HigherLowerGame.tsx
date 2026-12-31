import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, DollarSign, RotateCcw, Star, Trophy } from 'lucide-react';
import { formatYear, tmdbImageUrl } from '../lib/format';
import type { MediaType, TrackerCatalogItem } from '../types/movie';
import { SafeImage } from './SafeImage';

interface HigherLowerGameProps {
  catalog: TrackerCatalogItem[];
  onOpenDetails: (id: number, mediaType: MediaType) => void;
  onNotify?: (msg: string) => void;
}

type HLMode = 'box_office' | 'rating';

const BEST_KEY = 'fm_cinema_hl_best_v1';

function readBest(): { box_office: number; rating: number } {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    if (!raw) return { box_office: 0, rating: 0 };
    const parsed = JSON.parse(raw) as Partial<{ box_office: number; rating: number }>;
    return {
      box_office: typeof parsed.box_office === 'number' ? parsed.box_office : 0,
      rating: typeof parsed.rating === 'number' ? parsed.rating : 0,
    };
  } catch {
    return { box_office: 0, rating: 0 };
  }
}

function formatMoney(n: number): string {
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  return `$${n.toLocaleString()}`;
}

function pickRandomExcluding(pool: TrackerCatalogItem[], excludeId?: number): TrackerCatalogItem {
  const candidates = pool.filter((item) => item.id !== excludeId);
  const src = candidates.length > 0 ? candidates : pool;
  return src[Math.floor(Math.random() * src.length)];
}

export function HigherLowerGame({ catalog, onOpenDetails, onNotify }: HigherLowerGameProps) {
  const [mode, setMode] = useState<HLMode>('box_office');
  const [best, setBest] = useState<{ box_office: number; rating: number }>(() => readBest());
  const [streak, setStreak] = useState(0);
  const [status, setStatus] = useState<'playing' | 'revealed' | 'lost'>('playing');
  const [lastGuessCorrect, setLastGuessCorrect] = useState<boolean | null>(null);

  const eligiblePool = useMemo(() => {
    if (mode === 'box_office') {
      return catalog.filter((item) => (item.revenue ?? 0) > 0);
    }
    return catalog.filter((item) => item.vote_average > 0);
  }, [catalog, mode]);

  const [pair, setPair] = useState<{ left: TrackerCatalogItem | null; right: TrackerCatalogItem | null }>({
    left: null,
    right: null,
  });

  const startRound = useCallback(
    (pool: TrackerCatalogItem[]) => {
      if (pool.length < 2) {
        setPair({ left: null, right: null });
        return;
      }
      const left = pickRandomExcluding(pool);
      const right = pickRandomExcluding(pool, left.id);
      setPair({ left, right });
      setStreak(0);
      setStatus('playing');
      setLastGuessCorrect(null);
    },
    []
  );

  useEffect(() => {
    startRound(eligiblePool);
  }, [eligiblePool, startRound]);

  const getValue = useCallback(
    (item: TrackerCatalogItem) => (mode === 'box_office' ? item.revenue ?? 0 : item.vote_average),
    [mode]
  );

  const formatMetric = useCallback(
    (item: TrackerCatalogItem) =>
      mode === 'box_office'
        ? formatMoney(item.revenue ?? 0)
        : `${item.vote_average.toFixed(1)} / 10`,
    [mode]
  );

  const handleGuess = useCallback(
    (choice: 'higher' | 'lower') => {
      if (status !== 'playing' || !pair.left || !pair.right) return;
      const lv = getValue(pair.left);
      const rv = getValue(pair.right);
      const isCorrect =
        choice === 'higher' ? rv >= lv : rv <= lv;

      setLastGuessCorrect(isCorrect);

      if (isCorrect) {
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        setStatus('revealed');
        if (nextStreak > best[mode]) {
          const updated = { ...best, [mode]: nextStreak };
          setBest(updated);
          try {
            window.localStorage.setItem(BEST_KEY, JSON.stringify(updated));
          } catch {
            // ignore
          }
          onNotify?.(`New ${mode === 'box_office' ? 'Box Office' : 'Rating'} streak: ${nextStreak}!`);
        }
        window.setTimeout(() => {
          setPair((curr) => {
            if (!curr.right) return curr;
            return {
              left: curr.right,
              right: pickRandomExcluding(eligiblePool, curr.right.id),
            };
          });
          setStatus('playing');
          setLastGuessCorrect(null);
        }, 1200);
      } else {
        setStatus('lost');
      }
    },
    [best, eligiblePool, getValue, mode, onNotify, pair.left, pair.right, status, streak]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (status !== 'playing') return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        handleGuess('higher');
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        handleGuess('lower');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleGuess, status]);

  if (eligiblePool.length < 2 || !pair.left || !pair.right) {
    return (
      <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-10 text-center">
        <p className="text-sm font-medium text-[var(--cinema-ink)]">
          Need at least two titles with {mode === 'box_office' ? 'box office revenue' : 'ratings'} to play.
        </p>
        <p className="mt-1 text-xs text-[var(--cinema-muted)]">
          Try switching to the {mode === 'box_office' ? 'Ratings' : 'Box Office'} showdown mode above.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-5 py-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMode('box_office')}
            className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold transition-colors ${
              mode === 'box_office'
                ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] text-[var(--cinema-muted)]'
            }`}
          >
            <DollarSign className="h-3.5 w-3.5" />
            <span>Box Office</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('rating')}
            className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold transition-colors ${
              mode === 'rating'
                ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] text-[var(--cinema-muted)]'
            }`}
          >
            <Star className="h-3.5 w-3.5" />
            <span>Ratings</span>
          </button>
        </div>

        <div className="flex items-center gap-5">
          <div className="text-right">
            <p className="font-data text-[10px] uppercase tracking-wider text-[var(--cinema-faint)]">
              Streak
            </p>
            <p className="font-data text-xl font-bold text-[var(--cinema-accent)]">{streak}</p>
          </div>
          <div className="h-8 w-px bg-[var(--cinema-border)]" />
          <div className="text-right">
            <p className="font-data inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-[var(--cinema-faint)]">
              <Trophy className="h-3 w-3 text-amber-400" />
              <span>Best</span>
            </p>
            <p className="font-data text-xl font-bold text-[var(--cinema-ink)]">{best[mode]}</p>
          </div>
        </div>
      </div>

      <div className="grid items-stretch gap-5 md:grid-cols-2">
        {/* Known card */}
        <div className="relative overflow-hidden rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)]">
          <div className="relative aspect-[16/10] w-full bg-[var(--cinema-surface-subtle)]">
            <SafeImage
              src={tmdbImageUrl(pair.left.backdrop_path || pair.left.poster_path, 'w780')}
              alt={pair.left.title}
              label={pair.left.title}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/15" />
            <div className="absolute inset-x-0 bottom-0 p-6">
              <p className="font-data text-xs uppercase tracking-wider text-zinc-300">
                {pair.left.media_type === 'tv' ? 'TV Series' : 'Movie'} · {formatYear(pair.left.release_date)}
              </p>
              <button
                type="button"
                onClick={() => onOpenDetails(pair.left!.id, pair.left!.media_type)}
                className="font-display mt-1 cursor-pointer text-left text-2xl font-bold text-white hover:underline sm:text-3xl"
              >
                {pair.left.title}
              </button>
              <p className="mt-4 font-data text-xs text-zinc-400">
                {mode === 'box_office' ? 'Worldwide Box Office' : 'Audience Rating'}
              </p>
              <p className="font-data text-3xl font-bold text-[var(--cinema-accent)] sm:text-4xl">
                {formatMetric(pair.left)}
              </p>
            </div>
          </div>
        </div>

        {/* Challenger card */}
        <div
          className={`relative overflow-hidden rounded-2xl border bg-[var(--cinema-surface)] transition-colors ${
            status === 'revealed'
              ? 'border-emerald-400'
              : status === 'lost'
              ? 'border-red-400'
              : 'border-[var(--cinema-border)]'
          }`}
        >
          <div className="relative aspect-[16/10] w-full bg-[var(--cinema-surface-subtle)]">
            <SafeImage
              src={tmdbImageUrl(pair.right.backdrop_path || pair.right.poster_path, 'w780')}
              alt={pair.right.title}
              label={pair.right.title}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/45 to-black/20" />
            <div className="absolute inset-x-0 bottom-0 p-6">
              <p className="font-data text-xs uppercase tracking-wider text-zinc-300">
                {pair.right.media_type === 'tv' ? 'TV Series' : 'Movie'} · {formatYear(pair.right.release_date)}
              </p>
              <button
                type="button"
                onClick={() => onOpenDetails(pair.right!.id, pair.right!.media_type)}
                className="font-display mt-1 cursor-pointer text-left text-2xl font-bold text-white hover:underline sm:text-3xl"
              >
                {pair.right.title}
              </button>

              {status === 'playing' ? (
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleGuess('higher')}
                    className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-[var(--cinema-accent)] px-5 text-sm font-semibold text-[var(--cinema-accent-ink)]"
                  >
                    <ArrowUp className="h-4 w-4" />
                    <span>Higher</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGuess('lower')}
                    className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-white/30 bg-black/60 px-5 text-sm font-semibold text-white hover:border-[var(--cinema-accent)]"
                  >
                    <ArrowDown className="h-4 w-4" />
                    <span>Lower</span>
                  </button>
                  <span className="font-data hidden text-[11px] text-zinc-300 sm:inline">
                    or use ↑ / ↓ keys
                  </span>
                </div>
              ) : (
                <div className="mt-4">
                  <p className="font-data text-xs text-zinc-300">
                    {lastGuessCorrect ? 'Spot on!' : 'Streak ended'}
                  </p>
                  <p
                    className={`font-data text-3xl font-bold sm:text-4xl ${
                      lastGuessCorrect ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {formatMetric(pair.right)}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {status === 'lost' && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-400/40 bg-[var(--cinema-surface)] px-5 py-4">
          <div>
            <p className="font-display text-lg font-bold text-[var(--cinema-ink)]">
              Game Over — Final Streak: {streak}
            </p>
            <p className="text-xs text-[var(--cinema-muted)]">
              {pair.right.title} ({formatMetric(pair.right)}) vs. {pair.left.title} ({formatMetric(pair.left)}).
            </p>
          </div>
          <button
            type="button"
            onClick={() => startRound(eligiblePool)}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-[var(--cinema-accent)] px-5 text-xs font-semibold text-[var(--cinema-accent-ink)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Play Again</span>
          </button>
        </div>
      )}
    </div>
  );
}
