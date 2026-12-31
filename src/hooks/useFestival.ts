import { useCallback, useEffect, useState } from 'react';
import type { MediaType, MovieSummary } from '../types/movie';

const STORAGE_KEY = 'fm_cinema_festival_v1';

export interface FestivalSlot {
  id: string;
  day: number; // 1-indexed
  time: string; // e.g. '19:00'
  screen: string; // e.g. 'Grand Lumière'
  mediaId: number;
  media_type: MediaType;
  title: string;
  poster_path: string | null;
  release_date: string;
  vote_average: number;
  runtime: number;
  genres: string[];
  section: string; // e.g. 'Opening Night', 'Midnight', 'Spotlight', 'Closing Gala'
  note: string;
}

export interface FilmFestival {
  id: string;
  name: string;
  edition: string;
  venue: string;
  theme: string;
  startDate: string; // YYYY-MM-DD
  days: number;
  slots: FestivalSlot[];
  updatedAt: string;
}

export interface FestivalState {
  activeId: string;
  festivals: FilmFestival[];
}

export const FESTIVAL_SECTIONS = [
  'Opening Night',
  'Main Competition',
  'Spotlight',
  'Midnight Madness',
  'Retrospective',
  'Closing Gala',
] as const;

export const FESTIVAL_SCREENS = [
  'Grand Lumière',
  'Studio Noir',
  'Rooftop Cinema',
  'Screening Room B',
] as const;

function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function makeDefaultFestival(): FilmFestival {
  const year = new Date().getFullYear();
  return {
    id: 'fest_main',
    name: 'FM Midnight & Classics Fest',
    edition: `${year} Edition`,
    venue: 'Home Screening Room',
    theme: 'Visionary cinema, late-night thrills, and unforgettable scores',
    startDate: todayIso(),
    days: 3,
    slots: [],
    updatedAt: new Date().toISOString(),
  };
}

function sanitizeSlot(raw: unknown): FestivalSlot | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  if (typeof s.id !== 'string' || typeof s.mediaId !== 'number' || typeof s.title !== 'string') {
    return null;
  }
  return {
    id: s.id.slice(0, 60),
    day: typeof s.day === 'number' && s.day >= 1 && s.day <= 14 ? Math.trunc(s.day) : 1,
    time: typeof s.time === 'string' ? s.time.slice(0, 12) : '19:00',
    screen: typeof s.screen === 'string' ? s.screen.slice(0, 40) : 'Grand Lumière',
    mediaId: Math.trunc(s.mediaId),
    media_type: s.media_type === 'tv' ? 'tv' : 'movie',
    title: s.title.slice(0, 180),
    poster_path: typeof s.poster_path === 'string' && s.poster_path.startsWith('/') ? s.poster_path : null,
    release_date: typeof s.release_date === 'string' ? s.release_date.slice(0, 20) : '',
    vote_average: typeof s.vote_average === 'number' && Number.isFinite(s.vote_average) ? s.vote_average : 0,
    runtime: typeof s.runtime === 'number' && s.runtime > 0 ? Math.min(Math.trunc(s.runtime), 1000) : 110,
    genres: Array.isArray(s.genres)
      ? s.genres.filter((g): g is string => typeof g === 'string').slice(0, 5)
      : [],
    section: typeof s.section === 'string' ? s.section.slice(0, 40) : 'Main Competition',
    note: typeof s.note === 'string' ? s.note.slice(0, 240) : '',
  };
}

function sanitizeFestival(raw: unknown): FilmFestival | null {
  if (!raw || typeof raw !== 'object') return null;
  const f = raw as Record<string, unknown>;
  if (typeof f.id !== 'string' || typeof f.name !== 'string') return null;
  const slots = Array.isArray(f.slots)
    ? f.slots.map(sanitizeSlot).filter((x): x is FestivalSlot => x !== null).slice(0, 80)
    : [];
  return {
    id: f.id.slice(0, 60),
    name: f.name.trim().slice(0, 80) || 'Custom Film Festival',
    edition: typeof f.edition === 'string' ? f.edition.slice(0, 32) : String(new Date().getFullYear()),
    venue: typeof f.venue === 'string' ? f.venue.slice(0, 60) : 'Home Theater',
    theme: typeof f.theme === 'string' ? f.theme.slice(0, 160) : '',
    startDate: typeof f.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f.startDate) ? f.startDate : todayIso(),
    days: typeof f.days === 'number' && f.days >= 1 && f.days <= 14 ? Math.trunc(f.days) : 3,
    slots,
    updatedAt: typeof f.updatedAt === 'string' ? f.updatedAt : new Date().toISOString(),
  };
}

function readStored(): FestivalState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FestivalState>;
      const festivals = Array.isArray(parsed.festivals)
        ? parsed.festivals.map(sanitizeFestival).filter((x): x is FilmFestival => x !== null)
        : [];
      if (festivals.length > 0) {
        const activeId =
          typeof parsed.activeId === 'string' && festivals.some((f) => f.id === parsed.activeId)
            ? parsed.activeId
            : festivals[0].id;
        return { activeId, festivals };
      }
    }
  } catch {
    // ignore
  }
  const def = makeDefaultFestival();
  return { activeId: def.id, festivals: [def] };
}

