import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Flame,
  RotateCcw,
  ShieldAlert,
  Trophy,
  XCircle,
} from 'lucide-react';
import type { MediaType, TrackerCatalogItem } from '../types/movie';
import { formatYear, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

const STORAGE_KEY = 'fm_cinema_two_truths_v1';

interface TwoTruthsStats {
  bestScore: number;
  bestStreak: number;
  played: number;
}

interface StatementItem {
  text: string;
  isLie: boolean;
  truthNote?: string;
}

interface TwoTruthsRound {
  item: TrackerCatalogItem;
  statements: StatementItem[];
}

interface TwoTruthsGameProps {
  catalog: TrackerCatalogItem[];
  onOpenDetails: (id: number, type: MediaType) => void;
  onNotify?: (msg: string) => void;
}

function readStats(): TwoTruthsStats {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { bestScore: 0, bestStreak: 0, played: 0 };
    const p = JSON.parse(raw) as Partial<TwoTruthsStats>;
    return {
      bestScore: typeof p.bestScore === 'number' ? p.bestScore : 0,
      bestStreak: typeof p.bestStreak === 'number' ? p.bestStreak : 0,
      played: typeof p.played === 'number' ? p.played : 0,
    };
  } catch {
    return { bestScore: 0, bestStreak: 0, played: 0 };
  }
}

function buildRound(item: TrackerCatalogItem, pool: TrackerCatalogItem[]): TwoTruthsRound {
  const realYear = Number((item.release_date || '').slice(0, 4)) || 2022;
  const truths: Array<{ text: string; lieText: string; truthNote: string }> = [];

  if (item.director) {
    const altDirector =
      pool.find((p) => p.director && p.director !== item.director)?.director ?? 'Denis Villeneuve';
    truths.push({
      text: `Directed/created by ${item.director}.`,
      lieText: `Directed/created by ${altDirector}.`,
      truthNote: `Actually directed/created by ${item.director}.`,
    });
  }

  truths.push({
    text: `Premiered in ${realYear}.`,
    lieText: `Premiered in ${realYear + (realYear >= 2024 ? -3 : 3)}.`,
    truthNote: `Actually released in ${realYear}.`,
  });

  if (item.genres.length > 0) {
    const primaryGenre = item.genres[0];
    const fakeGenre = ['Western', 'Musical', 'Documentary', 'Sports', 'Biography'].find(
      (g) => !item.genres.includes(g)
    ) ?? 'Western';
    truths.push({
      text: `Listed under the ${primaryGenre} genre.`,
      lieText: `Listed primarily as a ${fakeGenre} title.`,
      truthNote: `Its actual genre tags are ${item.genres.join(', ')}.`,
    });
  }

  if (item.media_type === 'movie' && item.runtime > 0) {
    const fakeRt = item.runtime >= 140 ? item.runtime - 48 : item.runtime + 52;
    truths.push({
      text: `Runs approximately ${item.runtime} minutes.`,
      lieText: `Runs approximately ${fakeRt} minutes.`,
      truthNote: `Actual runtime is ${item.runtime} minutes.`,
    });
  }

  if ((item.production_countries?.length ?? 0) > 0) {
    const cName = item.production_countries![0].name;
    const altCountry =
      pool.flatMap((p) => p.production_countries ?? []).find((c) => c.name !== cName)?.name ??
      'Italy';
    truths.push({
      text: `Co-produced in ${cName}.`,
      lieText: `Co-produced in ${altCountry}.`,
      truthNote: `Actually produced in ${item.production_countries!.map((c) => c.name).join(', ')}.`,
    });
  }

  const picked = [...truths].sort(() => Math.random() - 0.5).slice(0, 3);
  const lieIdx = Math.floor(Math.random() * picked.length);

  const statements: StatementItem[] = picked.map((entry, idx) =>
    idx === lieIdx
      ? { text: entry.lieText, isLie: true, truthNote: entry.truthNote }
      : { text: entry.text, isLie: false }
  );

  return {
    item,
    statements: statements.sort(() => Math.random() - 0.5),
  };
}

