import { useState } from 'react';
import { Download, X } from 'lucide-react';
import {
  exportQuoteCardPng,
  type QuoteCardFormat,
  type QuoteCardTheme,
} from '../lib/quoteCardExport';
import { formatYear, tmdbImageUrl } from '../lib/format';
import type { MediaType } from '../types/movie';
import { SafeImage } from './SafeImage';

interface QuoteCardModalProps {
  title: string;
  mediaType: MediaType;
  releaseDate: string;
  posterPath: string | null;
  initialRating: number | null;
  initialQuoteOrNote: string;
  initialSpoiler?: boolean;
  accentHex?: string;
  onClose: () => void;
  onExported?: (msg: string) => void;
}

export function QuoteCardModal({
  title,
  mediaType,
  releaseDate,
  posterPath,
  initialRating,
  initialQuoteOrNote,
  initialSpoiler = false,
  accentHex,
  onClose,
  onExported,
}: QuoteCardModalProps) {
  const [text, setText] = useState(
    initialQuoteOrNote || 'An unforgettable film that lingers long after the credits roll.'
  );
  const [rating, setRating] = useState<number | null>(initialRating);
  const [theme, setTheme] = useState<QuoteCardTheme>('accent');
  const [format, setFormat] = useState<QuoteCardFormat>('square');
  const [isSpoiler, setIsSpoiler] = useState(initialSpoiler);
  const [exporting, setExporting] = useState(false);

  const handleDownload = async () => {
    setExporting(true);
    try {
      const ok = await exportQuoteCardPng({
        title,
        media_type: mediaType,
        release_date: releaseDate,
        poster_path: posterPath,
        rating,
        quoteOrNote: text,
        isSpoiler,
        theme,
        format,
        accentHex,
      });
      onExported?.(ok ? 'Review card PNG downloaded.' : 'Could not generate review card.');
    } finally {
      setExporting(false);
    }
  };

  const previewBgClass =
    theme === 'light'
      ? 'bg-[#F6F6F3] text-[#121215] border-[#DDDCD4]'
      : theme === 'accent'
      ? 'bg-gradient-to-br from-[var(--cinema-accent-soft)] via-[#141418] to-[#0A0A0B] text-[#F4F4F5] border-[var(--cinema-accent)]/50'
      : 'bg-[#141418] text-[#F4F4F5] border-white/15';

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Share Review Card Studio"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-[var(--cinema-border)] pb-4">
          <div>
            <p className="font-data text-[11px] uppercase tracking-[0.2em] text-[var(--cinema-accent)]">
              PNG Export Studio
            </p>
            <h2 className="font-display text-xl font-bold text-[var(--cinema-ink)]">
              Review &amp; Quote Card
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close card studio"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
          {/* Live Preview */}
          <div className="flex items-center justify-center rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-6">
            <div
              className={`w-full overflow-hidden rounded-2xl border p-6 shadow-xl transition-all ${previewBgClass} ${
                format === 'story' ? 'max-w-[270px] aspect-[9/16] flex flex-col justify-between' : 'max-w-[360px] aspect-square flex flex-col justify-between'
              }`}
            >
              <div>
                <div className="flex items-center justify-between text-[10px] font-bold tracking-widest uppercase">
                  <span className={theme === 'light' ? 'text-[#4D7C0F]' : 'text-[var(--cinema-accent)]'}>
                    FM Cinema
                  </span>
                  {isSpoiler && <span className="text-amber-500">⚠ Spoilers</span>}
                </div>

                <div className="mt-4 flex gap-3.5">
                  <div className="h-24 w-16 shrink-0 overflow-hidden rounded-lg bg-zinc-800">
                    <SafeImage
                      src={tmdbImageUrl(posterPath, 'w185')}
                      alt={title}
                      label=""
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display line-clamp-2 text-base font-bold leading-snug">{title}</p>
                    <p className={`font-data mt-1 text-[10px] ${theme === 'light' ? 'text-zinc-600' : 'text-zinc-400'}`}>
                      {mediaType === 'tv' ? 'TV Series' : 'Film'}
                      {formatYear(releaseDate) ? ` · ${formatYear(releaseDate)}` : ''}
                    </p>
                    {rating !== null && (
                      <p className={`font-data mt-2 text-sm font-bold ${theme === 'light' ? 'text-[#4D7C0F]' : 'text-[var(--cinema-accent)]'}`}>
                        ★ {rating} / 10
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-4">
                <p className={`font-serif text-3xl leading-none ${theme === 'light' ? 'text-[#4D7C0F]' : 'text-[var(--cinema-accent)]'}`}>
                  “
                </p>
                <p className="mt-1 line-clamp-5 text-xs leading-relaxed sm:text-sm">
                  {text.trim() || 'An unforgettable film.'}
                </p>
              </div>

              <p className={`font-data mt-4 text-[10px] ${theme === 'light' ? 'text-zinc-500' : 'text-zinc-500'}`}>
                {new Date().toLocaleDateString()}
              </p>
            </div>
          </div>

          {/* Controls */}
          <div className="space-y-5">
            <div>
              <label htmlFor="quote-card-text" className="text-xs font-medium text-[var(--cinema-muted)]">
                Review or Favorite Quote
              </label>
              <textarea
                id="quote-card-text"
                rows={4}
                maxLength={280}
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-3 text-sm text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
              />
              <p className="font-data mt-1 text-right text-[10px] text-[var(--cinema-faint)]">
                {text.length} / 280
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="quote-card-rating" className="text-xs font-medium text-[var(--cinema-muted)]">
                  Star Rating
                </label>
                <select
                  id="quote-card-rating"
                  value={rating ?? ''}
                  onChange={(e) => setRating(e.target.value ? Number(e.target.value) : null)}
                  className="font-data mt-1.5 h-10 w-full cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-xs text-[var(--cinema-ink)]"
                >
                  <option value="">Hide rating</option>
                  {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} / 10
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <p className="text-xs font-medium text-[var(--cinema-muted)]">Aspect Format</p>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {(['square', 'story'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setFormat(fmt)}
                      className={`h-10 cursor-pointer rounded-lg border text-xs font-medium ${
                        format === fmt
                          ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                          : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] text-[var(--cinema-muted)]'
                      }`}
                    >
                      {fmt === 'square' ? '1:1' : '9:16'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-[var(--cinema-muted)]">Card Theme</p>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'accent', label: 'Accent Glow' },
                    { id: 'dark', label: 'Dark Slate' },
                    { id: 'light', label: 'Editorial Light' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTheme(t.id)}
                    className={`h-10 cursor-pointer rounded-lg border text-xs font-medium ${
                      theme === t.id
                        ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                        : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] text-[var(--cinema-muted)]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--cinema-muted)]">
              <input
                type="checkbox"
                checked={isSpoiler}
                onChange={(e) => setIsSpoiler(e.target.checked)}
                className="accent-[var(--cinema-accent)]"
              />
              <span>Add spoiler badge to card</span>
            </label>

            <button
              type="button"
              onClick={handleDownload}
              disabled={exporting}
              className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--cinema-accent)] px-6 text-sm font-semibold text-[var(--cinema-accent-ink)] disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              <span>{exporting ? 'Rendering PNG…' : `Download ${format === 'story' ? '9:16 Story' : '1:1 Square'} PNG`}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
