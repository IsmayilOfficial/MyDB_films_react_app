import { useCallback, useEffect, useState } from 'react';
import type { MediaType, MovieSummary } from '../types/movie';

const RECENT_VIEWED_KEY = 'fm_cinema_recent_viewed_v1';
const MAX_ITEMS = 8;

function readStored(): MovieSummary[] {
  try {
    const raw = window.localStorage.getItem(RECENT_VIEWED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (x): x is MovieSummary =>
          Boolean(x) && typeof x.id === 'number' && Number.isFinite(x.id) && typeof x.title === 'string'
      )
      .slice(0, MAX_ITEMS);
  } catch {
    return [];
  }
}

export function useRecentlyViewed() {
  const [items, setItems] = useState<MovieSummary[]>(() => readStored());

  useEffect(() => {
    try {
      window.localStorage.setItem(RECENT_VIEWED_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage errors
    }
  }, [items]);

  const recordView = useCallback((movie: MovieSummary) => {
    const type: MediaType = movie.media_type === 'tv' ? 'tv' : 'movie';
    const slim: MovieSummary = {
      id: Math.trunc(movie.id),
      media_type: type,
      title: movie.title.slice(0, 200),
      original_title: (movie.original_title || movie.title).slice(0, 200),
      overview: '',
      poster_path: typeof movie.poster_path === 'string' && movie.poster_path.startsWith('/') ? movie.poster_path : null,
      backdrop_path: typeof movie.backdrop_path === 'string' && movie.backdrop_path.startsWith('/') ? movie.backdrop_path : null,
      release_date: typeof movie.release_date === 'string' ? movie.release_date.slice(0, 20) : '',
      vote_average: typeof movie.vote_average === 'number' ? movie.vote_average : 0,
      vote_count: typeof movie.vote_count === 'number' ? movie.vote_count : 0,
    };

    setItems((prev) => {
      const filtered = prev.filter(
        (entry) => !(entry.id === slim.id && (entry.media_type === 'tv' ? 'tv' : 'movie') === type)
      );
      return [slim, ...filtered].slice(0, MAX_ITEMS);
    });
  }, []);

  const clearViewed = useCallback(() => {
    setItems([]);
  }, []);

  return {
    items,
    recordView,
    clearViewed,
  };
}
