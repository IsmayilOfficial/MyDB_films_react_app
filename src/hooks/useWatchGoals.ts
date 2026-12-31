import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'fm_cinema_watch_goals_v1';

export interface WatchGoalsState {
  year: number;
  moviesTarget: number;
  episodesTarget: number;
  hoursTarget: number;
  countriesTarget: number;
}

function defaultGoals(): WatchGoalsState {
  return {
    year: new Date().getFullYear(),
    moviesTarget: 50,
    episodesTarget: 120,
    hoursTarget: 150,
    countriesTarget: 10,
  };
}

function clampInt(val: unknown, fallback: number, min: number, max: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, Math.round(val)));
}

function sanitizeGoals(raw: unknown): WatchGoalsState {
  const def = defaultGoals();
  if (!raw || typeof raw !== 'object') return def;
  const g = raw as Partial<WatchGoalsState>;
  return {
    year: clampInt(g.year, def.year, 2020, 2100),
    moviesTarget: clampInt(g.moviesTarget, def.moviesTarget, 1, 2000),
    episodesTarget: clampInt(g.episodesTarget, def.episodesTarget, 1, 5000),
    hoursTarget: clampInt(g.hoursTarget, def.hoursTarget, 1, 10000),
    countriesTarget: clampInt(g.countriesTarget, def.countriesTarget, 1, 200),
  };
}

function readStored(): WatchGoalsState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? sanitizeGoals(JSON.parse(raw)) : defaultGoals();
  } catch {
    return defaultGoals();
  }
}

export function useWatchGoals() {
  const [goals, setGoals] = useState<WatchGoalsState>(() => readStored());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(goals));
    } catch {
      // ignore
    }
  }, [goals]);

  const updateGoals = useCallback((patch: Partial<WatchGoalsState>) => {
    setGoals((prev) => sanitizeGoals({ ...prev, ...patch }));
  }, []);

  const importWatchGoals = useCallback((raw: unknown): number => {
    if (!raw || typeof raw !== 'object') return 0;
    setGoals(sanitizeGoals(raw));
    return 1;
  }, []);

  return {
    goals,
    updateGoals,
    importWatchGoals,
  };
}
