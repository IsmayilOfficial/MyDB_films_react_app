import type { MediaType, MovieSummary } from '../types/movie';

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export interface ParsedCsvTitle {
  title: string;
  year: string;
}

export function extractTitlesFromCsv(text: string): ParsedCsvTitle[] {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().trim());
  const titleIdx = headers.findIndex((h) =>
    ['title', 'name', 'movie', 'film', 'original title'].includes(h)
  );
  if (titleIdx === -1) return [];

  const yearIdx = headers.findIndex((h) =>
    ['year', 'release year', 'release date', 'release_date'].includes(h)
  );

  const items: ParsedCsvTitle[] = [];
  const seen = new Set<string>();
  for (let i = 1; i < lines.length && items.length < 60; i += 1) {
    const cols = parseCsvLine(lines[i]);
    const rawTitle = (cols[titleIdx] ?? '').replace(/^'/, '').trim();
    if (!rawTitle || rawTitle.length > 160) continue;
    const rawYear = yearIdx >= 0 ? (cols[yearIdx] ?? '').slice(0, 4) : '';
    const year = /^\d{4}$/.test(rawYear) ? rawYear : '';
    const key = `${rawTitle.toLowerCase()}:${year}`;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({ title: rawTitle, year });
  }
  return items;
}

export async function matchCsvTitlesToCatalog(
  parsed: ParsedCsvTitle[],
  catalogPool: MovieSummary[]
): Promise<MovieSummary[]> {
  const matched: MovieSummary[] = [];
  const seen = new Set<string>();

  const pushUnique = (item: MovieSummary) => {
    const type: MediaType = item.media_type === 'tv' ? 'tv' : 'movie';
    const k = `${type}:${item.id}`;
    if (seen.has(k)) return;
    seen.add(k);
    matched.push({ ...item, media_type: type });
  };

  for (const row of parsed) {
    const lower = row.title.toLowerCase();
    const localMatch = catalogPool.find((c) => {
      const sameTitle = c.title.toLowerCase() === lower || c.original_title.toLowerCase() === lower;
      if (!sameTitle) return false;
      if (row.year && c.release_date) return c.release_date.startsWith(row.year);
      return true;
    });
    if (localMatch) {
      pushUnique(localMatch);
      continue;
    }

    // Limit live search fallback to keep import snappy
    if (matched.length < 30) {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(row.title)}`);
        if (!res.ok) continue;
        const data = (await res.json()) as { movies?: MovieSummary[]; tv?: MovieSummary[] };
        const pool = [...(data.movies ?? []), ...(data.tv ?? [])];
        const hit =
          pool.find((p) =>
            row.year && p.release_date
              ? p.title.toLowerCase() === lower && p.release_date.startsWith(row.year)
              : p.title.toLowerCase() === lower
          ) ?? pool[0];
        if (hit) pushUnique(hit);
      } catch {
        // Ignore individual lookup errors
      }
    }
  }
  return matched;
}
