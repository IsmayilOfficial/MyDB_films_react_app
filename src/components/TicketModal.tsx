import { useState } from 'react';
import { Download, Ticket, X } from 'lucide-react';
import { exportTicketPng } from '../lib/ticketExport';
import { formatYear, tmdbImageUrl } from '../lib/format';
import type { MediaType } from '../types/movie';
import { SafeImage } from './SafeImage';

interface TicketModalProps {
  title: string;
  mediaType: MediaType;
  releaseDate: string;
  posterPath: string | null;
  initialDate?: string;
  initialTime?: string;
  accentHex?: string;
  onClose: () => void;
  onExported?: (msg: string) => void;
}

export function TicketModal({
  title,
  mediaType,
  releaseDate,
  posterPath,
  initialDate,
  initialTime,
  accentHex,
  onClose,
  onExported,
}: TicketModalProps) {
  const [dateLabel, setDateLabel] = useState(
    initialDate || new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
  );
  const [timeLabel, setTimeLabel] = useState(initialTime || '8:00 PM');
  const [venue, setVenue] = useState('Living Room Theater');
  const [host, setHost] = useState('Movie Night Crew');
  const [seat, setSeat] = useState('VIP-A1');
  const [note, setNote] = useState('Fresh popcorn & cozy blankets included.');
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      const ok = await exportTicketPng({
        title,
        media_type: mediaType,
        release_date: releaseDate,
        poster_path: posterPath,
        dateLabel,
        timeLabel,
        venue,
        host,
        seat,
        note,
        accentHex,
      });
      onExported?.(ok ? 'Movie Night ticket PNG downloaded!' : 'Could not render ticket PNG.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Movie Night Ticket & Invite Maker"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-[var(--cinema-border)] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]">
              <Ticket className="h-4 w-4" />
            </div>
            <div>
              <p className="font-data text-[10px] uppercase tracking-[0.2em] text-[var(--cinema-accent)]">
                Shareable Invite PNG
              </p>
              <h2 className="font-display text-lg font-bold text-[var(--cinema-ink)]">
                Movie Night Ticket Maker
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close ticket maker"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Live ticket preview */}
        <div className="mt-5 overflow-hidden rounded-2xl border border-[var(--cinema-accent)]/50 bg-[#141418] p-4 text-zinc-100 shadow-xl sm:p-5">
          <div className="grid items-center gap-4 sm:grid-cols-[88px_1fr_auto]">
            <div className="h-32 w-[88px] overflow-hidden rounded-lg bg-zinc-800">
              <SafeImage
                src={tmdbImageUrl(posterPath, 'w185')}
                alt={title}
                label=""
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <p className="font-data text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--cinema-accent)]">
                Admit One · Movie Night Invite
              </p>
              <h3 className="font-display mt-1 truncate text-xl font-bold text-white">{title}</h3>
              <p className="font-data text-xs text-zinc-400">
                {mediaType === 'tv' ? 'TV Series' : 'Film'}
                {formatYear(releaseDate) ? ` · ${formatYear(releaseDate)}` : ''}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                <div>
                  <span className="font-data text-[10px] uppercase text-zinc-500">Date</span>
                  <p className="truncate font-semibold text-zinc-100">{dateLabel || 'Tonight'}</p>
                </div>
                <div>
                  <span className="font-data text-[10px] uppercase text-zinc-500">Time</span>
                  <p className="truncate font-semibold text-zinc-100">{timeLabel || '8:00 PM'}</p>
                </div>
                <div>
                  <span className="font-data text-[10px] uppercase text-zinc-500">Venue</span>
                  <p className="truncate font-semibold text-zinc-100">{venue || 'Home Theater'}</p>
                </div>
                <div>
                  <span className="font-data text-[10px] uppercase text-zinc-500">Host</span>
                  <p className="truncate font-semibold text-zinc-100">{host || 'Crew'}</p>
                </div>
              </div>
              {note.trim() && (
                <p className="mt-2 truncate text-[11px] text-[var(--cinema-accent)]">Note: {note}</p>
              )}
            </div>
            <div className="flex flex-col items-center justify-center border-t border-dashed border-white/20 pt-3 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
              <p className="font-data text-[10px] uppercase text-zinc-400">Seat</p>
              <p className="font-data text-xl font-bold text-white">{seat || 'VIP'}</p>
              <p className="font-data mt-1 text-[10px] text-[var(--cinema-accent)]">{timeLabel}</p>
            </div>
          </div>
        </div>

        {/* Inputs */}
        <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
          <label className="text-xs text-[var(--cinema-muted)]">
            Date Label
            <input
              type="text"
              maxLength={24}
              value={dateLabel}
              onChange={(e) => setDateLabel(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-sm text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
            />
          </label>
          <label className="text-xs text-[var(--cinema-muted)]">
            Showtime
            <input
              type="text"
              maxLength={16}
              value={timeLabel}
              onChange={(e) => setTimeLabel(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-sm text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
            />
          </label>
          <label className="text-xs text-[var(--cinema-muted)]">
            Venue / Room
            <input
              type="text"
              maxLength={28}
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-sm text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
            />
          </label>
          <label className="text-xs text-[var(--cinema-muted)]">
            Hosted By
            <input
              type="text"
              maxLength={24}
              value={host}
              onChange={(e) => setHost(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-sm text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
            />
          </label>
          <label className="text-xs text-[var(--cinema-muted)]">
            Seat / Pass Code
            <input
              type="text"
              maxLength={10}
              value={seat}
              onChange={(e) => setSeat(e.target.value)}
              className="font-data mt-1 h-10 w-full rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-sm text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
            />
          </label>
          <label className="text-xs text-[var(--cinema-muted)]">
            Invite / Snack Note
            <input
              type="text"
              maxLength={65}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-sm text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
            />
          </label>
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={exporting}
          className="mt-6 inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--cinema-accent)] px-6 text-sm font-semibold text-[var(--cinema-accent-ink)] disabled:opacity-60"
        >
          <Download className="h-4 w-4" />
          <span>{exporting ? 'Rendering Ticket PNG…' : 'Download Ticket & Invite PNG'}</span>
        </button>
      </div>
    </div>
  );
}
