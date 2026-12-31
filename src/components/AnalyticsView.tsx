import { useMemo, useState } from 'react';
import {
  BarChart3,
  Clock,
  DollarSign,
  Star,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import type { DiaryEntry, MediaType, TrackerCatalogItem, WatchlistEntry } from '../types/movie';
import { formatCurrency, formatRoiMultiple } from '../lib/format';

interface AnalyticsViewProps {
  catalog: TrackerCatalogItem[];
  watchlistItems: WatchlistEntry[];
  diaryEntries: DiaryEntry[];
  onOpenDetails: (id: number, type: MediaType) => void;
}

type SortMetric = 'revenue' | 'budget' | 'roi';

export function AnalyticsView({
  catalog,
  watchlistItems,
  diaryEntries,
  onOpenDetails,
}: AnalyticsViewProps) {
  const [sortBy, setSortBy] = useState<SortMetric>('revenue');
  const [hoveredPlotId, setHoveredPlotId] = useState<number | null>(null);

  const financialMovies = useMemo(() => {
    return catalog
      .filter((m) => m.media_type === 'movie' && ((m.revenue ?? 0) > 0 || (m.budget ?? 0) > 0))
      .map((m) => {
        const budget = m.budget ?? 0;
        const revenue = m.revenue ?? 0;
        const roi = budget > 0 && revenue > 0 ? revenue / budget : 0;
        return { ...m, budget, revenue, roi };
      });
  }, [catalog]);

  const sortedFinancial = useMemo(() => {
    return [...financialMovies]
      .sort((a, b) => b[sortBy] - a[sortBy])
      .slice(0, 12);
  }, [financialMovies, sortBy]);

  const maxBarVal = useMemo(() => {
    if (sortBy === 'roi') return Math.max(...sortedFinancial.map((m) => m.roi), 1);
    return Math.max(...sortedFinancial.map((m) => Math.max(m.revenue, m.budget)), 1);
  }, [sortedFinancial, sortBy]);

  const totalRevenue = useMemo(
    () => financialMovies.reduce((s, m) => s + m.revenue, 0),
    [financialMovies]
  );

  const avgRoi = useMemo(() => {
    const withRoi = financialMovies.filter((m) => m.roi > 0);
    if (withRoi.length === 0) return 0;
    return withRoi.reduce((s, m) => s + m.roi, 0) / withRoi.length;
  }, [financialMovies]);

  const topFilm = useMemo(
    () => [...financialMovies].sort((a, b) => b.revenue - a.revenue)[0] ?? null,
    [financialMovies]
  );

  const runtimeMovies = useMemo(
    () => catalog.filter((m) => m.media_type === 'movie' && m.runtime > 0),
    [catalog]
  );

  const avgRuntime = useMemo(() => {
    if (runtimeMovies.length === 0) return 0;
    return Math.round(runtimeMovies.reduce((s, m) => s + m.runtime, 0) / runtimeMovies.length);
  }, [runtimeMovies]);

  const watchedKeySet = useMemo(() => {
    const s = new Set<string>();
    for (const w of watchlistItems) if (w.watched) s.add(`${w.media_type}:${w.id}`);
    return s;
  }, [watchlistItems]);

  const genreStats = useMemo(() => {
    const map = new Map<string, { count: number; ratingSum: number; revenueSum: number }>();
    for (const m of catalog) {
      for (const g of m.genres) {
        const cur = map.get(g) ?? { count: 0, ratingSum: 0, revenueSum: 0 };
        cur.count += 1;
        cur.ratingSum += m.vote_average || 0;
        cur.revenueSum += m.revenue || 0;
        map.set(g, cur);
      }
    }
    return [...map.entries()]
      .map(([genre, st]) => ({
        genre,
        count: st.count,
        avgRating: st.count > 0 ? st.ratingSum / st.count : 0,
        revenue: st.revenueSum,
      }))
      .sort((a, b) => b.revenue - a.revenue || b.avgRating - a.avgRating)
      .slice(0, 8);
  }, [catalog]);

  const maxGenreRev = Math.max(...genreStats.map((g) => g.revenue), 1);

  const watchedHours = useMemo(() => {
    const mins = watchlistItems
      .filter((w) => w.watched && w.media_type === 'movie')
      .reduce((s, w) => s + (w.runtime || 115), 0);
    return (mins / 60).toFixed(1);
  }, [watchlistItems]);

  const unwatchedHours = useMemo(() => {
    const mins = watchlistItems
      .filter((w) => !w.watched && w.media_type === 'movie')
      .reduce((s, w) => s + (w.runtime || 115), 0);
    return (mins / 60).toFixed(1);
  }, [watchlistItems]);

  const plotMinRt = Math.min(...runtimeMovies.map((m) => m.runtime), 80);
  const plotMaxRt = Math.max(...runtimeMovies.map((m) => m.runtime), 180);
  const plotMinRat = 6;
  const plotMaxRat = 9.5;
  const hoveredFilm = runtimeMovies.find((m) => m.id === hoveredPlotId) ?? null;

  return (
    <section className="mx-auto min-h-[70vh] w-full max-w-[1360px] space-y-8 px-5 py-10 pb-24 sm:px-8">
      <div className="border-b border-[var(--cinema-border)] pb-6">
        <p className="font-data text-xs uppercase tracking-[0.2em] text-[var(--cinema-accent)]">
          Cinema Intelligence
        </p>
        <h1 className="font-display mt-2 flex items-center gap-3 text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
          <BarChart3 className="h-8 w-8 text-[var(--cinema-accent)]" />
          <span>Box Office, ROI &amp; Runtime Analytics</span>
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--cinema-muted)]">
          Inspect production budgets, theatrical box office multiples, runtime vs. rating correlations, and your personal Watchlist time breakdown.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5">
          <p className="flex items-center gap-1.5 text-xs font-medium text-[var(--cinema-muted)]">
            <DollarSign className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
            <span>Tracked Box Office</span>
          </p>
          <p className="font-display mt-2 text-2xl font-bold text-[var(--cinema-ink)]">
            {formatCurrency(totalRevenue)}
          </p>
          <p className="font-data mt-1 text-[11px] text-[var(--cinema-faint)]">
            Across {financialMovies.filter((m) => m.revenue > 0).length} reported films
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5">
          <p className="flex items-center gap-1.5 text-xs font-medium text-[var(--cinema-muted)]">
            <TrendingUp className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
            <span>Avg ROI Multiple</span>
          </p>
          <p className="font-display mt-2 text-2xl font-bold text-[var(--cinema-accent)]">
            {avgRoi.toFixed(2)}×
          </p>
          <p className="font-data mt-1 text-[11px] text-[var(--cinema-faint)]">
            Revenue ÷ production budget
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5">
          <p className="flex items-center gap-1.5 text-xs font-medium text-[var(--cinema-muted)]">
            <Trophy className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
            <span>Highest Grosser</span>
          </p>
          <p className="font-display mt-2 truncate text-lg font-bold text-[var(--cinema-ink)]">
            {topFilm?.title ?? '—'}
          </p>
          <p className="font-data mt-1 text-[11px] text-[var(--cinema-accent)]">
            {topFilm ? formatCurrency(topFilm.revenue) : '—'}
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5">
          <p className="flex items-center gap-1.5 text-xs font-medium text-[var(--cinema-muted)]">
            <Clock className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
            <span>Avg Feature Runtime</span>
          </p>
          <p className="font-display mt-2 text-2xl font-bold text-[var(--cinema-ink)]">
            {avgRuntime} min
          </p>
          <p className="font-data mt-1 text-[11px] text-[var(--cinema-faint)]">
            {watchedHours}h watched · {unwatchedHours}h queued · {diaryEntries.length} diary logs
          </p>
        </div>
      </div>

      {/* Budget vs Revenue / ROI Leaderboard */}
      <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--cinema-border)] pb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[var(--cinema-ink)]">
              Box Office &amp; Budget Breakdown
            </h2>
            <p className="text-xs text-[var(--cinema-muted)]">
              Click any film row to inspect full details.
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-0.5">
            {([
              { id: 'revenue', label: 'Revenue' },
              { id: 'budget', label: 'Budget' },
              { id: 'roi', label: 'ROI Multiple' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSortBy(tab.id)}
                className={`h-8 cursor-pointer rounded-md px-3 text-xs font-semibold transition-colors ${
                  sortBy === tab.id
                    ? 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                    : 'text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 space-y-4">
          {sortedFinancial.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onOpenDetails(m.id, 'movie')}
              className="block w-full cursor-pointer rounded-xl border border-transparent p-2 text-left transition-colors hover:border-[var(--cinema-border)] hover:bg-[var(--cinema-bg)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[var(--cinema-ink)]">{m.title}</span>
                <div className="font-data flex items-center gap-3 text-[11px]">
                  {sortBy === 'roi' ? (
                    <span className="font-bold text-[var(--cinema-accent)]">
                      {m.roi > 0 ? formatRoiMultiple(m.budget, m.revenue) : 'N/A'}
                    </span>
                  ) : (
                    <>
                      <span className="text-[var(--cinema-faint)]">
                        Budget {m.budget > 0 ? formatCurrency(m.budget) : '—'}
                      </span>
                      <span className="font-bold text-[var(--cinema-accent)]">
                        Rev {m.revenue > 0 ? formatCurrency(m.revenue) : '—'}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {sortBy === 'roi' ? (
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[var(--cinema-bg)]">
                  <div
                    className="h-full rounded-full bg-[var(--cinema-accent)] transition-all duration-300"
                    style={{ width: `${Math.max((m.roi / maxBarVal) * 100, m.roi > 0 ? 4 : 0)}%` }}
                  />
                </div>
              ) : (
                <div className="mt-1.5 space-y-1">
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--cinema-bg)]">
                    <div
                      className="h-full rounded-full bg-[var(--cinema-accent)] transition-all duration-300"
                      style={{ width: `${Math.max((m.revenue / maxBarVal) * 100, m.revenue > 0 ? 3 : 0)}%` }}
                    />
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-[var(--cinema-bg)]">
                    <div
                      className="h-full rounded-full bg-zinc-500 transition-all duration-300"
                      style={{ width: `${Math.max((m.budget / maxBarVal) * 100, m.budget > 0 ? 3 : 0)}%` }}
                    />
                  </div>
                </div>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Scatter Plot + Genre Breakdown */}
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold text-[var(--cinema-ink)]">
            Runtime vs. Audience Rating
          </h2>
          <p className="mt-0.5 text-xs text-[var(--cinema-muted)]">
            Hover any point to inspect the movie; lime markers are watched.
          </p>

          <div className="relative mt-4 overflow-hidden rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-3">
            <svg viewBox="0 0 540 280" className="h-auto w-full" role="img" aria-label="Scatter plot of runtime versus audience rating">
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = 240 - t * 200;
                const val = (plotMinRat + t * (plotMaxRat - plotMinRat)).toFixed(1);
                return (
                  <g key={`gy-${t}`}>
                    <line x1="48" y1={y} x2="516" y2={y} stroke="var(--cinema-border)" strokeDasharray="3 5" strokeOpacity="0.6" />
                    <text x="40" y={y + 4} textAnchor="end" fontSize="10" fill="var(--cinema-faint)" className="font-data">
                      {val}
                    </text>
                  </g>
                );
              })}
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const x = 52 + t * 458;
                const val = Math.round(plotMinRt + t * (plotMaxRt - plotMinRt));
                return (
                  <text key={`gx-${t}`} x={x} y="262" textAnchor="middle" fontSize="10" fill="var(--cinema-faint)" className="font-data">
                    {val}m
                  </text>
                );
              })}

              {runtimeMovies.map((m) => {
                const tx = (m.runtime - plotMinRt) / Math.max(plotMaxRt - plotMinRt, 1);
                const ty = (Math.min(Math.max(m.vote_average, plotMinRat), plotMaxRat) - plotMinRat) / (plotMaxRat - plotMinRat);
                const cx = 52 + tx * 458;
                const cy = 240 - ty * 200;
                const watched = watchedKeySet.has(`movie:${m.id}`);
                const active = hoveredPlotId === m.id;
                return (
                  <circle
                    key={m.id}
                    cx={cx}
                    cy={cy}
                    r={active ? 9 : 6.5}
                    fill={watched ? 'var(--cinema-accent)' : 'var(--cinema-muted)'}
                    fillOpacity={active ? 1 : watched ? 0.9 : 0.65}
                    stroke={active ? 'var(--cinema-ink)' : 'var(--cinema-bg)'}
                    strokeWidth={active ? 2 : 1.5}
                    className="cursor-pointer transition-all"
                    onMouseEnter={() => setHoveredPlotId(m.id)}
                    onMouseLeave={() => setHoveredPlotId(null)}
                    onClick={() => onOpenDetails(m.id, 'movie')}
                  />
                );
              })}
            </svg>

            <div className="mt-2 min-h-[24px] text-center text-xs">
              {hoveredFilm ? (
                <span className="font-medium text-[var(--cinema-ink)]">
                  {hoveredFilm.title} ·{' '}
                  <span className="font-data text-[var(--cinema-accent)]">
                    {hoveredFilm.runtime} min · ★ {hoveredFilm.vote_average.toFixed(1)}
                  </span>
                </span>
              ) : (
                <span className="text-[var(--cinema-faint)]">Hover or tap a dot to inspect runtime &amp; rating</span>
              )}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold text-[var(--cinema-ink)]">
            Genre Performance
          </h2>
          <p className="mt-0.5 text-xs text-[var(--cinema-muted)]">
            Combined catalog revenue and average rating per genre.
          </p>
          <div className="mt-4 space-y-3.5">
            {genreStats.map((g) => (
              <div key={g.genre} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--cinema-ink)]">
                    {g.genre} <span className="text-[var(--cinema-faint)]">({g.count})</span>
                  </span>
                  <span className="font-data inline-flex items-center gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-0.5 text-[var(--cinema-accent)]">
                      <Star className="h-3 w-3 fill-current" />
                      {g.avgRating.toFixed(1)}
                    </span>
                    <span className="text-[var(--cinema-muted)]">
                      {g.revenue > 0 ? formatCurrency(g.revenue) : '—'}
                    </span>
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[var(--cinema-bg)]">
                  <div
                    className="h-full rounded-full bg-[var(--cinema-accent)]"
                    style={{ width: `${Math.max((g.revenue / maxGenreRev) * 100, 4)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
