import { useEffect, useRef, useState } from 'react';
import { LayoutGrid, Moon, Palette, Shield, ShieldOff, Star, Sun, Video, VideoOff } from 'lucide-react';
import type { AccentColor, CardDensity, RatingScale } from '../types/movie';
import type { ThemeMode } from '../hooks/useTheme';
import { ACCENT_OPTIONS } from '../hooks/usePreferences';

interface AppearancePopoverProps {
  theme: ThemeMode;
  accent: AccentColor;
  density: CardDensity;
  ratingScale?: RatingScale;
  heroAutoPlayTrailer: boolean;
  spoilerFree?: boolean;
  showWatchedBadge?: boolean;
  showRatingBadge?: boolean;
  showEpisodeBadge?: boolean;
  onToggleTheme: () => void;
  onChangeAccent: (accent: AccentColor) => void;
  onChangeDensity: (density: CardDensity) => void;
  onChangeRatingScale?: (scale: RatingScale) => void;
  onToggleHeroAutoPlay: () => void;
  onToggleSpoilerFree?: () => void;
  onToggleWatchedBadge?: () => void;
  onToggleRatingBadge?: () => void;
  onToggleEpisodeBadge?: () => void;
}

export function AppearancePopover({
  theme,
  accent,
  density,
  ratingScale = '10',
  heroAutoPlayTrailer,
  spoilerFree = false,
  showWatchedBadge = true,
  showRatingBadge = true,
  showEpisodeBadge = true,
  onToggleTheme,
  onChangeAccent,
  onChangeDensity,
  onChangeRatingScale,
  onToggleHeroAutoPlay,
  onToggleSpoilerFree,
  onToggleWatchedBadge,
  onToggleRatingBadge,
  onToggleEpisodeBadge,
}: AppearancePopoverProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Appearance and display settings"
        title="Appearance & Themes"
        className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cinema-accent)] ${
          open
            ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
            : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
        }`}
      >
        <Palette className="h-4 w-4" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+12px)] z-50 w-72 rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4 shadow-2xl animate-cinema-in space-y-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--cinema-faint)]">
              Appearance
            </span>
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-2.5 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
          </div>

          <div>
            <p className="mb-2 text-xs font-medium text-[var(--cinema-muted)]">Accent Color</p>
            <div className="grid grid-cols-5 gap-2">
              {ACCENT_OPTIONS.map((opt) => {
                const active = accent === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeAccent(opt.id)}
                    aria-label={`Set accent color to ${opt.label}`}
                    title={opt.label}
                    className={`flex h-9 cursor-pointer items-center justify-center rounded-lg border transition-transform hover:scale-105 ${
                      active
                        ? 'border-[var(--cinema-ink)] ring-2 ring-[var(--cinema-accent)]'
                        : 'border-[var(--cinema-border)]'
                    }`}
                    style={{ backgroundColor: opt.swatch }}
                  />
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-[var(--cinema-muted)]">
              <LayoutGrid className="h-3.5 w-3.5" />
              Card Density
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {(['comfortable', 'compact'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeDensity(mode)}
                  className={`h-8 cursor-pointer rounded-lg border text-xs font-semibold capitalize transition-colors ${
                    density === mode
                      ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                      : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {onChangeRatingScale && (
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-[var(--cinema-muted)]">
                <Star className="h-3.5 w-3.5" />
                Rating Scale
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {([
                  { id: '10', label: '10 pt' },
                  { id: '5', label: '5 ★' },
                  { id: '100', label: '100 pt' },
                ] as const).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeRatingScale(opt.id)}
                    className={`font-data h-8 cursor-pointer rounded-lg border text-xs font-semibold transition-colors ${
                      ratingScale === opt.id
                        ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                        : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleHeroAutoPlay}
            className={`flex w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors ${
              heroAutoPlayTrailer
                ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-ink)]'
                : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              {heroAutoPlayTrailer ? <Video className="h-4 w-4 text-[var(--cinema-accent)]" /> : <VideoOff className="h-4 w-4" />}
              <span>Hero trailer preview</span>
            </span>
            <span className="font-data text-[10px] font-bold uppercase text-[var(--cinema-accent)]">
              {heroAutoPlayTrailer ? 'ON' : 'OFF'}
            </span>
          </button>

          {onToggleSpoilerFree && (
            <button
              type="button"
              onClick={onToggleSpoilerFree}
              className={`flex w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors ${
                spoilerFree
                  ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-ink)]'
                  : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                {spoilerFree ? <Shield className="h-4 w-4 text-[var(--cinema-accent)]" /> : <ShieldOff className="h-4 w-4" />}
                <span>Spoiler-free synopses</span>
              </span>
              <span className="font-data text-[10px] font-bold uppercase text-[var(--cinema-accent)]">
                {spoilerFree ? 'ON' : 'OFF'}
              </span>
            </button>
          )}

          {(onToggleWatchedBadge || onToggleRatingBadge || onToggleEpisodeBadge) && (
            <div className="border-t border-[var(--cinema-border)] pt-3">
              <p className="mb-2 text-xs font-medium text-[var(--cinema-muted)]">Poster Badges</p>
              <div className="grid grid-cols-3 gap-1.5">
                {onToggleWatchedBadge && (
                  <button
                    type="button"
                    onClick={onToggleWatchedBadge}
                    className={`h-8 cursor-pointer rounded-lg border text-[11px] font-semibold transition-colors ${
                      showWatchedBadge
                        ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                        : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] text-[var(--cinema-faint)]'
                    }`}
                  >
                    Watched
                  </button>
                )}
                {onToggleRatingBadge && (
                  <button
                    type="button"
                    onClick={onToggleRatingBadge}
                    className={`h-8 cursor-pointer rounded-lg border text-[11px] font-semibold transition-colors ${
                      showRatingBadge
                        ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                        : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] text-[var(--cinema-faint)]'
                    }`}
                  >
                    Rating
                  </button>
                )}
                {onToggleEpisodeBadge && (
                  <button
                    type="button"
                    onClick={onToggleEpisodeBadge}
                    className={`h-8 cursor-pointer rounded-lg border text-[11px] font-semibold transition-colors ${
                      showEpisodeBadge
                        ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                        : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] text-[var(--cinema-faint)]'
                    }`}
                  >
                    Episodes
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
