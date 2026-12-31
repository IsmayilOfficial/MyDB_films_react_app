import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Compass,
  Flag,
  Play,
  Plus,
  Share2,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import type { MediaType, MovieSummary, WatchlistEntry } from '../types/movie';
import { BUILTIN_CHALLENGES, type ChallengeRef, type CuratedChallenge } from '../lib/challenges';
import { buildChallengeShareUrl, formatYear, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

interface ChallengesViewProps {
  customChallenges: CuratedChallenge[];
  isChecked: (challengeId: string, id: number, type: MediaType) => boolean;
  onToggleCheck: (challengeId: string, id: number, type: MediaType) => void;
  onCreateChallenge: (title: string, subtitle: string, refs: ChallengeRef[], color?: string) => void;
  onDeleteChallenge: (challengeId: string) => void;
  catalogPool: MovieSummary[];
  watchlistItems: WatchlistEntry[];
  onOpenDetails: (id: number, type: MediaType) => void;
  onPlayTrailers: (title: string, items: MovieSummary[]) => void;
  onSendToWheel: (items: MovieSummary[]) => void;
}

const COLOR_OPTIONS = ['#A3E635', '#F59E0B', '#38BDF8', '#F43F5E', '#A78BFA'];

export function ChallengesView({
  customChallenges,
  isChecked,
  onToggleCheck,
  onCreateChallenge,
  onDeleteChallenge,
  catalogPool,
  watchlistItems,
  onOpenDetails,
  onPlayTrailers,
  onSendToWheel,
}: ChallengesViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showCreator, setShowCreator] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newColor, setNewColor] = useState(COLOR_OPTIONS[0]);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);

  const itemLookup = useMemo(() => {
    const map = new Map<string, MovieSummary>();
    for (const item of [...catalogPool, ...watchlistItems]) {
      const t: MediaType = item.media_type === 'tv' ? 'tv' : 'movie';
      map.set(`${t}:${item.id}`, { ...item, media_type: t });
    }
    return map;
  }, [catalogPool, watchlistItems]);

  const watchedSet = useMemo(() => {
    const set = new Set<string>();
    for (const w of watchlistItems) {
      if (w.watched) set.add(`${w.media_type}:${w.id}`);
    }
    return set;
  }, [watchlistItems]);

  const allChallenges = useMemo(
    () => [...customChallenges, ...BUILTIN_CHALLENGES],
    [customChallenges]
  );

  const completedTotal = useMemo(() => {
    return allChallenges.filter((c) => {
      if (c.refs.length === 0) return false;
      return c.refs.every(
        (r) => isChecked(c.id, r.id, r.media_type) || watchedSet.has(`${r.media_type}:${r.id}`)
      );
    }).length;
  }, [allChallenges, isChecked, watchedSet]);

  const handleShare = async (challenge: CuratedChallenge) => {
    const url = buildChallengeShareUrl(challenge.title, challenge.subtitle, challenge.refs);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(challenge.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopiedId(null);
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || selectedKeys.length === 0) return;
    const refs: ChallengeRef[] = selectedKeys.map((k) => {
      const [type, idStr] = k.split(':');
      return { media_type: type === 'tv' ? 'tv' : 'movie', id: Number(idStr) };
    });
    onCreateChallenge(newTitle, newSubtitle, refs, newColor);
    setNewTitle('');
    setNewSubtitle('');
    setSelectedKeys([]);
    setShowCreator(false);
  };

  const toggleSelectKey = (k: string) => {
    setSelectedKeys((prev) =>
      prev.includes(k) ? prev.filter((x) => x !== k) : prev.length < 16 ? [...prev, k] : prev
    );
  };

  const pickerPool = useMemo(
    () => [...itemLookup.values()].sort((a, b) => a.title.localeCompare(b.title)),
    [itemLookup]
  );

  return (
    <section className="mx-auto max-w-[1280px] space-y-8 px-5 py-10 pb-24 sm:px-8 md:pb-16 animate-cinema-in">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--cinema-border)] pb-6">
        <div>
          <p className="font-data text-xs font-semibold uppercase tracking-[0.14em] text-[var(--cinema-accent)]">
            Guided Watchlists
          </p>
          <h1 className="font-display mt-1 flex items-center gap-3 text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
            <Flag className="h-7 w-7 text-[var(--cinema-accent)]" />
            <span>Marathons &amp; Challenges</span>
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--cinema-muted)]">
            Check off curated film marathons, build shareable playlists, or launch a back-to-back
            trailer queue. Titles already marked watched in your Watchlist count automatically.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="font-data rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-4 py-2 text-xs text-[var(--cinema-muted)]">
            Completed: <span className="font-bold text-[var(--cinema-accent)]">{completedTotal}/{allChallenges.length}</span>
          </div>
          <button
            type="button"
            onClick={() => setShowCreator((prev) => !prev)}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-[var(--cinema-accent)] px-4 text-xs font-semibold text-[var(--cinema-accent-ink)] hover:bg-[var(--cinema-accent-bright)]"
          >
            {showCreator ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            <span>{showCreator ? 'Close' : 'New Playlist'}</span>
          </button>
        </div>
      </div>

      {showCreator && (
        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-2xl border border-[var(--cinema-accent)]/50 bg-[var(--cinema-surface)] p-5 sm:p-6"
        >
          <h2 className="font-display text-lg font-semibold text-[var(--cinema-ink)]">
            Create Shareable Marathon Playlist
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              maxLength={60}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Playlist title (e.g., Rainy Sunday Double Feature)"
              className="h-10 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-sm text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
            />
            <input
              type="text"
              maxLength={120}
              value={newSubtitle}
              onChange={(e) => setNewSubtitle(e.target.value)}
              placeholder="Short description (optional)"
              className="h-10 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-sm text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs text-[var(--cinema-muted)]">Accent Color:</span>
            {COLOR_OPTIONS.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`Select color ${hex}`}
                onClick={() => setNewColor(hex)}
                className={`h-6 w-6 cursor-pointer rounded-full border-2 ${
                  newColor === hex ? 'border-[var(--cinema-ink)] scale-110' : 'border-transparent'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
            <span className="font-data ml-auto text-xs text-[var(--cinema-muted)]">
              {selectedKeys.length}/16 selected
            </span>
          </div>

          <div className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-3 sm:grid-cols-3 md:grid-cols-4">
            {pickerPool.map((item) => {
              const t: MediaType = item.media_type === 'tv' ? 'tv' : 'movie';
              const k = `${t}:${item.id}`;
              const active = selectedKeys.includes(k);
              return (
                <button
                  key={`cp-${k}`}
                  type="button"
                  onClick={() => toggleSelectKey(k)}
                  className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors ${
                    active
                      ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] font-semibold text-[var(--cinema-ink)]'
                      : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                  }`}
                >
                  <span className="truncate">{item.title}</span>
                  {active && <Check className="h-3.5 w-3.5 shrink-0 text-[var(--cinema-accent)]" />}
                </button>
              );
            })}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!newTitle.trim() || selectedKeys.length === 0}
              className="h-10 cursor-pointer rounded-lg bg-[var(--cinema-accent)] px-5 text-sm font-semibold text-[var(--cinema-accent-ink)] disabled:opacity-50"
            >
              Create Playlist
            </button>
          </div>
        </form>
      )}

      <div className="space-y-6">
        {allChallenges.map((challenge) => {
          const resolvedItems = challenge.refs
            .map((ref) => itemLookup.get(`${ref.media_type}:${ref.id}`))
            .filter((x): x is MovieSummary => Boolean(x));

          const doneCount = challenge.refs.filter(
            (r) => isChecked(challenge.id, r.id, r.media_type) || watchedSet.has(`${r.media_type}:${r.id}`)
          ).length;
          const totalCount = challenge.refs.length;
          const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
          const isComplete = totalCount > 0 && doneCount >= totalCount;
          const unwatchedItems = resolvedItems.filter((item) => {
            const t: MediaType = item.media_type === 'tv' ? 'tv' : 'movie';
            return !isChecked(challenge.id, item.id, t) && !watchedSet.has(`${t}:${item.id}`);
          });

          return (
            <article
              key={challenge.id}
              className="overflow-hidden rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)]"
            >
              <div
                className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--cinema-border)] p-5 sm:p-6"
                style={{ borderTop: `3px solid ${challenge.themeColor}` }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-xl font-bold text-[var(--cinema-ink)]">
                      {challenge.title}
                    </h2>
                    {challenge.custom && (
                      <span className="font-data rounded-md bg-[var(--cinema-surface-hover)] px-2 py-0.5 text-[10px] font-semibold text-[var(--cinema-muted)]">
                        Custom
                      </span>
                    )}
                    {isComplete && (
                      <span className="font-data inline-flex items-center gap-1 rounded-md bg-[var(--cinema-accent)]/15 px-2 py-0.5 text-[10px] font-bold text-[var(--cinema-accent)]">
                        <Trophy className="h-3 w-3" /> Complete
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-[var(--cinema-muted)]">{challenge.subtitle}</p>
                  <div className="mt-3 flex max-w-sm items-center gap-3">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--cinema-surface-subtle)]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: challenge.themeColor }}
                      />
                    </div>
                    <span className="font-data text-xs font-semibold text-[var(--cinema-ink)]">
                      {doneCount}/{totalCount} ({pct}%)
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {resolvedItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onPlayTrailers(challenge.title, resolvedItems)}
                      className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--cinema-accent)] px-3.5 text-xs font-semibold text-[var(--cinema-accent-ink)] hover:bg-[var(--cinema-accent-bright)]"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>Trailer Queue</span>
                    </button>
                  )}
                  {unwatchedItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onSendToWheel(unwatchedItems)}
                      className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
                    >
                      <Compass className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
                      <span>Wheel</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleShare(challenge)}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
                  >
                    {copiedId === challenge.id ? (
                      <Check className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
                    ) : (
                      <Share2 className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedId === challenge.id ? 'Link Copied' : 'Share'}</span>
                  </button>
                  {challenge.custom && (
                    <button
                      type="button"
                      aria-label={`Delete ${challenge.title}`}
                      onClick={() => onDeleteChallenge(challenge.id)}
                      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:border-red-400 hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {challenge.refs.map((ref) => {
                  const key = `${ref.media_type}:${ref.id}`;
                  const item = itemLookup.get(key);
                  const done = isChecked(challenge.id, ref.id, ref.media_type) || watchedSet.has(key);
                  if (!item) return null;
                  return (
                    <div key={key} className="group flex flex-col">
                      <div
                        className={`relative aspect-[2/3] overflow-hidden rounded-xl border transition-all ${
                          done ? 'border-[var(--cinema-accent)]/80' : 'border-[var(--cinema-border)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onOpenDetails(item.id, ref.media_type)}
                          className="block h-full w-full cursor-pointer"
                        >
                          <SafeImage
                            src={tmdbImageUrl(item.poster_path, 'w342')}
                            alt={item.title}
                            label={item.title}
                            className={`h-full w-full object-cover transition-all ${
                              done ? 'opacity-65 grayscale-[30%]' : 'group-hover:scale-[1.03]'
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleCheck(challenge.id, ref.id, ref.media_type)}
                          aria-label={done ? `Uncheck ${item.title}` : `Mark ${item.title} completed`}
                          className={`absolute right-2 top-2 flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border backdrop-blur-md transition-colors ${
                            done
                              ? 'border-[#A3E635] bg-[#A3E635] text-[#0A0A0B]'
                              : 'border-white/30 bg-black/70 text-white hover:border-[#A3E635]'
                          }`}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenDetails(item.id, ref.media_type)}
                        className="mt-2 cursor-pointer text-left"
                      >
                        <p className="truncate text-xs font-semibold text-[var(--cinema-ink)] group-hover:text-[var(--cinema-accent)]">
                          {item.title}
                        </p>
                        <p className="font-data text-[10px] text-[var(--cinema-faint)]">
                          {ref.media_type === 'tv' ? 'TV' : 'Movie'}
                          {formatYear(item.release_date) ? ` · ${formatYear(item.release_date)}` : ''}
                        </p>
                      </button>
                    </div>
                  );
                })}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
