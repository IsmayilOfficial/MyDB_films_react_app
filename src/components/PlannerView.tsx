import { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dices,
  Download,
  Film,
  Play,
  Plus,
  Ticket,
  Trash2,
} from 'lucide-react';
import type { PlannedWatchItem } from '../hooks/useWatchPlanner';
import { downloadIcs } from '../lib/icsExport';
import { formatYear, tmdbImageUrl } from '../lib/format';
import type { MediaType, MovieSummary } from '../types/movie';
import { SafeImage } from './SafeImage';
import { TicketModal } from './TicketModal';

interface PlannerViewProps {
  items: PlannedWatchItem[];
  watchlistItems: MovieSummary[];
  catalog: MovieSummary[];
  onScheduleItem: (
    movie: MovieSummary & { runtime?: number },
    date: string,
    options?: { startHour?: number; runtime?: number }
  ) => void;
  onRemoveItem: (id: string) => void;
  onMoveItem: (id: string, nextDate: string) => void;
  onClearWeek: (dates: string[]) => void;
  onOpenDetails: (id: number, mediaType: MediaType) => void;
  onPlayTrailers?: (movies: MovieSummary[]) => void;
  onNotify?: (msg: string) => void;
  accentHex?: string;
}

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MOOD_PRESETS = ['Any Mood', 'Action & Sci-Fi', 'Cozy / Comedy', 'Drama & Classics', 'Thriller / Mystery'];

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getMonday(offsetWeeks: number): Date {
  const now = new Date();
  const day = now.getDay();
  const diff = (day === 0 ? -6 : 1 - day) + offsetWeeks * 7;
  const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff);
  return mon;
}

