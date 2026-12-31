import { useCallback, useEffect, useState } from 'react';
import type { MediaType } from '../types/movie';

const STORAGE_KEY = 'fm_cinema_bingo_awards_v1';

export interface AwardsNomineeRef {
  id: number;
  media_type: MediaType;
  title: string;
  poster_path: string | null;
  release_date: string;
  note?: string;
}

export interface BingoAwardsState {
  stampedCells: Record<string, boolean>; // key: `${cardId}:${cellIndex}`
  cellNotes: Record<string, string>; // optional movie title tied to stamped cell
  customCards: Array<{
    id: string;
    title: string;
    subtitle: string;
    cells: string[]; // length 25
  }>;
  awardsByYear: Record<string, Record<string, AwardsNomineeRef>>; // year -> categoryId -> winner
}

const DEFAULT_STATE: BingoAwardsState = {
  stampedCells: { 'cinephile:12': true },
  cellNotes: { 'cinephile:12': 'FREE SPACE' },
  customCards: [],
  awardsByYear: {},
};

function sanitizeState(raw: unknown): BingoAwardsState {
  if (!raw || typeof raw !== 'object') return DEFAULT_STATE;
  const obj = raw as Partial<BingoAwardsState>;
  const stampedCells: Record<string, boolean> = {};
  if (obj.stampedCells && typeof obj.stampedCells === 'object') {
    for (const [k, v] of Object.entries(obj.stampedCells)) {
      if (typeof k === 'string' && k.length < 80 && v === true) {
        stampedCells[k] = true;
      }
    }
  }
  const cellNotes: Record<string, string> = {};
  if (obj.cellNotes && typeof obj.cellNotes === 'object') {
    for (const [k, v] of Object.entries(obj.cellNotes)) {
      if (typeof k === 'string' && k.length < 80 && typeof v === 'string') {
        cellNotes[k] = v.slice(0, 80);
      }
    }
  }
  const customCards: BingoAwardsState['customCards'] = [];
  if (Array.isArray(obj.customCards)) {
    for (const c of obj.customCards.slice(0, 12)) {
      if (
        c &&
        typeof c.id === 'string' &&
        typeof c.title === 'string' &&
        Array.isArray(c.cells) &&
        c.cells.length === 25
      ) {
        customCards.push({
          id: c.id.slice(0, 48),
          title: c.title.slice(0, 48),
          subtitle: typeof c.subtitle === 'string' ? c.subtitle.slice(0, 100) : 'Custom Bingo Card',
          cells: c.cells.map((s) => (typeof s === 'string' ? s.slice(0, 60) : 'Free')),
        });
      }
    }
  }
  const awardsByYear: BingoAwardsState['awardsByYear'] = {};
  if (obj.awardsByYear && typeof obj.awardsByYear === 'object') {
    for (const [yr, cats] of Object.entries(obj.awardsByYear)) {
      if (!/^\d{4}$/.test(yr) || !cats || typeof cats !== 'object') continue;
      const cleanCats: Record<string, AwardsNomineeRef> = {};
      for (const [catId, ref] of Object.entries(cats)) {
        if (
          ref &&
          typeof ref.id === 'number' &&
          Number.isFinite(ref.id) &&
          typeof ref.title === 'string'
        ) {
          cleanCats[catId.slice(0, 40)] = {
            id: Math.trunc(ref.id),
            media_type: ref.media_type === 'tv' ? 'tv' : 'movie',
            title: ref.title.slice(0, 160),
            poster_path: typeof ref.poster_path === 'string' && ref.poster_path.startsWith('/') ? ref.poster_path : null,
            release_date: typeof ref.release_date === 'string' ? ref.release_date.slice(0, 20) : '',
            note: typeof ref.note === 'string' ? ref.note.slice(0, 100) : undefined,
          };
        }
      }
      awardsByYear[yr] = cleanCats;
    }
  }
  return { stampedCells, cellNotes, customCards, awardsByYear };
}

function readState(): BingoAwardsState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? sanitizeState(JSON.parse(raw)) : DEFAULT_STATE;
  } catch {
    return DEFAULT_STATE;
  }
}

