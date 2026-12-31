import { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Flame, Lightbulb, Link2, RotateCcw, Trophy } from 'lucide-react';
import type { MediaType, TrackerCatalogItem } from '../types/movie';
import { formatYear, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

interface SixDegreesGameProps {
  catalog: TrackerCatalogItem[];
  onOpenDetails: (id: number, type: MediaType) => void;
  onNotify?: (msg: string) => void;
}

const STATS_KEY = 'fm_cinema_six_degrees_v1';

interface Stats {
  bestScore: number;
  streak: number;
  bestStreak: number;
  solved: number;
}

function readStats(): Stats {
  try {
    const raw = window.localStorage.getItem(STATS_KEY);
    if (!raw) return { bestScore: 0, streak: 0, bestStreak: 0, solved: 0 };
    const p = JSON.parse(raw) as Partial<Stats>;
    return {
      bestScore: typeof p.bestScore === 'number' ? p.bestScore : 0,
      streak: typeof p.streak === 'number' ? p.streak : 0,
      bestStreak: typeof p.bestStreak === 'number' ? p.bestStreak : 0,
      solved: typeof p.solved === 'number' ? p.solved : 0,
    };
  } catch {
    return { bestScore: 0, streak: 0, bestStreak: 0, solved: 0 };
  }
}

interface LinkReason {
  kind: 'cast' | 'director' | 'franchise' | 'genre' | 'decade';
  label: string;
}

function getSharedReason(a: TrackerCatalogItem, b: TrackerCatalogItem): LinkReason | null {
  if (a.id === b.id && a.media_type === b.media_type) return null;
  const castA = new Set(a.cast.map((c) => c.name));
  const sharedActor = b.cast.find((c) => castA.has(c.name));
  if (sharedActor) return { kind: 'cast', label: `Shared Cast: ${sharedActor.name}` };
  if (a.director && b.director && a.director === b.director) {
    return { kind: 'director', label: `Same Director: ${a.director}` };
  }
  if (a.collection && b.collection && a.collection.id === b.collection.id) {
    return { kind: 'franchise', label: `Franchise: ${a.collection.name}` };
  }
  const genreA = new Set(a.genres);
  const sharedGenre = b.genres.find((g) => genreA.has(g));
  if (sharedGenre) return { kind: 'genre', label: `Genre Bridge: ${sharedGenre}` };
  const decA = formatYear(a.release_date).slice(0, 3);
  const decB = formatYear(b.release_date).slice(0, 3);
  if (decA && decA === decB) return { kind: 'decade', label: `Era Bridge: ${decA}0s` };
  return null;
}

function pickPair(items: TrackerCatalogItem[], seed: number): [TrackerCatalogItem, TrackerCatalogItem] | null {
  if (items.length < 4) return null;
  // Prefer pairs with a real cast/director bridge for extra satisfaction
  const usable = items.filter((m) => m.cast.length > 0 || m.director);
  const pool = usable.length >= 4 ? usable : items;
  const start = pool[seed % pool.length];
  let bestTarget = pool[(seed * 7 + 3) % pool.length];
  if (bestTarget.id === start.id && bestTarget.media_type === start.media_type) {
    bestTarget = pool[(seed + 1) % pool.length];
  }
  return [start, bestTarget];
}

export function SixDegreesGame({ catalog, onOpenDetails, onNotify }: SixDegreesGameProps) {
  const [stats, setStats] = useState<Stats>(() => readStats());
  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [chain, setChain] = useState<Array<{ item: TrackerCatalogItem; via: string }>>([]);
  const [showHint, setShowHint] = useState(false);
  const [solved, setSolved] = useState(false);

  const pair = useMemo(() => pickPair(catalog, roundIdx * 3 + 1), [catalog, roundIdx]);
  const startItem = pair?.[0] ?? null;
  const targetItem = pair?.[1] ?? null;

  const currentTip = chain.length > 0 ? chain[chain.length - 1].item : startItem;

  const saveStats = (next: Stats) => {
    setStats(next);
    try {
      window.localStorage.setItem(STATS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const choices = useMemo(() => {
    if (!currentTip || !targetItem) return [];
    const visited = new Set([
      `${startItem?.media_type}:${startItem?.id}`,
      ...chain.map((c) => `${c.item.media_type}:${c.item.id}`),
    ]);
    const linked = catalog
      .filter((c) => !visited.has(`${c.media_type}:${c.id}`))
      .map((item) => ({ item, reason: getSharedReason(currentTip, item) }))
      .filter((x): x is { item: TrackerCatalogItem; reason: LinkReason } => x.reason !== null);

    // Prioritize direct target link if available, then cast/director/franchise
    const weight = (kind: LinkReason['kind']) =>
      kind === 'cast' ? 4 : kind === 'director' ? 3 : kind === 'franchise' ? 3 : kind === 'genre' ? 2 : 1;

    linked.sort((a, b) => {
      const aIsTarget = a.item.id === targetItem.id && a.item.media_type === targetItem.media_type ? 10 : 0;
      const bIsTarget = b.item.id === targetItem.id && b.item.media_type === targetItem.media_type ? 10 : 0;
      return bIsTarget + weight(b.reason.kind) - (aIsTarget + weight(a.reason.kind));
    });

    return linked.slice(0, 6);
  }, [catalog, currentTip, targetItem, startItem, chain]);

  const directHint = useMemo(() => {
    if (!currentTip || !targetItem) return 'Pick any shared actor, director, or genre bridge to move closer.';
    const direct = getSharedReason(currentTip, targetItem);
    if (direct) return `Direct jump available! Look for ${direct.label}.`;
    const commonGenre = currentTip.genres.find((g) => targetItem.genres.includes(g));
    if (commonGenre) return `Target shares the "${commonGenre}" genre — try a bridge film with ${targetItem.cast[0]?.name || commonGenre}.`;
    return `Target stars ${targetItem.cast[0]?.name || targetItem.director || 'a different cast'}. Jump through ${targetItem.genres[0] || 'a matching era'}!`;
  }, [currentTip, targetItem]);

  const handlePick = (item: TrackerCatalogItem, reason: LinkReason) => {
    if (solved || !targetItem) return;
    const nextChain = [...chain, { item, via: reason.label }];
    setChain(nextChain);

    const reachedTarget = item.id === targetItem.id && item.media_type === targetItem.media_type;
    if (reachedTarget) {
      const hops = nextChain.length;
      const bonus = Math.max(50, 300 - (hops - 1) * 60 - (showHint ? 40 : 0));
      const nextScore = score + bonus;
      const nextStreak = stats.streak + 1;
      setScore(nextScore);
      setSolved(true);
      saveStats({
        bestScore: Math.max(stats.bestScore, nextScore),
        streak: nextStreak,
        bestStreak: Math.max(stats.bestStreak, nextStreak),
        solved: stats.solved + 1,
      });
      onNotify?.(`Connected in ${hops} hop${hops === 1 ? '' : 's'}! +${bonus} pts`);
    } else if (nextChain.length >= 6) {
      onNotify?.('Max 6 hops reached — try another route!');
    }
  };

  const handleNextRound = () => {
    setRoundIdx((prev) => prev + 1);
    setChain([]);
    setShowHint(false);
    setSolved(false);
  };

  const handleUndo = () => {
    if (solved || chain.length === 0) return;
    setChain((prev) => prev.slice(0, -1));
  };

  if (!startItem || !targetItem) {
    return (
      <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-10 text-center text-sm text-[var(--cinema-muted)]">
        Need at least 4 catalog titles to play Six Degrees.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
          <p className="text-xs text-[var(--cinema-faint)]">Session Score</p>
          <p className="font-data mt-1 text-2xl font-bold text-[var(--cinema-accent)]">{score}</p>
        </div>
        <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
          <p className="text-xs text-[var(--cinema-faint)]">Best Score</p>
          <p className="font-data mt-1 flex items-center gap-1.5 text-2xl font-bold text-[var(--cinema-ink)]">
            <Trophy className="h-4 w-4 text-amber-400" />
            <span>{stats.bestScore}</span>
          </p>
        </div>
        <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
          <p className="text-xs text-[var(--cinema-faint)]">Current Streak</p>
          <p className="font-data mt-1 flex items-center gap-1.5 text-2xl font-bold text-[var(--cinema-ink)]">
            <Flame className="h-4 w-4 text-orange-400" />
            <span>{stats.streak}</span>
          </p>
        </div>
        <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
          <p className="text-xs text-[var(--cinema-faint)]">Total Solved</p>
          <p className="font-data mt-1 text-2xl font-bold text-[var(--cinema-ink)]">{stats.solved}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-1 min-w-[200px] items-center gap-3">
            <div className="h-20 w-14 shrink-0 overflow-hidden rounded-lg border border-[var(--cinema-border)]">
              <SafeImage
                src={tmdbImageUrl(startItem.poster_path, 'w185')}
                alt={startItem.title}
                label={startItem.title}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <p className="font-data text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--cinema-accent)]">
                Start Title
              </p>
              <button
                type="button"
                onClick={() => onOpenDetails(startItem.id, startItem.media_type)}
                className="font-display cursor-pointer text-left text-lg font-bold text-[var(--cinema-ink)] hover:text-[var(--cinema-accent)]"
              >
                {startItem.title}
              </button>
              <p className="font-data text-xs text-[var(--cinema-muted)]">
                {formatYear(startItem.release_date)} · {startItem.genres.slice(0, 2).join(', ')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[var(--cinema-accent)]">
            <Link2 className="h-5 w-5" />
            <span className="font-data text-xs font-bold uppercase">{chain.length} / 6 hops</span>
            <ArrowRight className="h-4 w-4" />
          </div>

          <div className="flex flex-1 min-w-[200px] items-center justify-end gap-3 text-right">
            <div className="min-w-0">
              <p className="font-data text-[10px] font-bold uppercase tracking-[0.12em] text-amber-400">
                Target Destination
              </p>
              <button
                type="button"
                onClick={() => onOpenDetails(targetItem.id, targetItem.media_type)}
                className="font-display cursor-pointer text-right text-lg font-bold text-[var(--cinema-ink)] hover:text-[var(--cinema-accent)]"
              >
                {targetItem.title}
              </button>
              <p className="font-data text-xs text-[var(--cinema-muted)]">
                {formatYear(targetItem.release_date)} · {targetItem.genres.slice(0, 2).join(', ')}
              </p>
            </div>
            <div className="h-20 w-14 shrink-0 overflow-hidden rounded-lg border border-amber-400/50">
              <SafeImage
                src={tmdbImageUrl(targetItem.poster_path, 'w185')}
                alt={targetItem.title}
                label={targetItem.title}
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>

        {chain.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[var(--cinema-border)] pt-4">
            <span className="font-data rounded-md bg-[var(--cinema-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--cinema-ink)]">
              {startItem.title}
            </span>
            {chain.map((step, i) => (
              <div key={`${step.item.id}-${i}`} className="flex items-center gap-2">
                <span className="font-data text-[10px] text-[var(--cinema-accent)]">→ {step.via} →</span>
                <span className="font-data rounded-md border border-[var(--cinema-accent)]/50 bg-[var(--cinema-accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--cinema-ink)]">
                  {step.item.title}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowHint((v) => !v)}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-xs font-medium text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]"
            >
              <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
              <span>{showHint ? 'Hide Hint' : 'Hint'}</span>
            </button>
            {chain.length > 0 && !solved && (
              <button
                type="button"
                onClick={handleUndo}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-xs font-medium text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Undo Hop</span>
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={handleNextRound}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--cinema-accent)] px-3.5 text-xs font-semibold text-[var(--cinema-accent-ink)]"
          >
            <span>{solved ? 'Next Connection' : 'Skip Pair'}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {showHint && (
          <p className="mt-3 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
            {directHint}
          </p>
        )}
      </div>

      {solved ? (
        <div className="rounded-2xl border border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] p-6 text-center space-y-2">
          <CheckCircle2 className="mx-auto h-9 w-9 text-[var(--cinema-accent)]" />
          <h3 className="font-display text-xl font-bold text-[var(--cinema-ink)]">
            Connected in {chain.length} hop{chain.length === 1 ? '' : 's'}!
          </h3>
          <p className="text-xs text-[var(--cinema-muted)]">
            You successfully linked {startItem.title} to {targetItem.title}. Ready for the next pair?
          </p>
        </div>
      ) : (
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.1em] text-[var(--cinema-faint)]">
            Choose next connected title from &ldquo;{currentTip?.title}&rdquo;
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {choices.map(({ item, reason }) => {
              const isGoal = item.id === targetItem.id && item.media_type === targetItem.media_type;
              return (
                <button
                  key={`${item.media_type}:${item.id}`}
                  type="button"
                  disabled={chain.length >= 6}
                  onClick={() => handlePick(item, reason)}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-left transition-all disabled:opacity-50 ${
                    isGoal
                      ? 'border-amber-400/70 bg-amber-400/10 hover:border-amber-400'
                      : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] hover:border-[var(--cinema-accent)]'
                  }`}
                >
                  <div className="h-16 w-11 shrink-0 overflow-hidden rounded-lg">
                    <SafeImage
                      src={tmdbImageUrl(item.poster_path, 'w92')}
                      alt={item.title}
                      label={item.title}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[var(--cinema-ink)]">{item.title}</p>
                    <p className="font-data mt-0.5 text-[11px] font-medium text-[var(--cinema-accent)]">
                      {reason.label}
                    </p>
                    {isGoal && (
                      <span className="font-data mt-1 inline-block rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                        Target!
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