function formatHour(hour: number): string {
  const period = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:00 ${period}`;
}

function formatRuntimeShort(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function PlannerView({
  items,
  watchlistItems,
  catalog,
  onScheduleItem,
  onRemoveItem,
  onMoveItem,
  onClearWeek,
  onOpenDetails,
  onPlayTrailers,
  onNotify,
  accentHex,
}: PlannerViewProps) {
  const [weekOffset, setWeekOffset] = useState(0);
  const [addingDate, setAddingDate] = useState<string | null>(null);
  const [pickerHour, setPickerHour] = useState(20);
  const [pickerSearch, setPickerSearch] = useState('');
  const [ticketEvent, setTicketEvent] = useState<PlannedWatchItem | null>(null);

  // Double-feature generator / mood roulette
  const [mood, setMood] = useState('Any Mood');
  const [doubleFeature, setDoubleFeature] = useState<[MovieSummary, MovieSummary] | null>(null);

  const weekDates = useMemo(() => {
    const mon = getMonday(weekOffset);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i);
      return {
        iso: toIsoDate(d),
        label: DAY_LABELS[i],
        dayNum: d.getDate(),
        monthShort: d.toLocaleDateString(undefined, { month: 'short' }),
      };
    });
  }, [weekOffset]);

  const weekIsoList = useMemo(() => weekDates.map((d) => d.iso), [weekDates]);
  const todayIso = toIsoDate(new Date());

  const weekEvents = useMemo(
    () => items.filter((ev) => weekIsoList.includes(ev.date)),
    [items, weekIsoList]
  );

  const weekMinutes = useMemo(
    () => weekEvents.reduce((sum, ev) => sum + (ev.runtime || 115), 0),
    [weekEvents]
  );

  const candidatePool = useMemo(() => {
    const map = new Map<string, MovieSummary>();
    for (const m of [...watchlistItems, ...catalog]) {
      const t: MediaType = m.media_type === 'tv' ? 'tv' : 'movie';
      map.set(`${t}:${m.id}`, { ...m, media_type: t });
    }
    const all = [...map.values()];
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return all;
    return all.filter((m) => m.title.toLowerCase().includes(q));
  }, [catalog, pickerSearch, watchlistItems]);

  const rollDoubleFeature = () => {
    const poolBase = watchlistItems.length >= 2 ? watchlistItems : catalog;
    let filtered = poolBase;
    if (mood !== 'Any Mood') {
      const lower = mood.toLowerCase();
      const matched = poolBase.filter((m) => {
        const text = `${m.title} ${m.overview ?? ''}`.toLowerCase();
        if (lower.includes('action')) return /action|space|battle|war|hero|spider|dune|avengers|demon/.test(text);
        if (lower.includes('cozy')) return /home|family|holiday|comedy|friend|love/.test(text);
        if (lower.includes('drama')) return /prison|hope|king|drama|life|story|classic/.test(text);
        if (lower.includes('thriller')) return /mystery|secret|dark|killer|ghost|knight|crime/.test(text);
        return true;
      });
      if (matched.length >= 2) filtered = matched;
    }
    if (filtered.length < 2) return;
    const shuffled = [...filtered].sort(() => Math.random() - 0.5);
    setDoubleFeature([shuffled[0], shuffled[1]]);
  };

  const handleScheduleDoubleFeature = () => {
    if (!doubleFeature) return;
    onScheduleItem(doubleFeature[0], todayIso, { startHour: 19 });
    onScheduleItem(doubleFeature[1], todayIso, { startHour: 21 });
    onNotify?.('Double feature scheduled for tonight!');
  };

  const handleExportWeekIcs = () => {
    if (weekEvents.length === 0) {
      onNotify?.('No events scheduled this week to export.');
      return;
    }
    const ok = downloadIcs(weekEvents, `fm-cinema-week-${weekDates[0].iso}.ics`);
    onNotify?.(ok ? `Exported ${weekEvents.length} events to .ics calendar file.` : 'Export failed.');
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--cinema-border)] pb-6">
        <div>
          <p className="font-data text-xs uppercase tracking-[0.2em] text-[var(--cinema-accent)]">
            Schedule &amp; Roulette
          </p>
          <h1 className="font-display mt-2 text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
            Weekly Watch Planner
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-[var(--cinema-muted)]">
            Plan movie nights across your week, download Apple/Google Calendar `.ics` invites, or spin up a mood-matched double feature.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportWeekIcs}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-[var(--cinema-accent)] px-4 text-xs font-semibold text-[var(--cinema-accent-ink)]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export Week .ICS</span>
          </button>
          {weekEvents.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onClearWeek(weekIsoList);
                onNotify?.('Cleared scheduled titles for this week.');
              }}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3.5 text-xs font-medium text-[var(--cinema-muted)] hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear Week</span>
            </button>
          )}
        </div>
      </div>

      {/* Double-Feature Generator & Mood Roulette */}
      <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]">
              <Film className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[var(--cinema-ink)]">
                Double-Feature Roulette
              </h2>
              <p className="text-xs text-[var(--cinema-muted)]">
                Pair two titles from {watchlistItems.length >= 2 ? 'your Watchlist' : 'the catalog'} for an instant movie night.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={mood}
              onChange={(e) => setMood(e.target.value)}
              aria-label="Double feature mood"
              className="h-9 cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-xs text-[var(--cinema-ink)]"
            >
              {MOOD_PRESETS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={rollDoubleFeature}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--cinema-accent)] px-4 text-xs font-semibold text-[var(--cinema-accent-ink)]"
            >
              <Dices className="h-3.5 w-3.5" />
              <span>{doubleFeature ? 'Re-roll Pair' : 'Generate Pair'}</span>
            </button>
          </div>
        </div>

        {doubleFeature && (
          <div className="mt-5 grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-center">
            {doubleFeature.map((film, idx) => (
              <button
                key={`${film.id}-${idx}`}
                type="button"
                onClick={() => onOpenDetails(film.id, film.media_type === 'tv' ? 'tv' : 'movie')}
                className="flex cursor-pointer items-center gap-3.5 rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-3 text-left hover:border-[var(--cinema-accent)]"
              >
                <div className="h-16 w-11 shrink-0 overflow-hidden rounded-md bg-[var(--cinema-surface-subtle)]">
                  <SafeImage
                    src={tmdbImageUrl(film.poster_path, 'w185')}
                    alt={film.title}
                    label=""
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <p className="font-data text-[10px] uppercase tracking-wider text-[var(--cinema-accent)]">
                    Feature #{idx + 1}
                  </p>
                  <p className="truncate text-sm font-semibold text-[var(--cinema-ink)]">{film.title}</p>
                  <p className="font-data text-[11px] text-[var(--cinema-muted)]">
                    {formatYear(film.release_date) || '—'} · ★ {film.vote_average.toFixed(1)}
                  </p>
                </div>
              </button>
            ))}

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={handleScheduleDoubleFeature}
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] px-4 text-xs font-semibold text-[var(--cinema-accent)] whitespace-nowrap"
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>Schedule Tonight</span>
              </button>
              {onPlayTrailers && (
                <button
                  type="button"
                  onClick={() => onPlayTrailers(doubleFeature)}
                  className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-4 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)] whitespace-nowrap"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Play Trailers</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Week switcher + runtime summary */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setWeekOffset((w) => w - 1)}
            aria-label="Previous week"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <p className="font-data min-w-[170px] text-center text-xs font-semibold text-[var(--cinema-ink)]">
            {weekDates[0].monthShort} {weekDates[0].dayNum} – {weekDates[6].monthShort} {weekDates[6].dayNum}
          </p>
          <button
            type="button"
            onClick={() => setWeekOffset((w) => w + 1)}
            aria-label="Next week"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          {weekOffset !== 0 && (
            <button
              type="button"
              onClick={() => setWeekOffset(0)}
              className="ml-1 cursor-pointer text-xs font-medium text-[var(--cinema-accent)] hover:underline"
            >
              This Week
            </button>
          )}
        </div>

        <p className="font-data inline-flex items-center gap-2 text-xs text-[var(--cinema-muted)]">
          <Clock className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
          <span>
            {weekEvents.length} planned · {formatRuntimeShort(weekMinutes)} total runtime
          </span>
        </p>
      </div>

      {/* 7-day grid */}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-7">
        {weekDates.map((day, idx) => {
          const dayItems = items.filter((ev) => ev.date === day.iso);
          const dayRuntime = dayItems.reduce((sum, ev) => sum + (ev.runtime || 115), 0);
          const isToday = day.iso === todayIso;
          return (
            <div
              key={day.iso}
              className={`flex min-h-[220px] flex-col rounded-2xl border p-3 ${
                isToday
                  ? 'border-[var(--cinema-accent)]/60 bg-[var(--cinema-accent-soft)]/30'
                  : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)]'
              }`}
            >
              <div className="flex items-start justify-between border-b border-[var(--cinema-border)] pb-2">
                <div>
                  <p className={`font-data text-[10px] uppercase tracking-wider ${isToday ? 'text-[var(--cinema-accent)]' : 'text-[var(--cinema-faint)]'}`}>
                    {day.label}
                  </p>
                  <p className="font-display text-lg font-bold text-[var(--cinema-ink)]">
                    {day.dayNum}
                  </p>
                </div>
                {dayRuntime > 0 && (
                  <span className="font-data rounded bg-[var(--cinema-bg)] px-1.5 py-0.5 text-[10px] text-[var(--cinema-muted)]">
                    {formatRuntimeShort(dayRuntime)}
                  </span>
                )}
              </div>

              <div className="mt-2.5 flex-1 space-y-2">
                {dayItems.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-2"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenDetails(ev.mediaId, ev.media_type)}
                      className="block w-full cursor-pointer text-left text-xs font-semibold text-[var(--cinema-ink)] hover:text-[var(--cinema-accent)] line-clamp-2"
                    >
                      {ev.title}
                    </button>
                    <p className="font-data mt-1 text-[10px] text-[var(--cinema-faint)]">
                      {formatHour(ev.startHour)} · {ev.runtime}m
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-1">
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => downloadIcs([ev], `${ev.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.ics`)}
                          title="Download .ics event"
                          className="cursor-pointer rounded p-1 text-[var(--cinema-muted)] hover:bg-[var(--cinema-surface)] hover:text-[var(--cinema-accent)]"
                        >
                          <Download className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setTicketEvent(ev)}
                          title="Create Movie Night ticket PNG"
                          className="cursor-pointer rounded p-1 text-[var(--cinema-muted)] hover:bg-[var(--cinema-surface)] hover:text-[var(--cinema-accent)]"
                        >
                          <Ticket className="h-3 w-3" />
                        </button>
                      </div>
                      <div className="flex items-center gap-0.5">
                        {idx > 0 && (
                          <button
                            type="button"
                            onClick={() => onMoveItem(ev.id, weekDates[idx - 1].iso)}
                            title="Move to previous day"
                            className="cursor-pointer rounded p-1 text-[var(--cinema-muted)] hover:bg-[var(--cinema-surface)]"
                          >
                            <ChevronLeft className="h-3 w-3" />
                          </button>
                        )}
                        {idx < 6 && (
                          <button
                            type="button"
                            onClick={() => onMoveItem(ev.id, weekDates[idx + 1].iso)}
                            title="Move to next day"
                            className="cursor-pointer rounded p-1 text-[var(--cinema-muted)] hover:bg-[var(--cinema-surface)]"
                          >
                            <ChevronRight className="h-3 w-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onRemoveItem(ev.id)}
                          title="Remove"
                          className="cursor-pointer rounded p-1 text-[var(--cinema-muted)] hover:bg-[var(--cinema-surface)] hover:text-red-400"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setAddingDate(day.iso);
                  setPickerSearch('');
                }}
                className="mt-2 inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1 rounded-lg border border-dashed border-[var(--cinema-border)] text-[11px] font-medium text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-accent)]"
              >
                <Plus className="h-3 w-3" />
                <span>Add</span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Add-title picker modal */}
      {addingDate && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setAddingDate(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-lg font-bold text-[var(--cinema-ink)]">
              Schedule for {addingDate}
            </h3>
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder="Search watchlist or catalog..."
                className="h-10 flex-1 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-sm text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
              />
              <select
                value={pickerHour}
                onChange={(e) => setPickerHour(Number(e.target.value))}
                className="font-data h-10 cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-2.5 text-xs text-[var(--cinema-ink)]"
              >
                {[12, 14, 16, 18, 19, 20, 21, 22].map((h) => (
                  <option key={h} value={h}>
                    {formatHour(h)}
                  </option>
                ))}
              </select>
            </div>
            <ul className="mt-4 max-h-72 space-y-1.5 overflow-y-auto pr-1">
              {candidatePool.slice(0, 24).map((m) => (
                <li key={`${m.media_type}:${m.id}`}>
                  <button
                    type="button"
                    onClick={() => {
                      onScheduleItem(m, addingDate, { startHour: pickerHour });
                      onNotify?.(`Scheduled "${m.title}" for ${addingDate}.`);
                      setAddingDate(null);
                    }}
                    className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-transparent p-2 text-left hover:border-[var(--cinema-accent)] hover:bg-[var(--cinema-bg)]"
                  >
                    <div className="h-12 w-8 shrink-0 overflow-hidden rounded bg-[var(--cinema-surface-subtle)]">
                      <SafeImage
                        src={tmdbImageUrl(m.poster_path, 'w185')}
                        alt={m.title}
                        label=""
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-[var(--cinema-ink)]">{m.title}</p>
                      <p className="font-data text-[11px] text-[var(--cinema-muted)]">
                        {m.media_type === 'tv' ? 'TV' : 'Movie'} · {formatYear(m.release_date) || '—'}
                      </p>
                    </div>
                    <Plus className="h-4 w-4 text-[var(--cinema-accent)]" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {ticketEvent && (
        <TicketModal
          title={ticketEvent.title}
          mediaType={ticketEvent.media_type}
          releaseDate={ticketEvent.date}
          posterPath={ticketEvent.poster_path}
          initialDate={new Date(`${ticketEvent.date}T12:00:00`).toLocaleDateString(undefined, {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
          })}
          initialTime={formatHour(ticketEvent.startHour)}
          accentHex={accentHex}
          onClose={() => setTicketEvent(null)}
          onExported={onNotify}
        />
      )}
    </div>
  );
}
