import { useCallback, useEffect, useState } from 'react';
import type { MediaType } from '../types/movie';

const BRACKETS_KEY = 'fm_cinema_brackets_v1';

export interface BracketChampionRecord {
  id: string;
  name: string;
  size: 8 | 16;
  championId: number;
  championType: MediaType;
  championTitle: string;
  championPoster: string | null;
  runnerUpTitle: string;
  wonAt: string;
}

function sanitizeRecords(raw: unknown): BracketChampionRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (r): r is BracketChampionRecord =>
        Boolean(r) &&
        typeof r === 'object' &&
        typeof (r as BracketChampionRecord).championId === 'number' &&
        typeof (r as BracketChampionRecord).championTitle === 'string'
    )
    .slice(0, 30)
    .map((r) => ({
      id: typeof r.id === 'string' ? r.id.slice(0, 48) : `brk_${Math.random().toString(36).slice(2, 8)}`,
      name: typeof r.name === 'string' ? r.name.slice(0, 60) : 'Cinema Cup',
      size: r.size === 16 ? 16 : 8,
      championId: Math.trunc(r.championId),
      championType: r.championType === 'tv' ? 'tv' : 'movie',
      championTitle: r.championTitle.slice(0, 100),
      championPoster: typeof r.championPoster === 'string' ? r.championPoster : null,
      runnerUpTitle: typeof r.runnerUpTitle === 'string' ? r.runnerUpTitle.slice(0, 100) : '',
      wonAt: typeof r.wonAt === 'string' ? r.wonAt : new Date().toISOString(),
    }));
}

function readHistory(): BracketChampionRecord[] {
  try {
    const raw = window.localStorage.getItem(BRACKETS_KEY);
    return raw ? sanitizeRecords(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

export function useBracketHistory() {
  const [history, setHistory] = useState<BracketChampionRecord[]>(() => readHistory());

  useEffect(() => {
    try {
      window.localStorage.setItem(BRACKETS_KEY, JSON.stringify(history));
    } catch {
      // ignore
    }
  }, [history]);

  const recordChampion = useCallback((entry: Omit<BracketChampionRecord, 'id' | 'wonAt'>) => {
    const next: BracketChampionRecord = {
      ...entry,
      id: `brk_${Date.now().toString(36)}`,
      wonAt: new Date().toISOString(),
    };
    setHistory((prev) => [next, ...prev].slice(0, 30));
  }, []);

  const deleteRecord = useCallback((id: string) => {
    setHistory((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const importHistory = useCallback((raw: unknown): number => {
    const incoming = sanitizeRecords(raw);
    if (incoming.length === 0) return 0;
    setHistory((prev) => {
      const map = new Map<string, BracketChampionRecord>();
      for (const r of prev) map.set(r.id, r);
      for (const r of incoming) map.set(r.id, r);
      return [...map.values()].sort((a, b) => b.wonAt.localeCompare(a.wonAt)).slice(0, 30);
    });
    return incoming.length;
  }, []);

  return { history, recordChampion, deleteRecord, importHistory };
}
