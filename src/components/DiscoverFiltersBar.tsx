import { Clock, RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { DiscoverFilters, Genre, MediaType, RuntimeBucket } from '../types/movie';

interface DiscoverFiltersBarProps {
  mediaType: MediaType;
  genres: Genre[];
  filters: DiscoverFilters;
  onChange: (next: DiscoverFilters) => void;
  onReset: () => void;
  hasActiveFilters: boolean;
  selectedDecade?: string;
  onChangeDecade?: (decade: string) => void;
  maxRuntime?: number | null;
  onChangeMaxRuntime?: (minutes: number | null) => void;
  runtimeBucket?: RuntimeBucket;
  onChangeRuntimeBucket?: (bucket: RuntimeBucket) => void;
  selectedProvider?: string;
  onChangeProvider?: (provider: string) => void;
  region?: string;
  onChangeRegion?: (region: string) => void;
}

const STREAMING_SERVICES = [
  { value: '', label: 'All Services' },
  { value: 'Netflix', label: 'Netflix' },
  { value: 'Amazon Video', label: 'Prime / Amazon' },
  { value: 'Apple TV Store', label: 'Apple TV' },
  { value: 'Disney Plus', label: 'Disney+' },
  { value: 'Paramount Plus', label: 'Paramount+' },
  { value: 'YouTube', label: 'YouTube' },
  { value: 'Google Play Movies', label: 'Google Play' },
];

const REGION_OPTIONS = ['US', 'CA', 'GB', 'DE', 'FR', 'AU', 'JP'];

const YEAR_OPTIONS = ['2026', '2025', '2024', '2023', '2022', '2021', '2020', '2019', '2014', '2008', '1994'];
const DECADE_OPTIONS = [
  { value: '', label: 'All Eras' },
  { value: '1990', label: '1990s' },
  { value: '2000', label: '2000s' },
  { value: '2010', label: '2010s' },
  { value: '2020', label: '2020s' },
];
const RATING_OPTIONS = [
  { value: '', label: 'Any Rating' },
  { value: '6', label: '6.0+' },
  { value: '7', label: '7.0+' },
  { value: '8', label: '8.0+' },
];

const RUNTIME_BUCKET_OPTIONS: Array<{ value: RuntimeBucket; label: string }> = [
  { value: '', label: 'Any Length' },
  { value: 'short', label: '<90m Short' },
  { value: 'standard', label: '90–120m' },
  { value: 'epic', label: '>120m Epic' },
];

export function DiscoverFiltersBar({
  mediaType,
  genres,
  filters,
  onChange,
  onReset,
  hasActiveFilters,
  selectedDecade = '',
  onChangeDecade,
  maxRuntime = null,
  onChangeMaxRuntime,
  runtimeBucket = '',
  onChangeRuntimeBucket,
  selectedProvider = '',
  onChangeProvider,
  region = 'US',
  onChangeRegion,
}: DiscoverFiltersBarProps) {
  const selectClass =
    'h-10 cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3 text-sm text-[var(--cinema-ink)] transition-colors hover:border-[var(--cinema-accent)]/60 focus:border-[var(--cinema-accent)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cinema-accent)]';

  const sliderValue = maxRuntime ?? 240;

  return (
    <section
      aria-label="Filter and sort catalog"
      className="mx-auto w-full max-w-[1360px] px-5 pt-10 sm:px-8"
    >
      <div className="space-y-4 border-b border-[var(--cinema-border)] pb-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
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

            {onChangeProvider && (
              <select
                aria-label="Filter by streaming service"
                value={selectedProvider}
                onChange={(e) => onChangeProvider(e.target.value)}
                className={selectClass}
              >
                {STREAMING_SERVICES.map((svc) => (
                  <option key={svc.value || 'all'} value={svc.value}>
                    {svc.label}
                  </option>
                ))}
              </select>
            )}

            {onChangeRegion && (
              <select
                aria-label="Streaming region"
                value={region}
                onChange={(e) => onChangeRegion(e.target.value)}
                className={`${selectClass} font-data`}
              >
                {REGION_OPTIONS.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            )}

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

        {(onChangeDecade || (mediaType === 'movie' && (onChangeMaxRuntime || onChangeRuntimeBucket))) && (
          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            {onChangeDecade && (
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by decade">
                <span className="mr-1 text-xs font-medium text-[var(--cinema-muted)]">Decade:</span>
                {DECADE_OPTIONS.map((opt) => {
                  const active = selectedDecade === opt.value;
                  return (
                    <button
                      key={opt.value || 'all'}
                      type="button"
                      onClick={() => onChangeDecade(opt.value)}
                      className={`font-data h-8 cursor-pointer rounded-full border px-3 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                          : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)]/60 hover:text-[var(--cinema-ink)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}

            {mediaType === 'movie' && onChangeRuntimeBucket && (
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Smart runtime buckets">
                <span className="mr-1 text-xs font-medium text-[var(--cinema-muted)]">Runtime:</span>
                {RUNTIME_BUCKET_OPTIONS.map((opt) => {
                  const active = runtimeBucket === opt.value;
                  return (
                    <button
                      key={opt.value || 'any-len'}
                      type="button"
                      onClick={() => onChangeRuntimeBucket(opt.value)}
                      className={`font-data h-8 cursor-pointer rounded-full border px-3 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                          : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)]/60 hover:text-[var(--cinema-ink)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}

            {mediaType === 'movie' && onChangeMaxRuntime && (
              <label className="flex items-center gap-3 text-xs text-[var(--cinema-muted)]">
                <span className="inline-flex items-center gap-1.5 font-medium whitespace-nowrap">
                  <Clock className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
                  Max runtime
                </span>
                <input
                  type="range"
                  min={60}
                  max={240}
                  step={15}
                  value={sliderValue}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    onChangeMaxRuntime(next >= 240 ? null : next);
                  }}
                  aria-label="Maximum runtime in minutes"
                  className="h-1.5 w-32 cursor-pointer accent-[var(--cinema-accent)] sm:w-40"
                />
                <span className="font-data w-14 text-right font-semibold text-[var(--cinema-ink)]">
                  {maxRuntime ? `≤ ${maxRuntime}m` : 'Any'}
                </span>
              </label>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
