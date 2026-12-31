import { useCallback, useEffect, useMemo, useState } from 'react';

const QUIZ_STORAGE_KEY = 'fm_cinema_quiz_v1';

export interface QuizScoreRecord {
  id: string;
  mode: string;
  difficulty: 'casual' | 'cinephile';
  timed: boolean;
  score: number;
  correct: number;
  total: number;
  bestStreak: number;
  playedAt: string;
}

export interface DailyChallengeRecord {
  date: string; // YYYY-MM-DD
  score: number;
  correct: number;
  total: number;
  completedAt: string;
}

export interface QuizStatsState {
  bestScore: number;
  bestStreak: number;
  gamesPlayed: number;
  totalCorrect: number;
  totalQuestions: number;
  leaderboard: QuizScoreRecord[];
  dailyHistory: Record<string, DailyChallengeRecord>;
}

const DEFAULT_STATS: QuizStatsState = {
  bestScore: 0,
  bestStreak: 0,
  gamesPlayed: 0,
  totalCorrect: 0,
  totalQuestions: 0,
  leaderboard: [],
  dailyHistory: {},
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function sanitizeStats(raw: unknown): QuizStatsState {
  if (!raw || typeof raw !== 'object') return DEFAULT_STATS;
  const p = raw as Partial<QuizStatsState>;
  const leaderboard = Array.isArray(p.leaderboard)
    ? p.leaderboard
        .filter(
          (r): r is QuizScoreRecord =>
            Boolean(r) &&
            typeof r.score === 'number' &&
            Number.isFinite(r.score) &&
            typeof r.mode === 'string'
        )
        .slice(0, 5)
    : [];

  const dailyHistory: Record<string, DailyChallengeRecord> = {};
  if (p.dailyHistory && typeof p.dailyHistory === 'object') {
    for (const [k, v] of Object.entries(p.dailyHistory as Record<string, unknown>)) {
      if (!DATE_RE.test(k) || !v || typeof v !== 'object') continue;
      const rec = v as Partial<DailyChallengeRecord>;
      if (
        typeof rec.score === 'number' &&
        Number.isFinite(rec.score) &&
        typeof rec.correct === 'number' &&
        typeof rec.total === 'number'
      ) {
        dailyHistory[k] = {
          date: k,
          score: rec.score,
          correct: rec.correct,
          total: rec.total,
          completedAt: typeof rec.completedAt === 'string' ? rec.completedAt : new Date().toISOString(),
        };
      }
    }
  }

  return {
    bestScore: typeof p.bestScore === 'number' && Number.isFinite(p.bestScore) ? p.bestScore : 0,
    bestStreak: typeof p.bestStreak === 'number' && Number.isFinite(p.bestStreak) ? p.bestStreak : 0,
    gamesPlayed: typeof p.gamesPlayed === 'number' && Number.isFinite(p.gamesPlayed) ? p.gamesPlayed : 0,
    totalCorrect: typeof p.totalCorrect === 'number' && Number.isFinite(p.totalCorrect) ? p.totalCorrect : 0,
    totalQuestions: typeof p.totalQuestions === 'number' && Number.isFinite(p.totalQuestions) ? p.totalQuestions : 0,
    leaderboard,
    dailyHistory,
  };
}

function readStats(): QuizStatsState {
  try {
    const raw = window.localStorage.getItem(QUIZ_STORAGE_KEY);
    if (!raw) return DEFAULT_STATS;
    return sanitizeStats(JSON.parse(raw));
  } catch {
    return DEFAULT_STATS;
  }
}

export function isoDateLocal(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function computeDailyStreaks(dailyHistory: Record<string, DailyChallengeRecord>): {
  current: number;
  longest: number;
} {
  const dates = Object.keys(dailyHistory).filter((d) => DATE_RE.test(d)).sort();
  if (dates.length === 0) return { current: 0, longest: 0 };

  const dayMs = 86_400_000;
  const toDayNum = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    return Math.floor(Date.UTC(y, m - 1, d) / dayMs);
  };

  let longest = 1;
  let run = 1;
  for (let i = 1; i < dates.length; i += 1) {
    if (toDayNum(dates[i]) - toDayNum(dates[i - 1]) === 1) {
      run += 1;
      if (run > longest) longest = run;
    } else if (toDayNum(dates[i]) > toDayNum(dates[i - 1])) {
      run = 1;
    }
  }

  const todayNum = toDayNum(isoDateLocal(new Date()));
  const lastNum = toDayNum(dates[dates.length - 1]);
  let current = 0;
  if (todayNum - lastNum <= 1) {
    current = 1;
    for (let i = dates.length - 2; i >= 0; i -= 1) {
      if (toDayNum(dates[i + 1]) - toDayNum(dates[i]) === 1) {
        current += 1;
      } else {
        break;
      }
    }
  }

  return { current, longest };
}

export function useQuizStats() {
  const [stats, setStats] = useState<QuizStatsState>(() => readStats());

  useEffect(() => {
    try {
      window.localStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify(stats));
    } catch {
      // Ignore storage errors
    }
  }, [stats]);

  const dailyStreaks = useMemo(() => computeDailyStreaks(stats.dailyHistory), [stats.dailyHistory]);

  const recordGame = useCallback(
    (entry: Omit<QuizScoreRecord, 'id' | 'playedAt'>) => {
      const record: QuizScoreRecord = {
        ...entry,
        id: `q_${Date.now().toString(36)}`,
        playedAt: new Date().toISOString(),
      };
      setStats((prev) => {
        const nextBoard = [...prev.leaderboard, record]
          .sort((a, b) => b.score - a.score || b.bestStreak - a.bestStreak)
          .slice(0, 5);
        return {
          ...prev,
          bestScore: Math.max(prev.bestScore, record.score),
          bestStreak: Math.max(prev.bestStreak, record.bestStreak),
          gamesPlayed: prev.gamesPlayed + 1,
          totalCorrect: prev.totalCorrect + record.correct,
          totalQuestions: prev.totalQuestions + record.total,
          leaderboard: nextBoard,
        };
      });
    },
    []
  );

  const recordDailyGame = useCallback(
    (dateIso: string, score: number, correct: number, total: number, bestStreak: number) => {
      if (!DATE_RE.test(dateIso)) return;
      setStats((prev) => {
        if (prev.dailyHistory[dateIso]) return prev;
        const dailyRecord: DailyChallengeRecord = {
          date: dateIso,
          score,
          correct,
          total,
          completedAt: new Date().toISOString(),
        };
        const record: QuizScoreRecord = {
          id: `qd_${dateIso}`,
          mode: 'daily',
          difficulty: 'cinephile',
          timed: true,
          score,
          correct,
          total,
          bestStreak,
          playedAt: dailyRecord.completedAt,
        };
        const nextBoard = [...prev.leaderboard, record]
          .sort((a, b) => b.score - a.score || b.bestStreak - a.bestStreak)
          .slice(0, 5);

        return {
          bestScore: Math.max(prev.bestScore, score),
          bestStreak: Math.max(prev.bestStreak, bestStreak),
          gamesPlayed: prev.gamesPlayed + 1,
          totalCorrect: prev.totalCorrect + correct,
          totalQuestions: prev.totalQuestions + total,
          leaderboard: nextBoard,
          dailyHistory: {
            ...prev.dailyHistory,
            [dateIso]: dailyRecord,
          },
        };
      });
    },
    []
  );

  const importQuizStats = useCallback((raw: unknown): number => {
    const incoming = sanitizeStats(raw);
    if (
      incoming.gamesPlayed === 0 &&
      incoming.leaderboard.length === 0 &&
      Object.keys(incoming.dailyHistory).length === 0
    ) {
      return 0;
    }
    setStats((prev) => {
      const boardMap = new Map<string, QuizScoreRecord>();
      for (const r of prev.leaderboard) boardMap.set(r.id, r);
      for (const r of incoming.leaderboard) boardMap.set(r.id, r);
      const mergedBoard = [...boardMap.values()]
        .sort((a, b) => b.score - a.score || b.bestStreak - a.bestStreak)
        .slice(0, 5);

      return {
        bestScore: Math.max(prev.bestScore, incoming.bestScore),
        bestStreak: Math.max(prev.bestStreak, incoming.bestStreak),
        gamesPlayed: Math.max(prev.gamesPlayed, incoming.gamesPlayed),
        totalCorrect: Math.max(prev.totalCorrect, incoming.totalCorrect),
        totalQuestions: Math.max(prev.totalQuestions, incoming.totalQuestions),
        leaderboard: mergedBoard,
        dailyHistory: { ...incoming.dailyHistory, ...prev.dailyHistory },
      };
    });
    return 1;
  }, []);

  const resetStats = useCallback(() => {
    setStats(DEFAULT_STATS);
  }, []);

  return {
    stats,
    dailyStreaks,
    recordGame,
    recordDailyGame,
    importQuizStats,
    resetStats,
  };
}
