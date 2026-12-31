import { useCallback, useEffect, useState } from 'react';
import type { CuratedChallenge, ChallengeRef } from '../lib/challenges';

const CHALLENGES_KEY = 'fm_cinema_challenges_v1';

interface ChallengesState {
  checked: Record<string, string[]>; // challengeId -> ["movie:278", ...]
  customChallenges: CuratedChallenge[];
}

const DEFAULT_STATE: ChallengesState = {
  checked: {},
  customChallenges: [],
};

function sanitizeState(raw: unknown): ChallengesState {
  if (!raw || typeof raw !== 'object') return DEFAULT_STATE;
  const p = raw as Partial<ChallengesState>;
  const checked: Record<string, string[]> = {};
  if (p.checked && typeof p.checked === 'object') {
    for (const [cid, arr] of Object.entries(p.checked)) {
      if (Array.isArray(arr)) {
        checked[cid] = arr.filter((x): x is string => typeof x === 'string').slice(0, 50);
      }
    }
  }
  const customChallenges: CuratedChallenge[] = Array.isArray(p.customChallenges)
    ? p.customChallenges
        .filter(
          (c): c is CuratedChallenge =>
            Boolean(c) && typeof c.id === 'string' && typeof c.title === 'string' && Array.isArray(c.refs)
        )
        .slice(0, 20)
        .map((c) => ({
          id: c.id.slice(0, 40),
          title: c.title.slice(0, 60),
          subtitle: typeof c.subtitle === 'string' ? c.subtitle.slice(0, 140) : '',
          themeColor: typeof c.themeColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(c.themeColor) ? c.themeColor : '#A3E635',
          refs: c.refs
            .filter((r) => r && typeof r.id === 'number' && (r.media_type === 'movie' || r.media_type === 'tv'))
            .slice(0, 20),
          custom: true,
        }))
    : [];
  return { checked, customChallenges };
}

function readState(): ChallengesState {
  try {
    const raw = window.localStorage.getItem(CHALLENGES_KEY);
    return raw ? sanitizeState(JSON.parse(raw)) : DEFAULT_STATE;
  } catch {
    return DEFAULT_STATE;
  }
}

export function refKey(id: number, type: 'movie' | 'tv'): string {
  return `${type}:${id}`;
}

export function useChallenges() {
  const [state, setState] = useState<ChallengesState>(() => readState());

  useEffect(() => {
    try {
      window.localStorage.setItem(CHALLENGES_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage errors
    }
  }, [state]);

  const toggleCheck = useCallback((challengeId: string, id: number, mediaType: 'movie' | 'tv') => {
    const k = refKey(id, mediaType);
    setState((prev) => {
      const current = prev.checked[challengeId] ?? [];
      const has = current.includes(k);
      return {
        ...prev,
        checked: {
          ...prev.checked,
          [challengeId]: has ? current.filter((x) => x !== k) : [...current, k],
        },
      };
    });
  }, []);

  const isChecked = useCallback(
    (challengeId: string, id: number, mediaType: 'movie' | 'tv') =>
      (state.checked[challengeId] ?? []).includes(refKey(id, mediaType)),
    [state.checked]
  );

  const createCustomChallenge = useCallback(
    (title: string, subtitle: string, refs: ChallengeRef[], themeColor = '#A3E635') => {
      const cleanTitle = title.trim().slice(0, 60);
      if (!cleanTitle || refs.length === 0) return;
      const id = `custom_${Date.now().toString(36)}`;
      setState((prev) => ({
        ...prev,
        customChallenges: [
          {
            id,
            title: cleanTitle,
            subtitle: subtitle.trim().slice(0, 140) || 'Custom playlist marathon.',
            themeColor,
            refs: refs.slice(0, 16),
            custom: true,
          },
          ...prev.customChallenges,
        ],
      }));
      return id;
    },
    []
  );

  const deleteCustomChallenge = useCallback((challengeId: string) => {
    setState((prev) => {
      const nextChecked = { ...prev.checked };
      delete nextChecked[challengeId];
      return {
        checked: nextChecked,
        customChallenges: prev.customChallenges.filter((c) => c.id !== challengeId),
      };
    });
  }, []);

  const importChallenges = useCallback((raw: unknown): number => {
    const incoming = sanitizeState(raw);
    const hasData =
      Object.keys(incoming.checked).length > 0 || incoming.customChallenges.length > 0;
    if (!hasData) return 0;
    setState((prev) => {
      const mergedChecked: Record<string, string[]> = { ...prev.checked };
      for (const [k, v] of Object.entries(incoming.checked)) {
        mergedChecked[k] = [...new Set([...(mergedChecked[k] ?? []), ...v])];
      }
      const map = new Map<string, CuratedChallenge>();
      for (const c of prev.customChallenges) map.set(c.id, c);
      for (const c of incoming.customChallenges) map.set(c.id, c);
      return { checked: mergedChecked, customChallenges: [...map.values()] };
    });
    return incoming.customChallenges.length || Object.keys(incoming.checked).length;
  }, []);

  return {
    state,
    checked: state.checked,
    customChallenges: state.customChallenges,
    toggleCheck,
    isChecked,
    createCustomChallenge,
    deleteCustomChallenge,
    importChallenges,
  };
}
