import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CalendarPlus,
  Check,
  Play,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { formatYear, tmdbImageUrl } from '../lib/format';
import type { MediaType, MovieSummary, TrackerCatalogItem } from '../types/movie';
import { SafeImage } from './SafeImage';

interface MoodFinderModalProps {
  isOpen: boolean;
  onClose: () => void;
  catalog: TrackerCatalogItem[];
  watchlistItems: MovieSummary[];
  isSaved: (id: number, type: MediaType) => boolean;
  onToggleWatchlist: (movie: MovieSummary) => void;
  onOpenDetails: (id: number, type: MediaType, playTrailer?: boolean) => void;
  onScheduleTonight?: (movie: MovieSummary) => void;
}

type Company = 'solo' | 'date' | 'friends' | 'family';
type Vibe = 'adrenaline' | 'mind' | 'warm' | 'dark' | 'laughs' | 'prestige';
type TimeBudget = 'quick' | 'standard' | 'epic' | 'series';
type EraPref = 'new' | 'modern' | 'classic';

interface ScoredPick {
  item: TrackerCatalogItem;
  matchPct: number;
  reasons: string[];
}

export function MoodFinderModal({
  isOpen,
  onClose,
  catalog,
  watchlistItems,
  isSaved,
  onToggleWatchlist,
  onOpenDetails,
  onScheduleTonight,
}: MoodFinderModalProps) {
  const [step, setStep] = useState(0);
  const [company, setCompany] = useState<Company>('solo');
  const [vibe, setVibe] = useState<Vibe>('adrenaline');
  const [budget, setBudget] = useState<TimeBudget>('standard');
  const [era, setEra] = useState<EraPref>('new');
  const [watchlistOnly, setWatchlistOnly] = useState(false);
  const [pageOffset, setPageOffset] = useState(0);

  const watchlistKeySet = useMemo(
    () => new Set(watchlistItems.map((w) => `${w.media_type === 'tv' ? 'tv' : 'movie'}:${w.id}`)),
    [watchlistItems]
  );

  const ranked = useMemo<ScoredPick[]>(() => {
    const pool = watchlistOnly && watchlistItems.length > 0
      ? catalog.filter((c) => watchlistKeySet.has(`${c.media_type}:${c.id}`))
      : catalog;

    const scored = pool.map((item) => {
      let score = 50;
      const reasons: string[] = [];
      const text = `${item.title} ${item.overview} ${item.genres.join(' ')}`.toLowerCase();
      const year = Number((item.release_date || '').slice(0, 4)) || 2020;

      // Media type & runtime budget
      if (budget === 'series') {
        if (item.media_type === 'tv') {
          score += 24;
          reasons.push('Bingeable series');
        } else score -= 18;
      } else {
        if (item.media_type === 'movie') score += 12;
        if (budget === 'quick' && item.runtime > 0 && item.runtime <= 105) {
          score += 18;
          reasons.push(`Quick ${item.runtime}m watch`);
        } else if (budget === 'standard' && item.runtime > 0 && item.runtime <= 135) {
          score += 12;
        } else if (budget === 'epic' && item.runtime >= 135) {
          score += 16;
          reasons.push('Epic scope');
        }
      }

      // Vibe match
      const vibeMap: Record<Vibe, RegExp> = {
        adrenaline: /action|adventure|sci-fi|science fiction|war|battle|spider|dune|avengers|demon|thriller/,
        mind: /mystery|sci-fi|science fiction|thriller|time|secret|dream|twist|psychological/,
        warm: /family|comedy|romance|holiday|hope|heart|friend|animation|home/,
        dark: /horror|crime|dark|killer|ghost|knight|mystery|war|wolf/,
        laughs: /comedy|family|animation|adventure|fun|holiday/,
        prestige: /drama|history|classic|award|prison|redemption|king|life/,
      };
      if (vibeMap[vibe].test(text)) {
        score += 22;
        reasons.push(`Matches ${vibe} mood`);
      }

      // Company match
      if (company === 'family' && /family|animation|adventure|home|lion/.test(text)) {
        score += 16;
        reasons.push('Family-friendly pick');
      } else if (company === 'friends' && /action|comedy|horror|thriller|spider|avengers/.test(text)) {
        score += 12;
        reasons.push('Great crowd-pleaser');
      } else if (company === 'date' && /drama|romance|mystery|comedy|music/.test(text)) {
        score += 12;
        reasons.push('Date-night vibe');
      } else if (company === 'solo' && item.vote_average >= 7.8) {
        score += 10;
        reasons.push('Critically acclaimed');
      }

      // Era match
      if (era === 'new' && year >= 2020) {
        score += 10;
        reasons.push('Recent release');
      } else if (era === 'modern' && year >= 2000 && year < 2020) {
        score += 10;
        reasons.push('Modern classic');
      } else if (era === 'classic' && year < 2000) {
        score += 14;
        reasons.push('Timeless classic');
      }

      // Quality boost
      score += Math.min(12, Math.round(item.vote_average));
      if (reasons.length === 0 && item.genres[0]) reasons.push(item.genres[0]);

      return {
        item,
        matchPct: Math.max(52, Math.min(99, score)),
        reasons: reasons.slice(0, 2),
      };
    });

    return scored.sort((a, b) => b.matchPct - a.matchPct || b.item.vote_average - a.item.vote_average);
  }, [budget, catalog, company, era, vibe, watchlistItems.length, watchlistKeySet, watchlistOnly]);

  if (!isOpen) return null;

  const topThree = ranked.slice(pageOffset, pageOffset + 3).length > 0
    ? ranked.slice(pageOffset, pageOffset + 3)
    : ranked.slice(0, 3);

  const resetAll = () => {
    setStep(0);
    setPageOffset(0);
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="What to Watch Mood Finder Wizard"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-1.5 w-full bg-[var(--cinema-bg)]">
          <div
            className="h-full bg-[var(--cinema-accent)] transition-all duration-300"
            style={{ width: `${step < 4 ? ((step + 1) / 4) * 85 : 100}%` }}
          />
        </div>

        <div className="p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4 border-b border-[var(--cinema-border)] pb-4">
            <div>
              <p className="font-data inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--cinema-accent)]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>{step < 4 ? `Mood Finder · Step ${step + 1} of 4` : 'Your Tailored Picks'}</span>
              </p>
              <h2 className="font-display mt-1 text-2xl font-bold text-[var(--cinema-ink)]">
                {step === 0 && 'Who are you watching with tonight?'}
                {step === 1 && 'What vibe are you craving?'}
                {step === 2 && 'How much time do you have?'}
                {step === 3 && 'Pick your era & source'}
                {step === 4 && 'Top 3 Matches For Tonight'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close mood finder"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-6">
            {step === 0 && (
              <div className="grid gap-3 sm:grid-cols-2">
                {(
                  [
                    { id: 'solo', label: 'Solo Escape', desc: 'Deep focus, high-rated gems & immersive worlds' },
                    { id: 'date', label: 'Date Night', desc: 'Engaging stories, charm, drama or slick mystery' },
                    { id: 'friends', label: 'Friends Night', desc: 'Crowd-pleasers, thrills, action & big laughs' },
                    { id: 'family', label: 'Family Night', desc: 'Feel-good adventures everyone can enjoy' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setCompany(opt.id);
                      setStep(1);
                    }}
                    className={`cursor-pointer rounded-xl border p-4 text-left transition-colors ${
                      company === opt.id
                        ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)]'
                        : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] hover:border-[var(--cinema-accent)]/60'
                    }`}
                  >
                    <p className="font-display text-base font-bold text-[var(--cinema-ink)]">{opt.label}</p>
                    <p className="mt-1 text-xs text-[var(--cinema-muted)]">{opt.desc}</p>
                  </button>
                ))}
              </div>
            )}

            {step === 1 && (
              <div className="grid gap-3 sm:grid-cols-3">
                {(
                  [
                    { id: 'adrenaline', label: 'Adrenaline', desc: 'Action, sci-fi & high stakes' },
                    { id: 'mind', label: 'Mind-Bending', desc: 'Twists, mysteries & smart plots' },
                    { id: 'warm', label: 'Heartwarming', desc: 'Cozy, uplifting & joyful' },
                    { id: 'dark', label: 'Dark & Tense', desc: 'Suspense, crime & chills' },
                    { id: 'laughs', label: 'Easy Laughs', desc: 'Light, witty & fun' },
                    { id: 'prestige', label: 'Prestige Drama', desc: 'Award-worthy storytelling' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setVibe(opt.id);
                      setStep(2);
                    }}
                    className={`cursor-pointer rounded-xl border p-4 text-left transition-colors ${
                      vibe === opt.id
                        ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)]'
                        : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] hover:border-[var(--cinema-accent)]/60'
                    }`}
                  >
                    <p className="font-display text-base font-bold text-[var(--cinema-ink)]">{opt.label}</p>
                    <p className="mt-1 text-xs text-[var(--cinema-muted)]">{opt.desc}</p>
                  </button>
                ))}
              </div>
            )}

            {step === 2 && (
              <div className="grid gap-3 sm:grid-cols-2">
                {(
                  [
                    { id: 'quick', label: 'Quick Watch', desc: 'Tight & punchy (~90–105 min)' },
                    { id: 'standard', label: 'Feature Night', desc: 'Classic pacing (up to ~135 min)' },
                    { id: 'epic', label: 'Epic Event', desc: 'Big-screen immersion (2h+)' },
                    { id: 'series', label: 'Series Binge', desc: 'Start a gripping TV show instead' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setBudget(opt.id);
                      setStep(3);
                    }}
                    className={`cursor-pointer rounded-xl border p-4 text-left transition-colors ${
                      budget === opt.id
                        ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)]'
                        : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] hover:border-[var(--cinema-accent)]/60'
                    }`}
                  >
                    <p className="font-display text-base font-bold text-[var(--cinema-ink)]">{opt.label}</p>
                    <p className="mt-1 text-xs text-[var(--cinema-muted)]">{opt.desc}</p>
                  </button>
                ))}
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                <div className="grid gap-3 sm:grid-cols-3">
                  {(
                    [
                      { id: 'new', label: 'Fresh (2020s)', desc: 'Modern hits & new buzz' },
                      { id: 'modern', label: '2000s–2010s', desc: 'Modern classics & icons' },
                      { id: 'classic', label: 'Classic / Any', desc: 'Timeless cinema legends' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setEra(opt.id)}
                      className={`cursor-pointer rounded-xl border p-4 text-left transition-colors ${
                        era === opt.id
                          ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)]'
                          : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] hover:border-[var(--cinema-accent)]/60'
                      }`}
                    >
                      <p className="font-display text-base font-bold text-[var(--cinema-ink)]">{opt.label}</p>
                      <p className="mt-1 text-xs text-[var(--cinema-muted)]">{opt.desc}</p>
                    </button>
                  ))}
                </div>

                {watchlistItems.length > 0 && (
                  <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-3.5 text-sm text-[var(--cinema-ink)]">
                    <input
                      type="checkbox"
                      checked={watchlistOnly}
                      onChange={(e) => setWatchlistOnly(e.target.checked)}
                      className="accent-[var(--cinema-accent)]"
                    />
                    <span>Pick only from my saved Watchlist ({watchlistItems.length} titles)</span>
                  </label>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setPageOffset(0);
                    setStep(4);
                  }}
                  className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--cinema-accent)] px-6 text-sm font-semibold text-[var(--cinema-accent-ink)]"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Reveal My Top 3 Matches</span>
                </button>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-5">
                <div className="grid gap-4 md:grid-cols-3">
                  {topThree.map(({ item, matchPct, reasons }, i) => {
                    const saved = isSaved(item.id, item.media_type);
                    return (
                      <article
                        key={`${item.media_type}:${item.id}`}
                        className={`flex flex-col overflow-hidden rounded-2xl border bg-[var(--cinema-bg)] ${
                          i === 0 ? 'border-[var(--cinema-accent)]' : 'border-[var(--cinema-border)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onOpenDetails(item.id, item.media_type, false);
                            onClose();
                          }}
                          className="relative aspect-[2/3] w-full cursor-pointer overflow-hidden bg-[var(--cinema-surface-subtle)]"
                        >
                          <SafeImage
                            src={tmdbImageUrl(item.poster_path, 'w342')}
                            alt={item.title}
                            label={item.title}
                            className="h-full w-full object-cover"
                          />
                          <span className="font-data absolute left-2.5 top-2.5 rounded-md bg-[var(--cinema-accent)] px-2 py-0.5 text-[11px] font-bold text-[var(--cinema-accent-ink)]">
                            {matchPct}% match
                          </span>
                        </button>
                        <div className="flex flex-1 flex-col p-3.5">
                          <h3 className="truncate font-display text-base font-bold text-[var(--cinema-ink)]">
                            {item.title}
                          </h3>
                          <p className="font-data mt-0.5 text-[11px] text-[var(--cinema-muted)]">
                            {item.media_type === 'tv' ? 'TV' : 'Film'} · {formatYear(item.release_date) || '—'} · ★ {item.vote_average.toFixed(1)}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-1">
                            {reasons.map((r) => (
                              <span
                                key={r}
                                className="rounded bg-[var(--cinema-surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--cinema-muted)]"
                              >
                                {r}
                              </span>
                            ))}
                          </div>
                          <div className="mt-auto flex items-center gap-1.5 pt-3">
                            <button
                              type="button"
                              onClick={() => {
                                onOpenDetails(item.id, item.media_type, true);
                                onClose();
                              }}
                              title="Play trailer"
                              className="inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg bg-[var(--cinema-accent)] text-xs font-semibold text-[var(--cinema-accent-ink)]"
                            >
                              <Play className="h-3 w-3 fill-current" />
                              <span>Trailer</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onToggleWatchlist(item)}
                              aria-label={saved ? 'Saved' : 'Save to Watchlist'}
                              title={saved ? 'Saved' : 'Save'}
                              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border ${
                                saved
                                  ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                                  : 'border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)]'
                              }`}
                            >
                              {saved ? <Check className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                            </button>
                            {onScheduleTonight && (
                              <button
                                type="button"
                                onClick={() => onScheduleTonight(item)}
                                title="Schedule Tonight"
                                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-accent)]"
                              >
                                <CalendarPlus className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--cinema-border)] pt-4">
                  <button
                    type="button"
                    onClick={resetAll}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] px-3.5 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Start Over</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPageOffset((p) => (p + 3 >= ranked.length ? 0 : p + 3))}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--cinema-accent)] px-4 text-xs font-semibold text-[var(--cinema-accent-ink)]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Show Next 3 Matches</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {step > 0 && step < 4 && (
            <div className="mt-6 flex items-center justify-between border-t border-[var(--cinema-border)] pt-4">
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 text-xs font-medium text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(4, s + 1))}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] px-3.5 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
              >
                <span>Skip Step</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
