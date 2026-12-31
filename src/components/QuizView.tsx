import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  Loader2,
  Play,
  Quote,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
  Users,
  Calendar,
  XCircle,
} from 'lucide-react';
import type { MediaType, QuizPoolItem, TrackerCatalogItem } from '../types/movie';
import { isoDateLocal, type DailyChallengeRecord, type QuizScoreRecord } from '../hooks/useQuizStats';
import { formatYear, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';
import { HigherLowerGame } from './HigherLowerGame';
import { PosterBlurGame } from './PosterBlurGame';
import { TwoTruthsGame } from './TwoTruthsGame';
import { SixDegreesGame } from './SixDegreesGame';
import { QuoteGuessGame } from './QuoteGuessGame';
import { EmojiPlotGame } from './EmojiPlotGame';
import { TimelineOrderGame } from './TimelineOrderGame';
import { BlindRankGame } from './BlindRankGame';

export type QuizMode = 'mix' | 'year' | 'rating' | 'cast' | 'tagline';
export type QuizDifficulty = 'casual' | 'cinephile';

interface QuizStatsView {
  bestScore: number;
  bestStreak: number;
  gamesPlayed: number;
  totalCorrect: number;
  totalQuestions: number;
  leaderboard: QuizScoreRecord[];
  dailyHistory: Record<string, DailyChallengeRecord>;
}

interface QuizViewProps {
  stats: QuizStatsView;
  dailyStreakCurrent: number;
  dailyStreakLongest: number;
  onRecordGame: (entry: Omit<QuizScoreRecord, 'id' | 'playedAt'>) => void;
  onRecordDailyGame: (dateIso: string, score: number, correct: number, total: number, bestStreak: number) => void;
  onResetStats: () => void;
  onOpenDetails: (id: number, type: MediaType) => void;
  trackerCatalog?: TrackerCatalogItem[];
  onNotify?: (msg: string) => void;
}

interface QuizOption {
  label: string;
  sublabel?: string;
  item?: QuizPoolItem;
}

interface QuizQuestion {
  id: string;
  kind: Exclude<QuizMode, 'mix'>;
  prompt: string;
  hint?: string;
  clue?: string;
  posterItem?: QuizPoolItem;
  options: QuizOption[];
  correctIndex: number;
  explanation: string;
  featuredItem: QuizPoolItem;
}

interface RoundAnswer {
  question: QuizQuestion;
  selectedIndex: number | null;
  correct: boolean;
  timedOut: boolean;
  points: number;
}

const QUESTIONS_PER_ROUND = 8;

const MODE_OPTIONS: Array<{
  id: QuizMode;
  label: string;
  description: string;
  icon: typeof Sparkles;
}> = [
  { id: 'mix', label: 'All-Around Mix', description: 'Blend of years, ratings, cast & taglines', icon: Sparkles },
  { id: 'year', label: 'Release Year', description: 'Pinpoint when a film or series premiered', icon: Calendar },
  { id: 'rating', label: 'Higher Rating', description: 'Pick the higher-rated title head-to-head', icon: Star },
  { id: 'cast', label: 'Cast & Director', description: 'Match actors and directors to credits', icon: Users },
  { id: 'tagline', label: 'Tagline & Plot', description: 'Guess the title from a masked clue', icon: Quote },
];

function seededRng(seedStr: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i += 1) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: T[], rand: () => number = Math.random): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function maskTitle(text: string, title: string): string {
  let out = text;
  const cleanTitle = title.trim();
  if (cleanTitle.length >= 2) {
    out = out.replace(new RegExp(escapeRegExp(cleanTitle), 'gi'), '_____');
  }
  const colonIdx = cleanTitle.indexOf(':');
  if (colonIdx > 2) {
    const part = cleanTitle.slice(0, colonIdx).trim();
    if (part.length >= 3) {
      out = out.replace(new RegExp(escapeRegExp(part), 'gi'), '_____');
    }
  }
  return out;
}

function getItemYear(item: QuizPoolItem): number | null {
  const parsed = Number.parseInt(formatYear(item.release_date), 10);
  return Number.isFinite(parsed) && parsed > 1900 ? parsed : null;
}

function buildYearQuestion(
  target: QuizPoolItem,
  difficulty: QuizDifficulty
): QuizQuestion | null {
  const year = getItemYear(target);
  if (!year) return null;

  const currentYear = new Date().getFullYear();
  const maxStep = difficulty === 'cinephile' ? 4 : 11;
  const minStep = 1;
  const wrongSet = new Set<number>();

  let attempts = 0;
  while (wrongSet.size < 3 && attempts < 80) {
    attempts += 1;
    const offset = minStep + Math.floor(Math.random() * maxStep);
    const signed = Math.random() < 0.5 ? -offset : offset;
    const candidate: number = year + signed;
    if (candidate >= 1950 && candidate <= currentYear && candidate !== year) {
      wrongSet.add(candidate);
    }
  }
  // Fill fallback years if near current year
  let fallback = year - 1;
  while (wrongSet.size < 3) {
    if (fallback !== year && !wrongSet.has(fallback)) wrongSet.add(fallback);
    fallback -= 1;
  }

  const ordered = shuffle([year, ...wrongSet]).sort((a, b) => a - b);
  return {
    id: `year-${target.media_type}-${target.id}-${Math.random().toString(36).slice(2, 6)}`,
    kind: 'year',
    prompt: `When was "${target.title}" released?`,
    hint:
      difficulty === 'casual'
        ? `${target.media_type === 'tv' ? 'TV Series' : 'Movie'}${target.genres.length ? ` · ${target.genres.slice(0, 2).join(', ')}` : ''}`
        : target.media_type === 'tv'
          ? 'TV Series'
          : 'Movie',
    posterItem: target,
    options: ordered.map((y) => ({ label: String(y) })),
    correctIndex: ordered.indexOf(year),
    explanation: `"${target.title}" premiered in ${year}.`,
    featuredItem: target,
  };
}

