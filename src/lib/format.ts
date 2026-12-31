export const STREAMING_REGIONS = [
  { code: 'US', label: 'United States' },
  { code: 'GB', label: 'United Kingdom' },
  { code: 'CA', label: 'Canada' },
  { code: 'DE', label: 'Germany' },
  { code: 'FR', label: 'France' },
  { code: 'JP', label: 'Japan' },
  { code: 'AU', label: 'Australia' },
  { code: 'ES', label: 'Spain' },
  { code: 'TR', label: 'Turkey' },
  { code: 'BR', label: 'Brazil' },
  { code: 'IN', label: 'India' },
  { code: 'KR', label: 'South Korea' },
] as const;

export function tmdbImageUrl(
  path: string | null | undefined,
  size: 'w92' | 'w185' | 'w342' | 'w500' | 'w780' | 'w1280' | 'original' = 'w500'
): string | null {
  if (!path || typeof path !== 'string' || !path.startsWith('/')) {
    return null;
  }
  return `https://image.tmdb.org/t/p/${size}${path}`;
}

export function formatYear(dateString: string | undefined): string {
  if (!dateString) return '';
  const year = dateString.slice(0, 4);
  return /^\d{4}$/.test(year) ? year : '';
}

export function formatReleaseDate(dateString: string | null | undefined): string {
  if (!dateString) return '—';
  const parsed = new Date(dateString.includes('T') ? dateString : `${dateString}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

export function formatRuntime(minutes: number | undefined): string {
  if (!minutes || minutes <= 0) return '—';
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function formatCurrency(amount: number | undefined): string {
  if (!amount || amount <= 0) return '—';
  if (amount >= 1_000_000_000) {
    return `$${(amount / 1_000_000_000).toFixed(2)}B`;
  }
  if (amount >= 1_000_000) {
    return `$${(amount / 1_000_000).toFixed(1)}M`;
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatRating(vote: number | undefined): string {
  if (!vote || vote <= 0) return '—';
  return `${vote.toFixed(1)} / 10`;
}

export function formatPersonalRating(
  score: number | null | undefined,
  scale: '10' | '5' | '100' = '10'
): string {
  if (score === null || score === undefined || !Number.isFinite(score) || score <= 0) return '—';
  if (scale === '5') {
    const stars = score / 2;
    return `${Number.isInteger(stars) ? stars : stars.toFixed(1)}★`;
  }
  if (scale === '100') {
    return `${Math.round(score * 10)} pts`;
  }
  return `${score}/10`;
}

export function formatRoiMultiple(budget: number, revenue: number): string | null {
  if (!budget || budget <= 0 || !revenue || revenue <= 0) return null;
  const ratio = revenue / budget;
  return `${ratio.toFixed(1)}× budget`;
}

export function safeExternalUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function buildMediaShareUrl(mediaId: number, mediaType: 'movie' | 'tv' = 'movie'): string {
  const url = new URL(window.location.href);
  url.searchParams.delete('movie');
  url.searchParams.delete('tv');
  url.searchParams.delete('wheel');
  url.searchParams.set(mediaType, String(mediaId));
  return url.toString();
}

export interface WheelRef {
  id: number;
  media_type: 'movie' | 'tv';
}

export function buildWheelShareUrl(refs: WheelRef[]): string {
  const url = new URL(window.location.href);
  url.searchParams.delete('movie');
  url.searchParams.delete('tv');
  const encoded = refs
    .slice(0, 12)
    .map((r) => `${r.media_type === 'tv' ? 't' : 'm'}:${Math.trunc(r.id)}`)
    .join(',');
  if (encoded) {
    url.searchParams.set('wheel', encoded);
  } else {
    url.searchParams.delete('wheel');
  }
  return url.toString();
}

export function parseWheelParam(raw: string | null): WheelRef[] {
  if (!raw || raw.length > 240) return [];
  const seen = new Set<string>();
  const refs: WheelRef[] = [];
  for (const token of raw.split(',')) {
    const match = /^(m|t):(\d{1,10})$/.exec(token.trim());
    if (!match) continue;
    const media_type: 'movie' | 'tv' = match[1] === 't' ? 'tv' : 'movie';
    const id = Number(match[2]);
    const key = `${media_type}:${id}`;
    if (seen.has(key) || id <= 0) continue;
    seen.add(key);
    refs.push({ id, media_type });
    if (refs.length >= 12) break;
  }
  return refs;
}

export interface SharedTierEntry {
  label: string;
  color: string;
  refs: WheelRef[];
}

export function buildTierShareUrl(
  title: string,
  tiers: Array<{ label: string; color: string; items: Array<{ id: number; media_type?: 'movie' | 'tv' }> }>
): string {
  const url = new URL(window.location.href);
  url.searchParams.delete('movie');
  url.searchParams.delete('tv');
  url.searchParams.delete('wheel');
  const encodedTiers = tiers
    .slice(0, 8)
    .map((tier) => {
      const safeLabel = tier.label.replace(/[|:~,]/g, '').trim().slice(0, 16) || 'Tier';
      const safeColor = /^#[0-9A-Fa-f]{6}$/.test(tier.color) ? tier.color.slice(1) : 'A3E635';
      const refs = tier.items
        .slice(0, 15)
        .map((i) => `${i.media_type === 'tv' ? 't' : 'm'}${Math.trunc(i.id)}`)
        .join('.');
      return `${safeLabel}~${safeColor}~${refs}`;
    })
    .join('|');
  url.searchParams.set('tier', encodedTiers);
  if (title.trim()) {
    url.searchParams.set('tierTitle', title.trim().slice(0, 48));
  }
  return url.toString();
}

export function parseTierParam(raw: string | null): SharedTierEntry[] {
  if (!raw || raw.length > 900) return [];
  const rows: SharedTierEntry[] = [];
  for (const segment of raw.split('|')) {
    const parts = segment.split('~');
    if (parts.length !== 3) continue;
    const label = parts[0].trim().slice(0, 16) || 'Tier';
    const color = /^[0-9A-Fa-f]{6}$/.test(parts[1]) ? `#${parts[1]}` : '#A3E635';
    const refs: WheelRef[] = [];
    if (parts[2]) {
      for (const token of parts[2].split('.')) {
        const m = /^(m|t)(\d{1,10})$/.exec(token.trim());
        if (!m) continue;
        refs.push({ media_type: m[1] === 't' ? 'tv' : 'movie', id: Number(m[2]) });
        if (refs.length >= 15) break;
      }
    }
    rows.push({ label, color, refs });
    if (rows.length >= 8) break;
  }
  return rows;
}

