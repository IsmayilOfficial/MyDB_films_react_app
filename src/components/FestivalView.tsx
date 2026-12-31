import { useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  Clock,
  Download,
  FileText,
  Film,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { MediaType, MovieSummary, TrackerCatalogItem, WatchlistEntry } from '../types/movie';
import {
  FESTIVAL_SCREENS,
  FESTIVAL_SECTIONS,
  type FestivalSlot,
  type FilmFestival,
} from '../hooks/useFestival';
import { exportFestivalLineupPng } from '../lib/festivalExport';
import { formatYear, tmdbImageUrl } from '../lib/format';
import { formatTotalDuration } from '../lib/recommendations';
import { SafeImage } from './SafeImage';
import { DiscussionSheetModal } from './DiscussionSheetModal';

interface FestivalViewProps {
  festivals: FilmFestival[];
  activeFestival: FilmFestival;
  catalog: TrackerCatalogItem[];
  watchlistItems: WatchlistEntry[];
  accentHex: string;
  onSelectFestival: (id: string) => void;
  onCreateFestival: (name: string, theme?: string, days?: number) => void;
  onDeleteFestival: (id: string) => void;
  onUpdateMeta: (
    patch: Partial<Pick<FilmFestival, 'name' | 'edition' | 'venue' | 'theme' | 'startDate' | 'days'>>
  ) => void;
  onAddSlot: (
    movie: MovieSummary & { runtime?: number; genres?: string[] },
    options?: Partial<Pick<FestivalSlot, 'day' | 'time' | 'screen' | 'section' | 'note'>>
  ) => void;
  onUpdateSlot: (
    slotId: string,
    patch: Partial<Pick<FestivalSlot, 'day' | 'time' | 'screen' | 'section' | 'note'>>
  ) => void;
  onRemoveSlot: (slotId: string) => void;
  onOpenDetails: (id: number, type: MediaType) => void;
  onNotify?: (msg: string) => void;
}

export function FestivalView({
  festivals,
  activeFestival,
  catalog,
  watchlistItems,
  accentHex,
  onSelectFestival,
  onCreateFestival,
  onDeleteFestival,
  onUpdateMeta,
  onAddSlot,
  onUpdateSlot,
  onRemoveSlot,
  onOpenDetails,
  onNotify,
}: FestivalViewProps) {
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerSource, setPickerSource] = useState<'watchlist' | 'catalog'>('catalog');
  const [newFestName, setNewFestName] = useState('');
  const [creatingFest, setCreatingFest] = useState(false);
  const [showDiscussion, setShowDiscussion] = useState(false);
  const [newSlotTime, setNewSlotTime] = useState('19:30');
  const [newSlotScreen, setNewSlotScreen] = useState<string>(FESTIVAL_SCREENS[0]);
  const [newSlotSection, setNewSlotSection] = useState<string>('Main Competition');

  const safeSelectedDay = Math.min(selectedDay, activeFestival.days);

  const daySlots = useMemo(
    () =>
      activeFestival.slots
        .filter((s) => s.day === safeSelectedDay)
        .sort((a, b) => a.time.localeCompare(b.time)),
    [activeFestival.slots, safeSelectedDay]
  );

  const totalMinutes = useMemo(
    () => activeFestival.slots.reduce((sum, s) => sum + s.runtime, 0),
    [activeFestival.slots]
  );

  const dayMinutes = useMemo(
    () => daySlots.reduce((sum, s) => sum + s.runtime, 0),
    [daySlots]
  );

  const pool = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    const base: Array<MovieSummary & { runtime?: number; genres?: string[] }> =
      pickerSource === 'watchlist'
        ? watchlistItems.map((w) => ({
            ...w,
            runtime: w.runtime,
            genres: w.genreNames,
          }))
        : catalog;
    return base
      .filter((item) => {
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          (item.genres ?? []).some((g) => g.toLowerCase().includes(q))
        );
      })
      .slice(0, 12);
  }, [pickerSource, pickerQuery, watchlistItems, catalog]);

  const scheduledKeys = useMemo(
    () => new Set(activeFestival.slots.map((s) => `${s.media_type}:${s.mediaId}`)),
    [activeFestival.slots]
  );

  const handleAutoCurate = () => {
    const top = [...catalog]
      .filter((c) => !scheduledKeys.has(`${c.media_type}:${c.id}`))
      .sort((a, b) => b.vote_average - a.vote_average)
      .slice(0, Math.max(3, activeFestival.days * 2));
    if (top.length === 0) {
      onNotify?.('All catalog titles are already on this festival slate.');
      return;
    }
    const times = ['17:00', '19:30', '22:00'];
    top.forEach((m, idx) => {
      const day = (idx % activeFestival.days) + 1;
      const timeIdx = Math.floor(idx / activeFestival.days) % times.length;
      const section =
        idx === 0
          ? 'Opening Night'
          : idx === top.length - 1
            ? 'Closing Gala'
            : FESTIVAL_SECTIONS[(idx % (FESTIVAL_SECTIONS.length - 2)) + 1];
      onAddSlot(m, {
        day,
        time: times[timeIdx],
        screen: FESTIVAL_SCREENS[idx % FESTIVAL_SCREENS.length],
        section,
      });
    });
    onNotify?.(`Auto-curated ${top.length} screenings across ${activeFestival.days} days!`);
  };

  const handleExportPoster = () => {
    exportFestivalLineupPng({ festival: activeFestival, accentHex });
    onNotify?.('Film Festival lineup poster PNG downloaded!');
  };

  const catalogByKey = useMemo(() => {
    const map = new Map<string, TrackerCatalogItem>();
    for (const c of catalog) map.set(`${c.media_type}:${c.id}`, c);
    return map;
  }, [catalog]);

  const discussionTitles = useMemo(
    () =>
      activeFestival.slots.slice(0, 6).map((s) => {
        const match = catalogByKey.get(`${s.media_type}:${s.mediaId}`);
        return {
          id: s.mediaId,
          title: s.title,
          release_date: s.release_date,
          genres: s.genres.length > 0 ? s.genres : match?.genres ?? [],
          director: match?.director ?? null,
        };
      }),
    [activeFestival.slots, catalogByKey]
  );

  return (
    <section className="mx-auto min-h-[70vh] w-full max-w-[1360px] space-y-8 px-5 py-10 pb-24 sm:px-8 md:pb-16 animate-cinema-in">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-5 border-b border-[var(--cinema-border)] pb-6">
        <div>
          <p className="font-data inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--cinema-accent)]">
            <Award className="h-3.5 w-3.5" />
            <span>Custom Festival Hub</span>
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
            {activeFestival.name}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[var(--cinema-muted)]">
            Program a multi-day screening schedule, assign sections and screens, export a festival lineup poster PNG, and print a Movie Club discussion sheet.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAutoCurate}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3.5 text-xs font-semibold text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
            <span>Auto-Curate Slate</span>
          </button>
          <button
            type="button"
            onClick={() => setShowDiscussion(true)}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3.5 text-xs font-semibold text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
          >
            <FileText className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
            <span>Club Sheet</span>
          </button>
          <button
            type="button"
            onClick={handleExportPoster}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--cinema-accent)] px-4 text-xs font-semibold text-[var(--cinema-accent-ink)] hover:bg-[var(--cinema-accent-bright)]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Lineup Poster PNG</span>
          </button>
        </div>
      </div>

      {/* Festival switcher + create */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {festivals.map((f) => {
            const active = f.id === activeFestival.id;
            return (
              <div key={f.id} className="inline-flex items-center">
                <button
                  type="button"
                  onClick={() => {
                    onSelectFestival(f.id);
                    setSelectedDay(1);
                  }}
                  className={`h-9 cursor-pointer rounded-lg border px-3.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                      : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                  }`}
                >
                  {f.name} ({f.slots.length})
                </button>
                {festivals.length > 1 && active && (
                  <button
                    type="button"
                    onClick={() => onDeleteFestival(f.id)}
                    aria-label={`Delete ${f.name}`}
                    className="ml-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-faint)] hover:border-red-400 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
          {creatingFest ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newFestName.trim()) return;
                onCreateFestival(newFestName.trim());
                setNewFestName('');
                setCreatingFest(false);
                setSelectedDay(1);
                onNotify?.('New festival created!');
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                autoFocus
                maxLength={60}
                value={newFestName}
                onChange={(e) => setNewFestName(e.target.value)}
                placeholder="Festival name..."
                className="h-9 rounded-lg border border-[var(--cinema-accent)] bg-[var(--cinema-surface)] px-3 text-xs text-[var(--cinema-ink)] focus:outline-none"
              />
              <button
                type="submit"
                className="h-9 cursor-pointer rounded-lg bg-[var(--cinema-accent)] px-3 text-xs font-semibold text-[var(--cinema-accent-ink)]"
              >
                Create
              </button>
              <button
                type="button"
                onClick={() => setCreatingFest(false)}
                className="h-9 cursor-pointer rounded-lg border border-[var(--cinema-border)] px-2.5 text-xs text-[var(--cinema-muted)]"
              >
                Cancel
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setCreatingFest(true)}
              className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-dashed border-[var(--cinema-border)] px-3 text-xs font-medium text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-accent)]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Festival</span>
            </button>
          )}
        </div>

        <div className="font-data flex items-center gap-4 text-xs text-[var(--cinema-muted)]">
          <span>{activeFestival.slots.length} screenings</span>
          <span>{formatTotalDuration(totalMinutes)} total</span>
        </div>
      </div>

      {/* Editable Festival Program Metadata */}
      <div className="grid gap-4 rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5 sm:grid-cols-2 lg:grid-cols-5">
        <label className="space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--cinema-faint)]">
            Festival Title
          </span>
          <input
            type="text"
            value={activeFestival.name}
            onChange={(e) => onUpdateMeta({ name: e.target.value })}
            className="h-9 w-full rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-xs text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--cinema-faint)]">
            Edition
          </span>
          <input
            type="text"
            value={activeFestival.edition}
            onChange={(e) => onUpdateMeta({ edition: e.target.value })}
            className="h-9 w-full rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-xs text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
          />
        </label>
        <label className="space-y-1">
          <span className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--cinema-faint)]">
            <MapPin className="h-3 w-3" /> Venue
          </span>
          <input
            type="text"
            value={activeFestival.venue}
            onChange={(e) => onUpdateMeta({ venue: e.target.value })}
            className="h-9 w-full rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-xs text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
          />
        </label>
        <label className="space-y-1">
          <span className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--cinema-faint)]">
            <Calendar className="h-3 w-3" /> Opening Date
          </span>
          <input
            type="date"
            value={activeFestival.startDate}
            onChange={(e) => onUpdateMeta({ startDate: e.target.value })}
            className="h-9 w-full rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-xs text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--cinema-faint)]">
            Days ({activeFestival.days})
          </span>
          <input
            type="range"
            min={1}
            max={7}
            value={activeFestival.days}
            onChange={(e) => onUpdateMeta({ days: Number(e.target.value) })}
            className="mt-2.5 h-2 w-full cursor-pointer accent-[var(--cinema-accent)]"
          />
        </label>
      </div>

      {/* Main Layout: Day Schedule + Quick Picker */}
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        {/* Day Schedule */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Festival days">
              {Array.from({ length: activeFestival.days }, (_, i) => i + 1).map((day) => {
                const count = activeFestival.slots.filter((s) => s.day === day).length;
                const active = safeSelectedDay === day;
                return (
                  <button
                    key={day}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedDay(day)}
                    className={`font-data h-9 cursor-pointer rounded-lg border px-3.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                        : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                    }`}
                  >
                    Day {day} {count > 0 ? `(${count})` : ''}
                  </button>
                );
              })}
            </div>
            <span className="font-data text-xs text-[var(--cinema-muted)]">
              Day {safeSelectedDay} runtime: {formatTotalDuration(dayMinutes)}
            </span>
          </div>

          {daySlots.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--cinema-border)] bg-[var(--cinema-surface)]/50 px-6 py-16 text-center">
              <Film className="mx-auto h-9 w-9 text-[var(--cinema-accent)] opacity-80" />
              <p className="mt-3 text-sm font-semibold text-[var(--cinema-ink)]">
                No screenings programmed for Day {safeSelectedDay} yet
              </p>
              <p className="mt-1 text-xs text-[var(--cinema-muted)]">
                Pick movies from the lineup builder on the right or click Auto-Curate Slate.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {daySlots.map((slot) => (
                <li
                  key={slot.id}
                  className="flex flex-col gap-3 rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4 sm:flex-row sm:items-start"
                >
                  <button
                    type="button"
                    onClick={() => onOpenDetails(slot.mediaId, slot.media_type)}
                    className="h-24 w-16 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)]"
                  >
                    <SafeImage
                      src={tmdbImageUrl(slot.poster_path, 'w185')}
                      alt={slot.title}
                      label={slot.title}
                      className="h-full w-full object-cover"
                    />
                  </button>

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="font-data inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--cinema-accent)]">
                          <Clock className="h-3 w-3" />
                          {slot.time} · {slot.section}
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpenDetails(slot.mediaId, slot.media_type)}
                          className="block cursor-pointer text-left font-display text-lg font-bold text-[var(--cinema-ink)] hover:text-[var(--cinema-accent)]"
                        >
                          {slot.title}
                        </button>
                        <p className="font-data text-xs text-[var(--cinema-muted)]">
                          {formatYear(slot.release_date) || '—'} · {slot.runtime}m · {slot.screen}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveSlot(slot.id)}
                        aria-label={`Remove ${slot.title}`}
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-faint)] hover:border-red-400 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <input
                        type="time"
                        value={slot.time}
                        onChange={(e) => onUpdateSlot(slot.id, { time: e.target.value })}
                        className="h-8 rounded-md border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-2 font-data text-[11px] text-[var(--cinema-ink)]"
                      />
                      <select
                        value={slot.day}
                        onChange={(e) => onUpdateSlot(slot.id, { day: Number(e.target.value) })}
                        className="h-8 cursor-pointer rounded-md border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-2 text-[11px] text-[var(--cinema-ink)]"
                      >
                        {Array.from({ length: activeFestival.days }, (_, i) => i + 1).map((d) => (
                          <option key={d} value={d}>
                            Day {d}
                          </option>
                        ))}
                      </select>
                      <select
                        value={slot.section}
                        onChange={(e) => onUpdateSlot(slot.id, { section: e.target.value })}
                        className="h-8 cursor-pointer rounded-md border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-2 text-[11px] text-[var(--cinema-ink)]"
                      >
                        {FESTIVAL_SECTIONS.map((sec) => (
                          <option key={sec} value={sec}>
                            {sec}
                          </option>
                        ))}
                      </select>
                      <select
                        value={slot.screen}
                        onChange={(e) => onUpdateSlot(slot.id, { screen: e.target.value })}
                        className="h-8 cursor-pointer rounded-md border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-2 text-[11px] text-[var(--cinema-ink)]"
                      >
                        {FESTIVAL_SCREENS.map((scr) => (
                          <option key={scr} value={scr}>
                            {scr}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Add Screening Panel */}
        <aside className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5 space-y-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--cinema-ink)]">
              Add to Day {safeSelectedDay}
            </h2>
            <p className="text-xs text-[var(--cinema-muted)]">
              Set defaults below and click any title to program it.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="time"
              value={newSlotTime}
              onChange={(e) => setNewSlotTime(e.target.value)}
              className="h-9 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-2.5 font-data text-xs text-[var(--cinema-ink)]"
            />
            <select
              value={newSlotScreen}
              onChange={(e) => setNewSlotScreen(e.target.value)}
              className="h-9 cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-2 text-xs text-[var(--cinema-ink)]"
            >
              {FESTIVAL_SCREENS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              value={newSlotSection}
              onChange={(e) => setNewSlotSection(e.target.value)}
              className="col-span-2 h-9 cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-2.5 text-xs text-[var(--cinema-ink)]"
            >
              {FESTIVAL_SECTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-1.5 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-1">
            {(['catalog', 'watchlist'] as const).map((src) => (
              <button
                key={src}
                type="button"
                onClick={() => setPickerSource(src)}
                className={`h-8 flex-1 cursor-pointer rounded-md text-xs font-semibold capitalize transition-colors ${
                  pickerSource === src
                    ? 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                    : 'text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                }`}
              >
                {src === 'watchlist' ? `Watchlist (${watchlistItems.length})` : 'Catalog'}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--cinema-faint)]" />
            <input
              type="text"
              value={pickerQuery}
              onChange={(e) => setPickerQuery(e.target.value)}
              placeholder="Filter titles or genres..."
              className="h-9 w-full rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] pl-9 pr-3 text-xs text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
            />
          </div>

          <ul className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
            {pool.map((item) => {
              const type: MediaType = item.media_type === 'tv' ? 'tv' : 'movie';
              const already = scheduledKeys.has(`${type}:${item.id}`);
              return (
                <li
                  key={`${type}:${item.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="h-12 w-8 shrink-0 overflow-hidden rounded bg-[var(--cinema-surface)]">
                      <SafeImage
                        src={tmdbImageUrl(item.poster_path, 'w185')}
                        alt={item.title}
                        label=""
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[var(--cinema-ink)]">
                        {item.title}
                      </p>
                      <p className="font-data text-[10px] text-[var(--cinema-faint)]">
                        {formatYear(item.release_date) || '—'} · {(item.genres ?? []).slice(0, 1).join('')}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onAddSlot(
                        { ...item, media_type: type },
                        {
                          day: safeSelectedDay,
                          time: newSlotTime,
                          screen: newSlotScreen,
                          section: newSlotSection,
                        }
                      );
                      onNotify?.(`Scheduled "${item.title}" on Day ${safeSelectedDay}.`);
                    }}
                    className={`shrink-0 cursor-pointer rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                      already
                        ? 'border border-[var(--cinema-accent)]/40 bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                        : 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)] hover:bg-[var(--cinema-accent-bright)]'
                    }`}
                  >
                    {already ? '+ Again' : '+ Add'}
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>
      </div>

      {showDiscussion && (
        <DiscussionSheetModal
          heading={`${activeFestival.name} — Club Sheet`}
          subtitle={`${activeFestival.edition} · ${activeFestival.venue} · ${activeFestival.slots.length} programmed screenings`}
          titles={discussionTitles}
          onClose={() => setShowDiscussion(false)}
        />
      )}
    </section>
  );
}