function buildRatingQuestion(
  target: QuizPoolItem,
  pool: QuizPoolItem[],
  difficulty: QuizDifficulty
): QuizQuestion | null {
  if (target.vote_average <= 0) return null;
  const candidates = pool.filter((other) => {
    if (other.id === target.id && other.media_type === target.media_type) return false;
    if (other.vote_average <= 0) return false;
    const diff = Math.abs(other.vote_average - target.vote_average);
    return difficulty === 'cinephile' ? diff >= 0.1 && diff <= 1.2 : diff >= 0.5;
  });

  const fallbackPool = pool.filter(
    (other) =>
      !(other.id === target.id && other.media_type === target.media_type) &&
      other.vote_average > 0 &&
      Math.abs(other.vote_average - target.vote_average) >= 0.1
  );
  const usable = candidates.length > 0 ? candidates : fallbackPool;
  if (usable.length === 0) return null;

  const opponent = usable[Math.floor(Math.random() * usable.length)];
  const pair = shuffle([target, opponent]);
  const winner = pair[0].vote_average > pair[1].vote_average ? pair[0] : pair[1];
  const loser = winner === pair[0] ? pair[1] : pair[0];
  const correctIndex = pair.indexOf(winner);

  return {
    id: `rating-${pair[0].id}-${pair[1].id}-${Math.random().toString(36).slice(2, 6)}`,
    kind: 'rating',
    prompt: 'Which title has the higher TMDb rating?',
    hint: difficulty === 'cinephile' ? 'Close matchup — trust your instincts.' : 'Compare audience scores head-to-head.',
    options: pair.map((item) => ({
      label: item.title,
      sublabel: `${item.media_type === 'tv' ? 'TV' : 'Movie'}${formatYear(item.release_date) ? ` · ${formatYear(item.release_date)}` : ''}`,
      item,
    })),
    correctIndex,
    explanation: `"${winner.title}" leads with ${winner.vote_average.toFixed(1)} vs ${loser.vote_average.toFixed(1)} for "${loser.title}".`,
    featuredItem: winner,
  };
}

function buildCastQuestion(
  target: QuizPoolItem,
  pool: QuizPoolItem[],
  difficulty: QuizDifficulty
): QuizQuestion | null {
  const useDirector =
    Boolean(target.director) && target.director !== 'Unknown' && (target.cast.length === 0 || Math.random() < 0.35);

  if (useDirector && target.director) {
    const directorName = target.director;
    const sameMedia = pool.filter(
      (p) =>
        !(p.id === target.id && p.media_type === target.media_type) &&
        p.director !== directorName &&
        !p.cast.includes(directorName) &&
        (difficulty === 'casual' || p.media_type === target.media_type)
    );
    const distractors = shuffle(
      sameMedia.length >= 3
        ? sameMedia
        : pool.filter(
            (p) =>
              !(p.id === target.id && p.media_type === target.media_type) &&
              p.director !== directorName
          )
    ).slice(0, 3);
    if (distractors.length < 3) return null;

    const options = shuffle([target, ...distractors]);
    return {
      id: `cast-dir-${target.id}-${Math.random().toString(36).slice(2, 6)}`,
      kind: 'cast',
      prompt: `Which title is directed/created by ${directorName}?`,
      hint: difficulty === 'casual' ? target.genres.slice(0, 2).join(' · ') || undefined : undefined,
      options: options.map((item) => ({
        label: item.title,
        sublabel: `${item.media_type === 'tv' ? 'TV' : 'Movie'}${formatYear(item.release_date) ? ` · ${formatYear(item.release_date)}` : ''}`,
      })),
      correctIndex: options.indexOf(target),
      explanation: `${directorName} is credited as director/creator of "${target.title}".`,
      featuredItem: target,
    };
  }

  if (target.cast.length === 0) return null;
  const maxCastIdx = difficulty === 'casual' ? Math.min(2, target.cast.length) : target.cast.length;
  const actor = target.cast[Math.floor(Math.random() * maxCastIdx)];
  const eligibleDistractors = pool.filter(
    (p) =>
      !(p.id === target.id && p.media_type === target.media_type) &&
      !p.cast.includes(actor) &&
      p.director !== actor
  );
  const sameType = eligibleDistractors.filter((p) => p.media_type === target.media_type);
  const source = difficulty === 'cinephile' && sameType.length >= 3 ? sameType : eligibleDistractors;
  const distractors = shuffle(source).slice(0, 3);
  if (distractors.length < 3) return null;

  const options = shuffle([target, ...distractors]);
  return {
    id: `cast-act-${target.id}-${Math.random().toString(36).slice(2, 6)}`,
    kind: 'cast',
    prompt: `Which title features ${actor} in the cast?`,
    hint: difficulty === 'casual' && target.genres.length ? target.genres.slice(0, 2).join(' · ') : undefined,
    options: options.map((item) => ({
      label: item.title,
      sublabel: `${item.media_type === 'tv' ? 'TV' : 'Movie'}${formatYear(item.release_date) ? ` · ${formatYear(item.release_date)}` : ''}`,
    })),
    correctIndex: options.indexOf(target),
    explanation: `${actor} appears in "${target.title}".`,
    featuredItem: target,
  };
}

function buildTaglineQuestion(
  target: QuizPoolItem,
  pool: QuizPoolItem[],
  difficulty: QuizDifficulty
): QuizQuestion | null {
  const rawTagline = target.tagline?.trim() ?? '';
  const useTagline = rawTagline.length >= 12;
  const rawClue = useTagline ? rawTagline : target.overview?.trim() ?? '';
  if (rawClue.length < 18) return null;

  const masked = maskTitle(rawClue, target.title);
  const sameGenre = pool.filter(
    (p) =>
      !(p.id === target.id && p.media_type === target.media_type) &&
      p.genres.some((g) => target.genres.includes(g))
  );
  const others = pool.filter((p) => !(p.id === target.id && p.media_type === target.media_type));
  const distractors = shuffle(
    difficulty === 'cinephile' && sameGenre.length >= 3 ? sameGenre : others
  ).slice(0, 3);
  if (distractors.length < 3) return null;

  const options = shuffle([target, ...distractors]);
  return {
    id: `tag-${target.id}-${Math.random().toString(36).slice(2, 6)}`,
    kind: 'tagline',
    prompt: useTagline
      ? 'Which title matches this tagline?'
      : 'Which title matches this synopsis?',
    clue: masked,
    hint:
      difficulty === 'casual'
        ? `${target.media_type === 'tv' ? 'TV Series' : 'Movie'}${formatYear(target.release_date) ? ` · ${formatYear(target.release_date)}` : ''}`
        : undefined,
    options: options.map((item) => ({
      label: item.title,
      sublabel: difficulty === 'casual' ? item.genres.slice(0, 2).join(' · ') : undefined,
    })),
    correctIndex: options.indexOf(target),
    explanation: `That ${useTagline ? 'tagline' : 'synopsis'} belongs to "${target.title}".`,
    featuredItem: target,
  };
}

