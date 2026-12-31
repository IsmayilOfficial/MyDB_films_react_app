import { useMemo, useState } from 'react';
import {
  BookOpen,
  Eye,
  EyeOff,
  Quote,
  Search,
  Share2,
  Star,
} from 'lucide-react';
import type { DiaryEntry, MediaType, WatchlistEntry } from '../types/movie';
import { formatReleaseDate, formatYear, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';
import { QuoteCardModal } from './QuoteCardModal';

interface JournalViewProps {
  watchlistItems: WatchlistEntry[];
  diaryEntries: DiaryEntry[];
  accentHex?: string;
  onOpenDetails: (id: number, type: MediaType) => void;
  onExplore: () => void;
  onNotify?: (msg: string) => void;
}

interface JournalRecord {
  key: string;
  mediaId: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  releaseDate: string;
  source: 'Saved' | 'Diary';
  dateLabel: string;
  rating: number | null;
  note: string;
  quote: string;
  isSpoiler: boolean;
  rubricAvg: number | null;
}

type KindFilter = 'all' | 'quotes' | 'notes' | 'movie' | 'tv';

export function JournalView({
  watchlistItems,
  diaryEntries,
  accentHex,
  onOpenDetails,
  onExplore,
  onNotify,
}: JournalViewProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<KindFilter>('all');
  const [hideSpoilers, setHideSpoilers] = useState(true);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [cardTarget, setCardTarget] = useState<JournalRecord | null>(null);

  const records = useMemo<JournalRecord[]>(() => {
    const list: JournalRecord[] = [];
    for (const item of watchlistItems) {
      const note = (item.note || '').trim();
      const quote = (item.favoriteQuote || '').trim();
      if (!note && !quote && !item.ratingRubric) continue;
      const r = item.ratingRubric;
      const rubricAvg = r
        ? Math.round(((r.story + r.acting + r.visuals + r.sound + r.rewatchability) / 5) * 10) / 10
        : null;
      list.push({
        key: `wl-${item.media_type}-${item.id}`,
        mediaId: item.id,
        mediaType: item.media_type,
        title: item.title,
        posterPath: item.poster_path,
        releaseDate: item.release_date,
        source: 'Saved',
        dateLabel: formatYear(item.release_date) || 'Saved',
        rating: item.personalRating,
        note,
        quote,
        isSpoiler: Boolean(item.noteIsSpoiler),
        rubricAvg,
      });
    }
    for (const entry of diaryEntries) {
      const note = (entry.note || '').trim();
      const quote = (entry.favoriteQuote || '').trim();
      if (!note && !quote) continue;
      list.push({
        key: `dy-${entry.id}`,
        mediaId: entry.mediaId,
        mediaType: entry.media_type,
        title: entry.title,
        posterPath: entry.poster_path,
        releaseDate: entry.watchedDate,
        source: 'Diary',
        dateLabel: formatReleaseDate(entry.watchedDate),
        rating: entry.rating,
        note,
        quote,
        isSpoiler: entry.noteIsSpoiler,
        rubricAvg: null,
      });
    }
    return list;
  }, [watchlistItems, diaryEntries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((rec) => {
      if (filter === 'quotes' && !rec.quote) return false;
      if (filter === 'notes' && !rec.note) return false;
      if (filter === 'movie' && rec.mediaType !== 'movie') return false;
      if (filter === 'tv' && rec.mediaType !== 'tv') return false;
      if (!q) return true;
      return (
        rec.title.toLowerCase().includes(q) ||
        rec.note.toLowerCase().includes(q) ||
        rec.quote.toLowerCase().includes(q)
      );
    });
  }, [records, search, filter]);

  const quoteCount = records.filter((r) => Boolean(r.quote)).length;
  const noteCount = records.filter((r) => Boolean(r.note)).length;

  return (
    <section className="mx-auto max-w-6xl space-y-8 px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--cinema-border)] pb-6">
        <div>
          <p className="font-data text-xs uppercase tracking-[0.2em] text-[var(--cinema-accent)]">
            Personal Archive
          </p>
          <h1 className="font-display mt-2 text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
            Quotes &amp; Notes Journal
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-[var(--cinema-muted)]">
            Every favorite line, personal review, spoiler note, and rubric rating collected into one searchable cinema wall.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-4 py-2 text-center">
            <p className="font-data text-lg font-bold text-[var(--cinema-accent)]">{quoteCount}</p>
            <p className="text-[10px] uppercase tracking-wider text-[var(--cinema-faint)]">Quotes</p>
          </div>
          <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-4 py-2 text-center">
            <p className="font-data text-lg font-bold text-[var(--cinema-ink)]">{noteCount}</p>
            <p className="text-[10px] uppercase tracking-wider text-[var(--cinema-faint)]">Notes</p>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--cinema-faint)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search quotes, notes, or titles..."
            className="h-10 w-full rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] pl-9 pr-4 text-sm text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'quotes', label: 'Quotes' },
              { id: 'notes', label: 'Notes' },
              { id: 'movie', label: 'Movies' },
              { id: 'tv', label: 'TV' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`h-9 cursor-pointer rounded-lg border px-3 text-xs font-medium ${
                filter === tab.id
                  ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                  : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)]'
              }`}
            >
              {tab.label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setHideSpoilers((s) => !s)}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3 text-xs font-medium text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)]"
          >
            {hideSpoilers ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span>{hideSpoilers ? 'Spoilers Hidden' : 'Spoilers Shown'}</span>
          </button>
        </div>
      </div>

      {records.length === 0 ? (
        <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-6 py-16 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]">
            <BookOpen className="h-6 w-6" />
          </div>
          <h2 className="font-display mt-4 text-xl font-bold text-[var(--cinema-ink)]">
            Your journal wall is waiting for its first quote
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[var(--cinema-muted)]">
            Open any movie or show, click <strong>Add Note / Quote</strong> or log a diary entry, and it will appear here ready to search and export as a PNG card.
          </p>
          <button
            type="button"
            onClick={onExplore}
            className="mt-6 h-10 cursor-pointer rounded-xl bg-[var(--cinema-accent)] px-5 text-sm font-semibold text-[var(--cinema-accent-ink)]"
          >
            Browse Titles
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-6 py-12 text-center">
          <p className="text-sm text-[var(--cinema-muted)]">No journal entries match your search or filter.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((rec) => {
            const blurred = rec.isSpoiler && hideSpoilers && !revealed[rec.key];
            return (
              <article
                key={rec.key}
                className="flex gap-4 rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4 transition-colors hover:border-[var(--cinema-accent)]/60"
              >
                <button
                  type="button"
                  onClick={() => onOpenDetails(rec.mediaId, rec.mediaType)}
                  className="h-28 w-[76px] shrink-0 cursor-pointer overflow-hidden rounded-lg bg-[var(--cinema-surface-subtle)]"
                >
                  <SafeImage
                    src={tmdbImageUrl(rec.posterPath, 'w185')}
                    alt={rec.title}
                    label={rec.title}
                    className="h-full w-full object-cover"
                  />
                </button>

                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenDetails(rec.mediaId, rec.mediaType)}
                        className="truncate font-display text-base font-bold text-[var(--cinema-ink)] hover:text-[var(--cinema-accent)] cursor-pointer text-left"
                      >
                        {rec.title}
                      </button>
                      <p className="font-data text-[11px] text-[var(--cinema-faint)]">
                        {rec.source} · {rec.dateLabel}
                        {rec.rating !== null ? ` · ★ ${rec.rating}/10` : ''}
                        {rec.rubricAvg !== null ? ` · Rubric ${rec.rubricAvg}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCardTarget(rec)}
                      title="Share as PNG Card"
                      aria-label={`Share ${rec.title} quote card`}
                      className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-accent)]"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {rec.quote && (
                    <blockquote className="mt-3 flex gap-2 border-l-2 border-[var(--cinema-accent)] pl-3 text-sm italic text-[var(--cinema-ink)]">
                      <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--cinema-accent)]" />
                      <span>“{rec.quote}”</span>
                    </blockquote>
                  )}

                  {rec.note && (
                    <div className="mt-2.5">
                      {blurred ? (
                        <button
                          type="button"
                          onClick={() => setRevealed((r) => ({ ...r, [rec.key]: true }))}
                          className="cursor-pointer rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-400"
                        >
                          Spoiler note hidden — click to reveal
                        </button>
                      ) : (
                        <p className="text-xs leading-relaxed text-[var(--cinema-muted)]">{rec.note}</p>
                      )}
                    </div>
                  )}

                  {rec.rubricAvg !== null && !rec.quote && !rec.note && (
                    <p className="mt-3 inline-flex items-center gap-1 text-xs text-[var(--cinema-accent)]">
                      <Star className="h-3.5 w-3.5 fill-current" />
                      <span>5-part rubric score logged ({rec.rubricAvg}/10)</span>
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {cardTarget && (
        <QuoteCardModal
          title={cardTarget.title}
          mediaType={cardTarget.mediaType}
          releaseDate={cardTarget.releaseDate}
          posterPath={cardTarget.posterPath}
          initialRating={cardTarget.rating}
          initialQuoteOrNote={cardTarget.quote || cardTarget.note}
          initialSpoiler={cardTarget.isSpoiler}
          accentHex={accentHex}
          onClose={() => setCardTarget(null)}
          onExported={onNotify}
        />
      )}
    </section>
  );
}