export function useBingoAwards() {
  const [state, setState] = useState<BingoAwardsState>(() => readState());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage write errors
    }
  }, [state]);

  const toggleStamp = useCallback((cardId: string, cellIndex: number, note?: string) => {
    const key = `${cardId}:${cellIndex}`;
    setState((prev) => {
      const nextStamped = { ...prev.stampedCells };
      const nextNotes = { ...prev.cellNotes };
      if (nextStamped[key]) {
        delete nextStamped[key];
        delete nextNotes[key];
      } else {
        nextStamped[key] = true;
        if (note?.trim()) nextNotes[key] = note.trim().slice(0, 80);
      }
      return { ...prev, stampedCells: nextStamped, cellNotes: nextNotes };
    });
  }, []);

  const setCellNote = useCallback((cardId: string, cellIndex: number, note: string) => {
    const key = `${cardId}:${cellIndex}`;
    setState((prev) => ({
      ...prev,
      stampedCells: { ...prev.stampedCells, [key]: true },
      cellNotes: { ...prev.cellNotes, [key]: note.trim().slice(0, 80) },
    }));
  }, []);

  const resetCard = useCallback((cardId: string) => {
    setState((prev) => {
      const nextStamped: Record<string, boolean> = {};
      const nextNotes: Record<string, string> = {};
      for (const [k, v] of Object.entries(prev.stampedCells)) {
        if (!k.startsWith(`${cardId}:`)) nextStamped[k] = v;
      }
      for (const [k, v] of Object.entries(prev.cellNotes)) {
        if (!k.startsWith(`${cardId}:`)) nextNotes[k] = v;
      }
      nextStamped[`${cardId}:12`] = true;
      nextNotes[`${cardId}:12`] = 'FREE SPACE';
      return { ...prev, stampedCells: nextStamped, cellNotes: nextNotes };
    });
  }, []);

  const createCustomCard = useCallback((title: string, subtitle: string, cells: string[]) => {
    const cleanTitle = title.trim().slice(0, 48);
    if (!cleanTitle || cells.length !== 25) return null;
    const id = `custom_${Date.now().toString(36)}`;
    const nextCard = {
      id,
      title: cleanTitle,
      subtitle: subtitle.trim().slice(0, 100) || 'Personal movie challenge card',
      cells: cells.map((c, idx) => (idx === 12 ? 'FREE SPACE' : c.trim().slice(0, 60) || `Pick #${idx + 1}`)),
    };
    setState((prev) => ({
      ...prev,
      customCards: [nextCard, ...prev.customCards].slice(0, 12),
      stampedCells: { ...prev.stampedCells, [`${id}:12`]: true },
      cellNotes: { ...prev.cellNotes, [`${id}:12`]: 'FREE SPACE' },
    }));
    return id;
  }, []);

  const deleteCustomCard = useCallback((cardId: string) => {
    setState((prev) => ({
      ...prev,
      customCards: prev.customCards.filter((c) => c.id !== cardId),
    }));
  }, []);

  const setAwardWinner = useCallback(
    (year: string, categoryId: string, nominee: AwardsNomineeRef | null) => {
      setState((prev) => {
        const yearMap = { ...(prev.awardsByYear[year] ?? {}) };
        if (nominee) {
          yearMap[categoryId] = nominee;
        } else {
          delete yearMap[categoryId];
        }
        return {
          ...prev,
          awardsByYear: {
            ...prev.awardsByYear,
            [year]: yearMap,
          },
        };
      });
    },
    []
  );

  const importBingoAwards = useCallback((raw: unknown): number => {
    if (!raw || typeof raw !== 'object') return 0;
    const sanitized = sanitizeState(raw);
    setState(sanitized);
    const count =
      Object.keys(sanitized.stampedCells).length +
      sanitized.customCards.length +
      Object.keys(sanitized.awardsByYear).length;
    return count > 0 ? 1 : 0;
  }, []);

  return {
    state,
    stampedCells: state.stampedCells,
    cellNotes: state.cellNotes,
    customCards: state.customCards,
    awardsByYear: state.awardsByYear,
    toggleStamp,
    setCellNote,
    resetCard,
    createCustomCard,
    deleteCustomCard,
    setAwardWinner,
    importBingoAwards,
  };
}
