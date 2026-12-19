export interface Genre {
  id: number;
  name: string;
}

export interface ProductionCompany {
  id: number;
  name: string;
}

export interface ProductionCountry {
  iso_3166_1: string;
  name: string;
}

export interface CastMember {
  id: number;
  name: string;
  character: string;
  profile_path: string | null;
}

export interface TrailerVideo {
  key: string;
  name: string;
  site: string;
  type: string;
}

export interface MovieSummary {
  id: number;
  title: string;
  original_title: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string;
  vote_average: number;
  vote_count: number;
}

export interface MovieDetail extends MovieSummary {
  tagline: string;
  homepage: string;
  runtime: number;
  revenue: number;
  budget: number;
  genres: Genre[];
  production_companies: ProductionCompany[];
  production_countries: ProductionCountry[];
  director: string | null;
  cast: CastMember[];
  trailer: TrailerVideo | null;
}

export type ActiveTab = 'discover' | 'trending' | 'popular' | 'watchlist';
