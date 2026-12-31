import { useEffect } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Pin, RotateCcw, Sliders, X } from 'lucide-react';
import type { MediaType, ShelfPreference } from '../types/movie';

interface ShelfCustomizerModalProps {
  isOpen: boolean;
  mediaType: MediaType;
  shelves: ShelfPreference[];
  onChange: (next: ShelfPreference[]) => void;
  onReset: () => void;
  onClose: () => void;
}

export function ShelfCustomizerModal({
  isOpen,
  mediaType,
  shelves,
  onChange,
  onReset,
  onClose,
}: ShelfCustomizerModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const move = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= shelves.length) return;
    const next = [...shelves];
    [next[idx], next[target]] = [next[target], next[idx]];
    onChange(next);
  };

  const togglePin = (id: string) => {
    onChange(shelves.map((s) => (s.id === id ? { ...s, pinned: !s.pinned } : s)));
  };

  const toggleHide = (id: string) => {
    onChange(shelves.map((s) => (s.id === id ? { ...s, hidden: !s.hidden } : s)));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Customize home shelves"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <button
        type="button"
        aria-label="Close shelf customizer"
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-black/75 backdrop-blur-sm"
      />

      <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] shadow-2xl animate-cinema-in">
        <div className="flex items-center justify-between border-b border-[var(--cinema-border)] px-6 py-4">
          <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-[var(--cinema-ink)]">
            <Sliders className="h-5 w-5 text-[var(--cinema-accent)]" />
            <span>Customize {mediaType === 'tv' ? 'TV' : 'Discover'} Shelves</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6">
          <p className="mb-4 text-xs text-[var(--cinema-muted)]">
            Pin favorite shelves to the top, reorder sections, or hide shelves you don&apos;t use.
          </p>

          <ul className="space-y-2">
            {shelves.map((shelf, idx) => (
              <li
                key={shelf.id}
                className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
                  shelf.hidden
                    ? 'border-[var(--cinema-border)]/60 bg-[var(--cinema-bg)]/50 opacity-60'
                    : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[var(--cinema-ink)]">{shelf.label}</p>
                  {shelf.pinned && !shelf.hidden && (
                    <span className="font-data text-[10px] font-semibold uppercase tracking-wider text-[var(--cinema-accent)]">
                      Pinned to top
                    </span>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => togglePin(shelf.id)}
                    aria-label={shelf.pinned ? `Unpin ${shelf.label}` : `Pin ${shelf.label}`}
                    title={shelf.pinned ? 'Unpin' : 'Pin to top'}
                    className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                      shelf.pinned
                        ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                        : 'border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                    }`}
                  >
                    <Pin className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleHide(shelf.id)}
                    aria-label={shelf.hidden ? `Show ${shelf.label}` : `Hide ${shelf.label}`}
                    title={shelf.hidden ? 'Show shelf' : 'Hide shelf'}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]"
                  >
                    {shelf.hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => move(idx, -1)}
                    aria-label={`Move ${shelf.label} up`}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)] disabled:opacity-35"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === shelves.length - 1}
                    onClick={() => move(idx, 1)}
                    aria-label={`Move ${shelf.label} down`}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)] disabled:opacity-35"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-5 flex items-center justify-between border-t border-[var(--cinema-border)] pt-4">
            <button
              type="button"
              onClick={onReset}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] px-3 text-xs font-medium text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Default</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-9 cursor-pointer rounded-lg bg-[var(--cinema-accent)] px-4 text-xs font-semibold text-[var(--cinema-accent-ink)] hover:bg-[var(--cinema-accent-bright)]"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
