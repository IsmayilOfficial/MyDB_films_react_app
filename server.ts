import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';

const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const isProduction = process.env.NODE_ENV === 'production';

const ALLOWED_SORTS = new Set([
  'popularity.desc',
  'vote_average.desc',
  'release_date.desc',
  'first_air_date.desc',
  'revenue.desc',
]);

const ALLOWED_REGIONS = new Set(['US', 'GB', 'CA', 'DE', 'FR', 'JP', 'AU', 'ES', 'TR', 'BR', 'IN', 'KR']);

interface Genre {
  id: number;
  name: string;
}

interface Company {
  id: number;
  name: string;
}

interface Country {
  iso_3166_1: string;
  name: string;
}

interface CastMember {
  id: number;
  name: string;
  character: string;
  profile_path: string | null;
}

interface VideoItem {
  key: string;
  name: string;
  site: string;
  type: string;
  official?: boolean;
}

interface BackdropImage {
  file_path: string;
  width?: number;
  height?: number;
}

interface WatchProvider {
  id: number;
  name: string;
  logo_path: string | null;
}

interface WatchProviders {
  link: string | null;
  flatrate: WatchProvider[];
  rent: WatchProvider[];
  buy: WatchProvider[];
}

interface ReviewItem {
  id: string;
  author: string;
  rating: number | null;
  content: string;
  created_at: string;
  url: string | null;
}

interface CollectionRef {
  id: number;
  name: string;
  poster_path: string | null;
  backdrop_path: string | null;
}

interface SeasonSummary {
  season_number: number;
  name: string;
  episode_count: number;
  air_date: string;
  poster_path: string | null;
  overview: string;
}

interface EpisodeItem {
  id: number;
  episode_number: number;
  season_number: number;
  name: string;
  overview: string;
  air_date: string;
  runtime: number;
  vote_average: number;
  still_path: string | null;
}

interface MediaRecord {
  id: number;
  media_type: 'movie' | 'tv';
  title: string;
  original_title: string;
  tagline: string;
  overview: string;
  homepage: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string;
  runtime: number;
  revenue: number;
  budget: number;
  vote_average: number;
  vote_count: number;
  popularity?: number;
  number_of_seasons?: number;
  number_of_episodes?: number;
  status?: string;
  networks?: Company[];
  genres: Genre[];
  production_companies: Company[];
  production_countries: Country[];
  director: string | null;
  director_id?: number | null;
  cast: CastMember[];
  trailer: VideoItem | null;
  videos?: VideoItem[];
  backdrops?: BackdropImage[];
  collection?: CollectionRef | null;
  similarIds?: number[];
  providersByRegion?: Record<string, WatchProviders>;
  watchProviders?: WatchProviders | null;
  reviews?: ReviewItem[];
}

interface CatalogData {
  genres: Genre[];
  tvGenres: Genre[];
  trendingIds: number[];
  popularIds: number[];
  topRatedIds: number[];
  nowPlayingIds: number[];
  upcomingIds: number[];
  tvTrendingIds: number[];
  tvPopularIds: number[];
  tvTopRatedIds: number[];
  movies: MediaRecord[];
  tvShows: MediaRecord[];
}

function loadCatalog(): CatalogData {
  try {
    const filePath = path.join(process.cwd(), 'server', 'catalog.json');
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<CatalogData>;
    return {
      genres: Array.isArray(parsed.genres) ? parsed.genres : [],
      tvGenres: Array.isArray(parsed.tvGenres) ? parsed.tvGenres : [],
      trendingIds: Array.isArray(parsed.trendingIds) ? parsed.trendingIds : [],
      popularIds: Array.isArray(parsed.popularIds) ? parsed.popularIds : [],
      topRatedIds: Array.isArray(parsed.topRatedIds) ? parsed.topRatedIds : [],
      nowPlayingIds: Array.isArray(parsed.nowPlayingIds) ? parsed.nowPlayingIds : [],
      upcomingIds: Array.isArray(parsed.upcomingIds) ? parsed.upcomingIds : [],
      tvTrendingIds: Array.isArray(parsed.tvTrendingIds) ? parsed.tvTrendingIds : [],
      tvPopularIds: Array.isArray(parsed.tvPopularIds) ? parsed.tvPopularIds : [],
      tvTopRatedIds: Array.isArray(parsed.tvTopRatedIds) ? parsed.tvTopRatedIds : [],
      movies: Array.isArray(parsed.movies) ? parsed.movies.map((m) => ({ ...m, media_type: 'movie' })) : [],
      tvShows: Array.isArray(parsed.tvShows) ? parsed.tvShows.map((t) => ({ ...t, media_type: 'tv' })) : [],
    };
  } catch {
    return {
      genres: [],
      tvGenres: [],
      trendingIds: [],
      popularIds: [],
      topRatedIds: [],
      nowPlayingIds: [],
      upcomingIds: [],
      tvTrendingIds: [],
      tvPopularIds: [],
      tvTopRatedIds: [],
      movies: [],
      tvShows: [],
    };
  }
}

const catalog = loadCatalog();
const movieById = new Map<number, MediaRecord>(catalog.movies.map((m) => [m.id, m]));
const tvById = new Map<number, MediaRecord>(catalog.tvShows.map((t) => [t.id, t]));

function parsePage(raw: unknown): number {
  const str = typeof raw === 'string' ? raw.trim() : '';
  if (!/^\d{1,3}$/.test(str)) return 1;
  return Math.min(Math.max(Number(str), 1), 20);
}

function parseRegion(raw: unknown): string {
  const str = typeof raw === 'string' ? raw.trim().toUpperCase() : 'US';
  return ALLOWED_REGIONS.has(str) ? str : 'US';
}

