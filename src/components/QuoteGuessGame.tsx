import { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Flame, Lightbulb, Quote, Trophy, XCircle } from 'lucide-react';
import type { MediaType, TrackerCatalogItem } from '../types/movie';
import { formatYear, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

interface QuoteGuessGameProps {
  catalog: TrackerCatalogItem[];
  onOpenDetails: (id: number, type: MediaType) => void;
  onNotify?: (msg: string) => void;
}

const STATS_KEY = 'fm_cinema_quote_game_v1';

interface Stats {
  bestScore: number;
  bestStreak: number;
  played: number;
  correct: number;
}

function readStats(): Stats {
  try {
    const raw = window.localStorage.getItem(STATS_KEY);
    if (!raw) return { bestScore: 0, bestStreak: 0, played: 0, correct: 0 };
    const p = JSON.parse(raw) as Partial<Stats>;
    return {
      bestScore: typeof p.bestScore === 'number' ? p.bestScore : 0,
      bestStreak: typeof p.bestStreak === 'number' ? p.bestStreak : 0,
      played: typeof p.played === 'number' ? p.played : 0,
      correct: typeof p.correct === 'number' ? p.correct : 0,
    };
  } catch {
    return { bestScore: 0, bestStreak: 0, played: 0, correct: 0 };
  }
}

function maskTitle(text: string, title: string): string {
  const clean = title.trim();
  if (clean.length < 3) return text;
  const esc = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.replace(new RegExp(esc, 'gi'), '_____');
}

function buildQuestion(catalog: TrackerCatalogItem[], seed: number) {
  const withTagline = catalog.filter((m) => (m.tagline || '').trim().length >= 10);
  const pool = withTagline.length >= 4 ? withTagline : catalog.filter((m) => (m.overview || '').length >= 25);
  if (pool.length < 4) return null;

  const target = pool[(seed * 5 + 2) % pool.length];
  const isTagline = (target.tagline || '').trim().length >= 10;
  const clueRaw = isTagline ? target.tagline!.trim() : (target.overview || '').slice(0, 140).trim();
  const clue = maskTitle(clueRaw, target.title);

  const others = catalog.filter((m) => !(m.id === target.id && m.media_type === target.media_type));
  const distractors: TrackerCatalogItem[] = [];
  let cursor = (seed * 11 + 3) % Math.max(1, others.length);
  while (distractors.length < 3 && distractors.length < others.length) {
    const cand = others[cursor % others.length];
    if (!distractors.some((d) => d.id === cand.id && d.media_type === cand.media_type)) {
      distractors.push(cand);
    }
    cursor += 3;
  }
  const options = [target, ...distractors];
  // Deterministic shuffle per round
  options.sort((a, b) => ((a.id * 31 + seed * 7) % 97) - ((b.id * 31 + seed * 7) % 97));
  return {
    target,
    clue,
    isTagline,
    options,
    correctIndex: options.findIndex((o) => o.id === target.id && o.media_type === target.media_type),
  };
}

export function QuoteGuessGame({ catalog, onOpenDetails, onNotify }: QuoteGuessGameProps) {
  const [stats, setStats] = useState<Stats>(() => readStats());
  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [clueLevel, setClueLevel] = useState(0);

  const q = useMemo(() => buildQuestion(catalog, roundIdx), [catalog, roundIdx]);

  const saveStats = (next: Stats) => {
    setStats(next);
    try {
      window.localStorage.setItem(STATS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  if (!q) {
    return (
      <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-10 text-center text-sm text-[var(--cinema-muted)]">
        Need at least 4 catalog titles with taglines or synopses to play Quote Guess.
      </div>
    );
  }

  const answered = selectedIdx !== null;
  const isCorrect = answered && selectedIdx === q.correctIndex;

  const handleSelect = (idx: number) => {
    if (answered) return;
    setSelectedIdx(idx);
    const right = idx === q.correctIndex;
    const pts = right ? Math.max(60, 180 - clueLevel * 40 + streak * 20) : 0;
    const nextScore = score + pts;
    const nextStreak = right ? streak + 1 : 0;
    setScore(nextScore);
    setStreak(nextStreak);
    saveStats({
      bestScore: Math.max(stats.bestScore, nextScore),
      bestStreak: Math.max(stats.bestStreak, nextStreak),
      played: stats.played + 1,
      correct: stats.correct + (right ? 1 : 0),
    });
    if (right) onNotify?.(`Correct! +${pts} pts`);
  };

  const handleNext = () => {
    setRoundIdx((prev) => prev + 1);
    setSelectedIdx(null);
    setClueLevel(0);
  };

  const accuracy = stats.played > 0 ? Math.round((stats.correct / stats.played) * 100) : 0;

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
          <p className="text-xs text-[var(--cinema-faint)]">Streak</p>
          <p className="font-data mt-1 flex items-center gap-1.5 text-2xl font-bold text-[var(--cinema-ink)]">
            <Flame className="h-4 w-4 text-orange-400" />
            <span>{streak}</span>
          </p>
        </div>
        <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
          <p className="text-xs text-[var(--cinema-faint)]">Accuracy</p>
          <p className="font-data mt-1 text-2xl font-bold text-[var(--cinema-ink)]">{accuracy}%</p>
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-6 sm:p-8 text-center space-y-5">
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--cinema-accent)]/40 bg-[var(--cinema-accent-soft)] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--cinema-accent)]">
          <Quote className="h-3.5 w-3.5" />
          <span>{q.isTagline ? 'Official Tagline' : 'Plot Clue'}</span>
        </div>

        <blockquote className="font-display mx-auto max-w-2xl text-2xl font-bold leading-snug text-[var(--cinema-ink)] sm:text-3xl">
          &ldquo;{q.clue}&rdquo;
        </blockquote>

        <div className="flex flex-wrap items-center justify-center gap-2">
          {!answered && clueLevel < 2 && (
            <button
              type="button"
              onClick={() => setClueLevel((c) => Math.min(2, c + 1))}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-xs font-medium text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]"
            >
              <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
              <span>Reveal Clue ({2 - clueLevel} left)</span>
            </button>
          )}
          {clueLevel >= 1 && (
            <span className="font-data rounded-md bg-[var(--cinema-bg)] px-2.5 py-1 text-xs text-[var(--cinema-muted)]">
              Year: {formatYear(q.target.release_date) || '—'} · {q.target.genres.slice(0, 2).join(', ')}
            </span>
          )}
          {clueLevel >= 2 && (
            <span className="font-data rounded-md bg-[var(--cinema-bg)] px-2.5 py-1 text-xs text-[var(--cinema-muted)]">
              Director/Lead: {q.target.director || q.target.cast[0]?.name || 'Ensemble'}
            </span>
          )}
        </div>

        <div className="mx-auto grid max-w-2xl gap-3 sm:grid-cols-2">
          {q.options.map((opt, idx) => {
            const isPicked = selectedIdx === idx;
            const isRight = idx === q.correctIndex;
            let cls =
              'border-[var(--cinema-border)] bg-[var(--cinema-bg)] text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]';
            if (answered) {
              if (isRight) cls = 'border-emerald-400 bg-emerald-500/15 text-emerald-300';
              else if (isPicked) cls = 'border-red-400 bg-red-500/15 text-red-300';
              else cls = 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] opacity-55 text-[var(--cinema-muted)]';
            }
            return (
              <button
                key={`${opt.media_type}:${opt.id}`}
                type="button"
                disabled={answered}
                onClick={() => handleSelect(idx)}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left text-sm font-semibold transition-all disabled:cursor-default ${cls}`}
              >
                <span className="truncate">{opt.title}</span>
                {answered && isRight && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />}
                {answered && isPicked && !isRight && <XCircle className="h-4 w-4 shrink-0 text-red-400" />}
              </button>
            );
          })}
        </div>

        {answered && (
          <div className="mx-auto flex max-w-xl flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-4 text-left">
            <div className="flex items-center gap-3">
              <div className="h-14 w-10 shrink-0 overflow-hidden rounded">
                <SafeImage
                  src={tmdbImageUrl(q.target.poster_path, 'w92')}
                  alt={q.target.title}
                  label={q.target.title}
                  className="h-full w-full object-cover"
                />
              </div>
              <div>
                <p className="text-xs font-semibold text-[var(--cinema-accent)]">
                  {isCorrect ? 'Nailed it!' : 'Good try!'}
                </p>
                <button
                  type="button"
                  onClick={() => onOpenDetails(q.target.id, q.target.media_type)}
                  className="font-display cursor-pointer text-sm font-bold text-[var(--cinema-ink)] hover:text-[var(--cinema-accent)]"
                >
                  {q.target.title} ({formatYear(q.target.release_date)})
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--cinema-accent)] px-4 text-xs font-semibold text-[var(--cinema-accent-ink)]"
            >
              <span>Next Quote</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
