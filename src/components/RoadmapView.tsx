import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Check,
  CheckCheck,
  Compass,
  GitBranch,
  Layers,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type { MediaType, MovieSummary, TrackerCatalogItem, WatchlistEntry } from '../types/movie';
import { formatYear, tmdbImageUrl } from '../lib/format';
import { formatTotalDuration } from '../lib/recommendations';
import { ProgressRing } from './ProgressRing';
import { SafeImage } from './SafeImage';

interface RoadmapViewProps {
  catalog: TrackerCatalogItem[];
  watchlistItems: WatchlistEntry[];
  checkedKeys: string[];
  isSaved: (id: number, type: MediaType) => boolean;
  onToggleWatchlist: (movie: MovieSummary) => void;
  onToggleChecked: (id: number, type: MediaType) => void;
  onBatchSetChecked: (items: Array<{ id: number; media_type: MediaType }>, checked: boolean) => void;
  onOpenDetails: (id: number, type: MediaType) => void;
  onPlayTrailers: (title: string, items: MovieSummary[]) => void;
  onAddManyToWatchlist?: (items: MovieSummary[]) => number;
  onNotify?: (msg: string) => void;
}

type OrderMode = 'release' | 'chronological';

interface RoadmapStop {
  key: string; // "movie:123" | "tv:456"
  phase: string;
  storyRank: number;
  note: string;
  essential?: boolean;
}

interface CuratedUniverse {
  id: string;
  title: string;
  badge: string;
  tagline: string;
  stops: RoadmapStop[];
}

const CURATED_UNIVERSES: CuratedUniverse[] = [
  {
    id: 'superhero-multiverse',
    title: 'Superhero & Multiverse Saga',
    badge: 'Marvel · DC Universe',
    tagline: 'Bridge street-level vigilantes with multiverse-level crossover events.',
    stops: [
      { key: 'movie:1560520', phase: 'Phase I · Origins', storyRank: 1, essential: true, note: 'Street-level detective foundations before the wider multiverse.' },
      { key: 'movie:969681', phase: 'Phase II · Street & Web', storyRank: 2, essential: true, note: 'New status quo sets up dimensional cracks across Manhattan.' },
      { key: 'movie:1003596', phase: 'Phase III · Multiverse Event', storyRank: 3, essential: true, note: 'Culminating ensemble crossover uniting fractured timelines.' },
    ],
  },
  {
    id: 'scifi-fantasy-chronicle',
    title: 'Mythic Sci-Fi & Fantasy Odyssey',
    badge: 'Worldbuilding Saga',
    tagline: 'From desert empires and bending realms to high-stakes anime arcs.',
    stops: [
      { key: 'movie:980431', phase: 'Act I · Elemental Lore', storyRank: 1, note: 'Classic mythic worldbuilding and coming-of-age destiny.' },
      { key: 'movie:1170608', phase: 'Act II · Galactic Empire', storyRank: 2, essential: true, note: 'Operatic sci-fi politics and desert prophecy.' },
      { key: 'tv:224377', phase: 'Act III · Serialized Arc', storyRank: 3, note: 'Deep multi-episode lore expansion and faction intrigue.' },
      { key: 'movie:1311031', phase: 'Act IV · Final Citadel', storyRank: 4, essential: true, note: 'High-kinetic climax with razor-sharp choreography.' },
    ],
  },
  {
    id: 'prestige-crime-canon',
    title: 'Prestige Crime & Antihero Canon',
    badge: 'Gritty Drama',
    tagline: 'Follow moral descent, prison survival, and obsessive cat-and-mouse chases.',
    stops: [
      { key: 'movie:278', phase: 'Prologue · Redemption', storyRank: 1, essential: true, note: 'Foundational prison drama about patience and hope.' },
      { key: 'tv:1396', phase: 'Chapters 1–5 · Empire', storyRank: 2, essential: true, note: 'Slow-burn transformation from chemistry teacher to kingpin.' },
      { key: 'tv:259909', phase: 'Sequel Era · Dark Passenger', storyRank: 3, note: 'Return to familiar shadows with sharper modern tension.' },
      { key: 'movie:1457866', phase: 'Epilogue · Hollywood Noir', storyRank: 4, note: 'Character-driven coda soaked in nostalgic tension.' },
    ],
  },
  {
    id: 'animation-family-roadmap',
    title: 'Animated Worlds & Family Classics',
    badge: 'All-Ages Marathon',
    tagline: 'Holiday slapstick, savanna royalty, and fresh animated adventures.',
    stops: [
      { key: 'movie:771', phase: 'Opening Reel · Classic', storyRank: 1, essential: true, note: 'Timeless seasonal crowd-pleaser to kick off movie night.' },
      { key: 'movie:420818', phase: 'Centerpiece · Kingdom', storyRank: 2, essential: true, note: 'Musical spectacle and sweeping savanna drama.' },
      { key: 'movie:940009', phase: 'Modern Chapter · Noir', storyRank: 3, note: 'Stylized retro-futuristic detective animation.' },
      { key: 'movie:1007757', phase: 'Finale · Comedy', storyRank: 4, note: 'High-energy family swap caper.' },
    ],
  },
  {
    id: 'action-thriller-gauntlet',
    title: 'Adrenaline & Action Gauntlet',
    badge: 'High Octane',
    tagline: 'Escalate from jungle mayhem to relentless covert tactical ops.',
    stops: [
      { key: 'movie:1260649', phase: 'Stage 1 · Adventure', storyRank: 1, note: 'Ensemble jungle chaos with comedic momentum.' },
      { key: 'movie:1562642', phase: 'Stage 2 · Tactical Ops', storyRank: 2, essential: true, note: 'Precision espionage and relentless pacing.' },
      { key: 'movie:1145110', phase: 'Stage 3 · Royalty & Steel', storyRank: 3, note: 'High-stakes historical clash.' },
      { key: 'movie:1421903', phase: 'Stage 4 · Midnight Horror', storyRank: 4, note: 'Folklore thriller finale for late-night stamina.' },
    ],
  },
];

