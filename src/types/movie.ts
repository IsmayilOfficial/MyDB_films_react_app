export type MediaType = 'movie' | 'tv';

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

export interface VideoItem {
  key: string;
  name: string;
  site: string;
  type: string;
  official?: boolean;
}

export interface BackdropImage {
  file_path: string;
  width?: number;
  height?: number;
}

export interface WatchProvider {
  id: number;
  name: string;
  logo_path: string | null;
}

export interface WatchProviders {
  link: string | null;
  flatrate: WatchProvider[];
  rent: WatchProvider[];
  buy: WatchProvider[];
}

export interface ReviewItem {
  id: string;
  author: string;
  rating: number | null;
  content: string;
  created_at: string;
  url: string | null;
}

export interface CollectionRef {
  id: number;
  name: string;
  poster_path: string | null;
  backdrop_path: string | null;
}

export interface CollectionDetail {
  id: number;
  name: string;
  overview: string;
  backdrop_path: string | null;
  parts: MovieSummary[];
}

export interface MovieSummary {
  id: number;
  media_type?: MediaType;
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
  media_type: MediaType;
  tagline: string;
  homepage: string;
  runtime: number;
  revenue: number;
  budget: number;
  number_of_seasons?: number;
  number_of_episodes?: number;
  status?: string;
  networks?: ProductionCompany[];
  genres: Genre[];
  production_companies: ProductionCompany[];
  production_countries: ProductionCountry[];
  director: string | null;
  director_id: number | null;
  cast: CastMember[];
  trailer: VideoItem | null;
  videos: VideoItem[];
  backdrops: BackdropImage[];
  collection: CollectionRef | null;
  recommendations: MovieSummary[];
  watchProviders: WatchProviders | null;
  availableRegions?: string[];
  reviews: ReviewItem[];
}

export interface PersonSearchResult {
  id: number;
  name: string;
  profile_path: string | null;
  known_for_department: string;
  known_for: string[];
}

export interface PersonCredit extends MovieSummary {
  role: string;
}

export interface PersonDetail {
  id: number;
  name: string;
  biography: string;
  birthday: string | null;
  place_of_birth: string | null;
  known_for_department: string;
  profile_path: string | null;
  credits: PersonCredit[];
}

export interface WatchlistEntry extends MovieSummary {
  media_type: MediaType;
  runtime?: number;
  genreNames?: string[];
  addedAt: string;
  watched: boolean;
  personalRating: number | null;
  note: string;
  listIds: string[];
}

export interface CustomList {
  id: string;
  name: string;
}

export interface DiscoverFilters {
  genre: string;
  year: string;
  minRating: string;
  sort: 'popularity.desc' | 'vote_average.desc' | 'release_date.desc' | 'revenue.desc';
}

export type ActiveTab = 'discover' | 'tv' | 'compare' | 'watchlist';
