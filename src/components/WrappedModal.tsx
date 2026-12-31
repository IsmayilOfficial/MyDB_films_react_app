import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Globe,
  Pause,
  Play,
  Printer,
  RotateCw,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import type { DiaryEntry, TrackerCatalogItem, WatchlistEntry } from '../types/movie';
import { tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

interface WrappedModalProps {
  year: number;
  diaryEntries: DiaryEntry[];
  watchlistItems: WatchlistEntry[];
  catalog: TrackerCatalogItem[];
  onClose: () => void;
}

const SLIDE_COUNT = 6;

export function WrappedModal({
  year,
  diaryEntries,
  watchlistItems,
  catalog,
  onClose,
}: WrappedModalProps) {
  const [slide, setSlide] = useState(0);
  const [playing, setPlaying] = useState(true);

  const stats = useMemo(() => {
    const yearLogs = diaryEntries.filter((e) => e.watchedDate.startsWith(`${year}-`));
    const sourceItems = yearLogs.length > 0 ? yearLogs : watchlistItems.filter((w) => w.watched);
    const totalTitles = sourceItems.length;
    const totalMins = sourceItems.reduce((sum, x) => sum + (x.runtime || 115), 0);
    const totalHours = Math.round(totalMins / 60);
    const rewatches = yearLogs.filter((e) => e.rewatch).length;

    const genreCounts = new Map<string, number>();
    for (const x of sourceItems) {
      for (const g of x.genreNames ?? []) {
        genreCounts.set(g, (genreCounts.get(g) ?? 0) + 1);
      }
    }
    const topGenres = [...genreCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);

    const countrySet = new Set<string>();
    const catalogMap = new Map(catalog.map((c) => [`${c.media_type}:${c.id}`, c]));
    for (const x of sourceItems) {
      const mId = 'mediaId' in x ? x.mediaId : x.id;
      const cat = catalogMap.get(`${x.media_type}:${mId}`);
      for (const c of cat?.production_countries ?? []) {
        countrySet.add(c.name);
      }
    }

    const favorites = [...watchlistItems]
      .filter((w) => (w.personalRating ?? 0) >= 8 || w.watched)
      .sort((a, b) => (b.personalRating ?? b.vote_average) - (a.personalRating ?? a.vote_average))
      .slice(0, 4);

    let archetype = 'Cinema Explorer';
    if (countrySet.size >= 4) archetype = 'Globe-Trotting Cinephile';
    else if (rewatches >= 3) archetype = 'Comfort Rewatcher';
    else if (totalHours >= 30) archetype = 'Marathon Architect';
    else if ((topGenres[0]?.[0] || '').toLowerCase().includes('sci')) archetype = 'Sci-Fi Visionary';
    else if ((topGenres[0]?.[0] || '').toLowerCase().includes('drama')) archetype = 'Prestige Enthusiast';

    return {
      totalTitles,
      totalHours,
      rewatches,
      topGenres,
      countryCount: countrySet.size,
      countries: [...countrySet].slice(0, 5),
      favorites,
      archetype,
    };
  }, [year, diaryEntries, watchlistItems, catalog]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setSlide((prev) => (prev < SLIDE_COUNT - 1 ? prev + 1 : prev));
    }, 5200);
    return () => window.clearInterval(id);
  }, [playing]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') setSlide((s) => Math.min(SLIDE_COUNT - 1, s + 1));
      else if (e.key === 'ArrowLeft') setSlide((s) => Math.max(0, s - 1));
      else if (e.key === ' ') {
        e.preventDefault();
        setPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const bgGradients = [
    'from-[#111827] via-[#0A0A0B] to-[#1f2937]',
    'from-[#0f172a] via-[#0A0A0B] to-[#14532d]/40',
    'from-[#1e1b4b]/60 via-[#0A0A0B] to-[#0f172a]',
    'from-[#3b0764]/40 via-[#0A0A0B] to-[#18181b]',
    'from-[#431407]/45 via-[#0A0A0B] to-[#18181b]',
    'from-[#052e16]/50 via-[#0A0A0B] to-[#18181b]',
  ];

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/90 p-3 backdrop-blur-md sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`${year} Year in Review Wrapped`}
      onClick={onClose}
    >
      <div
        className={`relative flex h-[620px] max-h-[92vh] w-full max-w-[410px] flex-col overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-br ${bgGradients[slide]} p-6 text-white shadow-2xl transition-all duration-500`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Story progress bars */}
        <div className="flex items-center gap-1.5">
          {Array.from({ length: SLIDE_COUNT }).map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Jump to slide ${i + 1}`}
              onClick={() => setSlide(i)}
              className="h-1 flex-1 cursor-pointer overflow-hidden rounded-full bg-white/20"
            >
              <div
                className={`h-full rounded-full bg-[var(--cinema-accent)] transition-all duration-300 ${
                  i <= slide ? 'w-full' : 'w-0'
                }`}
              />
            </button>
          ))}
        </div>

        {/* Top controls */}
        <div className="mt-4 flex items-center justify-between text-xs text-zinc-300">
          <span className="font-data uppercase tracking-[0.18em] text-[var(--cinema-accent)]">
            FM Cinema Wrapped · {year}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label={playing ? 'Pause auto-advance' : 'Play auto-advance'}
              onClick={() => setPlaying((p) => !p)}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              aria-label="Close Wrapped"
              onClick={onClose}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Slide Content */}
        <div className="flex flex-1 flex-col justify-center py-6 animate-cinema-in" key={slide}>
          {slide === 0 && (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--cinema-accent)]/20 text-[var(--cinema-accent)]">
                <Sparkles className="h-8 w-8" />
              </div>
              <p className="font-data text-xs uppercase tracking-[0.25em] text-zinc-400">
                Your Year in Film
              </p>
              <h2 className="font-display text-5xl font-black tracking-tight">{year}</h2>
              <p className="mx-auto max-w-[260px] text-sm text-zinc-300">
                Let’s rewind through the stories, worlds, and late-night favorites that shaped your screen time.
              </p>
            </div>
          )}

          {slide === 1 && (
            <div className="space-y-5 text-center">
              <Clock className="mx-auto h-10 w-10 text-[var(--cinema-accent)]" />
              <p className="font-data text-xs uppercase tracking-[0.2em] text-zinc-400">
                Time in the Theater
              </p>
              <div>
                <p className="font-display text-6xl font-black text-[var(--cinema-accent)]">
                  {stats.totalHours}h
                </p>
                <p className="mt-2 text-base font-medium text-white">
                  across {stats.totalTitles} logged {stats.totalTitles === 1 ? 'title' : 'titles'}
                </p>
              </div>
              <p className="mx-auto max-w-[270px] text-xs text-zinc-400">
                That’s roughly {Math.max(1, Math.round(stats.totalHours / 2))} feature-length nights of pure escapism.
              </p>
            </div>
          )}

          {slide === 2 && (
            <div className="space-y-5">
              <div className="text-center">
                <Flame className="mx-auto h-10 w-10 text-[var(--cinema-accent)]" />
                <p className="font-data mt-3 text-xs uppercase tracking-[0.2em] text-zinc-400">
                  Signature Genres
                </p>
                <h2 className="font-display mt-1 text-3xl font-bold">
                  {stats.topGenres[0]?.[0] || 'Eclectic Cinema'}
                </h2>
              </div>
              <div className="space-y-3 pt-2">
                {(stats.topGenres.length > 0 ? stats.topGenres : [['Sci-Fi', 1], ['Drama', 1]]).map(([genre, count], idx) => (
                  <div key={String(genre)} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3">
                    <span className="font-display text-sm font-semibold">
                      #{idx + 1} {genre}
                    </span>
                    <span className="font-data text-xs font-bold text-[var(--cinema-accent)]">
                      {count}×
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {slide === 3 && (
            <div className="space-y-5 text-center">
              <Globe className="mx-auto h-10 w-10 text-[var(--cinema-accent)]" />
              <p className="font-data text-xs uppercase tracking-[0.2em] text-zinc-400">
                Global Footprint
              </p>
              <p className="font-display text-5xl font-black text-[var(--cinema-accent)]">
                {stats.countryCount} {stats.countryCount === 1 ? 'Country' : 'Countries'}
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                {(stats.countries.length > 0 ? stats.countries : ['Explore Passport to collect stamps!']).map((c) => (
                  <span key={c} className="rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium">
                    {c}
                  </span>
                ))}
              </div>
              <p className="inline-flex items-center justify-center gap-1.5 text-xs text-zinc-300">
                <RotateCw className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
                <span>{stats.rewatches} rewatches logged in {year}</span>
              </p>
            </div>
          )}

          {slide === 4 && (
            <div className="space-y-4 text-center">
              <p className="font-data text-xs uppercase tracking-[0.2em] text-zinc-400">
                Top Highlights
              </p>
              <h2 className="font-display text-2xl font-bold">Your Standout Lineup</h2>
              {stats.favorites.length > 0 ? (
                <div className="grid grid-cols-2 gap-3 pt-1">
                  {stats.favorites.map((m) => (
                    <div key={`${m.media_type}:${m.id}`} className="overflow-hidden rounded-xl border border-white/15 bg-black/40">
                      <div className="aspect-[2/3]">
                        <SafeImage
                          src={tmdbImageUrl(m.poster_path, 'w342')}
                          alt={m.title}
                          label={m.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <p className="truncate px-2 py-1.5 text-[11px] font-semibold">{m.title}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-zinc-300">
                  Rate or mark movies watched to spotlight your favorite posters here!
                </p>
              )}
            </div>
          )}

          {slide === 5 && (
            <div className="space-y-5 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--cinema-accent)] text-[#0A0A0B]">
                <Trophy className="h-8 w-8" />
              </div>
              <p className="font-data text-xs uppercase tracking-[0.2em] text-zinc-400">
                Your Cinephile Archetype
              </p>
              <h2 className="font-display text-3xl font-black text-[var(--cinema-accent)]">
                {stats.archetype}
              </h2>
              <p className="text-xs text-zinc-300">
                {stats.totalTitles} titles · {stats.totalHours}h watched · {stats.countryCount} passport stamps
              </p>
              <div className="flex items-center justify-center gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-[var(--cinema-accent)] px-4 text-xs font-bold text-[#0A0A0B]"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print Report</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSlide(0)}
                  className="h-10 cursor-pointer rounded-xl border border-white/20 px-4 text-xs font-semibold text-white hover:bg-white/10"
                >
                  Replay
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Prev / Next */}
        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            disabled={slide === 0}
            onClick={() => setSlide((s) => Math.max(0, s - 1))}
            className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg bg-white/10 px-3 text-xs font-medium disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Back</span>
          </button>
          <span className="font-data text-[11px] text-zinc-400">
            {slide + 1} / {SLIDE_COUNT}
          </span>
          <button
            type="button"
            disabled={slide === SLIDE_COUNT - 1}
            onClick={() => setSlide((s) => Math.min(SLIDE_COUNT - 1, s + 1))}
            className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg bg-[var(--cinema-accent)] px-3 text-xs font-bold text-[#0A0A0B] disabled:opacity-30"
          >
            <span>Next</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
