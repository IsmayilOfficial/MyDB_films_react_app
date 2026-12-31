import { useCallback, useEffect, useState } from 'react';
import type { MediaType, MovieSummary, TierList, TierRow } from '../types/movie';

const TIER_STORAGE_KEY = 'fm_cinema_tierlists_v1';

export const TIER_COLOR_SWATCHES = [
  '#EF4444', // Crimson
  '#F97316', // Amber Orange
  '#FACC15', // Gold
  '#A3E635', // Cinema Lime
  '#38BDF8', // Sky
  '#818CF8', // Indigo
  '#F472B6', // Rose
  '#71717A', // Slate
] as const;

export function createDefaultTiers(): TierRow[] {
  return [
    { id: 's', label: 'S', color: '#EF4444', items: [] },
    { id: 'a', label: 'A', color: '#F97316', items: [] },
    { id: 'b', label: 'B', color: '#FACC15', items: [] },
    { id: 'c', label: 'C', color: '#A3E635', items: [] },
    { id: 'd', label: 'D', color: '#38BDF8', items: [] },
  ];
}

function makeDefaultList(): TierList {
  return {
    id: 'default_rankings',
    title: 'My All-Time Favorites',
    tiers: createDefaultTiers(),
    unranked: [],
    updatedAt: new Date().toISOString(),
  };
}

function itemKey(item: { id: number; media_type?: MediaType }): string {
  return `${item.media_type === 'tv' ? 'tv' : 'movie'}:${item.id}`;
}

function sanitizeSummary(raw: unknown): MovieSummary | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'number' || !Number.isFinite(r.id) || typeof r.title !== 'string') return null;
  return {
    id: Math.trunc(r.id),
    media_type: r.media_type === 'tv' ? 'tv' : 'movie',
    title: r.title.slice(0, 200),
    original_title: typeof r.original_title === 'string' ? r.original_title.slice(0, 200) : r.title.slice(0, 200),
    overview: typeof r.overview === 'string' ? r.overview.slice(0, 600) : '',
    poster_path: typeof r.poster_path === 'string' && r.poster_path.startsWith('/') ? r.poster_path : null,
    backdrop_path: typeof r.backdrop_path === 'string' && r.backdrop_path.startsWith('/') ? r.backdrop_path : null,
    release_date: typeof r.release_date === 'string' ? r.release_date.slice(0, 20) : '',
    vote_average: typeof r.vote_average === 'number' && Number.isFinite(r.vote_average) ? r.vote_average : 0,
    vote_count: typeof r.vote_count === 'number' && Number.isFinite(r.vote_count) ? r.vote_count : 0,
  };
}

export function sanitizeTierList(raw: unknown): TierList | null {
  if (!raw || typeof raw !== 'object') return null;
  const list = raw as Record<string, unknown>;
  if (typeof list.title !== 'string' || !Array.isArray(list.tiers)) return null;
  const tiers: TierRow[] = list.tiers
    .slice(0, 10)
    .map((t, idx) => {
      const tr = (t ?? {}) as Record<string, unknown>;
      const color =
        typeof tr.color === 'string' && /^#[0-9A-Fa-f]{6}$/.test(tr.color)
          ? tr.color
          : TIER_COLOR_SWATCHES[idx % TIER_COLOR_SWATCHES.length];
      const items = Array.isArray(tr.items)
        ? tr.items.map(sanitizeSummary).filter((x): x is MovieSummary => x !== null).slice(0, 30)
        : [];
      return {
        id: typeof tr.id === 'string' && tr.id.trim() ? tr.id.slice(0, 40) : `tier_${idx}`,
        label: typeof tr.label === 'string' && tr.label.trim() ? tr.label.slice(0, 24) : `T${idx + 1}`,
        color,
        items,
      };
    });
  if (tiers.length === 0) return null;
  const unranked = Array.isArray(list.unranked)
    ? list.unranked.map(sanitizeSummary).filter((x): x is MovieSummary => x !== null).slice(0, 60)
    : [];
  return {
    id: typeof list.id === 'string' && list.id.trim() ? list.id.slice(0, 50) : `tl_${Date.now().toString(36)}`,
    title: list.title.slice(0, 60),
    tiers,
    unranked,
    updatedAt: typeof list.updatedAt === 'string' ? list.updatedAt : new Date().toISOString(),
  };
}

function readStoredTierLists(): TierList[] {
  try {
    const raw = window.localStorage.getItem(TIER_STORAGE_KEY);
    if (!raw) return [makeDefaultList()];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [makeDefaultList()];
    const clean = parsed.map(sanitizeTierList).filter((x): x is TierList => x !== null);
    return clean.length > 0 ? clean : [makeDefaultList()];
  } catch {
    return [makeDefaultList()];
  }
}