function generateRound(
  pool: QuizPoolItem[],
  mode: QuizMode,
  difficulty: QuizDifficulty,
  count = QUESTIONS_PER_ROUND,
  seed?: string
): QuizQuestion[] {
  const rand = seed ? seededRng(seed) : Math.random;
  const shuffledPool = shuffle(pool, rand);
  const kinds: Array<Exclude<QuizMode, 'mix'>> =
    mode === 'mix' ? ['year', 'rating', 'cast', 'tagline'] : [mode];

  const questions: QuizQuestion[] = [];
  const usedIds = new Set<string>();

  for (let i = 0; i < count * 3 && questions.length < count; i += 1) {
    const candidate = shuffledPool[i % shuffledPool.length];
    const kind = kinds[questions.length % kinds.length];
    const key = `${kind}:${candidate.media_type}:${candidate.id}`;
    if (usedIds.has(key)) continue;

    let q: QuizQuestion | null = null;
    if (kind === 'year') q = buildYearQuestion(candidate, difficulty);
    else if (kind === 'rating') q = buildRatingQuestion(candidate, pool, difficulty);
    else if (kind === 'cast') q = buildCastQuestion(candidate, pool, difficulty);
    else q = buildTaglineQuestion(candidate, pool, difficulty);

    if (q) {
      usedIds.add(key);
      questions.push(q);
    }
  }

  return questions;
}

function modeLabel(mode: string): string {
  if (mode === 'daily') return 'Daily Challenge';
  return MODE_OPTIONS.find((m) => m.id === mode)?.label ?? mode;
}

