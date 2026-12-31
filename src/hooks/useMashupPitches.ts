import { useCallback, useEffect, useState } from 'react';
import type { MediaType } from '../types/movie';

const MASHUP_KEY = 'fm_cinema_mashup_v1';

export interface SavedMashupPitch {
  id: string;
  pitchTitle: string;
  logline: string;
  tagline: string;
  tone: string;
  genres: string[];
  castHighlight: string[];
  titleA: { id: number; media_type: MediaType; title: string; poster_path: string | null };
  titleB: { id: number; media_type: MediaType; title: string; poster_path: string | null };
  createdAt: string;
}

function sanitizePitch(raw: unknown): SavedMashupPitch | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Partial<SavedMashupPitch>;
  if (typeof p.id !== 'string' || typeof p.pitchTitle !== 'string' || typeof p.logline !== 'string') {
    return null;
  }
  if (!p.titleA || !p.titleB || typeof p.titleA.id !== 'number' || typeof p.titleB.id !== 'number') {
    return null;
  }
  return {
    id: p.id.slice(0, 48),
    pitchTitle: p.pitchTitle.slice(0, 120),
    logline: p.logline.slice(0, 400),
    tagline: typeof p.tagline === 'string' ? p.tagline.slice(0, 180) : '',
    tone: typeof p.tone === 'string' ? p.tone.slice(0, 32) : 'Blockbuster',
    genres: Array.isArray(p.genres) ? p.genres.filter((g): g is string => typeof g === 'string').slice(0, 4) : [],
    castHighlight: Array.isArray(p.castHighlight)
      ? p.castHighlight.filter((c): c is string => typeof c === 'string').slice(0, 6)
      : [],
    titleA: {
      id: p.titleA.id,
      media_type: p.titleA.media_type === 'tv' ? 'tv' : 'movie',
      title: String(p.titleA.title ?? '').slice(0, 120),
      poster_path: typeof p.titleA.poster_path === 'string' ? p.titleA.poster_path : null,
    },
    titleB: {
      id: p.titleB.id,
      media_type: p.titleB.media_type === 'tv' ? 'tv' : 'movie',
      title: String(p.titleB.title ?? '').slice(0, 120),
      poster_path: typeof p.titleB.poster_path === 'string' ? p.titleB.poster_path : null,
    },
    createdAt: typeof p.createdAt === 'string' ? p.createdAt : new Date().toISOString(),
  };
}

function readStoredPitches(): SavedMashupPitch[] {
  try {
    const raw = window.localStorage.getItem(MASHUP_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitizePitch).filter((x): x is SavedMashupPitch => x !== null).slice(0, 40);
  } catch {
    return [];
  }
}

export function useMashupPitches() {
  const [pitches, setPitches] = useState<SavedMashupPitch[]>(() => readStoredPitches());

  useEffect(() => {
    try {
      window.localStorage.setItem(MASHUP_KEY, JSON.stringify(pitches));
    } catch {
      // Ignore storage quota errors
    }
  }, [pitches]);

  const savePitch = useCallback((pitch: Omit<SavedMashupPitch, 'id' | 'createdAt'>) => {
    const entry: SavedMashupPitch = {
      ...pitch,
      id: `pitch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setPitches((prev) => [entry, ...prev].slice(0, 40));
    return entry;
  }, []);

  const deletePitch = useCallback((id: string) => {
    setPitches((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const importPitches = useCallback((raw: unknown): number => {
    if (!Array.isArray(raw)) return 0;
    const valid = raw.map(sanitizePitch).filter((x): x is SavedMashupPitch => x !== null);
    if (valid.length === 0) return 0;
    setPitches((prev) => {
      const map = new Map<string, SavedMashupPitch>();
      for (const p of prev) map.set(p.id, p);
      for (const p of valid) map.set(p.id, p);
      return [...map.values()].slice(0, 40);
    });
    return valid.length;
  }, []);

  return {
    pitches,
    savePitch,
    deletePitch,
    importPitches,
  };
}
