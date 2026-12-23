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
  'revenue.desc',
]);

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

interface TrailerVideo {
  key: string;
  name: string;
  site: string;
  type: string;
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

interface MovieRecord {
  id: number;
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
  genres: Genre[];
  production_companies: Company[];
  production_countries: Country[];
  director: string | null;
  director_id?: number | null;
  cast: CastMember[];
  trailer: TrailerVideo | null;
  collection?: CollectionRef | null;
  similarIds?: number[];
  watchProviders?: WatchProviders | null;
  reviews?: ReviewItem[];
}

interface CatalogData {
  genres: Genre[];
  trendingIds: number[];
  popularIds: number[];
  topRatedIds: number[];
  nowPlayingIds: number[];
  upcomingIds: number[];
  movies: MovieRecord[];
}

function loadCatalog(): CatalogData {
  try {
    const filePath = path.join(process.cwd(), 'server', 'catalog.json');
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<CatalogData>;
    return {
      genres: Array.isArray(parsed.genres) ? parsed.genres : [],
      trendingIds: Array.isArray(parsed.trendingIds) ? parsed.trendingIds : [],
      popularIds: Array.isArray(parsed.popularIds) ? parsed.popularIds : [],
      topRatedIds: Array.isArray(parsed.topRatedIds) ? parsed.topRatedIds : [],
      nowPlayingIds: Array.isArray(parsed.nowPlayingIds) ? parsed.nowPlayingIds : [],
      upcomingIds: Array.isArray(parsed.upcomingIds) ? parsed.upcomingIds : [],
      movies: Array.isArray(parsed.movies) ? parsed.movies : [],
    };
  } catch {
    return {
      genres: [],
      trendingIds: [],
      popularIds: [],
      topRatedIds: [],
      nowPlayingIds: [],
      upcomingIds: [],
      movies: [],
    };
  }
}

const catalog = loadCatalog();
const movieById = new Map<number, MovieRecord>(catalog.movies.map((m) => [m.id, m]));

function toSummary(movie: {
  id: number;
  title?: string;
  original_title?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string;
  vote_average?: number;
  vote_count?: number;
}) {
  return {
    id: Number(movie.id),
    title: String(movie.title || movie.original_title || ''),
    original_title: String(movie.original_title || movie.title || ''),
    overview: String(movie.overview || ''),
    poster_path: typeof movie.poster_path === 'string' ? movie.poster_path : null,
    backdrop_path: typeof movie.backdrop_path === 'string' ? movie.backdrop_path : null,
    release_date: typeof movie.release_date === 'string' ? movie.release_date : '',
    vote_average: typeof movie.vote_average === 'number' ? movie.vote_average : 0,
    vote_count: typeof movie.vote_count === 'number' ? movie.vote_count : 0,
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

function pickTrailer(videos?: {
  results?: Array<{ key?: string; name?: string; site?: string; type?: string; official?: boolean }>;
}): TrailerVideo | null {
  const results = Array.isArray(videos?.results) ? videos.results : [];
  const valid = results.filter(
    (v) =>
      v &&
      v.site === 'YouTube' &&
      typeof v.key === 'string' &&
      /^[A-Za-z0-9_-]{6,20}$/.test(v.key)
  );
  const chosen =
    valid.find((v) => v.type === 'Trailer' && v.official) ||
    valid.find((v) => v.type === 'Trailer') ||
    valid.find((v) => v.type === 'Teaser');
  if (!chosen || !chosen.key) return null;
  return {
    key: chosen.key,
    name: chosen.name || 'Official Trailer',
    site: 'YouTube',
    type: chosen.type || 'Trailer',
  };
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

function localRecommendations(movie: MovieRecord) {
  const direct = (movie.similarIds ?? [])
    .map((id) => movieById.get(id))
    .filter((m): m is MovieRecord => m !== undefined && m.id !== movie.id);
  if (direct.length >= 6) return direct.slice(0, 8).map(toSummary);

  const seen = new Set<number>([movie.id, ...direct.map((m) => m.id)]);
  const genreSet = new Set(movie.genres.map((g) => g.id));
  const shared = catalog.movies
    .filter((m) => !seen.has(m.id))
    .map((m) => ({
      movie: m,
      overlap: m.genres.filter((g) => genreSet.has(g.id)).length,
    }))
    .filter((entry) => entry.overlap > 0)
    .sort((a, b) => b.overlap - a.overlap || b.movie.vote_average - a.movie.vote_average)
    .map((entry) => entry.movie);

  return [...direct, ...shared].slice(0, 8).map(toSummary);
}

function formatCatalogDetail(movie: MovieRecord) {
  return {
    ...movie,
    recommendations: localRecommendations(movie),
    watchProviders: movie.watchProviders ?? null,
    reviews: movie.reviews ?? [],
    collection: movie.collection ?? null,
    director_id: movie.director_id ?? null,
  };
}

function normalizeLiveDetail(data: Record<string, unknown>) {
  const credits = (data.credits ?? {}) as {
    cast?: Array<{ id: number; name: string; character?: string; profile_path?: string | null }>;
    crew?: Array<{ id?: number; job?: string; name?: string }>;
  };
  const videos = (data.videos ?? {}) as {
    results?: Array<{ key?: string; name?: string; site?: string; type?: string; official?: boolean }>;
  };
  const recs = (data.recommendations ?? {}) as { results?: Array<Record<string, unknown>> };
  const reviewsWrap = (data.reviews ?? {}) as { results?: Array<Record<string, unknown>> };
  const providerWrap = (data['watch/providers'] ?? {}) as {
    results?: Record<string, Record<string, unknown>>;
  };

  const crew = Array.isArray(credits.crew) ? credits.crew : [];
  const cast = Array.isArray(credits.cast) ? credits.cast : [];
  const directorCrew = crew.find((member) => member.job === 'Director');

  const regionProviders = providerWrap.results?.US || providerWrap.results?.GB || null;
  const watchProviders: WatchProviders | null = regionProviders
    ? {
        link: sanitizeSafeUrl(regionProviders.link),
        flatrate: safeProviderList(regionProviders.flatrate),
        rent: safeProviderList(regionProviders.rent),
        buy: safeProviderList(regionProviders.buy),
      }
    : null;

  const collectionRaw = data.belongs_to_collection as Record<string, unknown> | null | undefined;
  const collection: CollectionRef | null =
    collectionRaw && typeof collectionRaw.id === 'number'
      ? {
          id: collectionRaw.id,
          name: String(collectionRaw.name || ''),
          poster_path: typeof collectionRaw.poster_path === 'string' ? collectionRaw.poster_path : null,
          backdrop_path:
            typeof collectionRaw.backdrop_path === 'string' ? collectionRaw.backdrop_path : null,
        }
      : null;

  const recommendations = Array.isArray(recs.results)
    ? recs.results.slice(0, 10).map((m) =>
        toSummary({
          id: Number(m.id),
          title: String(m.title || m.original_title || ''),
          original_title: String(m.original_title || m.title || ''),
          overview: String(m.overview || ''),
          poster_path: typeof m.poster_path === 'string' ? m.poster_path : null,
          backdrop_path: typeof m.backdrop_path === 'string' ? m.backdrop_path : null,
          release_date: typeof m.release_date === 'string' ? m.release_date : '',
          vote_average: typeof m.vote_average === 'number' ? m.vote_average : 0,
          vote_count: typeof m.vote_count === 'number' ? m.vote_count : 0,
        })
      )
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

  return {
    id: Number(data.id) || 0,
    title: String(data.title || data.original_title || ''),
    original_title: String(data.original_title || data.title || ''),
    tagline: String(data.tagline || ''),
    overview: String(data.overview || ''),
    homepage: sanitizeSafeUrl(data.homepage) || '',
    poster_path: typeof data.poster_path === 'string' ? data.poster_path : null,
    backdrop_path: typeof data.backdrop_path === 'string' ? data.backdrop_path : null,
    release_date: typeof data.release_date === 'string' ? data.release_date : '',
    runtime: typeof data.runtime === 'number' ? data.runtime : 0,
    revenue: typeof data.revenue === 'number' ? data.revenue : 0,
    budget: typeof data.budget === 'number' ? data.budget : 0,
    vote_average: typeof data.vote_average === 'number' ? data.vote_average : 0,
    vote_count: typeof data.vote_count === 'number' ? data.vote_count : 0,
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
    director: directorCrew?.name ?? null,
    director_id: typeof directorCrew?.id === 'number' ? directorCrew.id : null,
    cast: cast.slice(0, 12).map((member) => ({
      id: Number(member.id),
      name: String(member.name || ''),
      character: String(member.character || ''),
      profile_path: typeof member.profile_path === 'string' ? member.profile_path : null,
    })),
    trailer: pickTrailer(videos),
    collection,
    recommendations,
    watchProviders,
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

function listFromIds(ids: number[]) {
  return ids
    .map((id) => movieById.get(id))
    .filter((movie): movie is MovieRecord => Boolean(movie))
    .map(toSummary);
}

function buildCatalogPerson(personId: number) {
  let personName = '';
  let profilePath: string | null = null;
  let department = 'Acting';
  const creditsMap = new Map<number, { movie: MovieRecord; role: string }>();

  for (const movie of catalog.movies) {
    if (movie.director_id === personId && movie.director) {
      personName = movie.director;
      department = 'Directing';
      creditsMap.set(movie.id, { movie, role: 'Director' });
    }
    const castHit = movie.cast.find((c) => c.id === personId);
    if (castHit) {
      personName = castHit.name;
      if (castHit.profile_path) profilePath = castHit.profile_path;
      creditsMap.set(movie.id, { movie, role: castHit.character || 'Cast' });
    }
  }

  if (!personName) return null;

  const credits = [...creditsMap.values()]
    .sort((a, b) => (b.movie.release_date || '').localeCompare(a.movie.release_date || ''))
    .map(({ movie, role }) => ({ ...toSummary(movie), role }));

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
    parts: parts.map(toSummary),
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

  const handleListRoute = (
    tmdbPath: string,
    fallbackIds: () => number[],
    extraParams: Record<string, string> = {}
  ) => {
    return async (_req: Request, res: Response) => {
      try {
        if (!getTmdbKey()) {
          return res.json({ source: 'catalog', results: listFromIds(fallbackIds()) });
        }
        const data = await fetchTmdb(tmdbPath, extraParams);
        const results = Array.isArray(data.results) ? data.results.slice(0, 16) : [];
        return res.json({
          source: 'live',
          results: results.map((item: MovieRecord) => toSummary(item)),
        });
      } catch {
        const fallback = listFromIds(fallbackIds());
        if (fallback.length > 0) {
          return res.json({ source: 'catalog', results: fallback });
        }
        return res.status(502).json({ error: 'Unable to load movies right now.' });
      }
    };
  };

  app.get('/api/movies/trending', handleListRoute('/trending/movie/week', () => catalog.trendingIds));
  app.get('/api/movies/popular', handleListRoute('/movie/popular', () => catalog.popularIds, { page: '1' }));
  app.get('/api/movies/top-rated', handleListRoute('/movie/top_rated', () => catalog.topRatedIds, { page: '1' }));
  app.get('/api/movies/now-playing', handleListRoute('/movie/now_playing', () => catalog.nowPlayingIds, { page: '1' }));
  app.get('/api/movies/upcoming', handleListRoute('/movie/upcoming', () => catalog.upcomingIds, { page: '1' }));

  app.get('/api/movies/discover', async (req: Request, res: Response) => {
    const rawGenre = typeof req.query.genre === 'string' ? req.query.genre.trim() : '';
    const rawYear = typeof req.query.year === 'string' ? req.query.year.trim() : '';
    const rawMinRating = typeof req.query.minRating === 'string' ? req.query.minRating.trim() : '';
    const rawSort = typeof req.query.sort === 'string' ? req.query.sort.trim() : 'popularity.desc';

    const genreId = rawGenre && /^\d{1,6}$/.test(rawGenre) ? Number(rawGenre) : null;
    const year = rawYear && /^\d{4}$/.test(rawYear) ? Number(rawYear) : null;
    const minRatingParsed = rawMinRating ? Number(rawMinRating) : 0;
    const minRating =
      Number.isFinite(minRatingParsed) && minRatingParsed >= 0 && minRatingParsed <= 10
        ? minRatingParsed
        : 0;
    const sort = ALLOWED_SORTS.has(rawSort) ? rawSort : 'popularity.desc';

    const filterCatalog = () => {
      const filtered = catalog.movies.filter((movie) => {
        if (genreId && !movie.genres.some((g) => g.id === genreId)) return false;
        if (year && !movie.release_date.startsWith(String(year))) return false;
        if (minRating > 0 && movie.vote_average < minRating) return false;
        return true;
      });
      filtered.sort((a, b) => {
        switch (sort) {
          case 'vote_average.desc':
            return b.vote_average - a.vote_average;
          case 'release_date.desc':
            return (b.release_date || '').localeCompare(a.release_date || '');
          case 'revenue.desc':
            return b.revenue - a.revenue;
          default:
            return (b.popularity ?? b.vote_count) - (a.popularity ?? a.vote_count);
        }
      });
      return filtered.map(toSummary);
    };

    try {
      if (!getTmdbKey()) {
        return res.json({ source: 'catalog', results: filterCatalog() });
      }
      const params: Record<string, string> = {
        sort_by: sort,
        include_adult: 'false',
        page: '1',
      };
      if (genreId) params.with_genres = String(genreId);
      if (year) params.primary_release_year = String(year);
      if (minRating > 0) {
        params['vote_average.gte'] = String(minRating);
        params['vote_count.gte'] = '100';
      }
      const data = await fetchTmdb('/discover/movie', params);
      const results = Array.isArray(data.results) ? data.results.slice(0, 20) : [];
      return res.json({
        source: 'live',
        results: results.map((item: MovieRecord) => toSummary(item)),
      });
    } catch {
      return res.json({ source: 'catalog', results: filterCatalog() });
    }
  });

  app.get('/api/movies/search', async (req: Request, res: Response) => {
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!rawQuery) {
      return res.json({ source: getTmdbKey() ? 'live' : 'catalog', results: [] });
    }
    if (rawQuery.length > 100) {
      return res.status(400).json({ error: 'Search query is too long.' });
    }

    const searchCatalog = () => {
      const needle = rawQuery.toLowerCase();
      return catalog.movies
        .filter(
          (movie) =>
            movie.title.toLowerCase().includes(needle) ||
            movie.original_title.toLowerCase().includes(needle) ||
            movie.genres.some((g) => g.name.toLowerCase().includes(needle)) ||
            (movie.director && movie.director.toLowerCase().includes(needle)) ||
            movie.cast.some((c) => c.name.toLowerCase().includes(needle))
        )
        .slice(0, 12)
        .map(toSummary);
    };

    try {
      if (!getTmdbKey()) {
        return res.json({ source: 'catalog', results: searchCatalog() });
      }
      const data = await fetchTmdb('/search/movie', {
        query: rawQuery,
        include_adult: 'false',
        page: '1',
      });
      const results = Array.isArray(data.results) ? data.results.slice(0, 12) : [];
      return res.json({
        source: 'live',
        results: results.map((item: MovieRecord) => toSummary(item)),
      });
    } catch {
      return res.json({ source: 'catalog', results: searchCatalog() });
    }
  });

  app.get('/api/movies/:id', async (req: Request, res: Response) => {
    const rawId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!/^\d{1,10}$/.test(rawId)) {
      return res.status(400).json({ error: 'Invalid movie ID.' });
    }
    const numericId = Number(rawId);

    try {
      if (!getTmdbKey()) {
        const local = movieById.get(numericId);
        if (!local) {
          return res.status(404).json({ error: 'Movie not found in the starter catalog.' });
        }
        return res.json({ source: 'catalog', movie: formatCatalogDetail(local) });
      }
      const data = await fetchTmdb(`/movie/${numericId}`, {
        append_to_response: 'credits,videos,recommendations,reviews,watch/providers',
      });
      return res.json({ source: 'live', movie: normalizeLiveDetail(data) });
    } catch (error) {
      const status = (error as Error & { status?: number }).status;
      const local = movieById.get(numericId);
      if (local) {
        return res.json({ source: 'catalog', movie: formatCatalogDetail(local) });
      }
      if (status === 404) {
        return res.status(404).json({ error: 'Movie not found.' });
      }
      return res.status(502).json({ error: 'Unable to load movie details right now.' });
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
        if (!local) {
          return res.status(404).json({ error: 'Collection not found.' });
        }
        return res.json({ source: 'catalog', collection: local });
      }
      const data = await fetchTmdb(`/collection/${collectionId}`);
      const parts = Array.isArray(data.parts)
        ? (data.parts as MovieRecord[])
            .sort((a, b) => (a.release_date || '').localeCompare(b.release_date || ''))
            .map(toSummary)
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
      if (local) {
        return res.json({ source: 'catalog', collection: local });
      }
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
        if (!local) {
          return res.status(404).json({ error: 'Person not found in the starter catalog.' });
        }
        return res.json({ source: 'catalog', person: local });
      }
      const data = await fetchTmdb(`/person/${personId}`, {
        append_to_response: 'movie_credits',
      });
      const creditsWrap = (data.movie_credits ?? {}) as {
        cast?: Array<MovieRecord & { character?: string }>;
        crew?: Array<MovieRecord & { job?: string }>;
      };
      const merged = new Map<number, ReturnType<typeof toSummary> & { role: string }>();
      for (const m of creditsWrap.crew ?? []) {
        if (m.job === 'Director' && m.id) {
          merged.set(m.id, { ...toSummary(m), role: 'Director' });
        }
      }
      for (const m of creditsWrap.cast ?? []) {
        if (m.id && !merged.has(m.id)) {
          merged.set(m.id, { ...toSummary(m), role: m.character || 'Cast' });
        }
      }
      const credits = [...merged.values()]
        .sort((a, b) => (b.vote_count || 0) - (a.vote_count || 0))
        .slice(0, 18);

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
      if (local) {
        return res.json({ source: 'catalog', person: local });
      }
      return res.status(502).json({ error: 'Unable to load filmography right now.' });
    }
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
