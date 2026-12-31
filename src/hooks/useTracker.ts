import { useCallback, useEffect, useState } from 'react';
import type { MediaType } from '../types/movie';

const TRACKER_KEY = 'fm_cinema_tracker_v1';

export interface TrackerState {
  checkedKeys: string[]; // "movie:123" | "tv:456"
  pinnedFranchises: string[]; // franchise group IDs
  pinnedPeople: number[]; // person IDs
  paceHoursPerDay: number;
}

const DEFAULT_STATE: TrackerState = {
  checkedKeys: [],
  pinnedFranchises: [],
  pinnedPeople: [],
  paceHoursPerDay: 2,
};

function sanitizeState(raw: unknown): TrackerState {
  if (!raw || typeof raw !== 'object') return DEFAULT_STATE;
  const p = raw as Partial<TrackerState>;
  const checkedKeys = Array.isArray(p.checkedKeys)
    ? [...new Set(p.checkedKeys.filter((k): k is string => typeof k === 'string' && /^(movie|tv):\d+$/.test(k)))].slice(0, 600)
    : [];
  const pinnedFranchises = Array.isArray(p.pinnedFranchises)
    ? [...new Set(p.pinnedFranchises.filter((x): x is string => typeof x === 'string').map((x) => x.slice(0, 64)))].slice(0, 30)
    : [];
  const pinnedPeople = Array.isArray(p.pinnedPeople)
    ? [...new Set(p.pinnedPeople.filter((x): x is number => typeof x === 'number' && Number.isFinite(x) && x > 0))].slice(0, 40)
    : [];
  const paceHoursPerDay =
    typeof p.paceHoursPerDay === 'number' && Number.isFinite(p.paceHoursPerDay)
      ? Math.min(8, Math.max(0.5, p.paceHoursPerDay))
      : 2;
  return { checkedKeys, pinnedFranchises, pinnedPeople, paceHoursPerDay };
}

function readState(): TrackerState {
  try {
    const raw = window.localStorage.getItem(TRACKER_KEY);
    return raw ? sanitizeState(JSON.parse(raw)) : DEFAULT_STATE;
  } catch {
    return DEFAULT_STATE;
  }
}

export function useTracker() {
  const [state, setState] = useState<TrackerState>(() => readState());

  useEffect(() => {
    try {
      window.localStorage.setItem(TRACKER_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage write errors
    }
  }, [state]);

  const toggleChecked = useCallback((id: number, type: MediaType) => {
    const key = `${type}:${id}`;
    setState((prev) => {
      const exists = prev.checkedKeys.includes(key);
      return {
        ...prev,
        checkedKeys: exists ? prev.checkedKeys.filter((k) => k !== key) : [...prev.checkedKeys, key],
      };
    });
  }, []);

  const batchSetChecked = useCallback(
    (items: Array<{ id: number; media_type: MediaType }>, checked: boolean) => {
      if (items.length === 0) return;
      const targetKeys = items.map((i) => `${i.media_type}:${i.id}`);
      const targetSet = new Set(targetKeys);
      setState((prev) => {
        if (checked) {
          const merged = [...new Set([...prev.checkedKeys, ...targetKeys])].slice(0, 600);
          return { ...prev, checkedKeys: merged };
        }
        return {
          ...prev,
          checkedKeys: prev.checkedKeys.filter((k) => !targetSet.has(k)),
        };
      });
    },
    []
  );

  const isManuallyChecked = useCallback(
    (id: number, type: MediaType) => state.checkedKeys.includes(`${type}:${id}`),
    [state.checkedKeys]
  );

  const togglePinFranchise = useCallback((franchiseId: string) => {
    setState((prev) => {
      const has = prev.pinnedFranchises.includes(franchiseId);
      return {
        ...prev,
        pinnedFranchises: has
          ? prev.pinnedFranchises.filter((x) => x !== franchiseId)
          : [franchiseId, ...prev.pinnedFranchises],
      };
    });
  }, []);

  const togglePinPerson = useCallback((personId: number) => {
    setState((prev) => {
      const has = prev.pinnedPeople.includes(personId);
      return {
        ...prev,
        pinnedPeople: has
          ? prev.pinnedPeople.filter((x) => x !== personId)
          : [personId, ...prev.pinnedPeople],
      };
    });
  }, []);

  const setPaceHoursPerDay = useCallback((hours: number) => {
    const clamped = Math.min(8, Math.max(0.5, Number(hours) || 2));
    setState((prev) => ({ ...prev, paceHoursPerDay: clamped }));
  }, []);

  const importTracker = useCallback((raw: unknown): number => {
    if (!raw || typeof raw !== 'object') return 0;
    const incoming = sanitizeState(raw);
    const hasData =
      incoming.checkedKeys.length > 0 ||
      incoming.pinnedFranchises.length > 0 ||
      incoming.pinnedPeople.length > 0;
    if (!hasData) return 0;
    setState((prev) => ({
      checkedKeys: [...new Set([...prev.checkedKeys, ...incoming.checkedKeys])].slice(0, 600),
      pinnedFranchises: [...new Set([...prev.pinnedFranchises, ...incoming.pinnedFranchises])].slice(0, 30),
      pinnedPeople: [...new Set([...prev.pinnedPeople, ...incoming.pinnedPeople])].slice(0, 40),
      paceHoursPerDay: incoming.paceHoursPerDay,
    }));
    return incoming.checkedKeys.length + incoming.pinnedFranchises.length + incoming.pinnedPeople.length;
  }, []);

  return {
    state,
    checkedKeys: state.checkedKeys,
    pinnedFranchises: state.pinnedFranchises,
    pinnedPeople: state.pinnedPeople,
    paceHoursPerDay: state.paceHoursPerDay,
    toggleChecked,
    batchSetChecked,
    isManuallyChecked,
    togglePinFranchise,
    togglePinPerson,
    setPaceHoursPerDay,
    importTracker,
  };
}