export function QuizView({
  stats,
  dailyStreakCurrent,
  dailyStreakLongest,
  onRecordGame,
  onRecordDailyGame,
  onResetStats,
  onOpenDetails,
  trackerCatalog = [],
  onNotify,
}: QuizViewProps) {
  const [gameKind, setGameKind] = useState<'trivia' | 'higher-lower' | 'poster-blur' | 'two-truths' | 'six-degrees' | 'quote-guess' | 'emoji-plot' | 'timeline-order' | 'blind-rank'>('trivia');
  const [pool, setPool] = useState<QuizPoolItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [mode, setMode] = useState<QuizMode>('mix');
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('casual');
  const [timed, setTimed] = useState(true);
  const [isDailyActive, setIsDailyActive] = useState(false);

  const [phase, setPhase] = useState<'setup' | 'playing' | 'summary'>('setup');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<RoundAnswer[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [roundBestStreak, setRoundBestStreak] = useState(0);
  const [lastPoints, setLastPoints] = useState<{ total: number; speed: number; streak: number } | null>(null);
  const [timeLeft, setTimeLeft] = useState(20);
  const [isNewHighScore, setIsNewHighScore] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const todayIso = isoDateLocal(new Date());
  const todayDailyDone = stats.dailyHistory[todayIso] ?? null;
  const streakDays = useMemo(() => {
    const days: Array<{ iso: string; label: string; completed: boolean; isToday: boolean }> = [];
    const base = new Date();
    for (let offset = 13; offset >= 0; offset -= 1) {
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - offset);
      const iso = isoDateLocal(d);
      days.push({
        iso,
        label: String(d.getDate()),
        completed: Boolean(stats.dailyHistory[iso]),
        isToday: offset === 0,
      });
    }
    return days;
  }, [stats.dailyHistory]);

  const recordedRef = useRef(false);
  const activeDifficulty = isDailyActive ? 'cinephile' : difficulty;
  const activeTimed = isDailyActive ? true : timed;
  const questionDuration = activeDifficulty === 'cinephile' ? 12 : 20;
  const currentQuestion = questions[currentIdx] ?? null;
  const answered = selectedIndex !== null || timedOut;

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    fetch('/api/quiz/pool', { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error('Could not load trivia catalog.');
        return res.json() as Promise<{ items?: QuizPoolItem[] }>;
      })
      .then((data) => {
        setPool(Array.isArray(data.items) ? data.items : []);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError('Unable to load the trivia catalog right now. Please try again.');
        }
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, []);

  const accuracyPct = useMemo(() => {
    if (stats.totalQuestions === 0) return 0;
    return Math.round((stats.totalCorrect / stats.totalQuestions) * 100);
  }, [stats.totalCorrect, stats.totalQuestions]);

  const startRound = useCallback(() => {
    const generated = generateRound(pool, mode, difficulty, QUESTIONS_PER_ROUND);
    if (generated.length === 0) return;
    recordedRef.current = false;
    setIsDailyActive(false);
    setQuestions(generated);
    setCurrentIdx(0);
    setAnswers([]);
    setSelectedIndex(null);
    setTimedOut(false);
    setScore(0);
    setStreak(0);
    setRoundBestStreak(0);
    setLastPoints(null);
    setTimeLeft(difficulty === 'cinephile' ? 12 : 20);
    setIsNewHighScore(false);
    setPhase('playing');
  }, [pool, mode, difficulty]);

  const startDailyChallenge = useCallback(() => {
    const generated = generateRound(pool, 'mix', 'cinephile', 5, `daily-${todayIso}`);
    if (generated.length === 0) return;
    recordedRef.current = false;
    setIsDailyActive(true);
    setQuestions(generated);
    setCurrentIdx(0);
    setAnswers([]);
    setSelectedIndex(null);
    setTimedOut(false);
    setScore(0);
    setStreak(0);
    setRoundBestStreak(0);
    setLastPoints(null);
    setTimeLeft(12);
    setIsNewHighScore(false);
    setPhase('playing');
  }, [pool, todayIso]);

  const submitAnswer = useCallback(
    (optionIdx: number | null, isTimeout = false) => {
      if (!currentQuestion || answered) return;

      const isCorrect = !isTimeout && optionIdx === currentQuestion.correctIndex;
      const basePoints = isCorrect ? (activeDifficulty === 'cinephile' ? 150 : 100) : 0;
      const speedBonus = isCorrect && activeTimed ? Math.round((timeLeft / questionDuration) * 80) : 0;
      const nextStreak = isCorrect ? streak + 1 : 0;
      const streakBonus = isCorrect && nextStreak >= 2 ? Math.min(nextStreak - 1, 5) * 25 : 0;
      const totalPts = basePoints + speedBonus + streakBonus;

      setSelectedIndex(optionIdx);
      setTimedOut(isTimeout);
      setLastPoints({ total: totalPts, speed: speedBonus, streak: streakBonus });
      setScore((prev) => prev + totalPts);
      setStreak(nextStreak);
      setRoundBestStreak((prev) => Math.max(prev, nextStreak));
      setAnswers((prev) => [
        ...prev,
        {
          question: currentQuestion,
          selectedIndex: optionIdx,
          correct: isCorrect,
          timedOut: isTimeout,
          points: totalPts,
        },
      ]);
    },
    [currentQuestion, answered, activeDifficulty, activeTimed, timeLeft, questionDuration, streak]
  );

  // Countdown timer when timed challenge is enabled
  useEffect(() => {
    if (phase !== 'playing' || !activeTimed || answered || !currentQuestion) return;
    if (timeLeft <= 0) {
      submitAnswer(null, true);
      return;
    }
    const timer = window.setTimeout(() => {
      setTimeLeft((prev) => Math.max(0, Number((prev - 0.1).toFixed(1))));
    }, 100);
    return () => window.clearTimeout(timer);
  }, [phase, activeTimed, answered, currentQuestion, timeLeft, submitAnswer]);

  const handleNext = useCallback(() => {
    if (currentIdx + 1 >= questions.length) {
      if (!recordedRef.current) {
        recordedRef.current = true;
        const correctCount = answers.filter((a) => a.correct).length;
        setIsNewHighScore(score > stats.bestScore && score > 0);
        if (isDailyActive) {
          onRecordDailyGame(todayIso, score, correctCount, questions.length, roundBestStreak);
        } else {
          onRecordGame({
            mode,
            difficulty,
            timed,
            score,
            correct: correctCount,
            total: questions.length,
            bestStreak: roundBestStreak,
          });
        }
      }
      setPhase('summary');
    } else {
      setCurrentIdx((prev) => prev + 1);
      setSelectedIndex(null);
      setTimedOut(false);
      setLastPoints(null);
      setTimeLeft(questionDuration);
    }
  }, [
    currentIdx,
    questions.length,
    answers,
    score,
    stats.bestScore,
    isDailyActive,
    onRecordDailyGame,
    todayIso,
    onRecordGame,
    mode,
    difficulty,
    timed,
    roundBestStreak,
    questionDuration,
  ]);

  // Keyboard shortcuts during gameplay: 1-4 answer, Enter/Space next
  useEffect(() => {
    if (phase !== 'playing' || !currentQuestion) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if (!answered) {
        const num = Number(event.key);
        if (Number.isInteger(num) && num >= 1 && num <= currentQuestion.options.length) {
          event.preventDefault();
          submitAnswer(num - 1);
        }
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, currentQuestion, answered, submitAnswer, handleNext]);

  const timePct = Math.max(0, Math.min(100, (timeLeft / questionDuration) * 100));

  if (loading) {
    return (
      <section className="mx-auto flex min-h-[60vh] max-w-[1100px] flex-col items-center justify-center gap-3 px-5 py-16 text-[var(--cinema-muted)]">
        <Loader2 className="h-7 w-7 animate-spin text-[var(--cinema-accent)]" />
        <p className="text-sm">Preparing trivia catalog...</p>
      </section>
    );
  }

  if (error || pool.length < 4) {
    return (
      <section className="mx-auto max-w-[700px] px-5 py-20 text-center">
        <p className="text-base font-medium text-red-400">
          {error || 'Need at least 4 catalog titles to run the trivia quiz.'}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-5 h-10 cursor-pointer rounded-lg bg-[var(--cinema-accent)] px-5 text-sm font-semibold text-[var(--cinema-accent-ink)]"
        >
          Retry
        </button>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-[1100px] px-5 py-10 pb-24 sm:px-8 md:pb-14">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-1 gap-1">
          <button
            type="button"
            onClick={() => setGameKind('trivia')}
            className={`h-9 cursor-pointer rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              gameKind === 'trivia'
                ? 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                : 'text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
            }`}
          >
            Trivia Quiz
          </button>
          <button
            type="button"
            onClick={() => setGameKind('higher-lower')}
            className={`h-9 cursor-pointer rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              gameKind === 'higher-lower'
                ? 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                : 'text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
            }`}
          >
            Higher or Lower
          </button>
          <button
            type="button"
            onClick={() => setGameKind('poster-blur')}
            className={`h-9 cursor-pointer rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              gameKind === 'poster-blur'
                ? 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                : 'text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
            }`}
          >
            Poster Blur
          </button>
          <button
            type="button"
            onClick={() => setGameKind('two-truths')}
            className={`h-9 cursor-pointer rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              gameKind === 'two-truths'
                ? 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                : 'text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
            }`}
          >
            Two Truths &amp; a Lie
          </button>
          <button
            type="button"
            onClick={() => setGameKind('six-degrees')}
            className={`h-9 cursor-pointer rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              gameKind === 'six-degrees'
                ? 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                : 'text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
            }`}
          >
            Six Degrees
          </button>
          <button
            type="button"
            onClick={() => setGameKind('quote-guess')}
            className={`h-9 cursor-pointer rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              gameKind === 'quote-guess'
                ? 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                : 'text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
            }`}
          >
            Quote Guess
          </button>
          <button
            type="button"
            onClick={() => setGameKind('emoji-plot')}
            className={`h-9 cursor-pointer rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              gameKind === 'emoji-plot'
                ? 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                : 'text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
            }`}
          >
            Emoji Plot
          </button>
          <button
            type="button"
            onClick={() => setGameKind('timeline-order')}
            className={`h-9 cursor-pointer rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              gameKind === 'timeline-order'
                ? 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                : 'text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
            }`}
          >
            Timeline Order
          </button>
          <button
            type="button"
            onClick={() => setGameKind('blind-rank')}
            className={`h-9 cursor-pointer rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              gameKind === 'blind-rank'
                ? 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                : 'text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
            }`}
          >
            Blind Rank Top 5
          </button>
        </div>
      </div>

      {gameKind === 'blind-rank' ? (
        <div className="space-y-6 animate-cinema-in">
          <div className="border-b border-[var(--cinema-border)] pb-5">
            <p className="font-data text-xs font-medium uppercase tracking-[0.14em] text-[var(--cinema-accent)]">
              Draft &amp; Prediction Game
            </p>
            <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
              Blind-Rank Top 5
            </h1>
            <p className="mt-1.5 text-sm text-[var(--cinema-muted)]">
              Assign five mystery titles to #1–#5 without knowing who comes next, then compare your ballot against TMDb audience ratings.
            </p>
          </div>
          <BlindRankGame
            catalog={trackerCatalog}
            onOpenDetails={onOpenDetails}
            onNotify={onNotify}
          />
        </div>
      ) : gameKind === 'emoji-plot' ? (
        <div className="space-y-6 animate-cinema-in">
          <div className="border-b border-[var(--cinema-border)] pb-5">
            <p className="font-data text-xs font-medium uppercase tracking-[0.14em] text-[var(--cinema-accent)]">
              Emoji Decoding Game
            </p>
            <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
              Emoji Plot Guess
            </h1>
            <p className="mt-1.5 text-sm text-[var(--cinema-muted)]">
              Crack the plot summary told strictly in emojis. Reveal hints only when you get stuck!
            </p>
          </div>
          <EmojiPlotGame
            catalog={trackerCatalog}
            onOpenDetails={onOpenDetails}
            onNotify={onNotify}
          />
        </div>
      ) : gameKind === 'timeline-order' ? (
        <div className="space-y-6 animate-cinema-in">
          <div className="border-b border-[var(--cinema-border)] pb-5">
            <p className="font-data text-xs font-medium uppercase tracking-[0.14em] text-[var(--cinema-accent)]">
              Chronology Challenge
            </p>
            <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
              Timeline Ordering
            </h1>
            <p className="mt-1.5 text-sm text-[var(--cinema-muted)]">
              Sort four films or series from earliest release year to newest to build a perfect streak.
            </p>
          </div>
          <TimelineOrderGame
            catalog={trackerCatalog}
            onOpenDetails={onOpenDetails}
            onNotify={onNotify}
          />
        </div>
      ) : gameKind === 'quote-guess' ? (
        <div className="space-y-6 animate-cinema-in">
          <div className="border-b border-[var(--cinema-border)] pb-5">
            <p className="font-data text-xs font-medium uppercase tracking-[0.14em] text-[var(--cinema-accent)]">
              Tagline &amp; Quote Game
            </p>
            <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
              Guess the Movie Quote
            </h1>
            <p className="mt-1.5 text-sm text-[var(--cinema-muted)]">
              Match iconic official taglines and clues to the right title. Reveal hints only when you need them.
            </p>
          </div>
          <QuoteGuessGame
            catalog={trackerCatalog}
            onOpenDetails={onOpenDetails}
            onNotify={onNotify}
          />
        </div>
      ) : gameKind === 'six-degrees' ? (
        <div className="space-y-6 animate-cinema-in">
          <div className="border-b border-[var(--cinema-border)] pb-5">
            <p className="font-data text-xs font-medium uppercase tracking-[0.14em] text-[var(--cinema-accent)]">
              Connection Puzzle
            </p>
            <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
              Six Degrees of Cinema
            </h1>
            <p className="mt-1.5 text-sm text-[var(--cinema-muted)]">
              Link two titles in as few hops as possible using shared actors, directors, franchises, or genres.
            </p>
          </div>
          <SixDegreesGame
            catalog={trackerCatalog}
            onOpenDetails={onOpenDetails}
            onNotify={onNotify}
          />
        </div>
      ) : gameKind === 'two-truths' ? (
        <div className="space-y-6 animate-cinema-in">
          <div className="border-b border-[var(--cinema-border)] pb-5">
            <p className="font-data text-xs font-medium uppercase tracking-[0.14em] text-[var(--cinema-accent)]">
              Fact-Check Challenge
            </p>
            <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
              Two Truths &amp; a Lie
            </h1>
            <p className="mt-1.5 text-sm text-[var(--cinema-muted)]">
              Two catalog facts are genuine and one has been twisted. Spot the impostor to build your streak!
            </p>
          </div>
          <TwoTruthsGame
            catalog={trackerCatalog}
            onOpenDetails={onOpenDetails}
            onNotify={onNotify}
          />
        </div>
      ) : gameKind === 'poster-blur' ? (
        <div className="space-y-6 animate-cinema-in">
          <div className="border-b border-[var(--cinema-border)] pb-5">
            <p className="font-data text-xs font-medium uppercase tracking-[0.14em] text-[var(--cinema-accent)]">
              Visual Challenge
            </p>
            <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
              Mystery Poster Blur
            </h1>
            <p className="mt-1.5 text-sm text-[var(--cinema-muted)]">
              Identify the movie or series from a blurred poster. Reveal clues gradually for higher points!
            </p>
          </div>
          <PosterBlurGame
            catalog={trackerCatalog}
            onOpenDetails={onOpenDetails}
            onNotify={onNotify}
          />
        </div>
      ) : gameKind === 'higher-lower' ? (
        <div className="space-y-6 animate-cinema-in">
          <div className="border-b border-[var(--cinema-border)] pb-5">
            <p className="font-data text-xs font-medium uppercase tracking-[0.14em] text-[var(--cinema-accent)]">
              Box Office &amp; Ratings Showdown
            </p>
            <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
              Higher or Lower
            </h1>
            <p className="mt-1.5 text-sm text-[var(--cinema-muted)]">
              Guess whether the challenger earned more at the box office or holds a higher audience rating. Use arrow keys for rapid streaks.
            </p>
          </div>
          <HigherLowerGame
            catalog={trackerCatalog}
            onOpenDetails={onOpenDetails}
            onNotify={onNotify}
          />
        </div>
      ) : (
        <>
      {phase === 'setup' && (
        <div className="space-y-8 animate-cinema-in">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--cinema-border)] pb-6">
            <div>
              <p className="font-data text-xs font-medium uppercase tracking-[0.14em] text-[var(--cinema-accent)]">
                Interactive Challenge
              </p>
              <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
                Cinema Trivia Quiz
              </h1>
              <p className="mt-2 max-w-xl text-sm text-[var(--cinema-muted)]">
                Test your memory across {pool.length} movies and TV shows. Build streaks, beat the clock,
                and climb your local high-score board.
              </p>
            </div>
            <button
              type="button"
              onClick={startRound}
              className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-xl bg-[var(--cinema-accent)] px-6 text-sm font-semibold text-[var(--cinema-accent-ink)] transition-colors hover:bg-[var(--cinema-accent-bright)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cinema-accent)]"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Start Round ({QUESTIONS_PER_ROUND} Qs)</span>
            </button>
          </div>

          <div className="rounded-2xl border border-[var(--cinema-accent)]/50 bg-[var(--cinema-surface)] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-data text-xs font-semibold uppercase tracking-[0.12em] text-[var(--cinema-accent)]">
                  Daily Challenge · {todayIso}
                </p>
                <h2 className="font-display mt-1 text-xl font-bold text-[var(--cinema-ink)]">
                  {todayDailyDone
                    ? `Completed! ${todayDailyDone.correct}/${todayDailyDone.total} (${todayDailyDone.score} pts)`
                    : '5 seeded Cinephile questions (12s each)'}
                </h2>
                <p className="font-data mt-1 text-xs text-[var(--cinema-muted)]">
                  Current streak: {dailyStreakCurrent}d · Longest streak: {dailyStreakLongest}d
                </p>
              </div>
              <button
                type="button"
                onClick={startDailyChallenge}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-[var(--cinema-accent)] px-4 text-xs font-semibold text-[var(--cinema-accent-ink)] hover:bg-[var(--cinema-accent-bright)]"
              >
                <Flame className="h-4 w-4" />
                <span>{todayDailyDone ? 'Practice Daily Again' : 'Play Daily Challenge'}</span>
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-1.5" aria-label="14-day daily challenge streak calendar">
              {streakDays.map((day) => (
                <div
                  key={day.iso}
                  title={`${day.iso}${day.completed ? ' · Completed' : ''}`}
                  className={`font-data flex h-8 w-8 items-center justify-center rounded-md border text-[11px] font-semibold ${
                    day.completed
                      ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                      : day.isToday
                        ? 'border-[var(--cinema-accent)] text-[var(--cinema-ink)]'
                        : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] text-[var(--cinema-faint)]'
                  }`}
                >
                  {day.label}
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
              <p className="text-xs text-[var(--cinema-faint)]">Best Score</p>
              <p className="font-data mt-1 text-2xl font-bold text-[var(--cinema-accent)]">
                {stats.bestScore.toLocaleString()}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
              <p className="text-xs text-[var(--cinema-faint)]">Best Streak</p>
              <p className="font-data mt-1 flex items-center gap-1.5 text-2xl font-bold text-[var(--cinema-ink)]">
                <Flame className="h-5 w-5 text-amber-400" />
                <span>{stats.bestStreak}</span>
              </p>
            </div>
            <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
              <p className="text-xs text-[var(--cinema-faint)]">Rounds Played</p>
              <p className="font-data mt-1 text-2xl font-bold text-[var(--cinema-ink)]">
                {stats.gamesPlayed}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
              <p className="text-xs text-[var(--cinema-faint)]">Accuracy</p>
              <p className="font-data mt-1 text-2xl font-bold text-[var(--cinema-ink)]">
                {accuracyPct}%
              </p>
            </div>
          </div>

          <div className="grid gap-8 lg:grid-cols-[1.45fr_1fr]">
            <div className="space-y-6">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-[var(--cinema-faint)]">
                  Quiz Mode
                </h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {MODE_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = mode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setMode(opt.id)}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
                          active
                            ? 'border-[var(--cinema-accent)] bg-[var(--cinema-surface-subtle)]'
                            : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] hover:border-[var(--cinema-accent)]/60'
                        }`}
                      >
                        <div
                          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                            active
                              ? 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                              : 'bg-[var(--cinema-surface-hover)] text-[var(--cinema-muted)]'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[var(--cinema-ink)]">{opt.label}</p>
                          <p className="mt-0.5 text-xs text-[var(--cinema-muted)]">{opt.description}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[var(--cinema-faint)]">
                    Difficulty
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDifficulty('casual')}
                      className={`h-10 cursor-pointer rounded-lg border text-xs font-semibold transition-colors ${
                        difficulty === 'casual'
                          ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                          : 'border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                      }`}
                    >
                      Casual (20s)
                    </button>
                    <button
                      type="button"
                      onClick={() => setDifficulty('cinephile')}
                      className={`h-10 cursor-pointer rounded-lg border text-xs font-semibold transition-colors ${
                        difficulty === 'cinephile'
                          ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                          : 'border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                      }`}
                    >
                      Cinephile (12s)
                    </button>
                  </div>
                  <p className="mt-2.5 text-xs text-[var(--cinema-muted)]">
                    {difficulty === 'cinephile'
                      ? 'Tighter year/rating spreads, same-genre clues & 150 base pts.'
                      : 'Wider distractors, helpful genre hints & 100 base pts.'}
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[var(--cinema-faint)]">
                    Timer &amp; Scoring
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setTimed(true)}
                      className={`inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                        timed
                          ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                          : 'border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                      }`}
                    >
                      <Clock className="h-3.5 w-3.5" />
                      <span>Timed</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTimed(false)}
                      className={`h-10 cursor-pointer rounded-lg border text-xs font-semibold transition-colors ${
                        !timed
                          ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                          : 'border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                      }`}
                    >
                      Relaxed
                    </button>
                  </div>
                  <p className="mt-2.5 text-xs text-[var(--cinema-muted)]">
                    {timed
                      ? 'Earn up to +80 speed bonus points per fast answer.'
                      : 'No countdown clock — focus on accuracy and streaks.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--cinema-border)] pb-3">
                <h2 className="font-display flex items-center gap-2 text-base font-semibold text-[var(--cinema-ink)]">
                  <Trophy className="h-4 w-4 text-[var(--cinema-accent)]" />
                  <span>Top 5 Leaderboard</span>
                </h2>
                {stats.gamesPlayed > 0 &&
                  (confirmReset ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onResetStats();
                          setConfirmReset(false);
                        }}
                        className="cursor-pointer text-xs font-semibold text-red-400 hover:text-red-300"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="cursor-pointer text-xs text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="cursor-pointer text-xs text-[var(--cinema-faint)] hover:text-[var(--cinema-ink)]"
                    >
                      Reset
                    </button>
                  ))}
              </div>

              {stats.leaderboard.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-sm font-medium text-[var(--cinema-ink)]">No scores recorded yet</p>
                  <p className="mt-1 text-xs text-[var(--cinema-muted)]">
                    Finish a round to claim the top spot on your local leaderboard.
                  </p>
                </div>
              ) : (
                <ol className="mt-3 divide-y divide-[var(--cinema-border)]/70">
                  {stats.leaderboard.map((row, idx) => (
                    <li key={row.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`font-data flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-xs font-bold ${
                            idx === 0
                              ? 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                              : 'bg-[var(--cinema-surface-hover)] text-[var(--cinema-muted)]'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[var(--cinema-ink)]">
                            {modeLabel(row.mode)}
                          </p>
                          <p className="font-data truncate text-[11px] text-[var(--cinema-faint)]">
                            {row.difficulty === 'cinephile' ? 'Cinephile' : 'Casual'} ·{' '}
                            {row.correct}/{row.total} · Streak {row.bestStreak}
                          </p>
                        </div>
                      </div>
                      <span className="font-data shrink-0 text-sm font-bold text-[var(--cinema-accent)]">
                        {row.score.toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </div>
      )}

      {phase === 'playing' && currentQuestion && (
        <div className="mx-auto max-w-3xl space-y-6 animate-cinema-in">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="font-data text-xs font-semibold uppercase tracking-[0.1em] text-[var(--cinema-muted)]">
                Question {currentIdx + 1} / {questions.length}
              </span>
              {streak >= 2 && (
                <span className="font-data inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-400">
                  <Flame className="h-3.5 w-3.5" />
                  <span>{streak} streak</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-4">
              <span className="font-data text-sm font-bold text-[var(--cinema-accent)]">
                {score.toLocaleString()} pts
              </span>
              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="cursor-pointer rounded-md border border-[var(--cinema-border)] px-3 py-1 text-xs font-medium text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]"
              >
                Quit
              </button>
            </div>
          </div>

          <div className="h-2 overflow-hidden rounded-full bg-[var(--cinema-surface-hover)]">
            <div
              className={`h-full transition-all duration-150 ${
                activeTimed && timeLeft <= 4
                  ? 'bg-red-400'
                  : activeTimed && timeLeft <= questionDuration * 0.45
                    ? 'bg-amber-400'
                    : 'bg-[var(--cinema-accent)]'
              }`}
              style={{
                width: activeTimed
                  ? `${timePct}%`
                  : `${((currentIdx + (answered ? 1 : 0)) / questions.length) * 100}%`,
              }}
            />
          </div>

          <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-6 sm:p-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
              {currentQuestion.posterItem && (
                <div className="mx-auto w-32 shrink-0 overflow-hidden rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface-subtle)] sm:mx-0 sm:w-36">
                  <SafeImage
                    src={tmdbImageUrl(currentQuestion.posterItem.poster_path, 'w342')}
                    alt={currentQuestion.posterItem.title}
                    label={currentQuestion.posterItem.title}
                    className="aspect-[2/3] w-full object-cover"
                  />
                </div>
              )}

              <div className="min-w-0 flex-1 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-data text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--cinema-accent)]">
                    {modeLabel(currentQuestion.kind)}
                  </span>
                  {activeTimed && (
                    <span
                      className={`font-data inline-flex items-center gap-1 text-xs font-semibold ${
                        timeLeft <= 4 ? 'text-red-400' : 'text-[var(--cinema-muted)]'
                      }`}
                    >
                      <Clock className="h-3.5 w-3.5" />
                      <span>{timeLeft.toFixed(1)}s</span>
                    </span>
                  )}
                </div>

                <h2 className="font-display text-2xl font-bold leading-snug text-[var(--cinema-ink)]">
                  {currentQuestion.prompt}
                </h2>

                {currentQuestion.clue && (
                  <blockquote className="rounded-xl border-l-2 border-[var(--cinema-accent)] bg-[var(--cinema-bg)]/60 px-4 py-3 text-sm italic leading-relaxed text-[var(--cinema-ink)]/90">
                    &ldquo;{currentQuestion.clue}&rdquo;
                  </blockquote>
                )}

                {currentQuestion.hint && (
                  <p className="text-xs text-[var(--cinema-muted)]">{currentQuestion.hint}</p>
                )}
              </div>
            </div>

            {currentQuestion.kind === 'rating' ? (
              <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {currentQuestion.options.map((opt, idx) => {
                  const isCorrect = idx === currentQuestion.correctIndex;
                  const isPicked = idx === selectedIndex;
                  const item = opt.item;

                  let stateClass =
                    'border-[var(--cinema-border)] bg-[var(--cinema-bg)] hover:border-[var(--cinema-accent)]';
                  if (answered) {
                    if (isCorrect) {
                      stateClass = 'border-emerald-400 bg-emerald-500/10';
                    } else if (isPicked) {
                      stateClass = 'border-red-400 bg-red-500/10';
                    } else {
                      stateClass = 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] opacity-60';
                    }
                  }

                  return (
                    <button
                      key={`${currentQuestion.id}-${idx}`}
                      type="button"
                      disabled={answered}
                      onClick={() => submitAnswer(idx)}
                      className={`group flex cursor-pointer items-center gap-4 rounded-xl border p-4 text-left transition-all disabled:cursor-default ${stateClass}`}
                    >
                      {item && (
                        <div className="w-20 shrink-0 overflow-hidden rounded-lg bg-[var(--cinema-surface-subtle)]">
                          <SafeImage
                            src={tmdbImageUrl(item.poster_path, 'w185')}
                            alt={item.title}
                            label={item.title}
                            className="aspect-[2/3] w-full object-cover"
                          />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <span className="font-data text-[11px] font-medium text-[var(--cinema-faint)]">
                          Press {idx + 1}
                        </span>
                        <p className="mt-0.5 text-base font-semibold text-[var(--cinema-ink)]">
                          {opt.label}
                        </p>
                        {opt.sublabel && (
                          <p className="font-data mt-0.5 text-xs text-[var(--cinema-muted)]">
                            {opt.sublabel}
                          </p>
                        )}
                        {answered && item && (
                          <p className="font-data mt-2 inline-flex items-center gap-1 text-sm font-bold text-[var(--cinema-accent)]">
                            <Star className="h-3.5 w-3.5 fill-current" />
                            <span>{item.vote_average.toFixed(1)} / 10</span>
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="mt-7 grid gap-3 sm:grid-cols-2">
                {currentQuestion.options.map((opt, idx) => {
                  const isCorrect = idx === currentQuestion.correctIndex;
                  const isPicked = idx === selectedIndex;

                  let stateClass =
                    'border-[var(--cinema-border)] bg-[var(--cinema-bg)] hover:border-[var(--cinema-accent)]';
                  if (answered) {
                    if (isCorrect) {
                      stateClass = 'border-emerald-400 bg-emerald-500/10';
                    } else if (isPicked) {
                      stateClass = 'border-red-400 bg-red-500/10';
                    } else {
                      stateClass = 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] opacity-55';
                    }
                  }

                  return (
                    <button
                      key={`${currentQuestion.id}-${idx}`}
                      type="button"
                      disabled={answered}
                      onClick={() => submitAnswer(idx)}
                      className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left transition-all disabled:cursor-default ${stateClass}`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="font-data flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-xs font-semibold text-[var(--cinema-muted)]">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[var(--cinema-ink)]">{opt.label}</p>
                          {opt.sublabel && (
                            <p className="font-data truncate text-[11px] text-[var(--cinema-faint)]">
                              {opt.sublabel}
                            </p>
                          )}
                        </div>
                      </div>
                      {answered && isCorrect && (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                      )}
                      {answered && isPicked && !isCorrect && (
                        <XCircle className="h-5 w-5 shrink-0 text-red-400" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {answered && (
              <div className="mt-6 flex flex-col gap-4 rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)]/80 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p
                    className={`text-sm font-semibold ${
                      selectedIndex === currentQuestion.correctIndex && !timedOut
                        ? 'text-emerald-400'
                        : 'text-red-400'
                    }`}
                  >
                    {timedOut
                      ? 'Time is up!'
                      : selectedIndex === currentQuestion.correctIndex
                        ? `Correct! +${lastPoints?.total ?? 0} pts`
                        : 'Not quite'}
                    {lastPoints && lastPoints.total > 0 && (lastPoints.speed > 0 || lastPoints.streak > 0) && (
                      <span className="font-data ml-2 text-xs font-normal text-[var(--cinema-muted)]">
                        ({lastPoints.speed > 0 ? `+${lastPoints.speed} speed` : ''}
                        {lastPoints.speed > 0 && lastPoints.streak > 0 ? ' · ' : ''}
                        {lastPoints.streak > 0 ? `+${lastPoints.streak} streak` : ''})
                      </span>
                    )}
                  </p>
                  <p className="mt-1 text-xs text-[var(--cinema-muted)]">{currentQuestion.explanation}</p>
                </div>

                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--cinema-accent)] px-5 text-sm font-semibold text-[var(--cinema-accent-ink)] hover:bg-[var(--cinema-accent-bright)]"
                >
                  <span>{currentIdx + 1 >= questions.length ? 'View Results' : 'Next'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {phase === 'summary' && (
        <div className="mx-auto max-w-3xl space-y-6 animate-cinema-in">
          <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-6 text-center sm:p-8">
            {isNewHighScore && (
              <span className="font-data inline-flex items-center gap-1.5 rounded-md bg-[var(--cinema-accent)]/15 px-3 py-1 text-xs font-semibold text-[var(--cinema-accent)]">
                <Trophy className="h-3.5 w-3.5" />
                <span>New Personal Best!</span>
              </span>
            )}
            <h2 className="font-display mt-3 text-3xl font-bold text-[var(--cinema-ink)]">
              Round Complete
            </h2>
            <p className="font-data mt-2 text-4xl font-bold text-[var(--cinema-accent)]">
              {score.toLocaleString()} pts
            </p>

            <div className="mx-auto mt-6 grid max-w-md grid-cols-3 gap-3">
              <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-3">
                <p className="text-[11px] text-[var(--cinema-faint)]">Correct</p>
                <p className="font-data mt-0.5 text-lg font-bold text-[var(--cinema-ink)]">
                  {answers.filter((a) => a.correct).length}/{questions.length}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-3">
                <p className="text-[11px] text-[var(--cinema-faint)]">Best Streak</p>
                <p className="font-data mt-0.5 text-lg font-bold text-[var(--cinema-ink)]">
                  {roundBestStreak}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-3">
                <p className="text-[11px] text-[var(--cinema-faint)]">Difficulty</p>
                <p className="mt-0.5 text-sm font-bold text-[var(--cinema-ink)]">
                  {activeDifficulty === 'cinephile' ? 'Cinephile' : 'Casual'}
                </p>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={startRound}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-[var(--cinema-accent)] px-6 text-sm font-semibold text-[var(--cinema-accent-ink)] hover:bg-[var(--cinema-accent-bright)]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Play Again</span>
              </button>
              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="h-11 cursor-pointer rounded-xl border border-[var(--cinema-border)] px-5 text-sm font-semibold text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
              >
                Change Mode
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5 sm:p-6">
            <h3 className="font-display text-base font-semibold text-[var(--cinema-ink)]">
              Round Recap
            </h3>
            <ul className="mt-3 divide-y divide-[var(--cinema-border)]/70">
              {answers.map((entry, idx) => (
                <li
                  key={`${entry.question.id}-recap`}
                  className="flex items-start justify-between gap-4 py-3"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    {entry.correct ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--cinema-ink)]">
                        {idx + 1}. {entry.question.prompt}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--cinema-muted)]">
                        {entry.question.explanation}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="font-data text-xs font-semibold text-[var(--cinema-accent)]">
                      +{entry.points}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenDetails(
                          entry.question.featuredItem.id,
                          entry.question.featuredItem.media_type
                        )
                      }
                      className="cursor-pointer rounded-md border border-[var(--cinema-border)] px-2.5 py-1 text-[11px] font-medium text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]"
                    >
                      Inspect
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
        </>
      )}
    </section>
  );
}
