import { useCallback, useEffect, useState } from 'react';
import type { CustomList, MediaType, MovieDetail, MovieSummary, RatingRubric, WatchlistEntry } from '../types/movie';
import { escapeCsvCell } from '../lib/format';

const STORAGE_KEY = 'fm_cinema_library_v2';
const LEGACY_KEY = 'fm_cinema_watchlist_v1';
const BACKUP_META_KEY = 'fm_cinema_backup_meta_v1';

const DEFAULT_LISTS: CustomList[] = [
  { id: 'favorites', name: 'Favorites' },
  { id: 'weekend', name: 'Weekend Picks' },
];

interface LibraryState {
  items: WatchlistEntry[];
  lists: CustomList[];
}

function entryKey(id: number, mediaType: MediaType = 'movie') {
  return `${mediaType}:${id}`;
}

function normalizeSummary(movie: MovieSummary | MovieDetail): {
  id: number;
  media_type: MediaType;
  title: string;
  original_title: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string;
  vote_average: number;
  vote_count: number;
  runtime?: number;
  totalEpisodes?: number;
  genreNames?: string[];
} {
  const detail = movie as Partial<MovieDetail>;
  return {
    id: movie.id,
    media_type: movie.media_type === 'tv' ? 'tv' : 'movie',
    title: movie.title,
    original_title: movie.original_title,
    overview: movie.overview,
    poster_path: movie.poster_path,
    backdrop_path: movie.backdrop_path,
    release_date: movie.release_date,
    vote_average: movie.vote_average,
    vote_count: movie.vote_count,
    runtime: typeof detail.runtime === 'number' && detail.runtime > 0 ? detail.runtime : undefined,
    totalEpisodes:
      typeof detail.number_of_episodes === 'number' && detail.number_of_episodes > 0
        ? detail.number_of_episodes
        : undefined,
    genreNames: Array.isArray(detail.genres) ? detail.genres.map((g) => g.name) : undefined,
  };
}

function makeEntry(movie: MovieSummary | MovieDetail): WatchlistEntry {
  return {
    ...normalizeSummary(movie),
    addedAt: new Date().toISOString(),
    watched: false,
    personalRating: null,
    note: '',
    listIds: [],
  };
}

function sanitizeEntry(raw: unknown): WatchlistEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  if (typeof item.id !== 'number' || !Number.isFinite(item.id) || typeof item.title !== 'string') {
    return null;
  }
  const mediaType: MediaType = item.media_type === 'tv' ? 'tv' : 'movie';
  return {
    id: Math.trunc(item.id),
    media_type: mediaType,
    title: item.title.slice(0, 200),
    original_title: typeof item.original_title === 'string' ? item.original_title.slice(0, 200) : item.title.slice(0, 200),
    overview: typeof item.overview === 'string' ? item.overview.slice(0, 2000) : '',
    poster_path: typeof item.poster_path === 'string' && item.poster_path.startsWith('/') ? item.poster_path : null,
    backdrop_path: typeof item.backdrop_path === 'string' && item.backdrop_path.startsWith('/') ? item.backdrop_path : null,
    release_date: typeof item.release_date === 'string' ? item.release_date.slice(0, 20) : '',
    vote_average: typeof item.vote_average === 'number' && Number.isFinite(item.vote_average) ? item.vote_average : 0,
    vote_count: typeof item.vote_count === 'number' && Number.isFinite(item.vote_count) ? item.vote_count : 0,
    runtime: typeof item.runtime === 'number' && item.runtime > 0 ? Math.min(item.runtime, 2000) : undefined,
    totalEpisodes:
      typeof item.totalEpisodes === 'number' && item.totalEpisodes > 0
        ? Math.min(Math.trunc(item.totalEpisodes), 5000)
        : undefined,
    genreNames: Array.isArray(item.genreNames)
      ? item.genreNames.filter((g): g is string => typeof g === 'string').slice(0, 8)
      : undefined,
    addedAt: typeof item.addedAt === 'string' ? item.addedAt : new Date().toISOString(),
    watched: Boolean(item.watched),
    personalRating:
      typeof item.personalRating === 'number' && item.personalRating >= 1 && item.personalRating <= 10
        ? Math.round(item.personalRating)
        : null,
    ratingRubric:
      item.ratingRubric && typeof item.ratingRubric === 'object'
        ? (() => {
            const rb = item.ratingRubric as Partial<RatingRubric>;
            const clamp = (v: unknown) =>
              typeof v === 'number' && Number.isFinite(v) ? Math.min(10, Math.max(1, Math.round(v))) : 7;
            return {
              story: clamp(rb.story),
              acting: clamp(rb.acting),
              visuals: clamp(rb.visuals),
              sound: clamp(rb.sound),
              rewatchability: clamp(rb.rewatchability),
            };
          })()
        : undefined,
    note: typeof item.note === 'string' ? item.note.slice(0, 400) : '',
    noteIsSpoiler: Boolean(item.noteIsSpoiler),
    favoriteQuote: typeof item.favoriteQuote === 'string' ? item.favoriteQuote.slice(0, 280) : '',
    tags: Array.isArray(item.tags)
      ? [...new Set(item.tags.filter((t): t is string => typeof t === 'string').map((t) => t.trim().slice(0, 24)).filter(Boolean))].slice(0, 12)
      : [],
    listIds: Array.isArray(item.listIds)
      ? item.listIds.filter((id): id is string => typeof id === 'string').slice(0, 20)
      : [],
  };
}

