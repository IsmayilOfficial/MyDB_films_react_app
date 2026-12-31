import { useCallback, useEffect, useState } from 'react';
import type { MediaType, MovieSummary } from '../types/movie';

const TOP_FOUR_KEY = 'fm_cinema_topfour_v1';

export interface TopFourItem {
  id: number;
  media_type: MediaType;
  title: string;
  poster_path: string | null;
  release_date: string;
}

export type TopFourByYear = Record<string, TopFourItem[]>;

function sanitizeTopFour(raw: unknown): TopFourByYear {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: TopFourByYear = {};
  for (const [year, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d{4}$/.test(year) || !Array.isArray(val)) continue;
    const cleaned: TopFourItem[] = val
      .filter(
        (x): x is TopFourItem =>
          Boolean(x) &&
          typeof x === 'object' &&
          typeof (x as TopFourItem).id === 'number' &&
          typeof (x as TopFourItem).title === 'string'
      )
      .slice(0, 4)
      .map((x) => ({
        id: Math.trunc(x.id),
        media_type: x.media_type === 'tv' ? 'tv' : 'movie',
        title: x.title.slice(0, 120),
        poster_path: typeof x.poster_path === 'string' && x.poster_path.startsWith('/') ? x.poster_path : null,
        release_date: typeof x.release_date === 'string' ? x.release_date.slice(0, 20) : '',
      }));
    if (cleaned.length > 0) out[year] = cleaned;
  }
  return out;
}

function readTopFour(): TopFourByYear {
  try {
    const raw = window.localStorage.getItem(TOP_FOUR_KEY);
    return raw ? sanitizeTopFour(JSON.parse(raw)) : {};
  } catch {
    return {};
  }
}

export function useTopFour() {
  const [byYear, setByYear] = useState<TopFourByYear>(() => readTopFour());

  useEffect(() => {
    try {
      window.localStorage.setItem(TOP_FOUR_KEY, JSON.stringify(byYear));
    } catch {
      // ignore
    }
  }, [byYear]);

  const setYearItem = useCallback((year: string, slotIndex: number, movie: MovieSummary | null) => {
    if (!/^\d{4}$/.test(year) || slotIndex < 0 || slotIndex > 3) return;
    setByYear((prev) => {
      const current = [...(prev[year] ?? [])];
      if (!movie) {
        current.splice(slotIndex, 1);
      } else {
        const entry: TopFourItem = {
          id: movie.id,
          media_type: movie.media_type === 'tv' ? 'tv' : 'movie',
          title: movie.title,
          poster_path: movie.poster_path,
          release_date: movie.release_date,
        };
        const deduped = current.filter(
          (i, idx) => idx === slotIndex || !(i.id === entry.id && i.media_type === entry.media_type)
        );
        if (slotIndex < deduped.length) {
          deduped[slotIndex] = entry;
        } else {
          deduped.push(entry);
        }
        return { ...prev, [year]: deduped.slice(0, 4) };
      }
      if (current.length === 0) {
        const next = { ...prev };
        delete next[year];
        return next;
      }
      return { ...prev, [year]: current };
    });
  }, []);

  const setYearAll = useCallback((year: string, items: MovieSummary[]) => {
    if (!/^\d{4}$/.test(year)) return;
    const cleaned = items.slice(0, 4).map((movie) => ({
      id: movie.id,
      media_type: (movie.media_type === 'tv' ? 'tv' : 'movie') as MediaType,
      title: movie.title,
      poster_path: movie.poster_path,
      release_date: movie.release_date,
    }));
    setByYear((prev) => ({ ...prev, [year]: cleaned }));
  }, []);

  const importTopFour = useCallback((raw: unknown): number => {
    const incoming = sanitizeTopFour(raw);
    const years = Object.keys(incoming);
    if (years.length === 0) return 0;
    setByYear((prev) => ({ ...prev, ...incoming }));
    return years.length;
  }, []);

  return { byYear, setYearItem, setYearAll, importTopFour };
}
