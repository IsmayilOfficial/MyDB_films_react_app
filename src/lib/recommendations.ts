import type { MediaType, MovieSummary, TrackerCatalogItem, WatchlistEntry } from '../types/movie';

export interface SmartPick {
  item: MovieSummary;
  score: number;
  reason: string;
}

export function computeSmartPicks(
  trackerCatalog: TrackerCatalogItem[],
  watchlistItems: WatchlistEntry[],
  mediaType: MediaType,
  limit = 10
): SmartPick[] {
  const watchedOrLoved = watchlistItems.filter(
    (entry) => entry.watched || (entry.personalRating !== null && entry.personalRating >= 7)
  );
  const savedKeys = new Set(watchlistItems.map((e) => `${e.media_type}:${e.id}`));
  const watchedKeys = new Set(watchlistItems.filter((e) => e.watched).map((e) => `${e.media_type}:${e.id}`));

  const genreWeights = new Map<string, number>();
  const directorWeights = new Map<string, number>();
  const decadeWeights = new Map<number, number>();

  for (const entry of watchedOrLoved) {
    const ratingBoost =
      entry.personalRating !== null ? Math.max(0.5, (entry.personalRating - 4) / 3) : 1;
    for (const g of entry.genreNames ?? []) {
      genreWeights.set(g, (genreWeights.get(g) ?? 0) + ratingBoost);
    }
    const year = Number((entry.release_date || '').slice(0, 4));
    if (year >= 1950) {
      const decade = Math.floor(year / 10) * 10;
      decadeWeights.set(decade, (decadeWeights.get(decade) ?? 0) + ratingBoost * 0.5);
    }
    const catalogMatch = trackerCatalog.find(
      (c) => c.id === entry.id && c.media_type === entry.media_type
    );
    if (catalogMatch?.director) {
      directorWeights.set(
        catalogMatch.director,
        (directorWeights.get(catalogMatch.director) ?? 0) + ratingBoost * 1.6
      );
    }
  }

  const candidates = trackerCatalog.filter((c) => {
    if (c.media_type !== mediaType) return false;
    return !watchedKeys.has(`${c.media_type}:${c.id}`);
  });

  const scored: SmartPick[] = candidates.map((c) => {
    let score = (c.vote_average || 0) * 0.45;
    let bestGenre = '';
    let bestGenreWeight = 0;
    for (const g of c.genres) {
      const w = genreWeights.get(g) ?? 0;
      if (w > bestGenreWeight) {
        bestGenreWeight = w;
        bestGenre = g;
      }
      score += w * 1.4;
    }

    let reason = c.vote_average >= 8 ? 'Critically acclaimed pick' : 'High-rated catalog match';

    if (c.director && directorWeights.has(c.director)) {
      score += (directorWeights.get(c.director) ?? 0) * 2.2;
      reason = `Because you enjoyed ${c.director}`;
    } else if (bestGenre && bestGenreWeight > 0) {
      reason = `Matches your ${bestGenre} streak`;
    }

    const year = Number((c.release_date || '').slice(0, 4));
    if (year >= 1950) {
      const decade = Math.floor(year / 10) * 10;
      score += (decadeWeights.get(decade) ?? 0) * 0.5;
    }

    // Prefer titles not already watched; slight bump if saved & waiting
    if (savedKeys.has(`${c.media_type}:${c.id}`)) {
      score += 0.8;
      if (watchedOrLoved.length > 0) {
        reason = 'Saved on your watchlist';
      }
    }

    return {
      item: {
        id: c.id,
        media_type: c.media_type,
        title: c.title,
        original_title: c.original_title,
        overview: c.overview,
        poster_path: c.poster_path,
        backdrop_path: c.backdrop_path,
        release_date: c.release_date,
        vote_average: c.vote_average,
        vote_count: c.vote_count,
      },
      score,
      reason,
    };
  });

  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}

export function formatTotalDuration(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hours === 0) return `${rem}m`;
  if (rem === 0) return `${hours}h`;
  return `${hours}h ${rem}m`;
}
