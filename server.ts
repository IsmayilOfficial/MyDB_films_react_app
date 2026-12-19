import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';

const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const isProduction = process.env.NODE_ENV === 'production';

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
  genres: Genre[];
  production_companies: Company[];
  production_countries: Country[];
  director: string | null;
  cast: CastMember[];
  trailer: TrailerVideo | null;
}

interface CatalogData {
  trendingIds: number[];
  popularIds: number[];
  topRatedIds: number[];
  movies: MovieRecord[];
}

function loadCatalog(): CatalogData {
  try {
    const filePath = path.join(process.cwd(), 'server', 'catalog.json');
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as CatalogData;
    return parsed;
  } catch {
    return { trendingIds: [], popularIds: [], topRatedIds: [], movies: [] };
  }
}

const catalog = loadCatalog();
const movieById = new Map<number, MovieRecord>(catalog.movies.map((m) => [m.id, m]));

function toSummary(movie: MovieRecord) {
  return {
    id: movie.id,
    title: movie.title || movie.original_title,
    original_title: movie.original_title,
    overview: movie.overview || '',
    poster_path: movie.poster_path ?? null,
    backdrop_path: movie.backdrop_path ?? null,
    release_date: movie.release_date || '',
    vote_average: typeof movie.vote_average === 'number' ? movie.vote_average : 0,
    vote_count: typeof movie.vote_count === 'number' ? movie.vote_count : 0,
  };
}

function pickTrailer(videos?: { results?: Array<{ key?: string; name?: string; site?: string; type?: string; official?: boolean }> }): TrailerVideo | null {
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

function normalizeDetail(data: Record<string, unknown>): MovieRecord {
  const credits = (data.credits ?? {}) as {
    cast?: Array<{ id: number; name: string; character?: string; profile_path?: string | null }>;
    crew?: Array<{ job?: string; name?: string }>;
  };
  const videos = (data.videos ?? {}) as {
    results?: Array<{ key?: string; name?: string; site?: string; type?: string; official?: boolean }>;
  };
  const crew = Array.isArray(credits.crew) ? credits.crew : [];
  const cast = Array.isArray(credits.cast) ? credits.cast : [];
  const director = crew.find((member) => member.job === 'Director')?.name ?? null;

  return {
    id: Number(data.id) || 0,
    title: String(data.title || data.original_title || ''),
    original_title: String(data.original_title || data.title || ''),
    tagline: String(data.tagline || ''),
    overview: String(data.overview || ''),
    homepage: typeof data.homepage === 'string' ? data.homepage : '',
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
    director,
    cast: cast.slice(0, 12).map((member) => ({
      id: Number(member.id),
      name: String(member.name || ''),
      character: String(member.character || ''),
      profile_path: typeof member.profile_path === 'string' ? member.profile_path : null,
    })),
    trailer: pickTrailer(videos),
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

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/movies/trending', async (_req: Request, res: Response) => {
    try {
      if (!getTmdbKey()) {
        return res.json({ source: 'catalog', results: listFromIds(catalog.trendingIds) });
      }
      const data = await fetchTmdb('/trending/movie/week');
      const results = Array.isArray(data.results) ? data.results.slice(0, 16) : [];
      return res.json({
        source: 'live',
        results: results.map((item: MovieRecord) => toSummary(item)),
      });
    } catch {
      const fallback = listFromIds(catalog.trendingIds);
      if (fallback.length > 0) {
        return res.json({ source: 'catalog', results: fallback });
      }
      return res.status(502).json({ error: 'Unable to load trending movies right now.' });
    }
  });

  app.get('/api/movies/popular', async (_req: Request, res: Response) => {
    try {
      if (!getTmdbKey()) {
        return res.json({ source: 'catalog', results: listFromIds(catalog.popularIds) });
      }
      const data = await fetchTmdb('/movie/popular', { page: '1' });
      const results = Array.isArray(data.results) ? data.results.slice(0, 16) : [];
      return res.json({
        source: 'live',
        results: results.map((item: MovieRecord) => toSummary(item)),
      });
    } catch {
      const fallback = listFromIds(catalog.popularIds);
      if (fallback.length > 0) {
        return res.json({ source: 'catalog', results: fallback });
      }
      return res.status(502).json({ error: 'Unable to load popular movies right now.' });
    }
  });

  app.get('/api/movies/top-rated', async (_req: Request, res: Response) => {
    try {
      if (!getTmdbKey()) {
        return res.json({ source: 'catalog', results: listFromIds(catalog.topRatedIds) });
      }
      const data = await fetchTmdb('/movie/top_rated', { page: '1' });
      const results = Array.isArray(data.results) ? data.results.slice(0, 16) : [];
      return res.json({
        source: 'live',
        results: results.map((item: MovieRecord) => toSummary(item)),
      });
    } catch {
      const fallback = listFromIds(catalog.topRatedIds);
      if (fallback.length > 0) {
        return res.json({ source: 'catalog', results: fallback });
      }
      return res.status(502).json({ error: 'Unable to load top-rated movies right now.' });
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
        return res.json({ source: 'catalog', movie: local });
      }
      const data = await fetchTmdb(`/movie/${numericId}`, {
        append_to_response: 'credits,videos',
      });
      return res.json({ source: 'live', movie: normalizeDetail(data) });
    } catch (error) {
      const status = (error as Error & { status?: number }).status;
      const local = movieById.get(numericId);
      if (local) {
        return res.json({ source: 'catalog', movie: local });
      }
      if (status === 404) {
        return res.status(404).json({ error: 'Movie not found.' });
      }
      return res.status(502).json({ error: 'Unable to load movie details right now.' });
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