export interface SharedChallengePayload {
  title: string;
  description: string;
  refs: WheelRef[];
}

export function buildChallengeShareUrl(
  title: string,
  description: string,
  refs: WheelRef[]
): string {
  const url = new URL(window.location.href);
  url.searchParams.delete('movie');
  url.searchParams.delete('tv');
  url.searchParams.delete('wheel');
  url.searchParams.delete('tier');
  url.searchParams.delete('tierTitle');
  const encoded = refs
    .slice(0, 16)
    .map((r) => `${r.media_type === 'tv' ? 't' : 'm'}:${Math.trunc(r.id)}`)
    .join(',');
  url.searchParams.set('challenge', encoded);
  url.searchParams.set('cTitle', title.trim().slice(0, 48));
  if (description.trim()) {
    url.searchParams.set('cDesc', description.trim().slice(0, 120));
  }
  return url.toString();
}

export function parseChallengeParam(
  rawRefs: string | null,
  rawTitle: string | null,
  rawDesc: string | null
): SharedChallengePayload | null {
  const refs = parseWheelParam(rawRefs);
  if (refs.length === 0) return null;
  return {
    title: (rawTitle || 'Shared Marathon').trim().slice(0, 48),
    description: (rawDesc || 'A curated watchlist marathon shared via FM Cinema.').trim().slice(0, 120),
    refs,
  };
}

export function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  // Neutralize spreadsheet formula prefixes before quoting
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
