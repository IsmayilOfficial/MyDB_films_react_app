import { useCallback, useEffect, useState } from 'react';
import type { MovieSummary } from '../types/movie';

const STORAGE_KEY = 'fm_cinema_watchlist_v1';

function readStoredWatchlist(): MovieSummary[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is MovieSummary =>
        Boolean(item) && typeof item.id === 'number' && typeof item.title === 'string'
    );
  } catch {
    return [];
  }
}

export function useWatchlist() {
  const [items, setItems] = useState<MovieSummary[]>(() => readStoredWatchlist());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota or private browsing write failures
    }
  }, [items]);

  const isSaved = useCallback(
    (movieId: number) => items.some((entry) => entry.id === movieId),
    [items]
  );

  const toggle = useCallback((movie: MovieSummary) => {
    setItems((prev) => {
      if (prev.some((entry) => entry.id === movie.id)) {
        return prev.filter((entry) => entry.id !== movie.id);
      }
      return [
        {
          id: movie.id,
          title: movie.title,
          original_title: movie.original_title,
          overview: movie.overview,
          poster_path: movie.poster_path,
          backdrop_path: movie.backdrop_path,
          release_date: movie.release_date,
          vote_average: movie.vote_average,
          vote_count: movie.vote_count,
        },
        ...prev,
      ];
    });
  }, []);

  const remove = useCallback((movieId: number) => {
    setItems((prev) => prev.filter((entry) => entry.id !== movieId));
  }, []);

  const clear = useCallback(() => {
    setItems([]);
  }, []);

  return { items, isSaved, toggle, remove, clear };
}
