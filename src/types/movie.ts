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

export interface SeasonSummary {
  season_number: number;
  name: string;
  episode_count: number;
  air_date: string;
  poster_path: string | null;
  overview: string;
}

export interface EpisodeItem {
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

export interface SeasonDetail {
  season_number: number;
  name: string;
  overview: string;
  air_date: string;
  poster_path: string | null;
  episode_count: number;
  episodes: EpisodeItem[];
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
  seasons?: SeasonSummary[];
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

export interface RatingRubric {
  story: number;
  acting: number;
  visuals: number;
  sound: number;
  rewatchability: number;
}

export interface WatchlistEntry extends MovieSummary {
  media_type: MediaType;
  runtime?: number;
  totalEpisodes?: number;
  genreNames?: string[];
  addedAt: string;
  watched: boolean;
  personalRating: number | null;
  ratingRubric?: RatingRubric;
  note: string;
  noteIsSpoiler?: boolean;
  favoriteQuote?: string;
  tags?: string[];
  listIds: string[];
}

export interface DiaryEntry {
  id: string;
  mediaId: number;
  media_type: MediaType;
  title: string;
  poster_path: string | null;
  runtime?: number;
  genreNames?: string[];
  watchedDate: string; // YYYY-MM-DD
  rating: number | null;
  rewatch: boolean;
  note: string;
  noteIsSpoiler: boolean;
  favoriteQuote: string;
  createdAt: string;
}

export interface TierRow {
  id: string;
  label: string;
  color: string;
  items: MovieSummary[];
}

export interface TierList {
  id: string;
  title: string;
  tiers: TierRow[];
  unranked: MovieSummary[];
  updatedAt: string;
}

export interface CustomList {
  id: string;
  name: string;
  pinned?: boolean;
  icon?: string;
  coverAccent?: string;
  bannerPosterPath?: string | null;
}

export type RuntimeBucket = '' | 'short' | 'standard' | 'epic';

export interface EpisodeNote {
  note: string;
  isSpoiler: boolean;
  updatedAt: string;
}

export interface DiscoverFilters {
  genre: string;
  year: string;
  minRating: string;
  sort: 'popularity.desc' | 'vote_average.desc' | 'release_date.desc' | 'revenue.desc';
}

export interface QuizPoolItem {
  id: number;
  media_type: MediaType;
  title: string;
  tagline: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string;
  vote_average: number;
  director: string | null;
  genres: string[];
  cast: string[];
}

export type AccentColor = 'lime' | 'amber' | 'cyan' | 'rose' | 'violet';

export type CardDensity = 'comfortable' | 'compact';

export type RatingScale = '10' | '5' | '100';

export interface ShelfPreference {
  id: string;
  label: string;
  hidden: boolean;
  pinned: boolean;
}

export interface TrackerCatalogItem extends MovieSummary {
  media_type: MediaType;
  tagline?: string;
  runtime: number;
  budget?: number;
  revenue?: number;
  number_of_episodes: number;
  director: string | null;
  director_id: number | null;
  genres: string[];
  production_countries?: ProductionCountry[];
  collection: { id: number; name: string } | null;
  cast: Array<{ id: number; name: string; profile_path: string | null }>;
  providers?: Record<string, string[]>;
}

export type ActiveTab =
  | 'discover'
  | 'tv'
  | 'diary'
  | 'journal'
  | 'timeline'
  | 'passport'
  | 'analytics'
  | 'tiers'
  | 'quiz'
  | 'bracket'
  | 'planner'
  | 'challenges'
  | 'pairings'
  | 'festival'
  | 'roadmap'
  | 'mashup'
  | 'bingo'
  | 'tracker'
  | 'compare'
  | 'wheel'
  | 'watchlist'
  | 'profile';
