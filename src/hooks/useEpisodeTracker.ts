import { useCallback, useEffect, useState } from 'react';
import type { SeasonSummary } from '../types/movie';

const EPISODES_STORAGE_KEY = 'fm_cinema_episodes_v1';

// Keyed by stringified TV show ID -> array of "season:episode" keys (e.g., "1:3")
type EpisodeProgressMap = Record<string, string[]>;

function epKey(seasonNumber: number, episodeNumber: number): string {
  return `${seasonNumber}:${episodeNumber}`;
}

function readStoredProgress(): EpisodeProgressMap {
  try {
    const raw = window.localStorage.getItem(EPISODES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean: EpisodeProgressMap = {};
    for (const [id, list] of Object.entries(parsed as Record<string, unknown>)) {
      if (!/^\d{1,10}$/.test(id) || !Array.isArray(list)) continue;
      const validKeys = list
        .filter((k): k is string => typeof k === 'string' && /^\d{1,2}:\d{1,3}$/.test(k))
        .slice(0, 2000);
      if (validKeys.length > 0) {
        clean[id] = [...new Set(validKeys)];
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function useEpisodeTracker() {
  const [progress, setProgress] = useState<EpisodeProgressMap>(() => readStoredProgress());

  useEffect(() => {
    try {
      window.localStorage.setItem(EPISODES_STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage quota or privacy errors
    }
  }, [progress]);

  const isEpisodeWatched = useCallback(
    (tvId: number, seasonNumber: number, episodeNumber: number): boolean => {
      const list = progress[String(tvId)];
      if (!list) return false;
      return list.includes(epKey(seasonNumber, episodeNumber));
    },
    [progress]
  );

  const toggleEpisode = useCallback(
    (tvId: number, seasonNumber: number, episodeNumber: number) => {
      const showKey = String(tvId);
      const key = epKey(seasonNumber, episodeNumber);
      setProgress((prev) => {
        const current = prev[showKey] ?? [];
        const exists = current.includes(key);
        const nextList = exists ? current.filter((k) => k !== key) : [...current, key];
        if (nextList.length === 0) {
          const rest = { ...prev };
          delete rest[showKey];
          return rest;
        }
        return { ...prev, [showKey]: nextList };
      });
    },
    []
  );

  const markSeason = useCallback(
    (tvId: number, seasonNumber: number, episodeNumbers: number[], watched: boolean) => {
      const showKey = String(tvId);
      const targetKeys = episodeNumbers.map((n) => epKey(seasonNumber, n));
      setProgress((prev) => {
        const current = new Set(prev[showKey] ?? []);
        if (watched) {
          for (const k of targetKeys) current.add(k);
        } else {
          for (const k of targetKeys) current.delete(k);
        }
        if (current.size === 0) {
          const rest = { ...prev };
          delete rest[showKey];
          return rest;
        }
        return { ...prev, [showKey]: [...current] };
      });
    },
    []
  );

  const getSeasonWatchedCount = useCallback(
    (tvId: number, seasonNumber: number): number => {
      const list = progress[String(tvId)];
      if (!list) return 0;
      const prefix = `${seasonNumber}:`;
      return list.filter((k) => k.startsWith(prefix)).length;
    },
    [progress]
  );

  const getShowWatchedCount = useCallback(
    (tvId: number): number => {
      return progress[String(tvId)]?.length ?? 0;
    },
    [progress]
  );

  const getNextEpisode = useCallback(
    (
      tvId: number,
      seasons: SeasonSummary[]
    ): { seasonNumber: number; episodeNumber: number } | null => {
      const watchedSet = new Set(progress[String(tvId)] ?? []);
      const ordered = [...seasons].sort((a, b) => a.season_number - b.season_number);
      for (const s of ordered) {
        if (s.season_number <= 0 || s.episode_count <= 0) continue;
        for (let ep = 1; ep <= s.episode_count; ep++) {
          if (!watchedSet.has(epKey(s.season_number, ep))) {
            return { seasonNumber: s.season_number, episodeNumber: ep };
          }
        }
      }
      return null;
    },
    [progress]
  );

  const clearShow = useCallback((tvId: number) => {
    setProgress((prev) => {
      const showKey = String(tvId);
      if (!(showKey in prev)) return prev;
      const rest = { ...prev };
      delete rest[showKey];
      return rest;
    });
  }, []);

  const importProgress = useCallback((raw: unknown) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return 0;
    let mergedShows = 0;
    setProgress((prev) => {
      const next: EpisodeProgressMap = { ...prev };
      for (const [id, list] of Object.entries(raw as Record<string, unknown>)) {
        if (!/^\d{1,10}$/.test(id) || !Array.isArray(list)) continue;
        const validKeys = list
          .filter((k): k is string => typeof k === 'string' && /^\d{1,2}:\d{1,3}$/.test(k))
          .slice(0, 2000);
        if (validKeys.length === 0) continue;
        mergedShows += 1;
        next[id] = [...new Set([...(next[id] ?? []), ...validKeys])];
      }
      return next;
    });
    return mergedShows;
  }, []);

  return {
    progress,
    isEpisodeWatched,
    toggleEpisode,
    markSeason,
    getSeasonWatchedCount,
    getShowWatchedCount,
    getNextEpisode,
    clearShow,
    importProgress,
  };
}
