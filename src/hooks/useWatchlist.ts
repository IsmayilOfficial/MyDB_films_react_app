import { useCallback, useEffect, useState } from 'react';
import type { CustomList, MovieSummary, WatchlistEntry } from '../types/movie';

const STORAGE_KEY = 'fm_cinema_library_v2';
const LEGACY_KEY = 'fm_cinema_watchlist_v1';

const DEFAULT_LISTS: CustomList[] = [
  { id: 'favorites', name: 'Favorites' },
  { id: 'weekend', name: 'Weekend Picks' },
];

interface LibraryState {
  items: WatchlistEntry[];
  lists: CustomList[];
}

function normalizeSummary(movie: MovieSummary) {
  return {
    id: movie.id,
    title: movie.title,
    original_title: movie.original_title,
    overview: movie.overview,
    poster_path: movie.poster_path,
    backdrop_path: movie.backdrop_path,
    release_date: movie.release_date,
    vote_average: movie.vote_average,
    vote_count: movie.vote_count,
  };
}

function makeEntry(movie: MovieSummary): WatchlistEntry {
  return {
    ...normalizeSummary(movie),
    addedAt: new Date().toISOString(),
    watched: false,
    personalRating: null,
    note: '',
    listIds: [],
  };
}

function readStoredLibrary(): LibraryState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LibraryState>;
      const items = Array.isArray(parsed.items)
        ? parsed.items.filter(
            (item): item is WatchlistEntry =>
              Boolean(item) && typeof item.id === 'number' && typeof item.title === 'string'
          )
        : [];
      const lists =
        Array.isArray(parsed.lists) && parsed.lists.length > 0
          ? parsed.lists.filter(
              (l): l is CustomList => Boolean(l) && typeof l.id === 'string' && typeof l.name === 'string'
            )
          : DEFAULT_LISTS;
      return {
        items: items.map((item) => ({
          ...item,
          addedAt: typeof item.addedAt === 'string' ? item.addedAt : new Date().toISOString(),
          watched: Boolean(item.watched),
          personalRating: typeof item.personalRating === 'number' ? item.personalRating : null,
          note: typeof item.note === 'string' ? item.note : '',
          listIds: Array.isArray(item.listIds) ? item.listIds : [],
        })),
        lists,
      };
    }

    const legacyRaw = window.localStorage.getItem(LEGACY_KEY);
    if (legacyRaw) {
      const legacyParsed = JSON.parse(legacyRaw);
      if (Array.isArray(legacyParsed)) {
        const migrated = legacyParsed
          .filter(
            (item): item is MovieSummary =>
              Boolean(item) && typeof item.id === 'number' && typeof item.title === 'string'
          )
          .map(makeEntry);
        return { items: migrated, lists: DEFAULT_LISTS };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return { items: [], lists: DEFAULT_LISTS };
}

export function useWatchlist() {
  const [state, setState] = useState<LibraryState>(() => readStoredLibrary());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }, [state]);

  const isSaved = useCallback(
    (movieId: number) => state.items.some((entry) => entry.id === movieId),
    [state.items]
  );

  const getEntry = useCallback(
    (movieId: number) => state.items.find((entry) => entry.id === movieId) ?? null,
    [state.items]
  );

  const toggle = useCallback((movie: MovieSummary) => {
    setState((prev) => {
      if (prev.items.some((entry) => entry.id === movie.id)) {
        return { ...prev, items: prev.items.filter((entry) => entry.id !== movie.id) };
      }
      return { ...prev, items: [makeEntry(movie), ...prev.items] };
    });
  }, []);

  const updateEntry = useCallback(
    (movie: MovieSummary, updater: (existing: WatchlistEntry) => WatchlistEntry) => {
      setState((prev) => {
        const idx = prev.items.findIndex((entry) => entry.id === movie.id);
        if (idx === -1) {
          return { ...prev, items: [updater(makeEntry(movie)), ...prev.items] };
        }
        const nextItems = [...prev.items];
        nextItems[idx] = updater(nextItems[idx]);
        return { ...prev, items: nextItems };
      });
    },
    []
  );

  const setWatched = useCallback(
    (movie: MovieSummary, watched: boolean) => {
      updateEntry(movie, (entry) => ({ ...entry, watched }));
    },
    [updateEntry]
  );

  const setPersonalRating = useCallback(
    (movie: MovieSummary, rating: number | null) => {
      updateEntry(movie, (entry) => ({ ...entry, personalRating: rating }));
    },
    [updateEntry]
  );

  const setNote = useCallback(
    (movie: MovieSummary, note: string) => {
      updateEntry(movie, (entry) => ({ ...entry, note: note.slice(0, 400) }));
    },
    [updateEntry]
  );

  const toggleMovieInList = useCallback(
    (movie: MovieSummary, listId: string) => {
      updateEntry(movie, (entry) => {
        const has = entry.listIds.includes(listId);
        return {
          ...entry,
          listIds: has ? entry.listIds.filter((id) => id !== listId) : [...entry.listIds, listId],
        };
      });
    },
    [updateEntry]
  );

  const createList = useCallback((rawName: string) => {
    const name = rawName.trim().slice(0, 32);
    if (!name) return;
    const id = `list_${Date.now().toString(36)}`;
    setState((prev) => {
      if (prev.lists.some((l) => l.name.toLowerCase() === name.toLowerCase())) {
        return prev;
      }
      return { ...prev, lists: [...prev.lists, { id, name }] };
    });
  }, []);

  const deleteList = useCallback((listId: string) => {
    setState((prev) => ({
      lists: prev.lists.filter((l) => l.id !== listId),
      items: prev.items.map((item) => ({
        ...item,
        listIds: item.listIds.filter((id) => id !== listId),
      })),
    }));
  }, []);

  const remove = useCallback((movieId: number) => {
    setState((prev) => ({ ...prev, items: prev.items.filter((entry) => entry.id !== movieId) }));
  }, []);

  const clear = useCallback(() => {
    setState((prev) => ({ ...prev, items: [] }));
  }, []);

  return {
    items: state.items,
    lists: state.lists,
    isSaved,
    getEntry,
    toggle,
    setWatched,
    setPersonalRating,
    setNote,
    toggleMovieInList,
    createList,
    deleteList,
    remove,
    clear,
  };
}
