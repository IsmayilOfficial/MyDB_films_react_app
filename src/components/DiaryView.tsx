import { useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Plus,
  Printer,
  Quote,
  RotateCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { DiaryEntry, MediaType, MovieSummary } from '../types/movie';
import type { AddDiaryPayload } from '../hooks/useViewingDiary';
import { formatReleaseDate, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

interface DiaryViewProps {
  entries: DiaryEntry[];
  catalogPool: MovieSummary[];
  upcomingReleases?: MovieSummary[];
  onAddEntry: (movie: MovieSummary, payload: AddDiaryPayload) => void;
  onRemoveEntry: (entryId: string) => void;
  onOpenDetails: (id: number, type: MediaType) => void;
  todayIso: () => string;
  onPlayWrapped?: (year: number) => void;
}

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function DiaryView({
  entries,
  catalogPool,
  upcomingReleases = [],
  onAddEntry,
  onRemoveEntry,
  onOpenDetails,
  todayIso,
  onPlayWrapped,
}: DiaryViewProps) {
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth()); // 0-indexed
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [revealedSpoilers, setRevealedSpoilers] = useState<Record<string, boolean>>({});
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [countdownWindow, setCountdownWindow] = useState<'all' | '30d'>('all');

  // Quick-log form state
  const [showLogForm, setShowLogForm] = useState(false);
  const [pickValue, setPickValue] = useState('');
  const [logDate, setLogDate] = useState(todayIso());
  const [logRating, setLogRating] = useState('');
  const [logRewatch, setLogRewatch] = useState(false);
  const [logNote, setLogNote] = useState('');
  const [logSpoiler, setLogSpoiler] = useState(false);
  const [logQuote, setLogQuote] = useState('');

  const availableTitles = useMemo(() => {
    return [...catalogPool].sort((a, b) => a.title.localeCompare(b.title));
  }, [catalogPool]);

  const yearEntries = useMemo(
    () => entries.filter((e) => e.watchedDate.startsWith(`${viewYear}-`)),
    [entries, viewYear]
  );

  // Calendar math
  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ date: string | null; day: number | null }> = [];
    for (let i = 0; i < firstDay; i++) cells.push({ date: null, day: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const mStr = String(viewMonth + 1).padStart(2, '0');
      const dStr = String(d).padStart(2, '0');
      cells.push({ date: `${viewYear}-${mStr}-${dStr}`, day: d });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const entriesByDate = useMemo(() => {
    const map = new Map<string, DiaryEntry[]>();
    for (const e of entries) {
      const list = map.get(e.watchedDate) ?? [];
      list.push(e);
      map.set(e.watchedDate, list);
    }
    return map;
  }, [entries]);

  const upcomingByDate = useMemo(() => {
    const map = new Map<string, MovieSummary[]>();
    const seen = new Set<string>();
    for (const item of upcomingReleases) {
      if (!item.release_date || !/^\d{4}-\d{2}-\d{2}$/.test(item.release_date)) continue;
      const t: MediaType = item.media_type === 'tv' ? 'tv' : 'movie';
      const k = `${t}:${item.id}`;
      if (seen.has(k)) continue;
      seen.add(k);
      const list = map.get(item.release_date) ?? [];
      list.push({ ...item, media_type: t });
      map.set(item.release_date, list);
    }
    return map;
  }, [upcomingReleases]);

  const monthUpcoming = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
    const list: MovieSummary[] = [];
    for (const [dateStr, items] of upcomingByDate.entries()) {
      if (dateStr.startsWith(prefix)) list.push(...items);
    }
    return list.sort((a, b) => a.release_date.localeCompare(b.release_date));
  }, [upcomingByDate, viewYear, viewMonth]);

  const countdownList = useMemo(() => {
    const todayStr = todayIso();
    const todayMs = Date.parse(`${todayStr}T00:00:00`);
    const rows: Array<{ item: MovieSummary; mediaType: MediaType; daysLeft: number }> = [];
    for (const [dateStr, items] of upcomingByDate.entries()) {
      const targetMs = Date.parse(`${dateStr}T00:00:00`);
      if (Number.isNaN(targetMs)) continue;
      const daysLeft = Math.round((targetMs - todayMs) / 86_400_000);
      if (daysLeft < 0) continue;
      if (countdownWindow === '30d' && daysLeft > 30) continue;
      for (const item of items) {
        rows.push({
          item,
          mediaType: item.media_type === 'tv' ? 'tv' : 'movie',
          daysLeft,
        });
      }
    }
    return rows.sort((a, b) => a.daysLeft - b.daysLeft).slice(0, 12);
  }, [upcomingByDate, todayIso, countdownWindow]);

  // Monthly activity bar chart data
  const monthlyCounts = useMemo(() => {
    const counts = Array<number>(12).fill(0);
    for (const e of yearEntries) {
      const m = Number(e.watchedDate.slice(5, 7)) - 1;
      if (m >= 0 && m < 12) counts[m] += 1;
    }
    return counts;
  }, [yearEntries]);
  const maxMonthCount = Math.max(1, ...monthlyCounts);

  // Genre breakdown
  const genreBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of yearEntries) {
      for (const g of e.genreNames ?? []) {
        map.set(g, (map.get(g) ?? 0) + 1);
      }
    }
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [yearEntries]);
  const maxGenreCount = Math.max(1, ...(genreBreakdown.map((g) => g[1])));

  // Year-in-review summary stats
  const yearSummary = useMemo(() => {
    const rewatches = yearEntries.filter((e) => e.rewatch).length;
    const totalMinutes = yearEntries.reduce((sum, e) => sum + (e.runtime ?? 0), 0);
    const rated = yearEntries.filter((e) => e.rating !== null);
    const avgRating =
      rated.length > 0
        ? rated.reduce((sum, e) => sum + (e.rating ?? 0), 0) / rated.length
        : null;
    const favorite =
      rated.length > 0
        ? [...rated].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))[0]
        : yearEntries[0] ?? null;
    const busiestIdx = monthlyCounts.reduce(
      (best, val, idx) => (val > monthlyCounts[best] ? idx : best),
      0
    );
    const busiestMonth = monthlyCounts[busiestIdx] > 0 ? MONTH_LABELS[busiestIdx] : '—';

    return {
      total: yearEntries.length,
      rewatches,
      hours: Math.round((totalMinutes / 60) * 10) / 10,
      avgRating,
      topGenre: genreBreakdown[0]?.[0] ?? '—',
      favorite,
      busiestMonth,
    };
  }, [yearEntries, monthlyCounts, genreBreakdown]);

  const milestones = useMemo(() => {
    const totalLogs = entries.length;
    const totalRewatches = entries.filter((e) => e.rewatch).length;

    const rewatchCounts = new Map<string, { title: string; count: number; mediaId: number; media_type: MediaType }>();
    for (const e of entries) {
      if (!e.rewatch) continue;
      const k = `${e.media_type}:${e.mediaId}`;
      const existing = rewatchCounts.get(k);
      if (existing) existing.count += 1;
      else rewatchCounts.set(k, { title: e.title, count: 1, mediaId: e.mediaId, media_type: e.media_type });
    }
    const topRewatched = [...rewatchCounts.values()].sort((a, b) => b.count - a.count).slice(0, 4);

    // Consecutive weeks with at least one log
    const weekSet = new Set<number>();
    for (const e of entries) {
      const t = Date.parse(e.watchedDate);
      if (!Number.isNaN(t)) weekSet.add(Math.floor(t / (7 * 86_400_000)));
    }
    const currentWeek = Math.floor(Date.now() / (7 * 86_400_000));
    let weekStreak = 0;
    let cursor = weekSet.has(currentWeek) ? currentWeek : weekSet.has(currentWeek - 1) ? currentWeek - 1 : -1;
    while (cursor >= 0 && weekSet.has(cursor)) {
      weekStreak += 1;
      cursor -= 1;
    }

    const badges = [
      { label: 'First Log', unlocked: totalLogs >= 1 },
      { label: '10 Logs', unlocked: totalLogs >= 10 },
      { label: '25 Logs', unlocked: totalLogs >= 25 },
      { label: 'First Rewatch', unlocked: totalRewatches >= 1 },
      { label: '5 Rewatches', unlocked: totalRewatches >= 5 },
      { label: '4-Week Streak', unlocked: weekStreak >= 4 },
    ];

    return { totalLogs, totalRewatches, topRewatched, weekStreak, badges };
  }, [entries]);

  const visibleLogs = useMemo(() => {
    if (selectedDay) return entriesByDate.get(selectedDay) ?? [];
    const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
    const inMonth = entries.filter((e) => e.watchedDate.startsWith(monthPrefix));
    return inMonth.length > 0 ? inMonth : entries.slice(0, 12);
  }, [selectedDay, entriesByDate, entries, viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
    setSelectedDay(null);
  };

  const handleCopySummary = async () => {
    const lines = [
      `My ${viewYear} on FM Cinema`,
      `${yearSummary.total} watches (${yearSummary.rewatches} rewatches) · ${yearSummary.hours}h logged`,
      `Top genre: ${yearSummary.topGenre} · Busiest month: ${yearSummary.busiestMonth}`,
      yearSummary.favorite ? `Standout favorite: ${yearSummary.favorite.title}${yearSummary.favorite.rating ? ` (${yearSummary.favorite.rating}/10)` : ''}` : '',
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      setCopiedSummary(false);
    }
  };

  const handleSubmitLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickValue) return;
    const [type, idStr] = pickValue.split(':');
    const found = availableTitles.find(
      (item) => (item.media_type === 'tv' ? 'tv' : 'movie') === type && String(item.id) === idStr
    );
    if (!found) return;
    onAddEntry(found, {
      watchedDate: logDate,
      rating: logRating ? Number(logRating) : null,
      rewatch: logRewatch,
      note: logNote,
      noteIsSpoiler: logSpoiler,
      favoriteQuote: logQuote,
    });
    setPickValue('');
    setLogRating('');
    setLogRewatch(false);
    setLogNote('');
    setLogSpoiler(false);
    setLogQuote('');
    setShowLogForm(false);
  };

  const today = todayIso();

  return (
    <section className="mx-auto min-h-[70vh] w-full max-w-[1360px] px-5 py-12 sm:px-8">
      {/* Header */}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--cinema-border)] pb-6">
        <div>
          <h1 className="font-display flex items-center gap-3 text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
            <CalendarDays className="h-8 w-8 text-[var(--cinema-accent)]" />
            <span>Viewing Diary</span>
          </h1>
          <p className="mt-2 max-w-[60ch] text-sm text-[var(--cinema-muted)]">
            Log watch dates, rewatches, spoiler-safe notes, and favorite quotes with monthly
            activity charts and your {viewYear} review card.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setLogDate(selectedDay ?? todayIso());
            setShowLogForm((prev) => !prev);
          }}
          className="inline-flex h-10 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg bg-[var(--cinema-accent)] px-4 text-sm font-semibold text-[var(--cinema-accent-ink)] hover:bg-[var(--cinema-accent-bright)]"
        >
          <Plus className="h-4 w-4" />
          <span>{showLogForm ? 'Close Logger' : 'Log a Watch'}</span>
        </button>
      </div>

      {/* Inline Quick Log Form */}
      {showLogForm && (
        <form
          onSubmit={handleSubmitLog}
          className="mb-8 space-y-4 rounded-2xl border border-[var(--cinema-accent)]/50 bg-[var(--cinema-surface)] p-5"
        >
          <h2 className="font-display text-lg font-semibold text-[var(--cinema-ink)]">
            Add Diary Entry
          </h2>
          <div className="grid gap-3 sm:grid-cols-4">
            <select
              required
              aria-label="Select title to log"
              value={pickValue}
              onChange={(e) => setPickValue(e.target.value)}
              className="h-10 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-sm text-[var(--cinema-ink)] sm:col-span-2 focus:border-[var(--cinema-accent)] focus:outline-none"
            >
              <option value="">Choose a movie or TV show...</option>
              {availableTitles.map((item) => {
                const t: MediaType = item.media_type === 'tv' ? 'tv' : 'movie';
                return (
                  <option key={`${t}:${item.id}`} value={`${t}:${item.id}`}>
                    {item.title} ({t === 'tv' ? 'TV' : 'Movie'})
                  </option>
                );
              })}
            </select>
            <input
              type="date"
              aria-label="Watch date"
              value={logDate}
              onChange={(e) => setLogDate(e.target.value)}
              className="font-data h-10 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-xs text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
            />
            <select
              aria-label="Rating"
              value={logRating}
              onChange={(e) => setLogRating(e.target.value)}
              className="font-data h-10 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-xs text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
            >
              <option value="">No rating</option>
              {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>{n} / 10</option>
              ))}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <textarea
              rows={2}
              maxLength={600}
              value={logNote}
              onChange={(e) => setLogNote(e.target.value)}
              placeholder="Write your thoughts or takeaway..."
              className="rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-3 text-sm text-[var(--cinema-ink)] placeholder:text-[var(--cinema-faint)] focus:border-[var(--cinema-accent)] focus:outline-none"
            />
            <textarea
              rows={2}
              maxLength={280}
              value={logQuote}
              onChange={(e) => setLogQuote(e.target.value)}
              placeholder="Favorite quote from this watch (optional)..."
              className="rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-3 text-sm text-[var(--cinema-ink)] placeholder:text-[var(--cinema-faint)] focus:border-[var(--cinema-accent)] focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--cinema-muted)]">
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={logRewatch}
                  onChange={(e) => setLogRewatch(e.target.checked)}
                  className="accent-[var(--cinema-accent)]"
                />
                <span>Rewatch</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={logSpoiler}
                  onChange={(e) => setLogSpoiler(e.target.checked)}
                  className="accent-[var(--cinema-accent)]"
                />
                <span>Contains spoilers</span>
              </label>
            </div>
            <button
              type="submit"
              className="h-9 cursor-pointer rounded-lg bg-[var(--cinema-accent)] px-5 text-xs font-semibold text-[var(--cinema-accent-ink)]"
            >
              Save Entry
            </button>
          </div>
        </form>
      )}

      {/* Year-in-Review Summary Card */}
      <div className="print-report-surface mb-8 overflow-hidden rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="print-report-accent text-xs font-semibold uppercase tracking-[0.1em] text-[var(--cinema-accent)]">
              {viewYear} Year in Review
            </p>
            <h2 className="font-display mt-1 text-2xl font-bold text-[var(--cinema-ink)]">
              {yearSummary.total === 0
                ? 'Your screening log is ready'
                : `${yearSummary.total} ${yearSummary.total === 1 ? 'watch' : 'watches'} logged this year`}
            </h2>
          </div>

          <div className="print-hide flex flex-wrap items-center gap-2">
            {onPlayWrapped && (
              <button
                type="button"
                onClick={() => onPlayWrapped(viewYear)}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--cinema-accent)] px-3.5 text-xs font-semibold text-[var(--cinema-accent-ink)] hover:bg-[var(--cinema-accent-bright)]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Play Wrapped</span>
              </button>
            )}
            {yearSummary.total > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3.5 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
                >
                  {copiedSummary ? <Check className="h-3.5 w-3.5 text-[var(--cinema-accent)]" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedSummary ? 'Copied Summary' : 'Copy Card'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3.5 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print / PDF</span>
                </button>
              </>
            )}
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-5 border-t border-[var(--cinema-border)] pt-5 sm:grid-cols-5">
          <div>
            <dt className="text-xs text-[var(--cinema-faint)]">Hours Logged</dt>
            <dd className="font-data mt-1 text-xl font-semibold text-[var(--cinema-ink)]">
              {yearSummary.hours > 0 ? `${yearSummary.hours}h` : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--cinema-faint)]">Rewatches</dt>
            <dd className="font-data mt-1 text-xl font-semibold text-[var(--cinema-ink)]">
              {yearSummary.rewatches}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--cinema-faint)]">Avg. Rating</dt>
            <dd className="font-data mt-1 text-xl font-semibold text-[var(--cinema-accent)]">
              {yearSummary.avgRating !== null ? `${yearSummary.avgRating.toFixed(1)}/10` : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--cinema-faint)]">Top Genre</dt>
            <dd className="mt-1 truncate text-base font-semibold text-[var(--cinema-ink)]">
              {yearSummary.topGenre}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--cinema-faint)]">Busiest Month</dt>
            <dd className="mt-1 text-base font-semibold text-[var(--cinema-ink)]">
              {yearSummary.busiestMonth}
            </dd>
          </div>
        </dl>

        {/* Rewatch Counter & Milestone Streaks */}
        <div className="mt-5 border-t border-[var(--cinema-border)] pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-data inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-[var(--cinema-accent)]">
              <RotateCw className="h-3.5 w-3.5" />
              <span>Rewatch Tracker &amp; Streaks</span>
            </p>
            <p className="font-data text-xs text-[var(--cinema-muted)]">
              {milestones.totalRewatches} total rewatches · {milestones.weekStreak}-week logging streak
            </p>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {milestones.badges.map((b) => (
              <span
                key={b.label}
                className={`font-data rounded-md border px-2.5 py-1 text-[11px] font-semibold ${
                  b.unlocked
                    ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                    : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] text-[var(--cinema-faint)] opacity-60'
                }`}
              >
                {b.unlocked ? '★ ' : ''}{b.label}
              </span>
            ))}
          </div>

          {milestones.topRewatched.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {milestones.topRewatched.map((r) => (
                <button
                  key={`${r.media_type}:${r.mediaId}`}
                  type="button"
                  onClick={() => onOpenDetails(r.mediaId, r.media_type)}
                  className="cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 py-1.5 text-xs text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
                >
                  <span className="font-semibold">{r.title}</span>{' '}
                  <span className="font-data text-[var(--cinema-accent)]">×{r.count}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Calendar + Charts Grid */}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        {/* Monthly Calendar */}
        <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[var(--cinema-ink)]">
              {MONTH_LABELS[viewMonth]} {viewYear}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => shiftMonth(-1)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => shiftMonth(1)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-[var(--cinema-faint)]">
            {WEEKDAYS.map((wd) => (
              <div key={wd} className="py-1">{wd}</div>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1.5">
            {calendarDays.map((cell, idx) => {
              if (!cell.date || !cell.day) {
                return <div key={`blank-${idx}`} className="aspect-square" />;
              }
              const dayLogs = entriesByDate.get(cell.date) ?? [];
              const dayUpcoming = upcomingByDate.get(cell.date) ?? [];
              const hasLogs = dayLogs.length > 0;
              const hasUpcoming = dayUpcoming.length > 0;
              const isSelected = selectedDay === cell.date;
              const isToday = cell.date === today;
              return (
                <button
                  key={cell.date}
                  type="button"
                  onClick={() => setSelectedDay(isSelected ? null : cell.date)}
                  title={
                    hasUpcoming
                      ? `Upcoming: ${dayUpcoming.map((u) => u.title).join(', ')}`
                      : undefined
                  }
                  className={`relative flex aspect-square cursor-pointer flex-col items-center justify-center rounded-lg border text-xs transition-colors ${
                    isSelected
                      ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent)] font-bold text-[var(--cinema-accent-ink)]'
                      : hasLogs
                      ? 'border-[var(--cinema-accent)]/60 bg-[var(--cinema-accent-soft)] font-semibold text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]'
                      : hasUpcoming
                      ? 'border-sky-400/50 bg-sky-500/10 font-medium text-[var(--cinema-ink)] hover:border-sky-400'
                      : isToday
                      ? 'border-[var(--cinema-ink)]/30 bg-[var(--cinema-bg)] text-[var(--cinema-ink)]'
                      : 'border-[var(--cinema-border)]/60 bg-[var(--cinema-bg)]/60 text-[var(--cinema-muted)] hover:border-[var(--cinema-border)]'
                  }`}
                >
                  <span className="font-data">{cell.day}</span>
                  {(hasLogs || hasUpcoming) && (
                    <span className="mt-0.5 flex items-center gap-1 leading-none">
                      {hasLogs && (
                        <span
                          className={`text-[9px] ${
                            isSelected ? 'text-[var(--cinema-accent-ink)]' : 'text-[var(--cinema-accent)]'
                          }`}
                        >
                          {dayLogs.length > 1 ? `×${dayLogs.length}` : '●'}
                        </span>
                      )}
                      {hasUpcoming && (
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isSelected ? 'bg-[var(--cinema-accent-ink)]' : 'bg-sky-400'
                          }`}
                        />
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--cinema-faint)]">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[var(--cinema-accent)]" /> Logged Watch
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-sky-400" /> Upcoming Release
              </span>
            </div>
            {selectedDay && (
              <button
                type="button"
                onClick={() => setSelectedDay(null)}
                className="cursor-pointer font-medium text-[var(--cinema-accent)] hover:underline"
              >
                {formatReleaseDate(selectedDay)} — Clear
              </button>
            )}
          </div>

          {monthUpcoming.length > 0 && (
            <div className="print-hide mt-5 border-t border-[var(--cinema-border)] pt-4">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-sky-400">
                Releases in {MONTH_LABELS[viewMonth]} {viewYear}
              </p>
              <ul className="mt-2.5 space-y-2">
                {monthUpcoming.map((item) => {
                  const t: MediaType = item.media_type === 'tv' ? 'tv' : 'movie';
                  return (
                    <li key={`up-${t}-${item.id}`}>
                      <button
                        type="button"
                        onClick={() => onOpenDetails(item.id, t)}
                        className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 py-2 text-left text-xs hover:border-sky-400"
                      >
                        <span className="truncate font-semibold text-[var(--cinema-ink)]">
                          {item.title}
                        </span>
                        <span className="font-data shrink-0 text-[var(--cinema-muted)]">
                          {formatReleaseDate(item.release_date)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        {/* Charts Column */}
        <div className="space-y-6">
          {/* Monthly Activity Bar Chart */}
          <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5">
            <h2 className="font-display text-lg font-semibold text-[var(--cinema-ink)]">
              Monthly Activity ({viewYear})
            </h2>
            <div className="mt-5 flex h-36 items-end gap-2">
              {monthlyCounts.map((count, idx) => {
                const heightPct = count > 0 ? Math.max((count / maxMonthCount) * 100, 10) : 4;
                const activeMonth = idx === viewMonth;
                return (
                  <div key={MONTH_LABELS[idx]} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className="font-data text-[10px] text-[var(--cinema-faint)]">
                      {count > 0 ? count : ''}
                    </span>
                    <div className="flex h-24 w-full items-end">
                      <div
                        title={`${MONTH_LABELS[idx]}: ${count}`}
                        className={`w-full rounded-t-sm transition-all duration-300 ${
                          count === 0
                            ? 'bg-[var(--cinema-surface-subtle)]'
                            : activeMonth
                            ? 'bg-[var(--cinema-accent)]'
                            : 'bg-[var(--cinema-accent)]/55'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="font-data text-[10px] text-[var(--cinema-muted)]">
                      {MONTH_LABELS[idx][0]}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Genre Breakdown */}
          <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5">
            <h2 className="font-display text-lg font-semibold text-[var(--cinema-ink)]">
              Top Genres ({viewYear})
            </h2>
            {genreBreakdown.length === 0 ? (
              <p className="mt-4 text-xs text-[var(--cinema-muted)]">
                Log titles from the detail modal or above to see your genre breakdown.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {genreBreakdown.map(([genreName, count]) => (
                  <div key={genreName} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[var(--cinema-ink)]">{genreName}</span>
                      <span className="font-data text-[var(--cinema-muted)]">{count}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[var(--cinema-surface-subtle)]">
                      <div
                        className="h-full rounded-full bg-[var(--cinema-accent)] transition-all duration-300"
                        style={{ width: `${Math.max((count / maxGenreCount) * 100, 8)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Upcoming Releases Countdown Calendar */}
      {upcomingByDate.size > 0 && (
        <div className="print-hide mt-8 rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--cinema-border)] pb-4">
            <div>
              <p className="font-data text-[10px] font-bold uppercase tracking-[0.14em] text-sky-400">
                Release Radar
              </p>
              <h2 className="font-display text-lg font-bold text-[var(--cinema-ink)]">
                Upcoming Releases Countdown Calendar
              </h2>
            </div>
            <div className="flex items-center gap-1 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-1">
              <button
                type="button"
                onClick={() => setCountdownWindow('all')}
                className={`h-7 cursor-pointer rounded-md px-2.5 text-[11px] font-semibold ${
                  countdownWindow === 'all'
                    ? 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                    : 'text-[var(--cinema-muted)]'
                }`}
              >
                All Upcoming
              </button>
              <button
                type="button"
                onClick={() => setCountdownWindow('30d')}
                className={`h-7 cursor-pointer rounded-md px-2.5 text-[11px] font-semibold ${
                  countdownWindow === '30d'
                    ? 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                    : 'text-[var(--cinema-muted)]'
                }`}
              >
                Next 30 Days
              </button>
            </div>
          </div>

          {countdownList.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--cinema-muted)]">
              No upcoming releases within the next 30 days. Switch to &ldquo;All Upcoming&rdquo; to see later premieres.
            </p>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {countdownList.map(({ item, mediaType, daysLeft }) => (
                <button
                  key={`cd-${mediaType}:${item.id}`}
                  type="button"
                  onClick={() => onOpenDetails(item.id, mediaType)}
                  className="group flex cursor-pointer items-center gap-3 rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-3 text-left transition-colors hover:border-sky-400"
                >
                  <div className="h-16 w-11 shrink-0 overflow-hidden rounded-md border border-[var(--cinema-border)] bg-[var(--cinema-surface)]">
                    <SafeImage
                      src={tmdbImageUrl(item.poster_path, 'w185')}
                      alt={item.title}
                      label={item.title}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-data rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                          daysLeft === 0
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : daysLeft <= 7
                            ? 'bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                            : 'bg-sky-500/15 text-sky-400'
                        }`}
                      >
                        {daysLeft === 0 ? 'TODAY' : daysLeft === 1 ? 'TOMORROW' : `D-${daysLeft}`}
                      </span>
                      <span className="font-data text-[10px] text-[var(--cinema-faint)]">
                        {formatReleaseDate(item.release_date)}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-sm font-semibold text-[var(--cinema-ink)] group-hover:text-sky-400">
                      {item.title}
                    </p>
                    <p className="font-data text-[11px] text-[var(--cinema-muted)]">
                      {mediaType === 'tv' ? 'TV Series' : 'Movie'}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Log Feed */}
      <div className="mt-10">
        <h2 className="font-display text-xl font-semibold text-[var(--cinema-ink)]">
          {selectedDay ? `Logs on ${formatReleaseDate(selectedDay)}` : 'Recent Diary Entries'}
        </h2>
        {visibleLogs.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-6 py-14 text-center">
            <p className="text-sm text-[var(--cinema-muted)]">
              {selectedDay
                ? 'No watches logged on this date.'
                : 'Your diary is empty. Click "Log a Watch" above or log directly inside any movie or TV show modal.'}
            </p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-[var(--cinema-border)] overflow-hidden rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)]">
            {visibleLogs.map((entry) => {
              const revealed = Boolean(revealedSpoilers[entry.id]);
              return (
                <article key={entry.id} className="flex gap-4 p-4 sm:items-start">
                  <button
                    type="button"
                    onClick={() => onOpenDetails(entry.mediaId, entry.media_type)}
                    className="h-20 w-14 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface-subtle)]"
                  >
                    <SafeImage
                      src={tmdbImageUrl(entry.poster_path, 'w185')}
                      alt={entry.title}
                      label=""
                      className="h-full w-full object-cover"
                    />
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenDetails(entry.mediaId, entry.media_type)}
                        className="font-display cursor-pointer text-base font-semibold text-[var(--cinema-ink)] hover:text-[var(--cinema-accent)]"
                      >
                        {entry.title}
                      </button>
                      <span className="font-data text-xs text-[var(--cinema-faint)]">
                        {formatReleaseDate(entry.watchedDate)}
                      </span>
                    </div>

                    <p className="font-data mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--cinema-muted)]">
                      <span>{entry.media_type === 'tv' ? 'TV Series' : 'Movie'}</span>
                      {entry.rating !== null && (
                        <span className="text-[var(--cinema-accent)]">· {entry.rating}/10</span>
                      )}
                      {entry.rewatch && (
                        <span className="inline-flex items-center gap-1 text-[var(--cinema-ink)]">
                          · <RotateCw className="h-3 w-3" /> Rewatch
                        </span>
                      )}
                    </p>

                    {entry.note && (
                      entry.noteIsSpoiler && !revealed ? (
                        <button
                          type="button"
                          onClick={() => setRevealedSpoilers((prev) => ({ ...prev, [entry.id]: true }))}
                          className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-2.5 py-1 text-xs font-medium text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Spoiler note hidden — Click to reveal</span>
                        </button>
                      ) : (
                        <div className="mt-2 flex items-start gap-2">
                          <p className="text-sm leading-relaxed text-[var(--cinema-muted)]">
                            {entry.note}
                          </p>
                          {entry.noteIsSpoiler && (
                            <button
                              type="button"
                              aria-label="Hide spoiler note"
                              onClick={() => setRevealedSpoilers((prev) => ({ ...prev, [entry.id]: false }))}
                              className="shrink-0 cursor-pointer text-[var(--cinema-faint)] hover:text-[var(--cinema-ink)]"
                            >
                              <EyeOff className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      )
                    )}

                    {entry.favoriteQuote && (
                      <blockquote className="mt-2 flex items-start gap-2 border-l-2 border-[var(--cinema-accent)] pl-3 text-xs italic text-[var(--cinema-ink)]/85">
                        <Quote className="mt-0.5 h-3 w-3 shrink-0 text-[var(--cinema-accent)]" />
                        <span>“{entry.favoriteQuote}”</span>
                      </blockquote>
                    )}
                  </div>

                  <button
                    type="button"
                    aria-label={`Delete diary log for ${entry.title}`}
                    onClick={() => onRemoveEntry(entry.id)}
                    className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--cinema-faint)] hover:bg-red-500/10 hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
