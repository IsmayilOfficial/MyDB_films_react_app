import { useCallback, useEffect, useState } from 'react';
import type { DiaryEntry, MediaType, MovieDetail, MovieSummary } from '../types/movie';

const DIARY_STORAGE_KEY = 'fm_cinema_diary_v1';

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function sanitizeDiaryEntry(raw: unknown): DiaryEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  if (typeof item.mediaId !== 'number' || !Number.isFinite(item.mediaId) || typeof item.title !== 'string') {
    return null;
  }
  const dateStr = typeof item.watchedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.watchedDate)
    ? item.watchedDate
    : todayIso();
  const media_type: MediaType = item.media_type === 'tv' ? 'tv' : 'movie';
  return {
    id: typeof item.id === 'string' && item.id.trim() ? item.id.slice(0, 64) : `d_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    mediaId: Math.trunc(item.mediaId),
    media_type,
    title: item.title.slice(0, 200),
    poster_path: typeof item.poster_path === 'string' && item.poster_path.startsWith('/') ? item.poster_path : null,
    runtime: typeof item.runtime === 'number' && item.runtime > 0 ? Math.min(item.runtime, 2000) : undefined,
    genreNames: Array.isArray(item.genreNames)
      ? item.genreNames.filter((g): g is string => typeof g === 'string').slice(0, 8)
      : undefined,
    watchedDate: dateStr,
    rating:
      typeof item.rating === 'number' && item.rating >= 1 && item.rating <= 10
        ? Math.round(item.rating)
        : null,
    rewatch: Boolean(item.rewatch),
    note: typeof item.note === 'string' ? item.note.slice(0, 600) : '',
    noteIsSpoiler: Boolean(item.noteIsSpoiler),
    favoriteQuote: typeof item.favoriteQuote === 'string' ? item.favoriteQuote.slice(0, 280) : '',
    createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
  };
}

function readStoredDiary(): DiaryEntry[] {
  try {
    const raw = window.localStorage.getItem(DIARY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(sanitizeDiaryEntry)
      .filter((x): x is DiaryEntry => x !== null)
      .sort((a, b) => b.watchedDate.localeCompare(a.watchedDate) || b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

export interface AddDiaryPayload {
  watchedDate?: string;
  rating?: number | null;
  rewatch?: boolean;
  note?: string;
  noteIsSpoiler?: boolean;
  favoriteQuote?: string;
}

export function useViewingDiary() {
  const [entries, setEntries] = useState<DiaryEntry[]>(() => readStoredDiary());

  useEffect(() => {
    try {
      window.localStorage.setItem(DIARY_STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // Ignore quota errors
    }
  }, [entries]);

  const addEntry = useCallback((movie: MovieSummary | MovieDetail, payload: AddDiaryPayload = {}) => {
    const detail = movie as Partial<MovieDetail>;
    const media_type: MediaType = movie.media_type === 'tv' ? 'tv' : 'movie';
    const watchedDate =
      payload.watchedDate && /^\d{4}-\d{2}-\d{2}$/.test(payload.watchedDate)
        ? payload.watchedDate
        : todayIso();

    const newEntry: DiaryEntry = {
      id: `d_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      mediaId: Math.trunc(movie.id),
      media_type,
      title: movie.title.slice(0, 200),
      poster_path: movie.poster_path,
      runtime: typeof detail.runtime === 'number' && detail.runtime > 0 ? detail.runtime : undefined,
      genreNames: Array.isArray(detail.genres) ? detail.genres.map((g) => g.name).slice(0, 8) : undefined,
      watchedDate,
      rating:
        typeof payload.rating === 'number' && payload.rating >= 1 && payload.rating <= 10
          ? Math.round(payload.rating)
          : null,
      rewatch: Boolean(payload.rewatch),
      note: (payload.note ?? '').trim().slice(0, 600),
      noteIsSpoiler: Boolean(payload.noteIsSpoiler),
      favoriteQuote: (payload.favoriteQuote ?? '').trim().slice(0, 280),
      createdAt: new Date().toISOString(),
    };

    setEntries((prev) =>
      [newEntry, ...prev].sort(
        (a, b) => b.watchedDate.localeCompare(a.watchedDate) || b.createdAt.localeCompare(a.createdAt)
      )
    );
    return newEntry;
  }, []);

  const removeEntry = useCallback((entryId: string) => {
    setEntries((prev) => prev.filter((e) => e.id !== entryId));
  }, []);

  const clearDiary = useCallback(() => {
    setEntries([]);
  }, []);

  const importEntries = useCallback((raw: unknown): number => {
    if (!Array.isArray(raw)) return 0;
    const valid = raw
      .map(sanitizeDiaryEntry)
      .filter((x): x is DiaryEntry => x !== null)
      .slice(0, 1000);
    if (valid.length === 0) return 0;

    setEntries((prev) => {
      const map = new Map<string, DiaryEntry>();
      for (const e of prev) map.set(e.id, e);
      for (const incoming of valid) map.set(incoming.id, incoming);
      return [...map.values()].sort(
        (a, b) => b.watchedDate.localeCompare(a.watchedDate) || b.createdAt.localeCompare(a.createdAt)
      );
    });
    return valid.length;
  }, []);

  const getEntriesForMedia = useCallback(
    (mediaId: number, mediaType: MediaType) =>
      entries.filter((e) => e.mediaId === mediaId && e.media_type === mediaType),
    [entries]
  );

  return {
    entries,
    addEntry,
    removeEntry,
    clearDiary,
    importEntries,
    getEntriesForMedia,
    todayIso,
  };
}
