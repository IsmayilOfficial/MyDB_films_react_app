import { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Flame, Lightbulb, Trophy, XCircle } from 'lucide-react';
import type { MediaType, TrackerCatalogItem } from '../types/movie';
import { formatYear, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

interface EmojiPlotGameProps {
  catalog: TrackerCatalogItem[];
  onOpenDetails: (id: number, type: MediaType) => void;
  onNotify?: (msg: string) => void;
}

const STATS_KEY = 'fm_cinema_emoji_game_v1';

interface Stats {
  bestScore: number;
  bestStreak: number;
  played: number;
  correct: number;
}

// Curated emoji clues matched by title substring (case-insensitive)
const CURATED_EMOJIS: Array<{ match: string; emojis: string; vibe: string }> = [
  { match: 'shawshank', emojis: '🔒🔨🌧️海报🕳️🌊', vibe: 'Prison escape & hope' },
  { match: 'breaking bad', emojis: '🧪⚗️🚐🏜️💰', vibe: 'Desert chemistry empire' },
  { match: 'lion king', emojis: '🦁👑🌅🐗🎵', vibe: 'Savanna royal destiny' },
  { match: 'home alone', emojis: '🏠👦🎄🪤🎨', vibe: 'Holiday booby traps' },
  { match: 'spider-man', emojis: '🕷️🕸️🏙️📸🎭', vibe: 'Friendly neighborhood hero' },
  { match: 'avengers', emojis: '🛡️🔨⚡🧤🌍', vibe: 'Assemble to save reality' },
  { match: 'batman', emojis: '🦇🌃🃏🔍🚗', vibe: 'Nocturnal vigilante detective' },
  { match: 'dune', emojis: '🏜️🪱👁️⚔️🚀', vibe: 'Spice & desert prophecy' },
  { match: 'harry potter', emojis: '⚡👓🦉🏰🪄', vibe: 'School of witchcraft' },
  { match: 'avatar', emojis: '💨💧🌍🔥🏹', vibe: 'Master of four elements' },
  { match: 'demon slayer', emojis: '⚔️👹🔥🌸🎭', vibe: 'Swordsmanship & sibling bond' },
  { match: 'jumanji', emojis: '🎲🌴🦏🏃‍♂️🧭', vibe: 'Wild jungle game' },
  { match: 'dexter', emojis: '🩸🔪🚤🌴🧪', vibe: 'Miami double life' },
  { match: 'inception', emojis: '🌀🛏️🏙️⏱️💭', vibe: 'Dreams inside dreams' },
  { match: 'interstellar', emojis: '🚀🌽⏳🕳️📡', vibe: 'Relativity & love across stars' },
  { match: 'parasite', emojis: '🍑🏠🌧️🪜🎂', vibe: 'Upstairs & downstairs deception' },
  { match: 'godfather', emojis: '🌹🐴🍊🔫👔', vibe: 'Family business & loyalty' },
];

function genreToEmojis(genres: string[], mediaType: MediaType): string {
  const map: Record<string, string> = {
    Action: '💥',
    Adventure: '🧭',
    Animation: '🎨',
    Comedy: '😂',
    Crime: '🕵️',
    Documentary: '🎥',
    Drama: '🎭',
    Family: '🏡',
    Fantasy: '🪄',
    History: '📜',
    Horror: '👻',
    Music: '🎵',
    Mystery: '🔍',
    Romance: '💌',
    'Science Fiction': '🚀',
    'Sci-Fi & Fantasy': '🛸',
    Thriller: '⏳',
    War: '⚔️',
    Western: '🤠',
  };
  const icons = genres.map((g) => map[g] ?? '🎬').slice(0, 3);
  while (icons.length < 3) icons.push(mediaType === 'tv' ? '📺' : '🍿');
  return `${icons.join(' ')} ✨`;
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

function sanitizeEmojis(raw: string): string {
  // Replace stray non-emoji placeholder char in Shawshank entry cleanly
  return raw.replace('海报', '📜');
}

export function EmojiPlotGame({ catalog, onOpenDetails, onNotify }: EmojiPlotGameProps) {
  const [stats, setStats] = useState<Stats>(() => readStats());
  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [hintLevel, setHintLevel] = useState(0);

  const puzzle = useMemo(() => {
    if (catalog.length < 4) return null;
    const curatedPool = catalog.filter((c) =>
      CURATED_EMOJIS.some((ce) => c.title.toLowerCase().includes(ce.match))
    );
    const activePool = curatedPool.length >= 4 ? curatedPool : catalog;
    const target = activePool[(roundIdx * 3 + 1) % activePool.length];
    const curated = CURATED_EMOJIS.find((ce) => target.title.toLowerCase().includes(ce.match));
    const emojis = sanitizeEmojis(curated?.emojis ?? genreToEmojis(target.genres, target.media_type));
    const vibe = curated?.vibe ?? (target.genres.slice(0, 2).join(' · ') || 'Mystery feature');

    const others = catalog.filter((m) => !(m.id === target.id && m.media_type === target.media_type));
    const distractors: TrackerCatalogItem[] = [];
    let cursor = (roundIdx * 7 + 2) % others.length;
    while (distractors.length < 3 && distractors.length < others.length) {
      const cand = others[cursor % others.length];
      if (!distractors.some((d) => d.id === cand.id && d.media_type === cand.media_type)) {
        distractors.push(cand);
      }
      cursor += 5;
    }
    const options = [target, ...distractors];
    options.sort((a, b) => ((a.id * 17 + roundIdx * 13) % 89) - ((b.id * 17 + roundIdx * 13) % 89));

    return {
      target,
      emojis,
      vibe,
      options,
      correctIndex: options.findIndex((o) => o.id === target.id && o.media_type === target.media_type),
    };
  }, [catalog, roundIdx]);

  const saveStats = (next: Stats) => {
    setStats(next);
    try {
      window.localStorage.setItem(STATS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  if (!puzzle) {
    return (
      <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-10 text-center text-sm text-[var(--cinema-muted)]">
        Need at least 4 catalog titles to play Emoji Plot Guess.
      </div>
    );
  }

  const answered = selectedIdx !== null;
  const isCorrect = answered && selectedIdx === puzzle.correctIndex;

  const handlePick = (idx: number) => {
    if (answered) return;
    setSelectedIdx(idx);
    const right = idx === puzzle.correctIndex;
    const pts = right ? Math.max(50, 160 - hintLevel * 40 + streak * 20) : 0;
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
    if (right) onNotify?.(`Nailed it! +${pts} pts`);
  };

  const handleNext = () => {
    setRoundIdx((r) => r + 1);
    setSelectedIdx(null);
    setHintLevel(0);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
          <p className="text-xs text-[var(--cinema-faint)]">Session Score</p>
          <p className="font-data mt-1 text-2xl font-bold text-[var(--cinema-accent)]">{score}</p>
        </div>
        <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
          <p className="text-xs text-[var(--cinema-faint)]">Streak</p>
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
          <p className="text-xs text-[var(--cinema-faint)]">Accuracy</p>
          <p className="font-data mt-1 text-2xl font-bold text-[var(--cinema-ink)]">
            {stats.played > 0 ? Math.round((stats.correct / stats.played) * 100) : 0}%
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-6 sm:p-8">
        <div className="text-center">
          <p className="font-data text-xs font-semibold uppercase tracking-[0.14em] text-[var(--cinema-accent)]">
            Round {roundIdx + 1} · Decode the Plot
          </p>
          <div
            className="mx-auto mt-5 flex max-w-md items-center justify-center rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-6 py-8 text-5xl tracking-[0.2em] sm:text-6xl"
            aria-label="Emoji plot clue"
          >
            {puzzle.emojis}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {hintLevel < 2 && !answered && (
              <button
                type="button"
                onClick={() => setHintLevel((h) => h + 1)}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-xs font-medium text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]"
              >
                <Lightbulb className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
                <span>Reveal Hint ({hintLevel}/2)</span>
              </button>
            )}
            {hintLevel >= 1 && (
              <span className="rounded-md border border-[var(--cinema-accent)]/40 bg-[var(--cinema-accent-soft)] px-2.5 py-1 text-xs text-[var(--cinema-ink)]">
                Vibe: {puzzle.vibe}
              </span>
            )}
            {hintLevel >= 2 && (
              <span className="font-data rounded-md border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-2.5 py-1 text-xs text-[var(--cinema-muted)]">
                {puzzle.target.media_type === 'tv' ? 'TV Series' : 'Movie'} · {formatYear(puzzle.target.release_date) || '—'}
              </span>
            )}
          </div>
        </div>

        <div className="mt-7 grid gap-3 sm:grid-cols-2">
          {puzzle.options.map((opt, idx) => {
            const isChoice = selectedIdx === idx;
            const isRight = idx === puzzle.correctIndex;
            let cls =
              'border-[var(--cinema-border)] bg-[var(--cinema-bg)] text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]';
            if (answered) {
              if (isRight) cls = 'border-emerald-400 bg-emerald-500/15 text-[var(--cinema-ink)]';
              else if (isChoice) cls = 'border-red-400 bg-red-500/15 text-[var(--cinema-ink)]';
              else cls = 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] opacity-50';
            }
            return (
              <button
                key={`${opt.media_type}:${opt.id}`}
                type="button"
                disabled={answered}
                onClick={() => handlePick(idx)}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-4 text-left transition-colors disabled:cursor-default ${cls}`}
              >
                <div>
                  <p className="text-sm font-semibold">{opt.title}</p>
                  <p className="font-data mt-0.5 text-[11px] text-[var(--cinema-muted)]">
                    {opt.media_type === 'tv' ? 'TV' : 'Movie'} · {formatYear(opt.release_date) || '—'}
                  </p>
                </div>
                {answered && isRight && <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />}
                {answered && isChoice && !isRight && <XCircle className="h-5 w-5 shrink-0 text-red-400" />}
              </button>
            );
          })}
        </div>

        {answered && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-4">
            <div className="flex items-center gap-3">
              <div className="h-14 w-10 shrink-0 overflow-hidden rounded bg-[var(--cinema-surface)]">
                <SafeImage
                  src={tmdbImageUrl(puzzle.target.poster_path, 'w185')}
                  alt={puzzle.target.title}
                  label=""
                  className="h-full w-full object-cover"
                />
              </div>
              <div>
                <p className={`text-xs font-bold ${isCorrect ? 'text-emerald-400' : 'text-red-400'}`}>
                  {isCorrect ? 'Spot on!' : `It was "${puzzle.target.title}"`}
                </p>
                <p className="mt-0.5 text-xs text-[var(--cinema-muted)]">
                  {puzzle.vibe} · {formatYear(puzzle.target.release_date) || '—'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenDetails(puzzle.target.id, puzzle.target.media_type)}
                className="h-9 cursor-pointer rounded-lg border border-[var(--cinema-border)] px-3 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
              >
                Inspect
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--cinema-accent)] px-4 text-xs font-semibold text-[var(--cinema-accent-ink)]"
              >
                <span>Next Clue</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