export function TwoTruthsGame({ catalog, onOpenDetails, onNotify }: TwoTruthsGameProps) {
  const playable = useMemo(
    () => catalog.filter((c) => c.release_date && (c.director || c.genres.length > 0)),
    [catalog]
  );

  const [stats, setStats] = useState<TwoTruthsStats>(() => readStats());
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [roundIdx, setRoundIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
    } catch {
      // ignore
    }
  }, [stats]);

  const round = useMemo<TwoTruthsRound | null>(() => {
    if (playable.length === 0) return null;
    const item = playable[(roundIdx + Math.floor(Math.random() * 0)) % playable.length];
    return buildRound(item, playable);
  }, [playable, roundIdx]);

  if (!round) {
    return (
      <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-8 text-center text-sm text-[var(--cinema-muted)]">
        Loading catalog facts for Two Truths &amp; a Lie...
      </div>
    );
  }

  const handleGuess = (idx: number) => {
    if (selected !== null) return;
    setSelected(idx);
    const isCorrect = round.statements[idx].isLie;
    const nextStreak = isCorrect ? streak + 1 : 0;
    const nextScore = isCorrect ? score + 100 + streak * 25 : score;
    setStreak(nextStreak);
    setScore(nextScore);
    setStats((prev) => ({
      bestScore: Math.max(prev.bestScore, nextScore),
      bestStreak: Math.max(prev.bestStreak, nextStreak),
      played: prev.played + 1,
    }));
    if (isCorrect) onNotify?.('Busted! You caught the lie.');
  };

  const handleNext = () => {
    setSelected(null);
    setRoundIdx((r) => (r + 1 + Math.floor(Math.random() * 3)) % playable.length);
  };

  const handleResetRun = () => {
    setSelected(null);
    setScore(0);
    setStreak(0);
    setRoundIdx((r) => (r + 2) % playable.length);
  };

  const lieItem = round.statements.find((s) => s.isLie);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-5 py-3.5">
        <div className="font-data flex flex-wrap items-center gap-5 text-xs">
          <span className="inline-flex items-center gap-1.5 text-[var(--cinema-ink)]">
            <Trophy className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
            Score: <strong className="text-[var(--cinema-accent)]">{score}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--cinema-ink)]">
            <Flame className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
            Streak: <strong>{streak}</strong> (Best {stats.bestStreak})
          </span>
          <span className="text-[var(--cinema-muted)]">High Score: {stats.bestScore}</span>
        </div>
        <button
          type="button"
          onClick={handleResetRun}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] px-3 text-xs font-medium text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset Run</span>
        </button>
      </div>

      <div className="grid gap-6 rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-6 md:grid-cols-[200px_1fr]">
        <div className="mx-auto w-[170px] md:w-full">
          <div className="aspect-[2/3] overflow-hidden rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)]">
            <SafeImage
              src={tmdbImageUrl(round.item.poster_path, 'w342')}
              alt={round.item.title}
              label={round.item.title}
              className="h-full w-full object-cover"
            />
          </div>
          <p className="font-display mt-3 text-center text-base font-bold text-[var(--cinema-ink)]">
            {round.item.title}
          </p>
          <p className="font-data text-center text-[11px] text-[var(--cinema-muted)]">
            {round.item.media_type === 'tv' ? 'TV Series' : 'Movie'} · {formatYear(round.item.release_date) || '—'}
          </p>
        </div>

        <div className="flex flex-col justify-between space-y-5">
          <div>
            <p className="inline-flex items-center gap-1.5 font-data text-xs font-semibold uppercase tracking-[0.16em] text-[var(--cinema-accent)]">
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Spot the Fake Fact</span>
            </p>
            <h2 className="font-display mt-1 text-2xl font-bold text-[var(--cinema-ink)]">
              Two of these are true — which one is the lie?
            </h2>

            <div className="mt-5 space-y-3">
              {round.statements.map((st, idx) => {
                const isPicked = selected === idx;
                const revealed = selected !== null;
                let styleClass =
                  'border-[var(--cinema-border)] bg-[var(--cinema-bg)] text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]';
                if (revealed) {
                  if (st.isLie) {
                    styleClass =
                      'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-ink)]';
                  } else if (isPicked && !st.isLie) {
                    styleClass = 'border-red-500/70 bg-red-500/10 text-red-200';
                  } else {
                    styleClass = 'border-[var(--cinema-border)] bg-[var(--cinema-bg)]/60 text-[var(--cinema-muted)]';
                  }
                }
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={revealed}
                    onClick={() => handleGuess(idx)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-4 text-left text-sm font-medium transition-all disabled:cursor-default ${styleClass}`}
                  >
                    <span className="flex items-center gap-3">
                      <span className="font-data flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-current/25 text-xs font-bold">
                        {idx + 1}
                      </span>
                      <span>{st.text}</span>
                    </span>
                    {revealed && st.isLie && (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--cinema-accent)]" />
                    )}
                    {revealed && isPicked && !st.isLie && (
                      <XCircle className="h-5 w-5 shrink-0 text-red-400" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {selected !== null && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-4">
              <div className="space-y-0.5 text-xs">
                <p className="font-semibold text-[var(--cinema-accent)]">
                  {round.statements[selected].isLie ? 'Nailed it!' : 'That one was actually true!'}
                </p>
                <p className="text-[var(--cinema-muted)]">{lieItem?.truthNote}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenDetails(round.item.id, round.item.media_type)}
                  className="h-9 cursor-pointer rounded-lg border border-[var(--cinema-border)] px-3 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
                >
                  Details
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--cinema-accent)] px-4 text-xs font-semibold text-[var(--cinema-accent-ink)]"
                >
                  <span>Next Title</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