function readStoredLibrary(): LibraryState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LibraryState>;
      const items = Array.isArray(parsed.items)
        ? parsed.items.map(sanitizeEntry).filter((x): x is WatchlistEntry => x !== null)
        : [];
      const lists =
        Array.isArray(parsed.lists) && parsed.lists.length > 0
          ? parsed.lists
              .filter(
                (l): l is CustomList => Boolean(l) && typeof l.id === 'string' && typeof l.name === 'string'
              )
              .map((l) => ({
                id: l.id.slice(0, 40),
                name: l.name.slice(0, 32),
                ...(l.pinned ? { pinned: true } : {}),
                ...(typeof l.icon === 'string' && l.icon ? { icon: l.icon.slice(0, 16) } : {}),
                ...(typeof l.coverAccent === 'string' && /^#[0-9A-Fa-f]{6}$/.test(l.coverAccent)
                  ? { coverAccent: l.coverAccent }
                  : {}),
                ...(typeof l.bannerPosterPath === 'string' && l.bannerPosterPath.startsWith('/')
                  ? { bannerPosterPath: l.bannerPosterPath }
                  : {}),
              }))
          : DEFAULT_LISTS;
      return { items, lists };
    }

    const legacyRaw = window.localStorage.getItem(LEGACY_KEY);
    if (legacyRaw) {
      const legacyParsed = JSON.parse(legacyRaw);
      if (Array.isArray(legacyParsed)) {
        const migrated = legacyParsed
          .map(sanitizeEntry)
          .filter((x): x is WatchlistEntry => x !== null);
        return { items: migrated, lists: DEFAULT_LISTS };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return { items: [], lists: DEFAULT_LISTS };
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function useWatchlist() {
  const [state, setState] = useState<LibraryState>(() => readStoredLibrary());
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(BACKUP_META_KEY);
    } catch {
      return null;
    }
  });

  const markBackedUp = useCallback(() => {
    const iso = new Date().toISOString();
    setLastBackupAt(iso);
    try {
      window.localStorage.setItem(BACKUP_META_KEY, iso);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage write errors
    }
  }, [state]);

  const isSaved = useCallback(
    (movieId: number, mediaType: MediaType = 'movie') =>
      state.items.some((entry) => entry.id === movieId && entry.media_type === mediaType),
    [state.items]
  );

  const getEntry = useCallback(
    (movieId: number, mediaType: MediaType = 'movie') =>
      state.items.find((entry) => entry.id === movieId && entry.media_type === mediaType) ?? null,
    [state.items]
  );

  const toggle = useCallback((movie: MovieSummary | MovieDetail) => {
    const type: MediaType = movie.media_type === 'tv' ? 'tv' : 'movie';
    setState((prev) => {
      if (prev.items.some((entry) => entry.id === movie.id && entry.media_type === type)) {
        return {
          ...prev,
          items: prev.items.filter((entry) => !(entry.id === movie.id && entry.media_type === type)),
        };
      }
      return { ...prev, items: [makeEntry(movie), ...prev.items] };
    });
  }, []);

  const updateEntry = useCallback(
    (movie: MovieSummary | MovieDetail, updater: (existing: WatchlistEntry) => WatchlistEntry) => {
      const type: MediaType = movie.media_type === 'tv' ? 'tv' : 'movie';
      setState((prev) => {
        const idx = prev.items.findIndex((entry) => entry.id === movie.id && entry.media_type === type);
        if (idx === -1) {
          return { ...prev, items: [updater(makeEntry(movie)), ...prev.items] };
        }
        const existing = prev.items[idx];
        const enriched = normalizeSummary(movie);
        const merged: WatchlistEntry = {
          ...existing,
          runtime: enriched.runtime ?? existing.runtime,
          totalEpisodes: enriched.totalEpisodes ?? existing.totalEpisodes,
          genreNames: enriched.genreNames && enriched.genreNames.length > 0 ? enriched.genreNames : existing.genreNames,
        };
        const nextItems = [...prev.items];
        nextItems[idx] = updater(merged);
        return { ...prev, items: nextItems };
      });
    },
    []
  );

  const setWatched = useCallback(
    (movie: MovieSummary | MovieDetail, watched: boolean) => {
      updateEntry(movie, (entry) => ({ ...entry, watched }));
    },
    [updateEntry]
  );

  const setPersonalRating = useCallback(
    (movie: MovieSummary | MovieDetail, rating: number | null) => {
      updateEntry(movie, (entry) => ({ ...entry, personalRating: rating }));
    },
    [updateEntry]
  );

  const setRatingRubric = useCallback(
    (movie: MovieSummary | MovieDetail, rubric: RatingRubric | undefined, applyAvgAsRating = false) => {
      updateEntry(movie, (entry) => {
        const avg = rubric
          ? Math.round((rubric.story + rubric.acting + rubric.visuals + rubric.sound + rubric.rewatchability) / 5)
          : entry.personalRating;
        return {
          ...entry,
          ratingRubric: rubric,
          personalRating: applyAvgAsRating && rubric ? avg : entry.personalRating,
        };
      });
    },
    [updateEntry]
  );

  const setNote = useCallback(
    (movie: MovieSummary | MovieDetail, note: string, options?: { isSpoiler?: boolean; favoriteQuote?: string }) => {
      updateEntry(movie, (entry) => ({
        ...entry,
        note: note.slice(0, 400),
        noteIsSpoiler: options?.isSpoiler !== undefined ? options.isSpoiler : entry.noteIsSpoiler,
        favoriteQuote:
          options?.favoriteQuote !== undefined
            ? options.favoriteQuote.trim().slice(0, 280)
            : entry.favoriteQuote,
      }));
    },
    [updateEntry]
  );

  const toggleMovieInList = useCallback(
    (movie: MovieSummary | MovieDetail, listId: string) => {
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

  const toggleTag = useCallback(
    (movie: MovieSummary | MovieDetail, rawTag: string) => {
      const tag = rawTag.trim().slice(0, 24);
      if (!tag) return;
      updateEntry(movie, (entry) => {
        const existing = entry.tags ?? [];
        const has = existing.some((t) => t.toLowerCase() === tag.toLowerCase());
        const next = has
          ? existing.filter((t) => t.toLowerCase() !== tag.toLowerCase())
          : [...existing, tag].slice(0, 12);
        return { ...entry, tags: next };
      });
    },
    [updateEntry]
  );

  const setTags = useCallback(
    (movie: MovieSummary | MovieDetail, tags: string[]) => {
      const cleaned = [
        ...new Set(tags.map((t) => t.trim().slice(0, 24)).filter(Boolean)),
      ].slice(0, 12);
      updateEntry(movie, (entry) => ({ ...entry, tags: cleaned }));
    },
    [updateEntry]
  );

  const togglePinList = useCallback((listId: string) => {
    setState((prev) => ({
      ...prev,
      lists: prev.lists.map((l) => (l.id === listId ? { ...l, pinned: !l.pinned } : l)),
    }));
  }, []);

  const updateListMeta = useCallback(
    (
      listId: string,
      patch: Partial<Pick<CustomList, 'name' | 'icon' | 'coverAccent' | 'bannerPosterPath'>>
    ) => {
      setState((prev) => ({
        ...prev,
        lists: prev.lists.map((l) => {
          if (l.id !== listId) return l;
          return {
            ...l,
            ...(patch.name !== undefined && patch.name.trim()
              ? { name: patch.name.trim().slice(0, 32) }
              : {}),
            ...(patch.icon !== undefined ? { icon: patch.icon ? patch.icon.slice(0, 16) : undefined } : {}),
            ...(patch.coverAccent !== undefined
              ? {
                  coverAccent:
                    patch.coverAccent && /^#[0-9A-Fa-f]{6}$/.test(patch.coverAccent)
                      ? patch.coverAccent
                      : undefined,
                }
              : {}),
            ...(patch.bannerPosterPath !== undefined
              ? {
                  bannerPosterPath:
                    patch.bannerPosterPath && patch.bannerPosterPath.startsWith('/')
                      ? patch.bannerPosterPath
                      : null,
                }
              : {}),
          };
        }),
      }));
    },
    []
  );

  const createList = useCallback((rawName: string) => {
    const name = rawName.trim().slice(0, 32);
    if (!name) return;
    const id = `list_${Date.now().toString(36)}`;
    setState((prev) => {
      if (prev.lists.some((l) => l.name.toLowerCase() === name.toLowerCase())) return prev;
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

  const remove = useCallback((movieId: number, mediaType: MediaType = 'movie') => {
    setState((prev) => ({
      ...prev,
      items: prev.items.filter((entry) => !(entry.id === movieId && entry.media_type === mediaType)),
    }));
  }, []);

  const clear = useCallback(() => {
    setState((prev) => ({ ...prev, items: [] }));
  }, []);

  const addManyEntries = useCallback((movies: Array<MovieSummary | MovieDetail>) => {
    if (movies.length === 0) return 0;
    let added = 0;
    setState((prev) => {
      const map = new Map<string, WatchlistEntry>();
      for (const existing of prev.items) map.set(entryKey(existing.id, existing.media_type), existing);
      for (const movie of movies) {
        const type: MediaType = movie.media_type === 'tv' ? 'tv' : 'movie';
        const k = entryKey(movie.id, type);
        if (!map.has(k)) {
          map.set(k, makeEntry(movie));
          added += 1;
        }
      }
      return { ...prev, items: [...map.values()] };
    });
    return added;
  }, []);

  const bulkSetWatched = useCallback((keys: string[], watched: boolean) => {
    const set = new Set(keys);
    setState((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        set.has(entryKey(item.id, item.media_type)) ? { ...item, watched } : item
      ),
    }));
  }, []);

  const bulkAssignList = useCallback((keys: string[], listId: string) => {
    const set = new Set(keys);
    setState((prev) => ({
      ...prev,
      items: prev.items.map((item) => {
        if (!set.has(entryKey(item.id, item.media_type))) return item;
        if (item.listIds.includes(listId)) return item;
        return { ...item, listIds: [...item.listIds, listId] };
      }),
    }));
  }, []);

  const bulkRemove = useCallback((keys: string[]) => {
    const set = new Set(keys);
    setState((prev) => ({
      ...prev,
      items: prev.items.filter((item) => !set.has(entryKey(item.id, item.media_type))),
    }));
  }, []);

  const exportJson = useCallback(
    (extra?: {
      episodeProgress?: Record<string, string[]>;
      episodeNotes?: Record<string, unknown>;
      diaryEntries?: unknown[];
      tierLists?: unknown[];
      quizStats?: unknown;
      challenges?: unknown;
      preferences?: unknown;
      tracker?: unknown;
      brackets?: unknown;
      planner?: unknown;
      topFour?: unknown;
      bingoAwards?: unknown;
      festival?: unknown;
      watchGoals?: unknown;
      mashupPitches?: unknown[];
    }) => {
      const payload = JSON.stringify(
        {
          version: 13,
          exportedAt: new Date().toISOString(),
          ...state,
          episodeProgress: extra?.episodeProgress ?? {},
          episodeNotes: extra?.episodeNotes ?? {},
          diaryEntries: extra?.diaryEntries ?? [],
          tierLists: extra?.tierLists ?? [],
          quizStats: extra?.quizStats ?? null,
          challenges: extra?.challenges ?? null,
          preferences: extra?.preferences ?? null,
          tracker: extra?.tracker ?? null,
          brackets: extra?.brackets ?? [],
          planner: extra?.planner ?? [],
          topFour: extra?.topFour ?? {},
          bingoAwards: extra?.bingoAwards ?? null,
          festival: extra?.festival ?? null,
          watchGoals: extra?.watchGoals ?? null,
          mashupPitches: extra?.mashupPitches ?? [],
        },
        null,
        2
      );
      triggerDownload('fm-cinema-backup.json', payload, 'application/json;charset=utf-8');
      markBackedUp();
    },
    [state, markBackedUp]
  );

  const exportCsv = useCallback(() => {
    const headers = [
      'Title',
      'Type',
      'Release Date',
      'TMDb Rating',
      'Watched',
      'My Rating',
      'Runtime (min)',
      'Genres',
      'Lists',
      'Tags',
      'Spoiler Note',
      'Favorite Quote',
      'Note',
    ];
    const listNameMap = new Map(state.lists.map((l) => [l.id, l.name]));
    const rows = state.items.map((item) => [
      item.title,
      item.media_type === 'tv' ? 'TV Show' : 'Movie',
      item.release_date,
      item.vote_average ? item.vote_average.toFixed(1) : '',
      item.watched ? 'Yes' : 'No',
      item.personalRating ?? '',
      item.runtime ?? '',
      (item.genreNames ?? []).join('; '),
      item.listIds.map((id) => listNameMap.get(id) ?? id).join('; '),
      (item.tags ?? []).join('; '),
      item.noteIsSpoiler ? 'Yes' : 'No',
      item.favoriteQuote ?? '',
      item.note,
    ]);
    const csv = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
    triggerDownload('fm-cinema-watchlist.csv', csv, 'text/csv;charset=utf-8');
    markBackedUp();
  }, [state, markBackedUp]);

  const importJson = useCallback(
    async (
      file: File,
      callbacks?: {
        onImportEpisodes?: (raw: unknown) => number;
        onImportEpisodeNotes?: (raw: unknown) => number;
        onImportDiary?: (raw: unknown) => number;
        onImportTierLists?: (raw: unknown) => number;
        onImportQuizStats?: (raw: unknown) => number;
        onImportChallenges?: (raw: unknown) => number;
        onImportPreferences?: (raw: unknown) => number;
        onImportTracker?: (raw: unknown) => number;
        onImportBrackets?: (raw: unknown) => number;
        onImportPlanner?: (raw: unknown) => number;
        onImportTopFour?: (raw: unknown) => number;
        onImportBingoAwards?: (raw: unknown) => number;
        onImportFestival?: (raw: unknown) => number;
        onImportWatchGoals?: (raw: unknown) => number;
        onImportMashupPitches?: (raw: unknown) => number;
      }
    ): Promise<{ ok: boolean; message: string }> => {
      if (file.size > 3 * 1024 * 1024) {
        return { ok: false, message: 'Backup file is too large (max 3 MB).' };
      }
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as {
          items?: unknown;
          lists?: unknown;
          episodeProgress?: unknown;
          episodeNotes?: unknown;
          diaryEntries?: unknown;
          tierLists?: unknown;
          quizStats?: unknown;
          challenges?: unknown;
          preferences?: unknown;
          tracker?: unknown;
          brackets?: unknown;
          planner?: unknown;
          topFour?: unknown;
          bingoAwards?: unknown;
          festival?: unknown;
          watchGoals?: unknown;
          mashupPitches?: unknown;
        };
        const rawItems = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed.items)
          ? parsed.items
          : [];
        const hasExtra =
          !Array.isArray(parsed) &&
          (parsed.episodeProgress !== undefined ||
            parsed.episodeNotes !== undefined ||
            parsed.diaryEntries !== undefined ||
            parsed.tierLists !== undefined ||
            parsed.quizStats !== undefined ||
            parsed.challenges !== undefined ||
            parsed.preferences !== undefined ||
            parsed.tracker !== undefined ||
            parsed.brackets !== undefined ||
            parsed.planner !== undefined ||
            parsed.topFour !== undefined ||
            parsed.bingoAwards !== undefined ||
            parsed.festival !== undefined ||
            parsed.watchGoals !== undefined ||
            parsed.mashupPitches !== undefined);
        if (!Array.isArray(parsed) && !Array.isArray(parsed.items) && !hasExtra) {
          return { ok: false, message: 'Invalid backup format. Expected an FM Cinema JSON export.' };
        }
        const validItems = rawItems
          .map(sanitizeEntry)
          .filter((x): x is WatchlistEntry => x !== null)
          .slice(0, 500);
        const rawLists = !Array.isArray(parsed) && Array.isArray(parsed.lists) ? parsed.lists : [];
        const validLists = rawLists
          .filter(
            (l): l is CustomList =>
              Boolean(l) &&
              typeof (l as CustomList).id === 'string' &&
              typeof (l as CustomList).name === 'string'
          )
          .map((l) => ({
            id: l.id.slice(0, 40),
            name: l.name.slice(0, 32),
            ...(l.pinned ? { pinned: true } : {}),
            ...(typeof l.icon === 'string' && l.icon ? { icon: l.icon.slice(0, 16) } : {}),
            ...(typeof l.coverAccent === 'string' && /^#[0-9A-Fa-f]{6}$/.test(l.coverAccent)
              ? { coverAccent: l.coverAccent }
              : {}),
            ...(typeof l.bannerPosterPath === 'string' && l.bannerPosterPath.startsWith('/')
              ? { bannerPosterPath: l.bannerPosterPath }
              : {}),
          }))
          .slice(0, 20);

        if (validItems.length > 0 || validLists.length > 0) {
          setState((prev) => {
            const mergedMap = new Map<string, WatchlistEntry>();
            for (const existing of prev.items) mergedMap.set(entryKey(existing.id, existing.media_type), existing);
            for (const incoming of validItems) mergedMap.set(entryKey(incoming.id, incoming.media_type), incoming);

            const listMap = new Map<string, CustomList>();
            for (const l of prev.lists) listMap.set(l.id, l);
            for (const l of validLists) listMap.set(l.id, l);

            return {
              items: [...mergedMap.values()],
              lists: [...listMap.values()],
            };
          });
        }

        const importedEpShows = !Array.isArray(parsed)
          ? callbacks?.onImportEpisodes?.(parsed.episodeProgress) ?? 0
          : 0;
        const importedEpNotes = !Array.isArray(parsed)
          ? callbacks?.onImportEpisodeNotes?.(parsed.episodeNotes) ?? 0
          : 0;
        const importedDiaryCount = !Array.isArray(parsed)
          ? callbacks?.onImportDiary?.(parsed.diaryEntries) ?? 0
          : 0;
        const importedTierCount = !Array.isArray(parsed)
          ? callbacks?.onImportTierLists?.(parsed.tierLists) ?? 0
          : 0;
        const importedQuiz = !Array.isArray(parsed)
          ? callbacks?.onImportQuizStats?.(parsed.quizStats) ?? 0
          : 0;
        const importedChallenges = !Array.isArray(parsed)
          ? callbacks?.onImportChallenges?.(parsed.challenges) ?? 0
          : 0;
        const importedPrefs = !Array.isArray(parsed)
          ? callbacks?.onImportPreferences?.(parsed.preferences) ?? 0
          : 0;
        const importedTracker = !Array.isArray(parsed)
          ? callbacks?.onImportTracker?.(parsed.tracker) ?? 0
          : 0;
        const importedBrackets = !Array.isArray(parsed)
          ? callbacks?.onImportBrackets?.(parsed.brackets) ?? 0
          : 0;
        const importedPlanner = !Array.isArray(parsed)
          ? callbacks?.onImportPlanner?.(parsed.planner) ?? 0
          : 0;
        const importedTopFour = !Array.isArray(parsed)
          ? callbacks?.onImportTopFour?.(parsed.topFour) ?? 0
          : 0;
        const importedBingoAwards = !Array.isArray(parsed)
          ? callbacks?.onImportBingoAwards?.(parsed.bingoAwards) ?? 0
          : 0;
        const importedFestival = !Array.isArray(parsed)
          ? callbacks?.onImportFestival?.(parsed.festival) ?? 0
          : 0;
        const importedWatchGoals = !Array.isArray(parsed)
          ? callbacks?.onImportWatchGoals?.(parsed.watchGoals) ?? 0
          : 0;
        const importedPitches = !Array.isArray(parsed)
          ? callbacks?.onImportMashupPitches?.(parsed.mashupPitches) ?? 0
          : 0;

        if (
          validItems.length === 0 &&
          importedEpShows === 0 &&
          importedEpNotes === 0 &&
          importedDiaryCount === 0 &&
          importedTierCount === 0 &&
          importedQuiz === 0 &&
          importedChallenges === 0 &&
          importedPrefs === 0 &&
          importedTracker === 0 &&
          importedBrackets === 0 &&
          importedPlanner === 0 &&
          importedTopFour === 0 &&
          importedBingoAwards === 0 &&
          importedFestival === 0 &&
          importedWatchGoals === 0 &&
          importedPitches === 0
        ) {
          return { ok: false, message: 'No valid backup data found in that file.' };
        }

        const parts: string[] = [];
        if (validItems.length > 0) parts.push(`${validItems.length} saved`);
        if (importedDiaryCount > 0) parts.push(`${importedDiaryCount} diary logs`);
        if (importedEpShows > 0) parts.push(`${importedEpShows} tracked shows`);
        if (importedEpNotes > 0) parts.push(`${importedEpNotes} episode notes`);
        if (importedTierCount > 0) parts.push(`${importedTierCount} tier lists`);
        if (importedChallenges > 0) parts.push('challenges');
        if (importedTracker > 0) parts.push('tracker');
        if (importedBrackets > 0) parts.push(`${importedBrackets} brackets`);
        if (importedPlanner > 0) parts.push(`${importedPlanner} planned`);
        if (importedTopFour > 0) parts.push(`${importedTopFour} Top 4 years`);
        if (importedBingoAwards > 0) parts.push('bingo & awards');
        if (importedFestival > 0) parts.push(`${importedFestival} festivals`);
        if (importedWatchGoals > 0) parts.push('watch goals');
        if (importedPitches > 0) parts.push(`${importedPitches} mashups`);
        if (importedPrefs > 0) parts.push('appearance');
        if (importedQuiz > 0) parts.push('quiz & daily streaks');
        return { ok: true, message: `Imported ${parts.join(', ')}.` };
      } catch {
        return { ok: false, message: 'Could not parse JSON backup file.' };
      }
    },
    []
  );

  return {
    items: state.items,
    lists: state.lists,
    lastBackupAt,
    isSaved,
    getEntry,
    toggle,
    setWatched,
    setPersonalRating,
    setRatingRubric,
    setNote,
    toggleTag,
    setTags,
    toggleMovieInList,
    togglePinList,
    updateListMeta,
    createList,
    deleteList,
    remove,
    clear,
    addManyEntries,
    bulkSetWatched,
    bulkAssignList,
    bulkRemove,
    exportJson,
    exportCsv,
    importJson,
  };
}