export function useTierLists() {
  const [lists, setLists] = useState<TierList[]>(() => readStoredTierLists());
  const [activeId, setActiveId] = useState<string>(() => readStoredTierLists()[0]?.id ?? 'default_rankings');

  useEffect(() => {
    try {
      window.localStorage.setItem(TIER_STORAGE_KEY, JSON.stringify(lists));
    } catch {
      // Ignore quota errors
    }
  }, [lists]);

  const activeList = lists.find((l) => l.id === activeId) ?? lists[0] ?? makeDefaultList();

  const updateActive = useCallback(
    (updater: (list: TierList) => TierList) => {
      setLists((prev) =>
        prev.map((l) =>
          l.id === (prev.some((x) => x.id === activeId) ? activeId : prev[0]?.id)
            ? { ...updater(l), updatedAt: new Date().toISOString() }
            : l
        )
      );
    },
    [activeId]
  );

  const createList = useCallback((title: string, initial?: { tiers?: TierRow[]; unranked?: MovieSummary[] }) => {
    const id = `tl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    const next: TierList = {
      id,
      title: title.trim().slice(0, 60) || 'Untitled Ranking',
      tiers: initial?.tiers && initial.tiers.length > 0 ? initial.tiers : createDefaultTiers(),
      unranked: initial?.unranked ?? [],
      updatedAt: new Date().toISOString(),
    };
    setLists((prev) => [...prev, next]);
    setActiveId(id);
    return next;
  }, []);

  const deleteList = useCallback((id: string) => {
    setLists((prev) => {
      if (prev.length <= 1) {
        const fresh = makeDefaultList();
        setActiveId(fresh.id);
        return [fresh];
      }
      const next = prev.filter((l) => l.id !== id);
      setActiveId((curr) => (curr === id ? next[0].id : curr));
      return next;
    });
  }, []);

  const renameList = useCallback(
    (title: string) => {
      updateActive((l) => ({ ...l, title: title.slice(0, 60) }));
    },
    [updateActive]
  );

  const updateTierRow = useCallback(
    (tierId: string, patch: { label?: string; color?: string }) => {
      updateActive((l) => ({
        ...l,
        tiers: l.tiers.map((t) =>
          t.id === tierId
            ? {
                ...t,
                label: patch.label !== undefined ? patch.label.slice(0, 24) : t.label,
                color:
                  patch.color && /^#[0-9A-Fa-f]{6}$/.test(patch.color) ? patch.color : t.color,
              }
            : t
        ),
      }));
    },
    [updateActive]
  );

  const addTierRow = useCallback(() => {
    updateActive((l) => {
      if (l.tiers.length >= 10) return l;
      const nextColor = TIER_COLOR_SWATCHES[l.tiers.length % TIER_COLOR_SWATCHES.length];
      return {
        ...l,
        tiers: [
          ...l.tiers,
          { id: `tier_${Date.now().toString(36)}`, label: `Tier ${l.tiers.length + 1}`, color: nextColor, items: [] },
        ],
      };
    });
  }, [updateActive]);

  const removeTierRow = useCallback(
    (tierId: string) => {
      updateActive((l) => {
        if (l.tiers.length <= 1) return l;
        const target = l.tiers.find((t) => t.id === tierId);
        return {
          ...l,
          tiers: l.tiers.filter((t) => t.id !== tierId),
          unranked: target ? [...l.unranked, ...target.items] : l.unranked,
        };
      });
    },
    [updateActive]
  );

  const moveItem = useCallback(
    (item: MovieSummary, targetTierId: string | 'unranked') => {
      const key = itemKey(item);
      updateActive((l) => {
        const cleanTiers = l.tiers.map((t) => ({
          ...t,
          items: t.items.filter((i) => itemKey(i) !== key),
        }));
        const cleanUnranked = l.unranked.filter((i) => itemKey(i) !== key);
        const normalized: MovieSummary = { ...item, media_type: item.media_type === 'tv' ? 'tv' : 'movie' };

        if (targetTierId === 'unranked') {
          return { ...l, tiers: cleanTiers, unranked: [...cleanUnranked, normalized] };
        }
        return {
          ...l,
          tiers: cleanTiers.map((t) =>
            t.id === targetTierId ? { ...t, items: [...t.items, normalized] } : t
          ),
          unranked: cleanUnranked,
        };
      });
    },
    [updateActive]
  );

  const addUnrankedItems = useCallback(
    (incoming: MovieSummary[]) => {
      updateActive((l) => {
        const existing = new Set<string>();
        for (const t of l.tiers) for (const i of t.items) existing.add(itemKey(i));
        for (const i of l.unranked) existing.add(itemKey(i));

        const additions: MovieSummary[] = [];
        for (const item of incoming) {
          const k = itemKey(item);
          if (!existing.has(k)) {
            existing.add(k);
            additions.push({ ...item, media_type: item.media_type === 'tv' ? 'tv' : 'movie' });
          }
        }
        if (additions.length === 0) return l;
        return { ...l, unranked: [...l.unranked, ...additions].slice(0, 60) };
      });
    },
    [updateActive]
  );

  const removeItem = useCallback(
    (id: number, mediaType: MediaType) => {
      const key = `${mediaType}:${id}`;
      updateActive((l) => ({
        ...l,
        tiers: l.tiers.map((t) => ({ ...t, items: t.items.filter((i) => itemKey(i) !== key) })),
        unranked: l.unranked.filter((i) => itemKey(i) !== key),
      }));
    },
    [updateActive]
  );

  const clearRanks = useCallback(() => {
    updateActive((l) => {
      const all = l.tiers.flatMap((t) => t.items);
      return {
        ...l,
        tiers: l.tiers.map((t) => ({ ...t, items: [] })),
        unranked: [...l.unranked, ...all],
      };
    });
  }, [updateActive]);

  const importTierLists = useCallback((raw: unknown): number => {
    if (!Array.isArray(raw)) return 0;
    const valid = raw
      .map(sanitizeTierList)
      .filter((x): x is TierList => x !== null)
      .slice(0, 20);
    if (valid.length === 0) return 0;
    setLists((prev) => {
      const map = new Map<string, TierList>();
      for (const l of prev) map.set(l.id, l);
      for (const incoming of valid) map.set(incoming.id, incoming);
      return [...map.values()];
    });
    return valid.length;
  }, []);

  return {
    lists,
    activeList,
    activeId: activeList.id,
    setActiveId,
    createList,
    deleteList,
    renameList,
    updateTierRow,
    addTierRow,
    removeTierRow,
    moveItem,
    addUnrankedItems,
    removeItem,
    clearRanks,
    importTierLists,
  };
}
