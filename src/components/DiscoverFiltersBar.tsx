import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { DiscoverFilters, Genre, MediaType } from '../types/movie';

interface DiscoverFiltersBarProps {
  mediaType: MediaType;
  genres: Genre[];
  filters: DiscoverFilters;
  onChange: (next: DiscoverFilters) => void;
  onReset: () => void;
  hasActiveFilters: boolean;
}

const YEAR_OPTIONS = ['2026', '2025', '2024', '2023', '2022', '2021', '2020', '2019', '2014', '2008', '1994'];
const RATING_OPTIONS = [
  { value: '', label: 'Any Rating' },
  { value: '6', label: '6.0+' },
  { value: '7', label: '7.0+' },
  { value: '8', label: '8.0+' },
];

export function DiscoverFiltersBar({
  mediaType,
  genres,
  filters,
  onChange,
  onReset,
  hasActiveFilters,
}: DiscoverFiltersBarProps) {
  const selectClass =
    'h-10 cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3 text-sm text-[var(--cinema-ink)] transition-colors hover:border-[var(--cinema-accent)]/60 focus:border-[var(--cinema-accent)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cinema-accent)]';

  return (
    <section
      aria-label="Filter and sort catalog"
      className="mx-auto w-full max-w-[1360px] px-5 pt-10 sm:px-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--cinema-border)] pb-6">
        <div className="flex items-center gap-2.5 text-sm font-medium text-[var(--cinema-ink)]">
          <SlidersHorizontal className="h-4 w-4 text-[var(--cinema-accent)]" />
          <span>{mediaType === 'tv' ? 'Explore TV Shows' : 'Explore Movies'}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by genre"
            value={filters.genre}
            onChange={(e) => onChange({ ...filters, genre: e.target.value })}
            className={selectClass}
          >
            <option value="">All Genres</option>
            {genres.map((genre) => (
              <option key={genre.id} value={String(genre.id)}>
                {genre.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by release year"
            value={filters.year}
            onChange={(e) => onChange({ ...filters, year: e.target.value })}
            className={selectClass}
          >
            <option value="">Any Year</option>
            {YEAR_OPTIONS.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by minimum rating"
            value={filters.minRating}
            onChange={(e) => onChange({ ...filters, minRating: e.target.value })}
            className={selectClass}
          >
            {RATING_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort results"
            value={filters.sort}
            onChange={(e) =>
              onChange({
                ...filters,
                sort: e.target.value as DiscoverFilters['sort'],
              })
            }
            className={selectClass}
          >
            <option value="popularity.desc">Most Popular</option>
            <option value="vote_average.desc">Highest Rated</option>
            <option value="release_date.desc">Newest Releases</option>
            {mediaType === 'movie' && <option value="revenue.desc">Top Box Office</option>}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--cinema-border)] px-3.5 text-xs font-medium text-[var(--cinema-muted)] transition-colors hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-accent)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