function toSummary(
  item: Record<string, unknown> | MediaRecord,
  forcedType: 'movie' | 'tv'
) {
  const record = item as Record<string, unknown>;
  const isTv = forcedType === 'tv';
  const title = isTv
    ? String(record.title || record.name || record.original_name || record.original_title || '')
    : String(record.title || record.original_title || record.name || '');
  const originalTitle = isTv
    ? String(record.original_title || record.original_name || title)
    : String(record.original_title || title);
  const releaseDate = isTv
    ? String(record.release_date || record.first_air_date || '')
    : String(record.release_date || '');

  return {
    id: Number(record.id),
    media_type: forcedType,
    title,
    original_title: originalTitle,
    overview: String(record.overview || ''),
    poster_path: typeof record.poster_path === 'string' ? record.poster_path : null,
    backdrop_path: typeof record.backdrop_path === 'string' ? record.backdrop_path : null,
    release_date: releaseDate,
    vote_average: typeof record.vote_average === 'number' ? record.vote_average : 0,
    vote_count: typeof record.vote_count === 'number' ? record.vote_count : 0,
  };
}

function safeProviderList(raw: unknown): WatchProvider[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 6).map((p: Record<string, unknown>) => ({
    id: Number(p.provider_id ?? p.id ?? 0),
    name: String(p.provider_name ?? p.name ?? ''),
    logo_path: typeof p.logo_path === 'string' ? p.logo_path : null,
  }));
}

function mapVideos(videos?: {
  results?: Array<{ key?: string; name?: string; site?: string; type?: string; official?: boolean }>;
}): VideoItem[] {
  const results = Array.isArray(videos?.results) ? videos.results : [];
  return results
    .filter(
      (v) =>
        v &&
        v.site === 'YouTube' &&
        typeof v.key === 'string' &&
        /^[A-Za-z0-9_-]{6,20}$/.test(v.key) &&
        ['Trailer', 'Teaser', 'Clip', 'Featurette'].includes(v.type || '')
    )
    .slice(0, 8)
    .map((v) => ({
      key: String(v.key),
      name: String(v.name || v.type || 'Video'),
      site: 'YouTube',
      type: String(v.type || 'Trailer'),
      official: Boolean(v.official),
    }));
}

