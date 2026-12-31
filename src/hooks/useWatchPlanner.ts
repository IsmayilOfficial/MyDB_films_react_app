import { useCallback, useEffect, useState } from 'react';
import type { MediaType, MovieSummary } from '../types/movie';

const PLANNER_KEY = 'fm_cinema_planner_v1';

export interface PlannedWatchItem {
  id: string;
  date: string; // YYYY-MM-DD
  mediaId: number;
  media_type: MediaType;
  title: string;
  poster_path: string | null;
  runtime: number; // minutes
  startHour: number; // 24h e.g. 20 for 8:00 PM
}

function sanitizePlanner(raw: unknown): PlannedWatchItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (x): x is PlannedWatchItem =>
        Boolean(x) &&
        typeof x === 'object' &&
        typeof (x as PlannedWatchItem).date === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test((x as PlannedWatchItem).date) &&
        typeof (x as PlannedWatchItem).mediaId === 'number' &&
        typeof (x as PlannedWatchItem).title === 'string'
    )
    .slice(0, 120)
    .map((x) => ({
      id: typeof x.id === 'string' ? x.id.slice(0, 48) : `pln_${Math.random().toString(36).slice(2, 8)}`,
      date: x.date,
      mediaId: Math.trunc(x.mediaId),
      media_type: x.media_type === 'tv' ? 'tv' : 'movie',
      title: x.title.slice(0, 100),
      poster_path: typeof x.poster_path === 'string' ? x.poster_path : null,
      runtime: typeof x.runtime === 'number' && x.runtime > 0 ? Math.min(480, Math.round(x.runtime)) : 115,
      startHour: typeof x.startHour === 'number' ? Math.min(23, Math.max(0, Math.round(x.startHour))) : 20,
    }));
}

function readPlanner(): PlannedWatchItem[] {
  try {
    const raw = window.localStorage.getItem(PLANNER_KEY);
    return raw ? sanitizePlanner(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

export function useWatchPlanner() {
  const [items, setItems] = useState<PlannedWatchItem[]>(() => readPlanner());

  useEffect(() => {
    try {
      window.localStorage.setItem(PLANNER_KEY, JSON.stringify(items));
    } catch {
      // ignore
    }
  }, [items]);

  const scheduleItem = useCallback(
    (
      movie: MovieSummary & { runtime?: number },
      date: string,
      options?: { startHour?: number; runtime?: number }
    ) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
      const type: MediaType = movie.media_type === 'tv' ? 'tv' : 'movie';
      const entry: PlannedWatchItem = {
        id: `pln_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        date,
        mediaId: movie.id,
        media_type: type,
        title: movie.title,
        poster_path: movie.poster_path,
        runtime: options?.runtime ?? movie.runtime ?? (type === 'tv' ? 50 : 115),
        startHour: options?.startHour ?? 20,
      };
      setItems((prev) => [...prev, entry]);
    },
    []
  );

  const removeItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const moveItem = useCallback((id: string, nextDate: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) return;
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, date: nextDate } : item)));
  }, []);

  const clearWeek = useCallback((dates: string[]) => {
    const set = new Set(dates);
    setItems((prev) => prev.filter((item) => !set.has(item.date)));
  }, []);

  const importPlanner = useCallback((raw: unknown): number => {
    const incoming = sanitizePlanner(raw);
    if (incoming.length === 0) return 0;
    setItems((prev) => {
      const map = new Map<string, PlannedWatchItem>();
      for (const r of prev) map.set(r.id, r);
      for (const r of incoming) map.set(r.id, r);
      return [...map.values()].slice(0, 120);
    });
    return incoming.length;
  }, []);

  return { items, scheduleItem, removeItem, moveItem, clearWeek, importPlanner };
}
