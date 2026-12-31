import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { formatYear, tmdbImageUrl } from '../lib/format';
import type { MediaType, TrackerCatalogItem } from '../types/movie';
import { SafeImage } from './SafeImage';

interface PosterBlurGameProps {
  catalog: TrackerCatalogItem[];
  onOpenDetails: (id: number, type: MediaType) => void;
  onNotify?: (msg: string) => void;
}

const BEST_KEY = 'fm_cinema_poster_blur_v1';
const BLUR_CLASSES = ['blur-2xl scale-110', 'blur-xl scale-105', 'blur-md scale-105', 'blur-[3px]', 'blur-0'];
const POINTS_FOR_STAGE = [500, 350, 200, 100, 50];

function readBest(): { bestScore: number; bestStreak: number } {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    if (!raw) return { bestScore: 0, bestStreak: 0 };
    const parsed = JSON.parse(raw) as Partial<{ bestScore: number; bestStreak: number }>;
    return {
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      bestStreak: typeof parsed.bestStreak === 'number' ? parsed.bestStreak : 0,
    };
  } catch {
    return { bestScore: 0, bestStreak: 0 };
  }
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function PosterBlurGame({ catalog, onOpenDetails, onNotify }: PosterBlurGameProps) {
  const pool = useMemo(
    () => catalog.filter((item) => Boolean(item.poster_path)),
    [catalog]
  );

  const [best, setBest] = useState(readBest);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [blurStage, setBlurStage] = useState(0);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [roundSeed, setRoundSeed] = useState(0);

  const round = useMemo(() => {
    if (pool.length < 4) return null;
    const picked = shuffle(pool).slice(0, 4);
    const target = picked[0];
    return {
      target,
      options: shuffle(picked),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pool, roundSeed]);

  const persistBest = useCallback(
    (nextScore: number, nextStreak: number) => {
      if (nextScore <= best.bestScore && nextStreak <= best.bestStreak) return;
      const updated = {
        bestScore: Math.max(best.bestScore, nextScore),
        bestStreak: Math.max(best.bestStreak, nextStreak),
      };
      setBest(updated);
      try {
        window.localStorage.setItem(BEST_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
    },
    [best]
  );

  const handleGuess = (opt: TrackerCatalogItem) => {
    if (!round || pickedId) return;
    const optKey = `${opt.media_type}:${opt.id}`;
    const targetKey = `${round.target.media_type}:${round.target.id}`;
    setPickedId(optKey);
    setBlurStage(4);

    if (optKey === targetKey) {
      const gained = POINTS_FOR_STAGE[Math.min(blurStage, 3)] ?? 100;
      const nextScore = score + gained;
      const nextStreak = streak + 1;
      setScore(nextScore);
      setStreak(nextStreak);
      persistBest(nextScore, nextStreak);
      onNotify?.(`Correct! +${gained} pts`);
    } else {
      setStreak(0);
    }
  };

  const nextQuestion = () => {
    setPickedId(null);
    setBlurStage(0);
    setRoundSeed((s) => s + 1);
  };

  useEffect(() => {
    setPickedId(null);
    setBlurStage(0);
  }, [pool.length]);

  if (!round) {
    return (
      <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-10 text-center text-sm text-[var(--cinema-muted)]">
        Need at least 4 titles with posters to play Poster Blur.
      </div>
    );
  }

  const targetKey = `${round.target.media_type}:${round.target.id}`;
  const isAnswered = Boolean(pickedId);
  const isCorrect = pickedId === targetKey;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-5 py-4">
        <div>
          <p className="font-data text-xs uppercase tracking-wider text-[var(--cinema-accent)]">
            {isAnswered ? 'Poster Revealed' : `Blur Stage ${blurStage + 1} / 4 · Worth ${POINTS_FOR_STAGE[blurStage]} pts`}
          </p>
          <p className="text-xs text-[var(--cinema-muted)]">
            {blurStage >= 1 && !isAnswered
              ? `Hint: ${round.target.media_type === 'tv' ? 'TV Series' : 'Movie'} · ${formatYear(round.target.release_date) || '—'}`
              : 'Guess the title from the blurred poster or unblur for a clue.'}
            {blurStage >= 2 && !isAnswered && round.target.genres.length > 0
              ? ` · ${round.target.genres.slice(0, 2).join(', ')}`
              : ''}
            {blurStage >= 3 && !isAnswered && round.target.director
              ? ` · Dir. ${round.target.director}`
              : ''}
          </p>
        </div>

        <div className="flex items-center gap-5">
          <div className="text-right">
            <p className="font-data text-[10px] uppercase text-[var(--cinema-faint)]">Score</p>
            <p className="font-data text-xl font-bold text-[var(--cinema-accent)]">{score}</p>
          </div>
          <div className="h-8 w-px bg-[var(--cinema-border)]" />
          <div className="text-right">
            <p className="font-data text-[10px] uppercase text-[var(--cinema-faint)]">Streak</p>
            <p className="font-data text-xl font-bold text-[var(--cinema-ink)]">{streak}</p>
          </div>
          <div className="h-8 w-px bg-[var(--cinema-border)]" />
          <div className="text-right">
            <p className="font-data inline-flex items-center gap-1 text-[10px] uppercase text-[var(--cinema-faint)]">
              <Trophy className="h-3 w-3 text-amber-400" />
              <span>Best</span>
            </p>
            <p className="font-data text-xl font-bold text-[var(--cinema-ink)]">{best.bestScore}</p>
          </div>
        </div>
      </div>

      <div className="grid items-center gap-8 rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-6 md:grid-cols-[260px_1fr]">
        <div className="mx-auto w-56 overflow-hidden rounded-2xl border border-[var(--cinema-border)] bg-black md:w-full">
          <div className="relative aspect-[2/3] w-full overflow-hidden">
            <SafeImage
              src={tmdbImageUrl(round.target.poster_path, 'w342')}
              alt="Blurred mystery poster"
              label=""
              className={`h-full w-full object-cover transition-all duration-500 ${BLUR_CLASSES[Math.min(blurStage, 4)]}`}
            />
          </div>
        </div>

        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {round.options.map((opt) => {
              const key = `${opt.media_type}:${opt.id}`;
              const chosen = pickedId === key;
              const correctOpt = key === targetKey;
              let btnClass =
                'border-[var(--cinema-border)] bg-[var(--cinema-bg)] text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]';
              if (isAnswered) {
                if (correctOpt) {
                  btnClass = 'border-emerald-400 bg-emerald-500/15 text-emerald-300';
                } else if (chosen) {
                  btnClass = 'border-red-400 bg-red-500/15 text-red-300';
                } else {
                  btnClass = 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] text-[var(--cinema-faint)] opacity-60';
                }
              }
              return (
                <button
                  key={key}
                  type="button"
                  disabled={isAnswered}
                  onClick={() => handleGuess(opt)}
                  className={`cursor-pointer rounded-xl border px-4 py-3.5 text-left text-sm font-semibold transition-colors disabled:cursor-default ${btnClass}`}
                >
                  {opt.title}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {!isAnswered ? (
              <button
                type="button"
                disabled={blurStage >= 3}
                onClick={() => setBlurStage((s) => Math.min(3, s + 1))}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] px-4 text-xs font-semibold text-[var(--cinema-accent)] disabled:opacity-40"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>{blurStage >= 3 ? 'Max Clue Revealed' : 'Unblur Slightly (Next Clue)'}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={nextQuestion}
                  className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-[var(--cinema-accent)] px-5 text-xs font-semibold text-[var(--cinema-accent-ink)]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{isCorrect ? 'Next Mystery Poster' : 'Try Another Poster'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenDetails(round.target.id, round.target.media_type)}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--cinema-border)] px-4 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
                >
                  <span>Inspect Title</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScore(0);
                    setStreak(0);
                    nextQuestion();
                  }}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-xs font-medium text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset Score</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
