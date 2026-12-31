import { useState } from 'react';
import { Printer, Ticket, X } from 'lucide-react';
import type { WatchlistEntry } from '../types/movie';
import { formatYear } from '../lib/format';

interface TicketStubsModalProps {
  titles: WatchlistEntry[];
  listTitle: string;
  onClose: () => void;
}

export function TicketStubsModal({ titles, listTitle, onClose }: TicketStubsModalProps) {
  const [theaterName, setTheaterName] = useState('FM HOME CINEMA');
  const [auditorium, setAuditorium] = useState('SCREEN 01 · IMAX');
  const [screeningDate, setScreeningDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [showtime, setShowtime] = useState('8:00 PM');
  const [rowLetter, setRowLetter] = useState('G');

  const stubs = titles.slice(0, 12);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Printable home theater ticket stubs"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm print:static print:bg-white print:p-0"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[var(--cinema-border)] bg-white p-6 text-zinc-900 shadow-2xl print:max-h-none print:rounded-none print:border-0 print:shadow-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-200 pb-4">
          <div>
            <p className="font-data text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">
              Printable Home Theater Stubs · {listTitle}
            </p>
            <h2 className="font-display mt-0.5 flex items-center gap-2 text-2xl font-black text-zinc-900">
              <Ticket className="h-5 w-5 text-zinc-800" />
              <span>{theaterName || 'FM HOME CINEMA'}</span>
            </h2>
          </div>

          <div className="flex items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 text-xs font-semibold text-white hover:bg-zinc-700"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print Stubs</span>
            </button>
            <button
              type="button"
              aria-label="Close ticket stubs sheet"
              onClick={onClose}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-zinc-300 text-zinc-600 hover:bg-zinc-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Customization Bar (hidden when printing) */}
        <div className="mt-4 grid gap-2.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3 sm:grid-cols-5 print:hidden">
          <label className="block">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Theater</span>
            <input
              type="text"
              maxLength={28}
              value={theaterName}
              onChange={(e) => setTheaterName(e.target.value)}
              className="mt-0.5 h-8 w-full rounded border border-zinc-300 bg-white px-2 text-xs text-zinc-900"
            />
          </label>
          <label className="block">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Auditorium</span>
            <input
              type="text"
              maxLength={24}
              value={auditorium}
              onChange={(e) => setAuditorium(e.target.value)}
              className="mt-0.5 h-8 w-full rounded border border-zinc-300 bg-white px-2 text-xs text-zinc-900"
            />
          </label>
          <label className="block">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Date</span>
            <input
              type="date"
              value={screeningDate}
              onChange={(e) => setScreeningDate(e.target.value)}
              className="mt-0.5 h-8 w-full rounded border border-zinc-300 bg-white px-2 text-xs text-zinc-900"
            />
          </label>
          <label className="block">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Showtime</span>
            <input
              type="text"
              maxLength={14}
              value={showtime}
              onChange={(e) => setShowtime(e.target.value)}
              className="mt-0.5 h-8 w-full rounded border border-zinc-300 bg-white px-2 text-xs text-zinc-900"
            />
          </label>
          <label className="block">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Row</span>
            <input
              type="text"
              maxLength={4}
              value={rowLetter}
              onChange={(e) => setRowLetter(e.target.value.toUpperCase())}
              className="mt-0.5 h-8 w-full rounded border border-zinc-300 bg-white px-2 text-xs text-zinc-900"
            />
          </label>
        </div>

        {/* Ticket Stubs Grid */}
        <div className="mt-5 grid gap-4 sm:grid-cols-2 print:grid-cols-2">
          {stubs.map((movie, idx) => {
            const yr = formatYear(movie.release_date) || '—';
            const seat = `${rowLetter || 'G'}-${idx + 1}`;
            const serial = `FM-${String(movie.id).slice(-4).padStart(4, '0')}-${String(idx + 1).padStart(2, '0')}`;
            return (
              <div
                key={`${movie.media_type}:${movie.id}`}
                className="flex overflow-hidden rounded-xl border-2 border-zinc-800 bg-amber-50/40"
              >
                {/* Left Main Stub */}
                <div className="flex-1 p-3.5">
                  <div className="flex items-center justify-between text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-500">
                    <span>{theaterName || 'FM HOME CINEMA'}</span>
                    <span>ADMIT ONE</span>
                  </div>
                  <h3 className="font-display mt-1.5 line-clamp-1 text-base font-black uppercase tracking-tight text-zinc-900">
                    {movie.title}
                  </h3>
                  <p className="font-data mt-0.5 text-[10px] text-zinc-600">
                    {movie.media_type === 'tv' ? 'SERIES MARATHON' : 'FEATURE FILM'} · {yr}
                    {movie.runtime ? ` · ${movie.runtime} MIN` : ''}
                  </p>
                  <div className="mt-3 grid grid-cols-3 gap-2 border-t border-dashed border-zinc-400 pt-2 text-[10px]">
                    <div>
                      <span className="block text-[8px] font-bold uppercase text-zinc-400">DATE</span>
                      <span className="font-data font-bold text-zinc-800">{screeningDate}</span>
                    </div>
                    <div>
                      <span className="block text-[8px] font-bold uppercase text-zinc-400">TIME</span>
                      <span className="font-data font-bold text-zinc-800">{showtime || '8:00 PM'}</span>
                    </div>
                    <div>
                      <span className="block text-[8px] font-bold uppercase text-zinc-400">SEAT</span>
                      <span className="font-data font-bold text-zinc-900">{seat}</span>
                    </div>
                  </div>
                </div>

                {/* Perforated Tear Stub */}
                <div className="flex w-20 shrink-0 flex-col items-center justify-between border-l-2 border-dashed border-zinc-400 bg-zinc-900 px-2 py-3 text-center text-white">
                  <span className="font-data text-[8px] font-bold uppercase tracking-widest text-amber-300">
                    {auditorium.slice(0, 10) || 'SCREEN 1'}
                  </span>
                  <span className="font-display text-lg font-black">{seat}</span>
                  <div className="w-full space-y-0.5">
                    <div className="mx-auto flex h-4 w-12 items-stretch justify-between gap-[1px] bg-white px-1 py-0.5">
                      {[2, 1, 3, 1, 2, 2, 1, 3, 1, 2].map((w, bi) => (
                        <span key={bi} className="bg-zinc-900" style={{ width: `${w}px` }} />
                      ))}
                    </div>
                    <p className="font-data text-[7px] text-zinc-400">{serial}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
