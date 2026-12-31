import { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, Flame, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import type { MediaType, TrackerCatalogItem } from '../types/movie';
import { formatYear, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

interface BlindRankGameProps {
  catalog: TrackerCatalogItem[];
  onOpenDetails: (id: number, type: MediaType) => void;
  onNotify?: (msg: string) => void;
}

const STORAGE_KEY = 'fm_cinema_blind_rank_v1';

interface BlindRankStats {
  bestScore: number;
  perfectRounds: number;
  roundsPlayed: number;
  streak: number;
}

function readStats(): BlindRankStats {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { bestScore: 0, perfectRounds: 0, roundsPlayed: 0, streak: 0 };
    const p = JSON.parse(raw) as Partial<BlindRankStats>;
    return {
      bestScore: typeof p.bestScore === 'number' ? p.bestScore : 0,
      perfectRounds: typeof p.perfectRounds === 'number' ? p.perfectRounds : 0,
      roundsPlayed: typeof p.roundsPlayed === 'number' ? p.roundsPlayed : 0,
      streak: typeof p.streak === 'number' ? p.streak : 0,
    };
  } catch {
    return { bestScore: 0, perfectRounds: 0, roundsPlayed: 0, streak: 0 };
  }
}

function pickFiveTitles(catalog: TrackerCatalogItem[]): TrackerCatalogItem[] {
  const usable = catalog.filter((c) => c.vote_average > 0);
  const copy = [...usable];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  const picked: TrackerCatalogItem[] = [];
  const usedScores = new Set<string>();
  for (const item of copy) {
    const bucket = item.vote_average.toFixed(1);
    if (!usedScores.has(bucket)) {
      usedScores.add(bucket);
      picked.push(item);
      if (picked.length === 5) break;
    }
  }
  return picked.length === 5 ? picked : copy.slice(0, 5);
}

export function BlindRankGame({ catalog, onOpenDetails, onNotify }: BlindRankGameProps) {
  const [stats, setStats] = useState<BlindRankStats>(() => readStats());
  const [deck, setDeck] = useState<TrackerCatalogItem[]>(() => pickFiveTitles(catalog));
  const [slots, setSlots] = useState<Array<TrackerCatalogItem | null>>([null, null, null, null, null]);
  const [dealIndex, setDealIndex] = useState(0);
  const [recorded, setRecorded] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
    } catch {
      // ignore
    }
  }, [stats]);

  const startRound = useCallback(() => {
    setDeck(pickFiveTitles(catalog));
    setSlots([null, null, null, null, null]);
    setDealIndex(0);
    setRecorded(false);
  }, [catalog]);

  useEffect(() => {
    if (deck.length < 5 && catalog.length >= 5) {
      startRound();
    }
  }, [catalog.length, deck.length, startRound]);

  const isComplete = slots.every((s) => s !== null);
  const currentTitle = !isComplete ? deck[dealIndex] ?? null : null;

  const evaluation = useMemo(() => {
    if (!isComplete) return null;
    const filled = slots.filter((s): s is TrackerCatalogItem => s !== null);
    const trueOrder = [...filled].sort((a, b) => b.vote_average - a.vote_average);
    const trueRankMap = new Map<string, number>();
    trueOrder.forEach((item, idx) => trueRankMap.set(`${item.media_type}:${item.id}`, idx));

    let exactHits = 0;
    let totalScore = 0;
    const perSlot = filled.map((item, userIdx) => {
      const trueIdx = trueRankMap.get(`${item.media_type}:${item.id}`) ?? userIdx;
      const diff = Math.abs(userIdx - trueIdx);
      if (diff === 0) exactHits += 1;
      const pts = diff === 0 ? 100 : diff === 1 ? 60 : diff === 2 ? 25 : 0;
      totalScore += pts;
      return { item, userRank: userIdx + 1, trueRank: trueIdx + 1, diff, pts };
    });

    return { perSlot, exactHits, totalScore };
  }, [isComplete, slots]);

  useEffect(() => {
    if (!isComplete || !evaluation || recorded) return;
    setRecorded(true);
    const isGreat = evaluation.exactHits >= 3;
    setStats((prev) => ({
      bestScore: Math.max(prev.bestScore, evaluation.totalScore),
      perfectRounds: prev.perfectRounds + (evaluation.exactHits === 5 ? 1 : 0),
      roundsPlayed: prev.roundsPlayed + 1,
      streak: isGreat ? prev.streak + 1 : 0,
    }));
    if (evaluation.exactHits === 5) {
      onNotify?.('Perfect 500/500 Blind Rank! Every single slot nailed!');
    }
  }, [isComplete, evaluation, recorded, onNotify]);

  const handleAssignSlot = (slotIdx: number) => {
    if (!currentTitle || slots[slotIdx] !== null) return;
    setSlots((prev) => prev.map((s, i) => (i === slotIdx ? currentTitle : s)));
    setDealIndex((prev) => prev + 1);
  };

  if (catalog.length < 5) {
    return (
      <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-6 py-12 text-center text-sm text-[var(--cinema-muted)]">
        Need at least 5 catalog titles to play Blind-Rank Top 5.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
          <p className="text-xs text-[var(--cinema-faint)]">Best Score</p>
          <p className="font-data mt-1 text-2xl font-bold text-[var(--cinema-accent)]">
            {stats.bestScore} <span className="text-xs font-normal text-[var(--cinema-muted)]">/ 500</span>
          </p>
        </div>
        <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
          <p className="text-xs text-[var(--cinema-faint)]">Hot Streak (3+ hits)</p>
          <p className="font-data mt-1 flex items-center gap-1.5 text-2xl font-bold text-[var(--cinema-ink)]">
            <Flame className="h-5 w-5 text-amber-400" />
            <span>{stats.streak}</span>
          </p>
        </div>
        <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
          <p className="text-xs text-[var(--cinema-faint)]">Perfect 5/5s</p>
          <p className="font-data mt-1 flex items-center gap-1.5 text-2xl font-bold text-[var(--cinema-ink)]">
            <Trophy className="h-5 w-5 text-[var(--cinema-accent)]" />
            <span>{stats.perfectRounds}</span>
          </p>
        </div>
        <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
          <p className="text-xs text-[var(--cinema-faint)]">Rounds Played</p>
          <p className="font-data mt-1 text-2xl font-bold text-[var(--cinema-ink)]">{stats.roundsPlayed}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        {/* Current Card / Result Summary */}
        <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5">
          {currentTitle ? (
            <div className="flex flex-col items-center text-center">
              <span className="font-data rounded-md bg-[var(--cinema-accent-soft)] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--cinema-accent)]">
                Pick {dealIndex + 1} of 5 · Blind
              </span>
              <div className="mt-4 aspect-[2/3] w-44 overflow-hidden rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] shadow-xl">
                <SafeImage
                  src={tmdbImageUrl(currentTitle.poster_path, 'w342')}
                  alt={currentTitle.title}
                  label={currentTitle.title}
                  className="h-full w-full object-cover"
                />
              </div>
              <h2 className="font-display mt-4 text-xl font-bold text-[var(--cinema-ink)]">
                {currentTitle.title}
              </h2>
              <p className="font-data mt-1 text-xs text-[var(--cinema-muted)]">
                {currentTitle.media_type === 'tv' ? 'TV Series' : 'Movie'} ·{' '}
                {formatYear(currentTitle.release_date) || '—'}
              </p>
              {currentTitle.genres.length > 0 && (
                <p className="mt-2 text-xs text-[var(--cinema-faint)]">
                  {currentTitle.genres.slice(0, 3).join(' · ')}
                </p>
              )}
              <p className="mt-4 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 py-2 text-xs text-[var(--cinema-muted)]">
                Click an open rank slot (#1 highest rated to #5 lowest) on the right before seeing the remaining titles!
              </p>
            </div>
          ) : evaluation ? (
            <div className="flex flex-col items-center justify-center py-6 text-center">
              <Award className="h-12 w-12 text-[var(--cinema-accent)]" />
              <p className="font-data mt-3 text-xs font-bold uppercase tracking-widest text-[var(--cinema-accent)]">
                Round Complete
              </p>
              <h2 className="font-display mt-1 text-4xl font-extrabold text-[var(--cinema-ink)]">
                {evaluation.totalScore} / 500
              </h2>
              <p className="mt-2 text-sm text-[var(--cinema-muted)]">
                {evaluation.exactHits} of 5 exact placements against TMDb ratings
              </p>
              <button
                type="button"
                onClick={startRound}
                className="mt-6 inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-[var(--cinema-accent)] px-5 text-xs font-semibold text-[var(--cinema-accent-ink)] hover:bg-[var(--cinema-accent-bright)]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Deal New 5 Titles</span>
              </button>
            </div>
          ) : null}
        </div>

        {/* Rank Slots 1-5 */}
        <div className="space-y-3">
          {slots.map((slot, idx) => {
            const evalRow = evaluation?.perSlot[idx];
            const isExact = evalRow?.diff === 0;
            return (
              <div
                key={`rank-${idx}`}
                className={`flex items-center gap-4 rounded-2xl border p-3.5 transition-colors ${
                  slot === null
                    ? 'border-dashed border-[var(--cinema-border)] bg-[var(--cinema-surface)] hover:border-[var(--cinema-accent)]'
                    : isComplete
                    ? isExact
                      ? 'border-emerald-500/60 bg-emerald-500/10'
                      : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)]'
                    : 'border-[var(--cinema-accent)]/50 bg-[var(--cinema-surface)]'
                }`}
              >
                <div
                  className={`font-data flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-base font-extrabold ${
                    slot === null
                      ? 'bg-[var(--cinema-bg)] text-[var(--cinema-accent)]'
                      : isExact
                      ? 'bg-emerald-500 text-black'
                      : 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                  }`}
                >
                  #{idx + 1}
                </div>

                {slot ? (
                  <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenDetails(slot.id, slot.media_type)}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left group"
                    >
                      <div className="h-14 w-10 shrink-0 overflow-hidden rounded-md border border-[var(--cinema-border)] bg-[var(--cinema-bg)]">
                        <SafeImage
                          src={tmdbImageUrl(slot.poster_path, 'w185')}
                          alt={slot.title}
                          label={slot.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[var(--cinema-ink)] group-hover:text-[var(--cinema-accent)]">
                          {slot.title}
                        </p>
                        <p className="font-data text-xs text-[var(--cinema-muted)]">
                          {formatYear(slot.release_date) || '—'} ·{' '}
                          {isComplete ? `TMDb ★ ${slot.vote_average.toFixed(1)}` : 'Locked'}
                        </p>
                      </div>
                    </button>

                    {evalRow && (
                      <div className="shrink-0 text-right">
                        <span
                          className={`font-data inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                            isExact
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : 'bg-[var(--cinema-bg)] text-[var(--cinema-muted)]'
                          }`}
                        >
                          {isExact && <CheckCircle2 className="h-3 w-3" />}
                          <span>True #{evalRow.trueRank}</span>
                        </span>
                        <p className="font-data mt-1 text-[11px] font-semibold text-[var(--cinema-accent)]">
                          +{evalRow.pts} pts
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={!currentTitle}
                    onClick={() => handleAssignSlot(idx)}
                    className="flex flex-1 cursor-pointer items-center justify-between py-2 text-left text-sm font-medium text-[var(--cinema-muted)] hover:text-[var(--cinema-accent)] disabled:cursor-default"
                  >
                    <span>
                      {idx === 0
                        ? 'Lock into #1 (Highest TMDb Rating)'
                        : idx === 4
                        ? 'Lock into #5 (Lowest TMDb Rating)'
                        : `Lock into #${idx + 1}`}
                    </span>
                    <Sparkles className="h-4 w-4 text-[var(--cinema-accent)]" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