export function useFestival() {
  const [state, setState] = useState<FestivalState>(() => readStored());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state]);

  const activeFestival =
    state.festivals.find((f) => f.id === state.activeId) ?? state.festivals[0] ?? makeDefaultFestival();

  const selectFestival = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      activeId: prev.festivals.some((f) => f.id === id) ? id : prev.activeId,
    }));
  }, []);

  const createFestival = useCallback((name: string, theme = '', days = 3) => {
    const trimmed = name.trim().slice(0, 80);
    if (!trimmed) return;
    const next: FilmFestival = {
      id: `fest_${Date.now().toString(36)}`,
      name: trimmed,
      edition: `${new Date().getFullYear()} Edition`,
      venue: 'Home Screening Room',
      theme: theme.trim().slice(0, 160),
      startDate: todayIso(),
      days: Math.min(14, Math.max(1, Math.trunc(days))),
      slots: [],
      updatedAt: new Date().toISOString(),
    };
    setState((prev) => ({
      activeId: next.id,
      festivals: [next, ...prev.festivals].slice(0, 20),
    }));
  }, []);

  const deleteFestival = useCallback((id: string) => {
    setState((prev) => {
      if (prev.festivals.length <= 1) return prev;
      const remaining = prev.festivals.filter((f) => f.id !== id);
      return {
        activeId: prev.activeId === id ? remaining[0].id : prev.activeId,
        festivals: remaining,
      };
    });
  }, []);

  const updateFestivalMeta = useCallback(
    (patch: Partial<Pick<FilmFestival, 'name' | 'edition' | 'venue' | 'theme' | 'startDate' | 'days'>>) => {
      setState((prev) => ({
        ...prev,
        festivals: prev.festivals.map((f) => {
          if (f.id !== prev.activeId) return f;
          const days = patch.days !== undefined ? Math.min(14, Math.max(1, Math.trunc(patch.days))) : f.days;
          return {
            ...f,
            ...patch,
            name: patch.name !== undefined ? patch.name.slice(0, 80) : f.name,
            edition: patch.edition !== undefined ? patch.edition.slice(0, 32) : f.edition,
            venue: patch.venue !== undefined ? patch.venue.slice(0, 60) : f.venue,
            theme: patch.theme !== undefined ? patch.theme.slice(0, 160) : f.theme,
            days,
            slots: f.slots.map((s) => (s.day > days ? { ...s, day: days } : s)),
            updatedAt: new Date().toISOString(),
          };
        }),
      }));
    },
    []
  );

  const addSlot = useCallback(
    (
      movie: MovieSummary & { runtime?: number; genres?: string[] },
      options?: Partial<Pick<FestivalSlot, 'day' | 'time' | 'screen' | 'section' | 'note'>>
    ) => {
      const slot: FestivalSlot = {
        id: `slot_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        day: options?.day ?? 1,
        time: options?.time ?? '19:30',
        screen: options?.screen ?? 'Grand Lumière',
        mediaId: movie.id,
        media_type: movie.media_type === 'tv' ? 'tv' : 'movie',
        title: movie.title,
        poster_path: movie.poster_path,
        release_date: movie.release_date,
        vote_average: movie.vote_average,
        runtime: movie.runtime && movie.runtime > 0 ? movie.runtime : movie.media_type === 'tv' ? 50 : 115,
        genres: movie.genres ?? [],
        section: options?.section ?? 'Main Competition',
        note: options?.note ?? '',
      };
      setState((prev) => ({
        ...prev,
        festivals: prev.festivals.map((f) =>
          f.id === prev.activeId
            ? {
                ...f,
                slots: [...f.slots, slot],
                updatedAt: new Date().toISOString(),
              }
            : f
        ),
      }));
    },
    []
  );

  const updateSlot = useCallback(
    (slotId: string, patch: Partial<Pick<FestivalSlot, 'day' | 'time' | 'screen' | 'section' | 'note'>>) => {
      setState((prev) => ({
        ...prev,
        festivals: prev.festivals.map((f) =>
          f.id === prev.activeId
            ? {
                ...f,
                slots: f.slots.map((s) => (s.id === slotId ? { ...s, ...patch } : s)),
                updatedAt: new Date().toISOString(),
              }
            : f
        ),
      }));
    },
    []
  );

  const removeSlot = useCallback((slotId: string) => {
    setState((prev) => ({
      ...prev,
      festivals: prev.festivals.map((f) =>
        f.id === prev.activeId
          ? {
              ...f,
              slots: f.slots.filter((s) => s.id !== slotId),
              updatedAt: new Date().toISOString(),
            }
          : f
      ),
    }));
  }, []);

  const importFestival = useCallback((raw: unknown): number => {
    if (!raw || typeof raw !== 'object') return 0;
    const p = raw as Partial<FestivalState>;
    if (!Array.isArray(p.festivals)) return 0;
    const valid = p.festivals.map(sanitizeFestival).filter((x): x is FilmFestival => x !== null);
    if (valid.length === 0) return 0;
    setState((prev) => {
      const map = new Map<string, FilmFestival>();
      for (const f of prev.festivals) map.set(f.id, f);
      for (const f of valid) map.set(f.id, f);
      const merged = [...map.values()].slice(0, 20);
      return {
        activeId: p.activeId && map.has(p.activeId) ? p.activeId : merged[0].id,
        festivals: merged,
      };
    });
    return valid.length;
  }, []);

  return {
    state,
    festivals: state.festivals,
    activeFestival,
    selectFestival,
    createFestival,
    deleteFestival,
    updateFestivalMeta,
    addSlot,
    updateSlot,
    removeSlot,
    importFestival,
  };
}