interface ResolvedStop {
  item: TrackerCatalogItem;
  phase: string;
  storyRank: number;
  note: string;
  essential: boolean;
}

interface ResolvedRoadmap {
  id: string;
  title: string;
  badge: string;
  tagline: string;
  stops: ResolvedStop[];
}

export function RoadmapView({
  catalog,
  watchlistItems,
  checkedKeys,
  isSaved,
  onToggleWatchlist,
  onToggleChecked,
  onBatchSetChecked,
  onOpenDetails,
  onPlayTrailers,
  onAddManyToWatchlist,
  onNotify,
}: RoadmapViewProps) {
  const [orderMode, setOrderMode] = useState<OrderMode>('release');
  const [selectedId, setSelectedId] = useState<string>(CURATED_UNIVERSES[0].id);

  const watchedSet = useMemo(() => {
    const s = new Set<string>(checkedKeys);
    for (const w of watchlistItems) {
      if (w.watched) s.add(`${w.media_type}:${w.id}`);
    }
    return s;
  }, [checkedKeys, watchlistItems]);

  const roadmaps: ResolvedRoadmap[] = useMemo(() => {
    const byKey = new Map(catalog.map((c) => [`${c.media_type}:${c.id}`, c]));
    const curated: ResolvedRoadmap[] = CURATED_UNIVERSES.map((u) => {
      const stops: ResolvedStop[] = [];
      for (const s of u.stops) {
        const match = byKey.get(s.key);
        if (match) {
          stops.push({
            item: match,
            phase: s.phase,
            storyRank: s.storyRank,
            note: s.note,
            essential: Boolean(s.essential),
          });
        }
      }
      return { id: u.id, title: u.title, badge: u.badge, tagline: u.tagline, stops };
    }).filter((r) => r.stops.length > 0);

    // Dynamically include any TMDb collection with >= 2 catalog entries
    const colMap = new Map<string, TrackerCatalogItem[]>();
    for (const item of catalog) {
      if (!item.collection) continue;
      const arr = colMap.get(item.collection.name) ?? [];
      arr.push(item);
      colMap.set(item.collection.name, arr);
    }
    const dynamicCollections: ResolvedRoadmap[] = [...colMap.entries()]
      .filter(([, items]) => items.length >= 2)
      .map(([name, items]) => {
        const sorted = [...items].sort((a, b) => (a.release_date || '').localeCompare(b.release_date || ''));
        return {
          id: `col:${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
          title: name,
          badge: 'TMDb Collection',
          tagline: `Complete official ${name} viewing order from earliest release to latest chapter.`,
          stops: sorted.map((item, idx) => ({
            item,
            phase: `Chapter ${idx + 1}`,
            storyRank: idx + 1,
            note: item.tagline || (item.genres.length > 0 ? item.genres.slice(0, 3).join(' · ') : 'Collection installment'),
            essential: idx === 0 || idx === sorted.length - 1,
          })),
        };
      });

    return [...curated, ...dynamicCollections];
  }, [catalog]);

  const activeRoadmap = useMemo(
    () => roadmaps.find((r) => r.id === selectedId) ?? roadmaps[0] ?? null,
    [roadmaps, selectedId]
  );

  const orderedStops = useMemo(() => {
    if (!activeRoadmap) return [];
    const copy = [...activeRoadmap.stops];
    if (orderMode === 'release') {
      return copy.sort((a, b) => (a.item.release_date || '9999').localeCompare(b.item.release_date || '9999'));
    }
    return copy.sort((a, b) => a.storyRank - b.storyRank);
  }, [activeRoadmap, orderMode]);

  const stats = useMemo(() => {
    const total = orderedStops.length;
    const done = orderedStops.filter((s) => watchedSet.has(`${s.item.media_type}:${s.item.id}`)).length;
    const remainingMins = orderedStops
      .filter((s) => !watchedSet.has(`${s.item.media_type}:${s.item.id}`))
      .reduce((sum, s) => {
        if (s.item.media_type === 'tv') {
          return sum + Math.min(s.item.number_of_episodes || 8, 40) * (s.item.runtime || 45);
        }
        return sum + (s.item.runtime || 115);
      }, 0);
    const nextUp = orderedStops.find((s) => !watchedSet.has(`${s.item.media_type}:${s.item.id}`)) ?? null;
    const pct = total > 0 ? (done / total) * 100 : 0;
    return { total, done, remainingMins, nextUp, pct };
  }, [orderedStops, watchedSet]);

  if (!activeRoadmap) {
    return (
      <section className="mx-auto min-h-[60vh] max-w-[1360px] px-5 py-16 text-center sm:px-8">
        <p className="text-sm text-[var(--cinema-muted)]">Loading franchise roadmaps...</p>
      </section>
    );
  }

  const allDone = stats.total > 0 && stats.done === stats.total;

  return (
    <section className="mx-auto min-h-[70vh] w-full max-w-[1360px] px-5 py-10 pb-24 sm:px-8 md:pb-14">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--cinema-border)] pb-6">
        <div>
          <p className="font-data text-xs font-semibold uppercase tracking-[0.14em] text-[var(--cinema-accent)]">
            Franchise Watch-Order &amp; Universe Roadmap
          </p>
          <h1 className="font-display mt-1.5 flex items-center gap-3 text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
            <GitBranch className="h-8 w-8 text-[var(--cinema-accent)]" />
            <span>Universe Watch Roadmaps</span>
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--cinema-muted)]">
            Follow step-by-step release or story-chronological paths across major sagas and TMDb collections, batch-mark progress, and spotlight your next screening.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-1">
          <button
            type="button"
            onClick={() => setOrderMode('release')}
            className={`h-9 cursor-pointer rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              orderMode === 'release'
                ? 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                : 'text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
            }`}
          >
            Release Order
          </button>
          <button
            type="button"
            onClick={() => setOrderMode('chronological')}
            className={`h-9 cursor-pointer rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              orderMode === 'chronological'
                ? 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                : 'text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
            }`}
          >
            Story / Chronological
          </button>
        </div>
      </div>

      {/* Universe Selector Strip */}
      <div className="no-scrollbar mb-8 flex gap-2.5 overflow-x-auto pb-2">
        {roadmaps.map((rm) => {
          const rmDone = rm.stops.filter((s) => watchedSet.has(`${s.item.media_type}:${s.item.id}`)).length;
          const active = rm.id === activeRoadmap.id;
          return (
            <button
              key={rm.id}
              type="button"
              onClick={() => setSelectedId(rm.id)}
              className={`flex shrink-0 cursor-pointer flex-col items-start rounded-xl border px-4 py-3 text-left transition-colors ${
                active
                  ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)]'
                  : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] hover:border-[var(--cinema-accent)]/60'
              }`}
            >
              <span className="font-data text-[10px] font-bold uppercase tracking-wider text-[var(--cinema-accent)]">
                {rm.badge}
              </span>
              <span className="mt-0.5 text-sm font-bold text-[var(--cinema-ink)]">{rm.title}</span>
              <span className="font-data mt-1 text-[11px] text-[var(--cinema-muted)]">
                {rmDone}/{rm.stops.length} watched
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Roadmap Overview + Next Up */}
      <div className="mb-8 grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        <div className="flex flex-col justify-between rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <ProgressRing percent={stats.pct} size={70} strokeWidth={6} />
              <div>
                <p className="font-data text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--cinema-accent)]">
                  {activeRoadmap.badge}
                </p>
                <h2 className="font-display text-2xl font-bold text-[var(--cinema-ink)]">
                  {activeRoadmap.title}
                </h2>
                <p className="mt-1 text-xs text-[var(--cinema-muted)]">{activeRoadmap.tagline}</p>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--cinema-border)] pt-4">
            <div className="font-data flex flex-wrap items-center gap-4 text-xs text-[var(--cinema-muted)]">
              <span>
                <strong className="text-[var(--cinema-ink)]">{stats.done}</strong> / {stats.total} completed
              </span>
              <span>
                {stats.remainingMins > 0 ? `${formatTotalDuration(stats.remainingMins)} remaining` : 'Saga complete!'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const refs = orderedStops.map((s) => ({ id: s.item.id, media_type: s.item.media_type }));
                  onBatchSetChecked(refs, !allDone);
                  onNotify?.(
                    !allDone
                      ? `Marked all ${refs.length} titles in "${activeRoadmap.title}" watched.`
                      : `Cleared watched status for "${activeRoadmap.title}".`
                  );
                }}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-xs font-semibold text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
              >
                {allDone ? <RotateCcw className="h-3.5 w-3.5" /> : <CheckCheck className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />}
                <span>{allDone ? 'Clear All' : 'Mark All Watched'}</span>
              </button>

              {onAddManyToWatchlist && (
                <button
                  type="button"
                  onClick={() => {
                    const added = onAddManyToWatchlist(orderedStops.map((s) => s.item));
                    onNotify?.(
                      added > 0
                        ? `Added ${added} titles from "${activeRoadmap.title}" to Watchlist.`
                        : 'All roadmap titles are already in your Watchlist.'
                    );
                  }}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-xs font-semibold text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
                >
                  <Bookmark className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
                  <span>Save Saga</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onPlayTrailers(activeRoadmap.title, orderedStops.map((s) => s.item))}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--cinema-accent)] px-3.5 text-xs font-semibold text-[var(--cinema-accent-ink)] hover:bg-[var(--cinema-accent-bright)]"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Trailer Marathon</span>
              </button>
            </div>
          </div>
        </div>

        {/* Next Up Spotlight */}
        <div className="rounded-2xl border border-[var(--cinema-accent)]/40 bg-[var(--cinema-surface)] p-6">
          <p className="font-data flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--cinema-accent)]">
            <Compass className="h-3.5 w-3.5" />
            <span>{stats.nextUp ? 'Next Up in Watch Order' : 'Roadmap Conquered'}</span>
          </p>

          {stats.nextUp ? (
            <div className="mt-4 flex items-start gap-4">
              <button
                type="button"
                onClick={() => onOpenDetails(stats.nextUp!.item.id, stats.nextUp!.item.media_type)}
                className="h-28 w-20 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)]"
              >
                <SafeImage
                  src={tmdbImageUrl(stats.nextUp.item.poster_path, 'w185')}
                  alt={stats.nextUp.item.title}
                  label={stats.nextUp.item.title}
                  className="h-full w-full object-cover"
                />
              </button>
              <div className="min-w-0 flex-1">
                <span className="font-data inline-block rounded bg-[var(--cinema-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--cinema-accent)]">
                  {stats.nextUp.phase}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenDetails(stats.nextUp!.item.id, stats.nextUp!.item.media_type)}
                  className="font-display mt-1 block cursor-pointer truncate text-left text-xl font-bold text-[var(--cinema-ink)] hover:text-[var(--cinema-accent)]"
                >
                  {stats.nextUp.item.title}
                </button>
                <p className="mt-1 line-clamp-2 text-xs text-[var(--cinema-muted)]">
                  {stats.nextUp.note}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleChecked(stats.nextUp!.item.id, stats.nextUp!.item.media_type)}
                    className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-[var(--cinema-accent)] px-3 text-xs font-semibold text-[var(--cinema-accent-ink)]"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Mark Watched</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenDetails(stats.nextUp!.item.id, stats.nextUp!.item.media_type)}
                    className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[var(--cinema-border)] px-3 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
                  >
                    <span>Inspect</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-6 flex items-center gap-3 text-sm text-[var(--cinema-muted)]">
              <Sparkles className="h-6 w-6 shrink-0 text-[var(--cinema-accent)]" />
              <p>Every chapter in this universe roadmap has been watched! Pick another saga above or clear to rewatch.</p>
            </div>
          )}
        </div>
      </div>

      {/* Stepped Timeline Roadmap */}
      <div className="relative space-y-4">
        {orderedStops.map((stop, idx) => {
          const done = watchedSet.has(`${stop.item.media_type}:${stop.item.id}`);
          const saved = isSaved(stop.item.id, stop.item.media_type);
          const yr = formatYear(stop.item.release_date);
          const isNext = stats.nextUp?.item.id === stop.item.id && stats.nextUp?.item.media_type === stop.item.media_type;

          return (
            <article
              key={`${stop.item.media_type}:${stop.item.id}`}
              className={`relative flex flex-col gap-4 rounded-2xl border p-4 transition-colors sm:flex-row sm:items-center ${
                isNext
                  ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)]/35'
                  : done
                  ? 'border-emerald-500/40 bg-[var(--cinema-surface)]/80'
                  : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)]'
              }`}
            >
              {/* Step Number & Toggle */}
              <div className="flex items-center gap-3 sm:w-44 sm:shrink-0">
                <button
                  type="button"
                  onClick={() => onToggleChecked(stop.item.id, stop.item.media_type)}
                  aria-label={done ? `Unmark ${stop.item.title}` : `Mark ${stop.item.title} watched`}
                  className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border font-data text-sm font-bold transition-colors ${
                    done
                      ? 'border-emerald-400 bg-emerald-500 text-black'
                      : isNext
                      ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                      : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]'
                  }`}
                >
                  {done ? <Check className="h-5 w-5" strokeWidth={2.8} /> : idx + 1}
                </button>
                <div className="min-w-0">
                  <p className="font-data truncate text-[10px] font-bold uppercase tracking-wider text-[var(--cinema-accent)]">
                    {stop.phase}
                  </p>
                  <p className="font-data text-xs text-[var(--cinema-muted)]">
                    {orderMode === 'chronological' ? `Story #${stop.storyRank}` : yr || 'TBA'}
                  </p>
                </div>
              </div>

              {/* Poster + Title */}
              <button
                type="button"
                onClick={() => onOpenDetails(stop.item.id, stop.item.media_type)}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-4 text-left group"
              >
                <div className="h-20 w-14 shrink-0 overflow-hidden rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)]">
                  <SafeImage
                    src={tmdbImageUrl(stop.item.poster_path, 'w185')}
                    alt={stop.item.title}
                    label={stop.item.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3
                      className={`font-display truncate text-lg font-bold group-hover:text-[var(--cinema-accent)] ${
                        done ? 'text-[var(--cinema-muted)] line-through' : 'text-[var(--cinema-ink)]'
                      }`}
                    >
                      {stop.item.title}
                    </h3>
                    {stop.essential && (
                      <span className="font-data rounded bg-[var(--cinema-accent-soft)] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[var(--cinema-accent)]">
                        Essential
                      </span>
                    )}
                    {isNext && (
                      <span className="font-data rounded bg-[var(--cinema-accent)] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[var(--cinema-accent-ink)]">
                        Next Up
                      </span>
                    )}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-[var(--cinema-muted)]">{stop.note}</p>
                  <p className="font-data mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--cinema-faint)]">
                    <span>{stop.item.media_type === 'tv' ? 'TV Series' : 'Movie'}</span>
                    {yr && <span>· {yr}</span>}
                    {stop.item.runtime > 0 && (
                      <span>· {stop.item.media_type === 'tv' ? `${stop.item.number_of_episodes || '?'} eps` : `${stop.item.runtime}m`}</span>
                    )}
                    {stop.item.vote_average > 0 && (
                      <span className="text-[var(--cinema-accent)]">· ★ {stop.item.vote_average.toFixed(1)}</span>
                    )}
                  </p>
                </div>
              </button>

              {/* Actions */}
              <div className="flex shrink-0 items-center gap-2 sm:justify-end">
                <button
                  type="button"
                  onClick={() => onToggleWatchlist(stop.item)}
                  className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors ${
                    saved
                      ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                      : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]'
                  }`}
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  <span>{saved ? 'Saved' : 'Save'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenDetails(stop.item.id, stop.item.media_type)}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
                >
                  <Layers className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
                  <span>Details</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
