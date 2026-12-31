import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Flame,
  History,
  Trophy,
  XCircle,
} from 'lucide-react';
import type { MediaType, TrackerCatalogItem } from '../types/movie';
import { formatYear, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

interface TimelineOrderGameProps {
  catalog: TrackerCatalogItem[];
  onOpenDetails: (id: number, type: MediaType) => void;
  onNotify?: (msg: string) => void;
}

const STATS_KEY = 'fm_cinema_timeline_game_v1';

interface Stats {
  bestScore: number;
  bestStreak: number;
  played: number;
  perfect: number;
}

function readStats(): Stats {
  try {
    const raw = window.localStorage.getItem(STATS_KEY);
    if (!raw) return { bestScore: 0, bestStreak: 0, played: 0, perfect: 0 };
    const p = JSON.parse(raw) as Partial<Stats>;
    return {
      bestScore: typeof p.bestScore === 'number' ? p.bestScore : 0,
      bestStreak: typeof p.bestStreak === 'number' ? p.bestStreak : 0,
      played: typeof p.played === 'number' ? p.played : 0,
      perfect: typeof p.perfect === 'number' ? p.perfect : 0,
    };
  } catch {
    return { bestScore: 0, bestStreak: 0, played: 0, perfect: 0 };
  }
}

function yearOf(item: TrackerCatalogItem): number {
  const y = Number.parseInt(formatYear(item.release_date), 10);
  return Number.isFinite(y) ? y : 0;
}

function pickFour(catalog: TrackerCatalogItem[], roundIdx: number): TrackerCatalogItem[] {
  const dated = catalog.filter((c) => yearOf(c) > 1920);
  // Deduplicate by year so ordering is unambiguous
  const uniqueYears: TrackerCatalogItem[] = [];
  const usedYears = new Set<number>();
  const offset = (roundIdx * 5) % Math.max(1, dated.length);
  for (let i = 0; i < dated.length; i += 1) {
    const item = dated[(offset + i * 3) % dated.length];
    const y = yearOf(item);
    if (!usedYears.has(y)) {
      usedYears.add(y);
      uniqueYears.push(item);
    }
    if (uniqueYears.length === 4) break;
  }
  // Shuffle deterministically per round
  const arr = [...uniqueYears];
  arr.sort((a, b) => ((a.id * 29 + roundIdx * 17) % 97) - ((b.id * 29 + roundIdx * 17) % 97));
  return arr;
}

export function TimelineOrderGame({ catalog, onOpenDetails, onNotify }: TimelineOrderGameProps) {
  const [stats, setStats] = useState<Stats>(() => readStats());
  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [submitted, setSubmitted] = useState(false);

  const initialFour = useMemo(() => pickFour(catalog, roundIdx), [catalog, roundIdx]);
  const [order, setOrder] = useState<TrackerCatalogItem[]>(initialFour);

  // Sync order when round changes
  const activeOrder =
    order.length === initialFour.length &&
    order.every((o) => initialFour.some((f) => f.id === o.id && f.media_type === o.media_type))
      ? order
      : initialFour;

  const correctOrder = useMemo(
    () => [...activeOrder].sort((a, b) => yearOf(a) - yearOf(b)),
    [activeOrder]
  );

  const saveStats = (next: Stats) => {
    setStats(next);
    try {
      window.localStorage.setItem(STATS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  if (initialFour.length < 4) {
    return (
      <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-10 text-center text-sm text-[var(--cinema-muted)]">
        Need at least 4 catalog titles from distinct release years to play Timeline Order.
      </div>
    );
  }

  const move = (idx: number, dir: -1 | 1) => {
    if (submitted) return;
    const target = idx + dir;
    if (target < 0 || target >= activeOrder.length) return;
    const next = [...activeOrder];
    [next[idx], next[target]] = [next[target], next[idx]];
    setOrder(next);
  };

  const correctPositions = activeOrder.filter(
    (item, idx) => item.id === correctOrder[idx].id && item.media_type === correctOrder[idx].media_type
  ).length;
  const isPerfect = correctPositions === 4;

  const handleCheck = () => {
    if (submitted) return;
    setSubmitted(true);
    const pts = isPerfect ? 250 + streak * 40 : correctPositions * 40;
    const nextScore = score + pts;
    const nextStreak = isPerfect ? streak + 1 : 0;
    setScore(nextScore);
    setStreak(nextStreak);
    saveStats({
      bestScore: Math.max(stats.bestScore, nextScore),
      bestStreak: Math.max(stats.bestStreak, nextStreak),
      played: stats.played + 1,
      perfect: stats.perfect + (isPerfect ? 1 : 0),
    });
    if (isPerfect) onNotify?.(`Perfect chronology! +${pts} pts`);
  };

  const handleNext = () => {
    const nextIdx = roundIdx + 1;
    setRoundIdx(nextIdx);
    setOrder(pickFour(catalog, nextIdx));
    setSubmitted(false);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
          <p className="text-xs text-[var(--cinema-faint)]">Session Score</p>
          <p className="font-data mt-1 text-2xl font-bold text-[var(--cinema-accent)]">{score}</p>
        </div>
        <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
          <p className="text-xs text-[var(--cinema-faint)]">Perfect Streak</p>
          <p className="font-data mt-1 flex items-center gap-1.5 text-2xl font-bold text-[var(--cinema-ink)]">
            <Flame className="h-5 w-5 text-amber-400" />
            {streak}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
          <p className="text-xs text-[var(--cinema-faint)]">Best Score</p>
          <p className="font-data mt-1 flex items-center gap-1.5 text-2xl font-bold text-[var(--cinema-ink)]">
            <Trophy className="h-4 w-4 text-[var(--cinema-accent)]" />
            {stats.bestScore}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
          <p className="text-xs text-[var(--cinema-faint)]">Perfect Rounds</p>
          <p className="font-data mt-1 text-2xl font-bold text-[var(--cinema-ink)]">
            {stats.perfect}/{stats.played}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--cinema-border)] pb-4">
          <div>
            <p className="font-data flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--cinema-accent)]">
              <History className="h-3.5 w-3.5" />
              Round {roundIdx + 1} · Oldest to Newest
            </p>
            <p className="mt-1 text-xs text-[var(--cinema-muted)]">
              Arrange these 4 titles from earliest release (#1) to most recent (#4).
            </p>
          </div>
          {!submitted ? (
            <button
              type="button"
              onClick={handleCheck}
              className="h-10 cursor-pointer rounded-lg bg-[var(--cinema-accent)] px-5 text-xs font-semibold text-[var(--cinema-accent-ink)] hover:bg-[var(--cinema-accent-bright)]"
            >
              Lock In Order
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--cinema-accent)] px-5 text-xs font-semibold text-[var(--cinema-accent-ink)]"
            >
              <span>Next Round</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <ol className="mt-5 space-y-3">
          {activeOrder.map((item, idx) => {
            const rightItem = correctOrder[idx];
            const isSlotRight =
              submitted && item.id === rightItem.id && item.media_type === rightItem.media_type;
            return (
              <li
                key={`${item.media_type}:${item.id}`}
                className={`flex items-center gap-4 rounded-xl border p-3 transition-colors ${
                  submitted
                    ? isSlotRight
                      ? 'border-emerald-400/80 bg-emerald-500/10'
                      : 'border-red-400/70 bg-red-500/10'
                    : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)]'
                }`}
              >
                <span className="font-data flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--cinema-surface)] text-xs font-bold text-[var(--cinema-accent)]">
                  #{idx + 1}
                </span>

                <button
                  type="button"
                  onClick={() => onOpenDetails(item.id, item.media_type)}
                  className="h-14 w-10 shrink-0 cursor-pointer overflow-hidden rounded bg-[var(--cinema-surface)]"
                >
                  <SafeImage
                    src={tmdbImageUrl(item.poster_path, 'w185')}
                    alt={item.title}
                    label=""
                    className="h-full w-full object-cover"
                  />
                </button>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[var(--cinema-ink)]">{item.title}</p>
                  <p className="font-data mt-0.5 text-xs text-[var(--cinema-muted)]">
                    {item.media_type === 'tv' ? 'TV Series' : 'Movie'}
                    {submitted ? ` · Released ${yearOf(item)}` : ' · Year hidden'}
                  </p>
                </div>

                {submitted ? (
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-data text-sm font-bold text-[var(--cinema-ink)]">
                      {yearOf(item)}
                    </span>
                    {isSlotRight ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                    ) : (
                      <XCircle className="h-5 w-5 text-red-400" />
                    )}
                  </div>
                ) : (
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => move(idx, -1)}
                      aria-label={`Move ${item.title} earlier`}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)] disabled:opacity-30"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === activeOrder.length - 1}
                      onClick={() => move(idx, 1)}
                      aria-label={`Move ${item.title} later`}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)] disabled:opacity-30"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        {submitted && (
          <div className="mt-5 rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-4 text-xs text-[var(--cinema-muted)]">
            <span className={`font-bold ${isPerfect ? 'text-emerald-400' : 'text-[var(--cinema-accent)]'}`}>
              {isPerfect
                ? '4/4 Exact Match!'
                : `${correctPositions}/4 in the right spot.`}
            </span>{' '}
            Correct chronological order:{' '}
            {correctOrder.map((c) => `${c.title} (${yearOf(c)})`).join(' → ')}.
          </div>
        )}
      </div>
    </div>
  );
}
