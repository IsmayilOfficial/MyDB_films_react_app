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

export function buildMovieShareUrl(movieId: number): string {
  const url = new URL(window.location.href);
  url.searchParams.set('movie', String(movieId));
  return url.toString();
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