function sanitizeSafeUrl(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function pickProviderRegions(providerWrap: { results?: Record<string, Record<string, unknown>> }) {
  const results = providerWrap.results ?? {};
  const map: Record<string, WatchProviders> = {};
  for (const [code, val] of Object.entries(results)) {
    if (ALLOWED_REGIONS.has(code) && val) {
      map[code] = {
        link: sanitizeSafeUrl(val.link),
        flatrate: safeProviderList(val.flatrate),
        rent: safeProviderList(val.rent),
        buy: safeProviderList(val.buy),
      };
    }
  }
  return map;
}

function localRecommendations(media: MediaRecord) {
  const pool = media.media_type === 'tv' ? catalog.tvShows : catalog.movies;
  const byId = media.media_type === 'tv' ? tvById : movieById;
  const direct = (media.similarIds ?? [])
    .map((id) => byId.get(id))
    .filter((m): m is MediaRecord => m !== undefined && m.id !== media.id);
  if (direct.length >= 6) return direct.slice(0, 8).map((m) => toSummary(m, media.media_type));

  const seen = new Set<number>([media.id, ...direct.map((m) => m.id)]);
  const genreSet = new Set(media.genres.map((g) => g.id));
  const shared = pool
    .filter((m) => !seen.has(m.id))
    .map((m) => ({
      item: m,
      overlap: m.genres.filter((g) => genreSet.has(g.id)).length,
    }))
    .filter((entry) => entry.overlap > 0)
    .sort((a, b) => b.overlap - a.overlap || b.item.vote_average - a.item.vote_average)
    .map((entry) => entry.item);

  return [...direct, ...shared].slice(0, 8).map((m) => toSummary(m, media.media_type));
}

function buildCatalogSeasons(media: MediaRecord): SeasonSummary[] {
  if (media.media_type !== 'tv') return [];
  const totalSeasons = Math.max(1, Math.min(media.number_of_seasons ?? 1, 20));
  const totalEpisodes = Math.max(totalSeasons, media.number_of_episodes ?? totalSeasons * 8);
  const basePerSeason = Math.floor(totalEpisodes / totalSeasons);
  let remainder = totalEpisodes % totalSeasons;
  const startYear = media.release_date ? Number(media.release_date.slice(0, 4)) : 2025;

  const seasons: SeasonSummary[] = [];
  for (let s = 1; s <= totalSeasons; s++) {
    const epCount = basePerSeason + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder -= 1;
    const airDate =
      s === 1 && media.release_date
        ? media.release_date
        : `${Number.isFinite(startYear) ? startYear + (s - 1) : 2025}-01-15`;
    seasons.push({
      season_number: s,
      name: `Season ${s}`,
      episode_count: epCount,
      air_date: airDate,
      poster_path: media.poster_path,
      overview:
        s === 1
          ? media.overview || `Opening season of ${media.title}.`
          : `Season ${s} of ${media.title}, featuring ${epCount} episodes.`,
    });
  }
  return seasons;
}

function buildCatalogSeasonDetail(media: MediaRecord, seasonNumber: number) {
  const seasons = buildCatalogSeasons(media);
  const season = seasons.find((s) => s.season_number === seasonNumber);
  if (!season) return null;

  const baseDate = Date.parse(season.air_date || '2025-01-15');
  const startMs = Number.isFinite(baseDate) ? baseDate : Date.parse('2025-01-15');
  const backdrops = media.backdrops ?? [];
  const epRuntime = media.runtime > 0 ? media.runtime : 45;

  const episodes: EpisodeItem[] = Array.from({ length: season.episode_count }, (_, idx) => {
    const epNum = idx + 1;
    const airIso = new Date(startMs + idx * 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const still =
      backdrops.length > 0
        ? backdrops[idx % backdrops.length].file_path
        : media.backdrop_path;
    return {
      id: media.id * 10000 + seasonNumber * 100 + epNum,
      episode_number: epNum,
      season_number: seasonNumber,
      name: `Episode ${epNum}`,
      overview: `Chapter ${epNum} of ${media.title} — ${season.name}. Connect TMDB_API_KEY in server secrets for full episode synopses and titles.`,
      air_date: airIso,
      runtime: epRuntime,
      vote_average: media.vote_average,
      still_path: still,
    };
  });

  return {
    season_number: season.season_number,
    name: season.name,
    overview: season.overview,
    air_date: season.air_date,
    poster_path: season.poster_path,
    episode_count: season.episode_count,
    episodes,
  };
}

function formatCatalogDetail(media: MediaRecord, region: string) {
  const providersByRegion = media.providersByRegion ?? {};
  const selectedProviders =
    providersByRegion[region] ?? providersByRegion.US ?? media.watchProviders ?? null;
  const videos = media.videos && media.videos.length > 0 ? media.videos : media.trailer ? [media.trailer] : [];

  return {
    ...media,
    media_type: media.media_type,
    videos,
    backdrops: media.backdrops ?? [],
    recommendations: localRecommendations(media),
    watchProviders: selectedProviders,
    availableRegions: Object.keys(providersByRegion),
    reviews: media.reviews ?? [],
    collection: media.collection ?? null,
    director_id: media.director_id ?? null,
    seasons: media.media_type === 'tv' ? buildCatalogSeasons(media) : undefined,
  };
}

function normalizeLiveDetail(data: Record<string, unknown>, mediaType: 'movie' | 'tv', region: string) {
  const credits = (data.credits ?? {}) as {
    cast?: Array<{ id: number; name: string; character?: string; profile_path?: string | null }>;
    crew?: Array<{ id?: number; job?: string; name?: string }>;
  };
  const videosRaw = (data.videos ?? {}) as {
    results?: Array<{ key?: string; name?: string; site?: string; type?: string; official?: boolean }>;
  };
  const imagesRaw = (data.images ?? {}) as {
    backdrops?: Array<{ file_path?: string; width?: number; height?: number }>;
  };
  const recs = (data.recommendations ?? {}) as { results?: Array<Record<string, unknown>> };
  const reviewsWrap = (data.reviews ?? {}) as { results?: Array<Record<string, unknown>> };
  const providerWrap = (data['watch/providers'] ?? {}) as {
    results?: Record<string, Record<string, unknown>>;
  };

  const videos = mapVideos(videosRaw);
  const trailer =
    videos.find((v) => v.type === 'Trailer' && v.official) ||
    videos.find((v) => v.type === 'Trailer') ||
    videos[0] ||
    null;

  const backdrops: BackdropImage[] = Array.isArray(imagesRaw.backdrops)
    ? imagesRaw.backdrops
        .filter((b): b is { file_path: string; width?: number; height?: number } =>
          typeof b.file_path === 'string' && b.file_path.startsWith('/')
        )
        .slice(0, 10)
    : [];

  const crew = Array.isArray(credits.crew) ? credits.crew : [];
  const cast = Array.isArray(credits.cast) ? credits.cast : [];
  const createdBy = Array.isArray(data.created_by)
    ? (data.created_by as Array<{ id?: number; name?: string }>)
    : [];
  const leadPerson =
    mediaType === 'tv'
      ? createdBy[0]
      : crew.find((member) => member.job === 'Director');

  const providersByRegion = pickProviderRegions(providerWrap);
  const watchProviders = providersByRegion[region] ?? providersByRegion.US ?? null;

  const collectionRaw = data.belongs_to_collection as Record<string, unknown> | null | undefined;
  const collection: CollectionRef | null =
    mediaType === 'movie' && collectionRaw && typeof collectionRaw.id === 'number'
      ? {
          id: collectionRaw.id,
          name: String(collectionRaw.name || ''),
          poster_path: typeof collectionRaw.poster_path === 'string' ? collectionRaw.poster_path : null,
          backdrop_path:
            typeof collectionRaw.backdrop_path === 'string' ? collectionRaw.backdrop_path : null,
        }
      : null;

  const recommendations = Array.isArray(recs.results)
    ? recs.results.slice(0, 10).map((m) => toSummary(m, mediaType))
    : [];

  const reviews: ReviewItem[] = Array.isArray(reviewsWrap.results)
    ? reviewsWrap.results.slice(0, 4).map((r) => {
        const authorDetails = (r.author_details ?? {}) as { rating?: number | null };
        return {
          id: String(r.id || ''),
          author: String(r.author || 'Viewer'),
          rating: typeof authorDetails.rating === 'number' ? authorDetails.rating : null,
          content: String(r.content || '').slice(0, 1000),
          created_at: typeof r.created_at === 'string' ? r.created_at : '',
          url: sanitizeSafeUrl(r.url),
        };
      })
    : [];

  const epRunTime = Array.isArray(data.episode_run_time) ? Number(data.episode_run_time[0] || 0) : 0;
  const lastEpRuntime = Number((data.last_episode_to_air as { runtime?: number } | undefined)?.runtime || 0);
  const runtime =
    mediaType === 'tv' ? epRunTime || lastEpRuntime || 0 : typeof data.runtime === 'number' ? data.runtime : 0;

  return {
    id: Number(data.id) || 0,
    media_type: mediaType,
    title: String(mediaType === 'tv' ? data.name || data.original_name : data.title || data.original_title || ''),
    original_title: String(
      mediaType === 'tv' ? data.original_name || data.name : data.original_title || data.title || ''
    ),
    tagline: String(data.tagline || ''),
    overview: String(data.overview || ''),
    homepage: sanitizeSafeUrl(data.homepage) || '',
    poster_path: typeof data.poster_path === 'string' ? data.poster_path : null,
    backdrop_path: typeof data.backdrop_path === 'string' ? data.backdrop_path : null,
    release_date: String(mediaType === 'tv' ? data.first_air_date || '' : data.release_date || ''),
    runtime,
    revenue: mediaType === 'movie' && typeof data.revenue === 'number' ? data.revenue : 0,
    budget: mediaType === 'movie' && typeof data.budget === 'number' ? data.budget : 0,
    vote_average: typeof data.vote_average === 'number' ? data.vote_average : 0,
    vote_count: typeof data.vote_count === 'number' ? data.vote_count : 0,
    number_of_seasons: mediaType === 'tv' ? Number(data.number_of_seasons || 0) : undefined,
    number_of_episodes: mediaType === 'tv' ? Number(data.number_of_episodes || 0) : undefined,
    seasons:
      mediaType === 'tv' && Array.isArray(data.seasons)
        ? (data.seasons as Array<Record<string, unknown>>)
            .filter((s) => Number(s.season_number) > 0)
            .slice(0, 40)
            .map((s) => ({
              season_number: Number(s.season_number),
              name: String(s.name || `Season ${Number(s.season_number)}`),
              episode_count: Number(s.episode_count || 0),
              air_date: typeof s.air_date === 'string' ? s.air_date : '',
              poster_path: typeof s.poster_path === 'string' ? s.poster_path : null,
              overview: String(s.overview || ''),
            }))
        : undefined,
    status: typeof data.status === 'string' ? data.status : undefined,
    networks:
      mediaType === 'tv' && Array.isArray(data.networks)
        ? data.networks.slice(0, 4).map((n: Company) => ({ id: Number(n.id), name: String(n.name) }))
        : undefined,
    genres: Array.isArray(data.genres)
      ? data.genres.map((g: Genre) => ({ id: Number(g.id), name: String(g.name) }))
      : [],
    production_companies: Array.isArray(data.production_companies)
      ? data.production_companies.slice(0, 5).map((c: Company) => ({ id: Number(c.id), name: String(c.name) }))
      : [],
    production_countries: Array.isArray(data.production_countries)
      ? data.production_countries.map((c: Country) => ({
          iso_3166_1: String(c.iso_3166_1 || ''),
          name: String(c.name || ''),
        }))
      : [],
    director: leadPerson?.name ?? null,
    director_id: typeof leadPerson?.id === 'number' ? leadPerson.id : null,
    cast: cast.slice(0, 12).map((member) => ({
      id: Number(member.id),
      name: String(member.name || ''),
      character: String(member.character || ''),
      profile_path: typeof member.profile_path === 'string' ? member.profile_path : null,
    })),
    trailer,
    videos,
    backdrops,
    collection,
    recommendations,
    watchProviders,
    availableRegions: Object.keys(providersByRegion),
    reviews,
  };
}

function getTmdbKey(): string {
  return (process.env.TMDB_API_KEY || '').trim();
}

async function fetchTmdb(pathname: string, params: Record<string, string> = {}) {
  const apiKey = getTmdbKey();
  if (!apiKey) {
    throw new Error('TMDB_API_KEY_NOT_SET');
  }
  const url = new URL(`${TMDB_BASE_URL}${pathname}`);
  url.searchParams.set('api_key', apiKey);
  url.searchParams.set('language', 'en-US');
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  const response = await fetch(url.toString(), {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    const err = new Error(`TMDB_HTTP_${response.status}`);
    (err as Error & { status?: number }).status = response.status;
    throw err;
  }
  return response.json() as Promise<Record<string, unknown>>;
}

function listFromIds(ids: number[], mediaType: 'movie' | 'tv') {
  const map = mediaType === 'tv' ? tvById : movieById;
  return ids
    .map((id) => map.get(id))
    .filter((item): item is MediaRecord => item !== undefined)
    .map((item) => toSummary(item, mediaType));
}

function searchPeopleInCatalog(needle: string) {
  const found = new Map<
    number,
    { id: number; name: string; profile_path: string | null; known_for_department: string; known_for: string[] }
  >();
  for (const media of [...catalog.movies, ...catalog.tvShows]) {
    if (media.director_id && media.director && media.director.toLowerCase().includes(needle)) {
      const existing = found.get(media.director_id);
      if (existing) {
        if (!existing.known_for.includes(media.title)) existing.known_for.push(media.title);
      } else {
        found.set(media.director_id, {
          id: media.director_id,
          name: media.director,
          profile_path: null,
          known_for_department: media.media_type === 'tv' ? 'Creating' : 'Directing',
          known_for: [media.title],
        });
      }
    }
    for (const c of media.cast) {
      if (c.name.toLowerCase().includes(needle)) {
        const existing = found.get(c.id);
        if (existing) {
          if (!existing.known_for.includes(media.title)) existing.known_for.push(media.title);
        } else {
          found.set(c.id, {
            id: c.id,
            name: c.name,
            profile_path: c.profile_path,
            known_for_department: 'Acting',
            known_for: [media.title],
          });
        }
      }
    }
  }
  return [...found.values()].slice(0, 6);
}

function buildCatalogPerson(personId: number) {
  let personName = '';
  let profilePath: string | null = null;
  let department = 'Acting';
  const creditsMap = new Map<string, ReturnType<typeof toSummary> & { role: string }>();

  for (const media of [...catalog.movies, ...catalog.tvShows]) {
    if (media.director_id === personId && media.director) {
      personName = media.director;
      department = media.media_type === 'tv' ? 'Creating' : 'Directing';
      creditsMap.set(`${media.media_type}-${media.id}`, {
        ...toSummary(media, media.media_type),
        role: media.media_type === 'tv' ? 'Creator' : 'Director',
      });
    }
    const castHit = media.cast.find((c) => c.id === personId);
    if (castHit) {
      personName = castHit.name;
      if (castHit.profile_path) profilePath = castHit.profile_path;
      creditsMap.set(`${media.media_type}-${media.id}`, {
        ...toSummary(media, media.media_type),
        role: castHit.character || 'Cast',
      });
    }
  }

  if (!personName) return null;

  const credits = [...creditsMap.values()].sort((a, b) =>
    (b.release_date || '').localeCompare(a.release_date || '')
  );

  return {
    id: personId,
    name: personName,
    biography: '',
    birthday: null,
    place_of_birth: null,
    known_for_department: department,
    profile_path: profilePath,
    credits,
  };
}

function buildCatalogCollection(collectionId: number) {
  const parts = catalog.movies
    .filter((m) => m.collection?.id === collectionId)
    .sort((a, b) => (a.release_date || '').localeCompare(b.release_date || ''));
  if (parts.length === 0 || !parts[0].collection) return null;
  return {
    id: collectionId,
    name: parts[0].collection.name,
    overview: '',
    backdrop_path: parts[0].collection.backdrop_path ?? parts[0].backdrop_path,
    parts: parts.map((m) => toSummary(m, 'movie')),
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/movies/genres', async (_req: Request, res: Response) => {
    try {
      if (!getTmdbKey()) {
        return res.json({ source: 'catalog', genres: catalog.genres });
      }
      const data = await fetchTmdb('/genre/movie/list');
      const genres = Array.isArray(data.genres)
        ? data.genres.map((g: Genre) => ({ id: Number(g.id), name: String(g.name) }))
        : [];
      return res.json({ source: 'live', genres });
    } catch {
      return res.json({ source: 'catalog', genres: catalog.genres });
    }
  });

  app.get('/api/tv/genres', async (_req: Request, res: Response) => {
    try {
      if (!getTmdbKey()) {
        return res.json({ source: 'catalog', genres: catalog.tvGenres });
      }
      const data = await fetchTmdb('/genre/tv/list');
      const genres = Array.isArray(data.genres)
        ? data.genres.map((g: Genre) => ({ id: Number(g.id), name: String(g.name) }))
        : [];
      return res.json({ source: 'live', genres });
    } catch {
      return res.json({ source: 'catalog', genres: catalog.tvGenres });
    }
  });

  const handleListRoute = (
    tmdbPath: string,
    fallbackIds: () => number[],
    mediaType: 'movie' | 'tv',
    supportsPage = true
  ) => {
    return async (req: Request, res: Response) => {
      const page = parsePage(req.query.page);
      try {
        if (!getTmdbKey()) {
          const all = listFromIds(fallbackIds(), mediaType);
          return res.json({
            source: 'catalog',
            page: 1,
            hasMore: false,
            results: all,
          });
        }
        const params: Record<string, string> = supportsPage ? { page: String(page) } : {};
        const data = await fetchTmdb(tmdbPath, params);
        const rawResults = Array.isArray(data.results) ? data.results.slice(0, 20) : [];
        const totalPages = Number(data.total_pages || 1);
        return res.json({
          source: 'live',
          page,
          hasMore: supportsPage && page < totalPages && page < 20,
          results: rawResults.map((item) => toSummary(item as Record<string, unknown>, mediaType)),
        });
      } catch {
        const fallback = listFromIds(fallbackIds(), mediaType);
        if (fallback.length > 0) {
          return res.json({ source: 'catalog', page: 1, hasMore: false, results: fallback });
        }
        return res.status(502).json({ error: 'Unable to load titles right now.' });
      }
    };
  };

  app.get('/api/movies/trending', handleListRoute('/trending/movie/week', () => catalog.trendingIds, 'movie', false));
  app.get('/api/movies/popular', handleListRoute('/movie/popular', () => catalog.popularIds, 'movie'));
  app.get('/api/movies/top-rated', handleListRoute('/movie/top_rated', () => catalog.topRatedIds, 'movie'));
  app.get('/api/movies/now-playing', handleListRoute('/movie/now_playing', () => catalog.nowPlayingIds, 'movie'));
  app.get('/api/movies/upcoming', handleListRoute('/movie/upcoming', () => catalog.upcomingIds, 'movie'));

  app.get('/api/tv/trending', handleListRoute('/trending/tv/week', () => catalog.tvTrendingIds, 'tv', false));
  app.get('/api/tv/popular', handleListRoute('/tv/popular', () => catalog.tvPopularIds, 'tv'));
  app.get('/api/tv/top-rated', handleListRoute('/tv/top_rated', () => catalog.tvTopRatedIds, 'tv'));

  // Unified multi-search: movies, TV shows, and people
  app.get('/api/search', async (req: Request, res: Response) => {
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!rawQuery) {
      return res.json({
        source: getTmdbKey() ? 'live' : 'catalog',
        movies: [],
        tv: [],
        people: [],
      });
    }
    if (rawQuery.length > 100) {
      return res.status(400).json({ error: 'Search query is too long.' });
    }

    const searchCatalog = () => {
      const needle = rawQuery.toLowerCase();
      const movies = catalog.movies
        .filter(
          (m) =>
            m.title.toLowerCase().includes(needle) ||
            m.original_title.toLowerCase().includes(needle) ||
            m.genres.some((g) => g.name.toLowerCase().includes(needle)) ||
            (m.director && m.director.toLowerCase().includes(needle)) ||
            m.cast.some((c) => c.name.toLowerCase().includes(needle))
        )
        .slice(0, 8)
        .map((m) => toSummary(m, 'movie'));

      const tv = catalog.tvShows
        .filter(
          (t) =>
            t.title.toLowerCase().includes(needle) ||
            t.original_title.toLowerCase().includes(needle) ||
            t.genres.some((g) => g.name.toLowerCase().includes(needle)) ||
            (t.director && t.director.toLowerCase().includes(needle)) ||
            t.cast.some((c) => c.name.toLowerCase().includes(needle))
        )
        .slice(0, 6)
        .map((t) => toSummary(t, 'tv'));

      const people = searchPeopleInCatalog(needle);
      return { source: 'catalog' as const, movies, tv, people };
    };

    try {
      if (!getTmdbKey()) {
        return res.json(searchCatalog());
      }
      const data = await fetchTmdb('/search/multi', {
        query: rawQuery,
        include_adult: 'false',
        page: '1',
      });
      const rawResults = Array.isArray(data.results) ? data.results : [];
      const movies = rawResults
        .filter((r) => (r as { media_type?: string }).media_type === 'movie')
        .slice(0, 8)
        .map((r) => toSummary(r as Record<string, unknown>, 'movie'));
      const tv = rawResults
        .filter((r) => (r as { media_type?: string }).media_type === 'tv')
        .slice(0, 6)
        .map((r) => toSummary(r as Record<string, unknown>, 'tv'));
      const people = rawResults
        .filter((r) => (r as { media_type?: string }).media_type === 'person')
        .slice(0, 6)
        .map((p) => {
          const rec = p as Record<string, unknown>;
          const known = Array.isArray(rec.known_for)
            ? rec.known_for
                .map((k) => {
                  const kr = k as Record<string, unknown>;
                  return String(kr.title || kr.name || '');
                })
                .filter(Boolean)
                .slice(0, 2)
            : [];
          return {
            id: Number(rec.id),
            name: String(rec.name || ''),
            profile_path: typeof rec.profile_path === 'string' ? rec.profile_path : null,
            known_for_department: String(rec.known_for_department || ''),
            known_for: known,
          };
        });
      return res.json({ source: 'live', movies, tv, people });
    } catch {
      return res.json(searchCatalog());
    }
  });

  // Backwards-compatible movie search
  app.get('/api/movies/search', async (req: Request, res: Response) => {
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!rawQuery) {
      return res.json({ source: getTmdbKey() ? 'live' : 'catalog', results: [] });
    }
    if (rawQuery.length > 100) {
      return res.status(400).json({ error: 'Search query is too long.' });
    }
    const needle = rawQuery.toLowerCase();
    const localResults = () =>
      catalog.movies
        .filter((m) => m.title.toLowerCase().includes(needle))
        .slice(0, 12)
        .map((m) => toSummary(m, 'movie'));

    try {
      if (!getTmdbKey()) return res.json({ source: 'catalog', results: localResults() });
      const data = await fetchTmdb('/search/movie', {
        query: rawQuery,
        include_adult: 'false',
        page: '1',
      });
      const results = Array.isArray(data.results) ? data.results.slice(0, 12) : [];
      return res.json({
        source: 'live',
        results: results.map((r) => toSummary(r as Record<string, unknown>, 'movie')),
      });
    } catch {
      return res.json({ source: 'catalog', results: localResults() });
    }
  });

  // Discover endpoint supporting both movies and TV shows + pagination
  const handleDiscover = async (req: Request, res: Response) => {
    const mediaType: 'movie' | 'tv' = req.query.mediaType === 'tv' ? 'tv' : 'movie';
    const rawGenre = typeof req.query.genre === 'string' ? req.query.genre.trim() : '';
    const rawYear = typeof req.query.year === 'string' ? req.query.year.trim() : '';
    const rawMinRating = typeof req.query.minRating === 'string' ? req.query.minRating.trim() : '';
    const rawSort = typeof req.query.sort === 'string' ? req.query.sort.trim() : 'popularity.desc';
    const page = parsePage(req.query.page);

    const genreId = rawGenre && /^\d{1,6}$/.test(rawGenre) ? Number(rawGenre) : null;
    const year = rawYear && /^\d{4}$/.test(rawYear) ? Number(rawYear) : null;
    const minRatingParsed = rawMinRating ? Number(rawMinRating) : 0;
    const minRating =
      Number.isFinite(minRatingParsed) && minRatingParsed >= 0 && minRatingParsed <= 10
        ? minRatingParsed
        : 0;
    const safeSort = ALLOWED_SORTS.has(rawSort) ? rawSort : 'popularity.desc';
    const sort =
      mediaType === 'tv' && safeSort === 'release_date.desc'
        ? 'first_air_date.desc'
        : mediaType === 'tv' && safeSort === 'revenue.desc'
        ? 'popularity.desc'
        : safeSort;

    const filterCatalog = () => {
      const pool = mediaType === 'tv' ? catalog.tvShows : catalog.movies;
      const filtered = pool.filter((item) => {
        if (genreId && !item.genres.some((g) => g.id === genreId)) return false;
        if (year && !item.release_date.startsWith(String(year))) return false;
        if (minRating > 0 && item.vote_average < minRating) return false;
        return true;
      });
      filtered.sort((a, b) => {
        switch (sort) {
          case 'vote_average.desc':
            return b.vote_average - a.vote_average;
          case 'release_date.desc':
          case 'first_air_date.desc':
            return (b.release_date || '').localeCompare(a.release_date || '');
          case 'revenue.desc':
            return b.revenue - a.revenue;
          default:
            return (b.popularity ?? b.vote_count) - (a.popularity ?? a.vote_count);
        }
      });
      return filtered.map((m) => toSummary(m, mediaType));
    };

    try {
      if (!getTmdbKey()) {
        return res.json({ source: 'catalog', page: 1, hasMore: false, results: filterCatalog() });
      }
      const params: Record<string, string> = {
        sort_by: sort,
        include_adult: 'false',
        page: String(page),
      };
      if (genreId) params.with_genres = String(genreId);
      if (year) {
        params[mediaType === 'tv' ? 'first_air_date_year' : 'primary_release_year'] = String(year);
      }
      if (minRating > 0) {
        params['vote_average.gte'] = String(minRating);
        params['vote_count.gte'] = '100';
      }
      const data = await fetchTmdb(`/discover/${mediaType}`, params);
      const rawResults = Array.isArray(data.results) ? data.results.slice(0, 20) : [];
      const totalPages = Number(data.total_pages || 1);
      return res.json({
        source: 'live',
        page,
        hasMore: page < totalPages && page < 20,
        results: rawResults.map((item) => toSummary(item as Record<string, unknown>, mediaType)),
      });
    } catch {
      return res.json({ source: 'catalog', page: 1, hasMore: false, results: filterCatalog() });
    }
  };

  app.get('/api/movies/discover', handleDiscover);
  app.get('/api/discover', handleDiscover);

  app.get('/api/movies/:id', async (req: Request, res: Response) => {
    const rawId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!/^\d{1,10}$/.test(rawId)) {
      return res.status(400).json({ error: 'Invalid movie ID.' });
    }
    const numericId = Number(rawId);
    const region = parseRegion(req.query.region);

    try {
      if (!getTmdbKey()) {
        const local = movieById.get(numericId);
        if (!local) {
          return res.status(404).json({ error: 'Movie not found in the starter catalog.' });
        }
        return res.json({ source: 'catalog', movie: formatCatalogDetail(local, region) });
      }
      const data = await fetchTmdb(`/movie/${numericId}`, {
        append_to_response: 'credits,videos,images,recommendations,reviews,watch/providers',
        include_image_language: 'en,null',
      });
      return res.json({ source: 'live', movie: normalizeLiveDetail(data, 'movie', region) });
    } catch (error) {
      const status = (error as Error & { status?: number }).status;
      const local = movieById.get(numericId);
      if (local) {
        return res.json({ source: 'catalog', movie: formatCatalogDetail(local, region) });
      }
      if (status === 404) {
        return res.status(404).json({ error: 'Movie not found.' });
      }
      return res.status(502).json({ error: 'Unable to load movie details right now.' });
    }
  });

  app.get('/api/tv/:id', async (req: Request, res: Response) => {
    const rawId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!/^\d{1,10}$/.test(rawId)) {
      return res.status(400).json({ error: 'Invalid TV show ID.' });
    }
    const numericId = Number(rawId);
    const region = parseRegion(req.query.region);

    try {
      if (!getTmdbKey()) {
        const local = tvById.get(numericId);
        if (!local) {
          return res.status(404).json({ error: 'TV show not found in the starter catalog.' });
        }
        return res.json({ source: 'catalog', movie: formatCatalogDetail(local, region) });
      }
      const data = await fetchTmdb(`/tv/${numericId}`, {
        append_to_response: 'credits,videos,images,recommendations,reviews,watch/providers',
        include_image_language: 'en,null',
      });
      return res.json({ source: 'live', movie: normalizeLiveDetail(data, 'tv', region) });
    } catch (error) {
      const status = (error as Error & { status?: number }).status;
      const local = tvById.get(numericId);
      if (local) {
        return res.json({ source: 'catalog', movie: formatCatalogDetail(local, region) });
      }
      if (status === 404) {
        return res.status(404).json({ error: 'TV show not found.' });
      }
      return res.status(502).json({ error: 'Unable to load TV show details right now.' });
    }
  });

  app.get('/api/tv/:id/season/:seasonNumber', async (req: Request, res: Response) => {
    const rawId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const rawSeason = typeof req.params.seasonNumber === 'string' ? req.params.seasonNumber.trim() : '';
    if (!/^\d{1,10}$/.test(rawId) || !/^\d{1,2}$/.test(rawSeason)) {
      return res.status(400).json({ error: 'Invalid TV show or season number.' });
    }
    const numericId = Number(rawId);
    const seasonNumber = Number(rawSeason);
    if (seasonNumber < 1 || seasonNumber > 50) {
      return res.status(400).json({ error: 'Season number out of range.' });
    }

    try {
      if (!getTmdbKey()) {
        const local = tvById.get(numericId);
        if (!local) {
          return res.status(404).json({ error: 'TV show not found in the starter catalog.' });
        }
        const detail = buildCatalogSeasonDetail(local, seasonNumber);
        if (!detail) {
          return res.status(404).json({ error: 'Season not found.' });
        }
        return res.json({ source: 'catalog', season: detail });
      }
      const data = await fetchTmdb(`/tv/${numericId}/season/${seasonNumber}`);
      const rawEpisodes = Array.isArray(data.episodes) ? data.episodes : [];
      const episodes: EpisodeItem[] = rawEpisodes.slice(0, 100).map((ep: Record<string, unknown>) => ({
        id: Number(ep.id || 0),
        episode_number: Number(ep.episode_number || 0),
        season_number: Number(ep.season_number || seasonNumber),
        name: String(ep.name || `Episode ${Number(ep.episode_number || 0)}`),
        overview: String(ep.overview || ''),
        air_date: typeof ep.air_date === 'string' ? ep.air_date : '',
        runtime: typeof ep.runtime === 'number' ? ep.runtime : 0,
        vote_average: typeof ep.vote_average === 'number' ? ep.vote_average : 0,
        still_path: typeof ep.still_path === 'string' ? ep.still_path : null,
      }));
      return res.json({
        source: 'live',
        season: {
          season_number: Number(data.season_number || seasonNumber),
          name: String(data.name || `Season ${seasonNumber}`),
          overview: String(data.overview || ''),
          air_date: typeof data.air_date === 'string' ? data.air_date : '',
          poster_path: typeof data.poster_path === 'string' ? data.poster_path : null,
          episode_count: episodes.length,
          episodes,
        },
      });
    } catch (error) {
      const status = (error as Error & { status?: number }).status;
      const local = tvById.get(numericId);
      if (local) {
        const detail = buildCatalogSeasonDetail(local, seasonNumber);
        if (detail) {
          return res.json({ source: 'catalog', season: detail });
        }
      }
      if (status === 404) {
        return res.status(404).json({ error: 'Season not found.' });
      }
      return res.status(502).json({ error: 'Unable to load season episodes right now.' });
    }
  });

  app.get('/api/collections/:id', async (req: Request, res: Response) => {
    const rawId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!/^\d{1,10}$/.test(rawId)) {
      return res.status(400).json({ error: 'Invalid collection ID.' });
    }
    const collectionId = Number(rawId);

    try {
      if (!getTmdbKey()) {
        const local = buildCatalogCollection(collectionId);
        if (!local) return res.status(404).json({ error: 'Collection not found.' });
        return res.json({ source: 'catalog', collection: local });
      }
      const data = await fetchTmdb(`/collection/${collectionId}`);
      const parts = Array.isArray(data.parts)
        ? (data.parts as Record<string, unknown>[])
            .sort((a, b) => String(a.release_date || '').localeCompare(String(b.release_date || '')))
            .map((p) => toSummary(p, 'movie'))
        : [];
      return res.json({
        source: 'live',
        collection: {
          id: Number(data.id),
          name: String(data.name || ''),
          overview: String(data.overview || ''),
          backdrop_path: typeof data.backdrop_path === 'string' ? data.backdrop_path : null,
          parts,
        },
      });
    } catch {
      const local = buildCatalogCollection(collectionId);
      if (local) return res.json({ source: 'catalog', collection: local });
      return res.status(502).json({ error: 'Unable to load collection right now.' });
    }
  });

  app.get('/api/people/:id', async (req: Request, res: Response) => {
    const rawId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!/^\d{1,10}$/.test(rawId)) {
      return res.status(400).json({ error: 'Invalid person ID.' });
    }
    const personId = Number(rawId);

    try {
      if (!getTmdbKey()) {
        const local = buildCatalogPerson(personId);
        if (!local) return res.status(404).json({ error: 'Person not found in the starter catalog.' });
        return res.json({ source: 'catalog', person: local });
      }
      const data = await fetchTmdb(`/person/${personId}`, {
        append_to_response: 'combined_credits',
      });
      const creditsWrap = (data.combined_credits ?? {}) as {
        cast?: Array<Record<string, unknown>>;
        crew?: Array<Record<string, unknown>>;
      };
      const merged = new Map<string, ReturnType<typeof toSummary> & { role: string }>();
      for (const m of creditsWrap.crew ?? []) {
        const mType: 'movie' | 'tv' = m.media_type === 'tv' ? 'tv' : 'movie';
        if ((m.job === 'Director' || m.job === 'Creator') && m.id) {
          merged.set(`${mType}-${m.id}`, { ...toSummary(m, mType), role: String(m.job) });
        }
      }
      for (const m of creditsWrap.cast ?? []) {
        const mType: 'movie' | 'tv' = m.media_type === 'tv' ? 'tv' : 'movie';
        if (m.id && !merged.has(`${mType}-${m.id}`)) {
          merged.set(`${mType}-${m.id}`, { ...toSummary(m, mType), role: String(m.character || 'Cast') });
        }
      }
      const credits = [...merged.values()]
        .sort((a, b) => (b.vote_count || 0) - (a.vote_count || 0))
        .slice(0, 20);

      return res.json({
        source: 'live',
        person: {
          id: Number(data.id),
          name: String(data.name || ''),
          biography: typeof data.biography === 'string' ? data.biography : '',
          birthday: typeof data.birthday === 'string' ? data.birthday : null,
          place_of_birth: typeof data.place_of_birth === 'string' ? data.place_of_birth : null,
          known_for_department: String(data.known_for_department || ''),
          profile_path: typeof data.profile_path === 'string' ? data.profile_path : null,
          credits,
        },
      });
    } catch {
      const local = buildCatalogPerson(personId);
      if (local) return res.json({ source: 'catalog', person: local });
      return res.status(502).json({ error: 'Unable to load filmography right now.' });
    }
  });

  // Rich local catalog pool for the Cinema Trivia Quiz (works offline without TMDb key)
  app.get('/api/quiz/pool', (_req: Request, res: Response) => {
    const items = [...catalog.movies, ...catalog.tvShows].map((m) => ({
      id: m.id,
      media_type: m.media_type,
      title: m.title,
      tagline: m.tagline || '',
      overview: (m.overview || '').slice(0, 260),
      poster_path: m.poster_path,
      backdrop_path: m.backdrop_path,
      release_date: m.release_date || '',
      vote_average: m.vote_average || 0,
      director: m.director || null,
      genres: m.genres.map((g) => g.name).slice(0, 3),
      cast: m.cast.slice(0, 4).map((c) => c.name).filter(Boolean),
    }));
    return res.json({ items });
  });

  // Normalized metadata pool for Franchise/Director tracker, Watch Time calculator, Streaming filters, and Smart Picks
  app.get('/api/tracker/catalog', (_req: Request, res: Response) => {
    const items = [...catalog.movies, ...catalog.tvShows].map((m) => {
      const providers: Record<string, string[]> = {};
      const pbr = m.providersByRegion ?? {};
      for (const [reg, data] of Object.entries(pbr)) {
        if (!data) continue;
        const names = new Set<string>();
        for (const list of [data.flatrate, data.rent, data.buy]) {
          if (Array.isArray(list)) {
            for (const p of list) {
              if (p && typeof p.name === 'string' && p.name.trim()) names.add(p.name.trim());
            }
          }
        }
        if (names.size > 0) providers[reg] = [...names];
      }
      return {
        id: m.id,
        media_type: m.media_type,
        title: m.title,
        original_title: m.original_title || m.title,
        tagline: m.tagline || '',
        overview: (m.overview || '').slice(0, 260),
        poster_path: m.poster_path,
        backdrop_path: m.backdrop_path,
        release_date: m.release_date || '',
        vote_average: m.vote_average || 0,
        vote_count: m.vote_count || 0,
        runtime: m.runtime || 0,
        budget: m.budget || 0,
        revenue: m.revenue || 0,
        number_of_episodes: m.number_of_episodes || 0,
        director: m.director || null,
        director_id: m.director_id || null,
        genres: m.genres.map((g) => g.name),
        production_countries: Array.isArray(m.production_countries)
          ? m.production_countries
              .filter((c) => c && typeof c.iso_3166_1 === 'string' && typeof c.name === 'string')
              .map((c) => ({ iso_3166_1: c.iso_3166_1.toUpperCase(), name: c.name }))
          : [],
        collection: m.collection ? { id: m.collection.id, name: m.collection.name } : null,
        cast: m.cast.slice(0, 6).map((c) => ({
          id: c.id,
          name: c.name,
          profile_path: c.profile_path || null,
        })),
        providers,
      };
    });
    return res.json({ items });
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  if (isProduction) {
    const distDir = path.join(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, HOST, () => {
    console.log(`FM Cinema running at http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
