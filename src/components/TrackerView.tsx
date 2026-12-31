import { useMemo, useState } from 'react';
import {
  Check,
  CheckCheck,
  Clapperboard,
  Clock,
  Film,
  Layers,
  Pin,
  PinOff,
  Play,
  RotateCcw,
  Search,
  Tv,
  Users,
} from 'lucide-react';
import type { MediaType, MovieSummary, TrackerCatalogItem, WatchlistEntry } from '../types/movie';
import { formatYear, tmdbImageUrl } from '../lib/format';
import { formatTotalDuration } from '../lib/recommendations';
import { ProgressRing } from './ProgressRing';
import { SafeImage } from './SafeImage';

interface TrackerViewProps {
  catalog: TrackerCatalogItem[];
  watchlistItems: WatchlistEntry[];
  checkedKeys: string[];
  pinnedFranchises: string[];
  pinnedPeople: number[];
  paceHoursPerDay: number;
  onToggleChecked: (id: number, type: MediaType) => void;
  onBatchSetChecked?: (items: Array<{ id: number; media_type: MediaType }>, checked: boolean) => void;
  onTogglePinFranchise: (franchiseId: string) => void;
  onTogglePinPerson: (personId: number) => void;
  onChangePace: (hours: number) => void;
  onOpenDetails: (id: number, type: MediaType) => void;
  onOpenPerson: (personId: number) => void;
  onPlayTrailers: (title: string, items: MovieSummary[]) => void;
  getShowWatchedCount: (tvId: number) => number;
}

type TrackerSubTab = 'franchises' | 'people' | 'calculator';

interface FranchiseGroup {
  id: string;
  name: string;
  subtitle: string;
  items: TrackerCatalogItem[];
}

interface PersonGroup {
  id: number;
  name: string;
  role: 'Director' | 'Actor';
  profile_path: string | null;
  credits: TrackerCatalogItem[];
}

function estimateMinutes(item: TrackerCatalogItem, watchedEpisodes = 0): number {
  if (item.media_type === 'tv') {
    const perEp = item.runtime && item.runtime > 0 ? item.runtime : 45;
    // Cap marathon estimate reasonably for ultra-long daily shows
    const totalEps = Math.min(item.number_of_episodes || 8, 120);
    const remainingEps = Math.max(0, totalEps - watchedEpisodes);
    return remainingEps * perEp;
  }
  return item.runtime && item.runtime > 0 ? item.runtime : 115;
}

export function TrackerView({
  catalog,
  watchlistItems,
  checkedKeys,
  pinnedFranchises,
  pinnedPeople,
  paceHoursPerDay,
  onToggleChecked,
  onBatchSetChecked,
  onTogglePinFranchise,
  onTogglePinPerson,
  onChangePace,
  onOpenDetails,
  onOpenPerson,
  onPlayTrailers,
  getShowWatchedCount,
}: TrackerViewProps) {
  const [subTab, setSubTab] = useState<TrackerSubTab>('franchises');
  const [query, setQuery] = useState('');
  const [calcSource, setCalcSource] = useState<'watchlist' | 'all-movies' | 'all-tv' | string>('watchlist');
  const [bingeShowId, setBingeShowId] = useState<string>('');
  const [bingeEpsPerDay, setBingeEpsPerDay] = useState<number>(2);
  const [bingeRuntimeOverride, setBingeRuntimeOverride] = useState<number>(45);

  const watchedKeySet = useMemo(() => {
    const set = new Set<string>(checkedKeys);
    for (const item of watchlistItems) {
      if (item.watched) set.add(`${item.media_type}:${item.id}`);
    }
    return set;
  }, [checkedKeys, watchlistItems]);

  const isDone = (id: number, type: MediaType) => watchedKeySet.has(`${type}:${id}`);

  // Build dynamic franchise & genre-universe completion groups from real catalog data
  const franchises: FranchiseGroup[] = useMemo(() => {
    const byId = new Map(catalog.map((c) => [`${c.media_type}:${c.id}`, c]));
    const pick = (refs: string[]) =>
      refs.map((r) => byId.get(r)).filter((x): x is TrackerCatalogItem => Boolean(x));

    const curated: FranchiseGroup[] = [
      {
        id: 'superhero-saga',
        name: 'Superhero Universes',
        subtitle: 'Avengers, Spider-Man & Batman saga picks',
        items: pick(['movie:1003596', 'movie:969681', 'movie:1560520']),
      },
      {
        id: 'scifi-fantasy-epics',
        name: 'Epic Sci-Fi & Fantasy',
        subtitle: 'Dune, Harry Potter, Avatar Aang & Demon Slayer',
        items: pick(['movie:1170608', 'tv:224377', 'movie:980431', 'movie:1311031']),
      },
      {
        id: 'prestige-crime',
        name: 'Prestige Crime & Drama',
        subtitle: 'Shawshank, Cliff Booth, Breaking Bad & Dexter',
        items: pick(['movie:278', 'movie:1457866', 'tv:1396', 'tv:259909']),
      },
      {
        id: 'animation-family',
        name: 'Animation & Family Classics',
        subtitle: 'The Lion King, Home Alone, Ray Gunn & Swapped',
        items: pick(['movie:420818', 'movie:771', 'movie:940009', 'movie:1007757']),
      },
      {
        id: 'action-thrillers',
        name: 'High-Octane Action & Thrillers',
        subtitle: 'Jumanji, Ghost Soldier, King & Werwulf',
        items: pick(['movie:1260649', 'movie:1562642', 'movie:1145110', 'movie:1421903']),
      },
    ].filter((g) => g.items.length > 0);

    // Add any collection with explicit TMDb collection names not already grouped singly
    const colMap = new Map<string, TrackerCatalogItem[]>();
    for (const item of catalog) {
      if (!item.collection) continue;
      const list = colMap.get(item.collection.name) ?? [];
      list.push(item);
      colMap.set(item.collection.name, list);
    }
    const extraCols: FranchiseGroup[] = [];
    for (const [colName, items] of colMap.entries()) {
      extraCols.push({
        id: `col:${colName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        name: colName,
        subtitle: `${items.length} catalog ${items.length === 1 ? 'entry' : 'entries'}`,
        items,
      });
    }

    const all = [...curated, ...extraCols];
    const q = query.trim().toLowerCase();
    const filtered = q
      ? all.filter(
          (g) =>
            g.name.toLowerCase().includes(q) ||
            g.items.some((i) => i.title.toLowerCase().includes(q))
        )
      : all;

    return filtered.sort((a, b) => {
      const ap = pinnedFranchises.includes(a.id) ? 1 : 0;
      const bp = pinnedFranchises.includes(b.id) ? 1 : 0;
      return bp - ap;
    });
  }, [catalog, query, pinnedFranchises]);

  // Build dynamic Directors & Actors completion groups from real catalog data
  const people: PersonGroup[] = useMemo(() => {
    const map = new Map<number, PersonGroup>();
    for (const item of catalog) {
      if (item.director && item.director_id) {
        const existing = map.get(item.director_id) ?? {
          id: item.director_id,
          name: item.director,
          role: 'Director' as const,
          profile_path: null,
          credits: [],
        };
        if (!existing.credits.some((c) => c.id === item.id && c.media_type === item.media_type)) {
          existing.credits.push(item);
        }
        map.set(item.director_id, existing);
      }
      for (const cast of item.cast.slice(0, 3)) {
        if (!cast.id || !cast.name) continue;
        const existing = map.get(cast.id) ?? {
          id: cast.id,
          name: cast.name,
          role: 'Actor' as const,
          profile_path: cast.profile_path,
          credits: [],
        };
        if (!existing.profile_path && cast.profile_path) {
          existing.profile_path = cast.profile_path;
        }
        if (!existing.credits.some((c) => c.id === item.id && c.media_type === item.media_type)) {
          existing.credits.push(item);
        }
        map.set(cast.id, existing);
      }
    }

    const q = query.trim().toLowerCase();
    const list = [...map.values()].filter((p) => {
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.credits.some((c) => c.title.toLowerCase().includes(q))
      );
    });

    return list.sort((a, b) => {
      const ap = pinnedPeople.includes(a.id) ? 1 : 0;
      const bp = pinnedPeople.includes(b.id) ? 1 : 0;
      if (ap !== bp) return bp - ap;
      if (a.role !== b.role) return a.role === 'Director' ? -1 : 1;
      if (b.credits.length !== a.credits.length) return b.credits.length - a.credits.length;
      return a.name.localeCompare(b.name);
    });
  }, [catalog, query, pinnedPeople]);

  // Watch Time & Marathon Calculator
  const calcData = useMemo(() => {
    let sourceItems: TrackerCatalogItem[] = [];
    let label = 'Unwatched Watchlist';

    if (calcSource === 'watchlist') {
      const catalogByKey = new Map(catalog.map((c) => [`${c.media_type}:${c.id}`, c]));
      sourceItems = watchlistItems
        .filter((w) => !w.watched)
        .map((w) => {
          const match = catalogByKey.get(`${w.media_type}:${w.id}`);
          if (match) return match;
          return {
            ...w,
            runtime: w.runtime ?? (w.media_type === 'tv' ? 45 : 115),
            number_of_episodes: w.totalEpisodes ?? (w.media_type === 'tv' ? 10 : 0),
            director: null,
            director_id: null,
            genres: w.genreNames ?? [],
            collection: null,
            cast: [],
          };
        });
    } else if (calcSource === 'all-movies') {
      label = 'Unwatched Catalog Movies';
      sourceItems = catalog.filter((c) => c.media_type === 'movie' && !isDone(c.id, 'movie'));
    } else if (calcSource === 'all-tv') {
      label = 'Unwatched Catalog TV Series';
      sourceItems = catalog.filter((c) => c.media_type === 'tv' && !isDone(c.id, 'tv'));
    } else {
      const found = franchises.find((f) => f.id === calcSource);
      if (found) {
        label = found.name;
        sourceItems = found.items.filter((i) => !isDone(i.id, i.media_type));
      }
    }

    let movieMinutes = 0;
    let tvMinutes = 0;
    let movieCount = 0;
    let tvCount = 0;

    for (const item of sourceItems) {
      const epWatched = item.media_type === 'tv' ? getShowWatchedCount(item.id) : 0;
      const mins = estimateMinutes(item, epWatched);
      if (item.media_type === 'tv') {
        tvMinutes += mins;
        tvCount++;
      } else {
        movieMinutes += mins;
        movieCount++;
      }
    }

    const totalMinutes = movieMinutes + tvMinutes;
    const totalHours = totalMinutes / 60;
    const daysNeeded = totalHours > 0 ? Math.ceil(totalHours / paceHoursPerDay) : 0;
    const finishDate = new Date();
    finishDate.setDate(finishDate.getDate() + daysNeeded);

    return {
      label,
      items: sourceItems,
      movieMinutes,
      tvMinutes,
      movieCount,
      tvCount,
      totalMinutes,
      totalHours,
      daysNeeded,
      finishDateLabel:
        daysNeeded > 0
          ? finishDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
          : 'Completed!',
    };
  }, [calcSource, catalog, watchlistItems, franchises, paceHoursPerDay, getShowWatchedCount, watchedKeySet]);

  const totalCompletedAcrossCatalog = useMemo(
    () => catalog.filter((c) => isDone(c.id, c.media_type)).length,
    [catalog, watchedKeySet]
  );

  const overallPercent = catalog.length > 0 ? (totalCompletedAcrossCatalog / catalog.length) * 100 : 0;

  return (
    <section className="mx-auto min-h-[70vh] w-full max-w-[1360px] px-5 py-10 sm:px-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-6 border-b border-[var(--cinema-border)] pb-6">
        <div>
          <p className="font-data text-xs font-semibold uppercase tracking-[0.14em] text-[var(--cinema-accent)]">
            Completion Tracker
          </p>
          <h1 className="font-display mt-1.5 text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
            Franchises &amp; Directors
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--cinema-muted)]">
            Track collection progress rings, director and actor filmography checklists, and calculate exact watch time for your next marathon.
          </p>
        </div>

        <div className="flex items-center gap-4 rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-5 py-4">
          <ProgressRing percent={overallPercent} size={62} strokeWidth={6} />
          <div>
            <p className="font-data text-xs uppercase tracking-wider text-[var(--cinema-muted)]">
              Catalog Progress
            </p>
            <p className="font-display mt-0.5 text-xl font-bold text-[var(--cinema-ink)]">
              {totalCompletedAcrossCatalog} / {catalog.length}
            </p>
            <p className="text-xs text-[var(--cinema-muted)]">Synced with watched list</p>
          </div>
        </div>
      </div>

      {/* Sub-tabs + search */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Tracker sections">
          {(
            [
              { id: 'franchises', label: 'Franchises & Collections', icon: Layers },
              { id: 'people', label: 'Directors & Actors', icon: Users },
              { id: 'calculator', label: 'Watch Time Calculator', icon: Clock },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = subTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(id)}
                className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border px-4 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                    : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)]/60 hover:text-[var(--cinema-ink)]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {subTab !== 'calculator' && (
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--cinema-faint)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={subTab === 'franchises' ? 'Filter franchises or titles...' : 'Filter directors or actors...'}
              className="h-10 w-full rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] pl-9 pr-3 text-sm text-[var(--cinema-ink)] placeholder:text-[var(--cinema-faint)] focus:border-[var(--cinema-accent)] focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* Franchises & Collections */}
      {subTab === 'franchises' && (
        <div className="grid gap-6 md:grid-cols-2">
          {franchises.map((group) => {
            const doneCount = group.items.filter((i) => isDone(i.id, i.media_type)).length;
            const pct = group.items.length > 0 ? (doneCount / group.items.length) * 100 : 0;
            const pinned = pinnedFranchises.includes(group.id);
            const remainingMins = group.items
              .filter((i) => !isDone(i.id, i.media_type))
              .reduce(
                (acc, item) => acc + estimateMinutes(item, item.media_type === 'tv' ? getShowWatchedCount(item.id) : 0),
                0
              );

            return (
              <article
                key={group.id}
                className="flex flex-col rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <ProgressRing percent={pct} size={58} strokeWidth={5} />
                    <div className="min-w-0">
                      <h2 className="font-display truncate text-lg font-bold text-[var(--cinema-ink)]">
                        {group.name}
                      </h2>
                      <p className="mt-0.5 text-xs text-[var(--cinema-muted)]">{group.subtitle}</p>
                      <p className="font-data mt-1 text-[11px] text-[var(--cinema-accent)]">
                        {doneCount}/{group.items.length} watched ·{' '}
                        {remainingMins > 0 ? `${formatTotalDuration(remainingMins)} left` : 'Complete!'}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {onBatchSetChecked && (
                      <button
                        type="button"
                        onClick={() =>
                          onBatchSetChecked(
                            group.items.map((i) => ({ id: i.id, media_type: i.media_type })),
                            doneCount < group.items.length
                          )
                        }
                        title={doneCount >= group.items.length ? 'Clear all watched' : 'Mark all watched'}
                        className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[var(--cinema-border)] px-2 text-[11px] font-semibold text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-accent)]"
                      >
                        {doneCount >= group.items.length ? (
                          <>
                            <RotateCcw className="h-3 w-3" />
                            <span>Clear</span>
                          </>
                        ) : (
                          <>
                            <CheckCheck className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
                            <span>All</span>
                          </>
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onTogglePinFranchise(group.id)}
                      aria-label={pinned ? `Unpin ${group.name}` : `Pin ${group.name}`}
                      title={pinned ? 'Unpin collection' : 'Pin collection'}
                      className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                        pinned
                          ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                          : 'border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                      }`}
                    >
                      {pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onPlayTrailers(group.name, group.items)}
                      title="Play trailers for this collection"
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-accent)]"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                    </button>
                  </div>
                </div>

                <ul className="mt-5 divide-y divide-[var(--cinema-border)]/70">
                  {group.items.map((item) => {
                    const done = isDone(item.id, item.media_type);
                    const year = formatYear(item.release_date);
                    return (
                      <li key={`${item.media_type}:${item.id}`} className="flex items-center gap-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => onToggleChecked(item.id, item.media_type)}
                          aria-label={done ? `Uncheck ${item.title}` : `Check off ${item.title}`}
                          className={`flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md border transition-colors ${
                            done
                              ? 'border-emerald-400 bg-emerald-500 text-black'
                              : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] hover:border-[var(--cinema-accent)]'
                          }`}
                        >
                          {done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenDetails(item.id, item.media_type)}
                          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left group"
                        >
                          <div className="h-12 w-8 shrink-0 overflow-hidden rounded border border-[var(--cinema-border)] bg-[var(--cinema-surface-subtle)]">
                            <SafeImage
                              src={tmdbImageUrl(item.poster_path, 'w185')}
                              alt={item.title}
                              label={item.title}
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p
                              className={`truncate text-sm font-medium transition-colors group-hover:text-[var(--cinema-accent)] ${
                                done ? 'text-[var(--cinema-muted)] line-through' : 'text-[var(--cinema-ink)]'
                              }`}
                            >
                              {item.title}
                            </p>
                            <p className="font-data text-[11px] text-[var(--cinema-faint)]">
                              {item.media_type === 'tv' ? 'TV' : 'Film'}
                              {year ? ` · ${year}` : ''}
                              {item.runtime ? ` · ${item.media_type === 'tv' ? `${item.number_of_episodes || '?'} eps` : `${item.runtime}m`}` : ''}
                            </p>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </article>
            );
          })}
        </div>
      )}

      {/* Directors & Actors Checklists */}
      {subTab === 'people' && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {people.slice(0, 36).map((person) => {
            const doneCount = person.credits.filter((c) => isDone(c.id, c.media_type)).length;
            const pct = person.credits.length > 0 ? (doneCount / person.credits.length) * 100 : 0;
            const pinned = pinnedPeople.includes(person.id);

            return (
              <article
                key={person.id}
                className="flex flex-col rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenPerson(person.id)}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left group"
                  >
                    <div className="h-14 w-12 shrink-0 overflow-hidden rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface-subtle)]">
                      <SafeImage
                        src={tmdbImageUrl(person.profile_path, 'w185')}
                        alt={person.name}
                        label={person.name}
                        variant="portrait"
                        className="h-full w-full object-cover object-top"
                      />
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-display truncate text-base font-bold text-[var(--cinema-ink)] group-hover:text-[var(--cinema-accent)]">
                        {person.name}
                      </h2>
                      <p className="mt-0.5 text-xs text-[var(--cinema-muted)]">
                        {person.role} · {person.credits.length} catalog{' '}
                        {person.credits.length === 1 ? 'credit' : 'credits'}
                      </p>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <ProgressRing percent={pct} size={46} strokeWidth={4} />
                    {onBatchSetChecked && (
                      <button
                        type="button"
                        onClick={() =>
                          onBatchSetChecked(
                            person.credits.map((c) => ({ id: c.id, media_type: c.media_type })),
                            doneCount < person.credits.length
                          )
                        }
                        title={
                          doneCount >= person.credits.length
                            ? `Clear ${person.name} credits`
                            : `Mark all ${person.name} credits watched`
                        }
                        aria-label={
                          doneCount >= person.credits.length
                            ? `Clear all credits for ${person.name}`
                            : `Mark all credits watched for ${person.name}`
                        }
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-accent)]"
                      >
                        {doneCount >= person.credits.length ? (
                          <RotateCcw className="h-3.5 w-3.5" />
                        ) : (
                          <CheckCheck className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onTogglePinPerson(person.id)}
                      aria-label={pinned ? `Unpin ${person.name}` : `Pin ${person.name}`}
                      className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                        pinned
                          ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                          : 'border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                      }`}
                    >
                      {pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>

                <ul className="mt-4 space-y-1.5 border-t border-[var(--cinema-border)]/70 pt-3">
                  {person.credits.slice(0, 4).map((credit) => {
                    const done = isDone(credit.id, credit.media_type);
                    return (
                      <li key={`${credit.media_type}:${credit.id}`} className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onToggleChecked(credit.id, credit.media_type)}
                          aria-label={done ? `Uncheck ${credit.title}` : `Check off ${credit.title}`}
                          className={`flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded border transition-colors ${
                            done
                              ? 'border-emerald-400 bg-emerald-500 text-black'
                              : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] hover:border-[var(--cinema-accent)]'
                          }`}
                        >
                          {done && <Check className="h-3 w-3" strokeWidth={3} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenDetails(credit.id, credit.media_type)}
                          className={`truncate text-left text-xs cursor-pointer hover:text-[var(--cinema-accent)] ${
                            done ? 'text-[var(--cinema-muted)] line-through' : 'text-[var(--cinema-ink)]'
                          }`}
                        >
                          {credit.title}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </article>
            );
          })}
        </div>
      )}

      {/* Interactive Watch Time & Marathon Calculator */}
      {subTab === 'calculator' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-6 lg:col-span-1 space-y-5">
            <div>
              <h2 className="font-display text-xl font-bold text-[var(--cinema-ink)]">
                Marathon Planner
              </h2>
              <p className="mt-1 text-xs text-[var(--cinema-muted)]">
                Pick a queue and your daily watch pace to estimate finish time.
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--cinema-ink)]">
                Queue Source
              </label>
              <select
                value={calcSource}
                onChange={(e) => setCalcSource(e.target.value)}
                className="h-10 w-full cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-sm text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
              >
                <option value="watchlist">My Unwatched Watchlist</option>
                <option value="all-movies">All Unwatched Catalog Movies</option>
                <option value="all-tv">All Unwatched Catalog TV Series</option>
                {franchises.map((f) => (
                  <option key={f.id} value={f.id}>
                    Franchise: {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--cinema-ink)]">Daily Viewing Pace</span>
                <span className="font-data font-bold text-[var(--cinema-accent)]">
                  {paceHoursPerDay.toFixed(1)} hrs / day
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={6}
                step={0.5}
                value={paceHoursPerDay}
                onChange={(e) => onChangePace(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-[var(--cinema-accent)]"
              />
              <div className="font-data mt-1 flex justify-between text-[10px] text-[var(--cinema-faint)]">
                <span>0.5h (Casual)</span>
                <span>2h (1 Film)</span>
                <span>6h (Binge)</span>
              </div>
            </div>

            {calcData.items.length > 0 && (
              <button
                type="button"
                onClick={() => onPlayTrailers(calcData.label, calcData.items)}
                className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--cinema-accent)] text-sm font-semibold text-[var(--cinema-accent-ink)] hover:bg-[var(--cinema-accent-bright)]"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Preview Queue Trailers</span>
              </button>
            )}
          </div>

          <div className="space-y-6 lg:col-span-2">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
                <p className="text-xs text-[var(--cinema-muted)]">Total Runtime</p>
                <p className="font-display mt-1 text-2xl font-bold text-[var(--cinema-ink)]">
                  {formatTotalDuration(calcData.totalMinutes)}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
                <p className="text-xs text-[var(--cinema-muted)]">Days Needed</p>
                <p className="font-display mt-1 text-2xl font-bold text-[var(--cinema-accent)]">
                  {calcData.daysNeeded} {calcData.daysNeeded === 1 ? 'day' : 'days'}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
                <p className="text-xs text-[var(--cinema-muted)]">Est. Finish</p>
                <p className="font-display mt-1 text-lg font-bold text-[var(--cinema-ink)]">
                  {calcData.finishDateLabel}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
                <p className="text-xs text-[var(--cinema-muted)]">Titles Left</p>
                <p className="font-display mt-1 text-2xl font-bold text-[var(--cinema-ink)]">
                  {calcData.items.length}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-semibold text-[var(--cinema-ink)]">
                  Queue Breakdown · {calcData.label}
                </h3>
                <div className="font-data flex items-center gap-4 text-xs text-[var(--cinema-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Film className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
                    {calcData.movieCount} films ({formatTotalDuration(calcData.movieMinutes)})
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Tv className="h-3.5 w-3.5 text-sky-400" />
                    {calcData.tvCount} TV ({formatTotalDuration(calcData.tvMinutes)})
                  </span>
                </div>
              </div>

              {calcData.totalMinutes > 0 && (
                <div className="mb-5 flex h-2.5 overflow-hidden rounded-full bg-[var(--cinema-bg)]">
                  <div
                    className="h-full bg-[var(--cinema-accent)]"
                    style={{ width: `${(calcData.movieMinutes / calcData.totalMinutes) * 100}%` }}
                  />
                  <div
                    className="h-full bg-sky-400"
                    style={{ width: `${(calcData.tvMinutes / calcData.totalMinutes) * 100}%` }}
                  />
                </div>
              )}

              {calcData.items.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center text-sm text-[var(--cinema-muted)]">
                  <Clapperboard className="mb-2 h-8 w-8 text-[var(--cinema-accent)]" />
                  <p>Everything in this queue is already watched!</p>
                </div>
              ) : (
                <ul className="divide-y divide-[var(--cinema-border)]/70">
                  {calcData.items.map((item) => {
                    const mins = estimateMinutes(
                      item,
                      item.media_type === 'tv' ? getShowWatchedCount(item.id) : 0
                    );
                    return (
                      <li key={`${item.media_type}:${item.id}`} className="flex items-center justify-between gap-4 py-2.5">
                        <button
                          type="button"
                          onClick={() => onOpenDetails(item.id, item.media_type)}
                          className="min-w-0 flex-1 cursor-pointer truncate text-left text-sm font-medium text-[var(--cinema-ink)] hover:text-[var(--cinema-accent)]"
                        >
                          {item.title}
                          <span className="ml-2 text-xs text-[var(--cinema-faint)]">
                            {item.media_type === 'tv' ? 'TV' : 'Film'}
                          </span>
                        </button>
                        <span className="font-data shrink-0 text-xs text-[var(--cinema-muted)]">
                          {formatTotalDuration(mins)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* TV Series Binge Calculator with Finish Date */}
          {(() => {
            const tvShows = catalog.filter((c) => c.media_type === 'tv');
            const selectedShow =
              tvShows.find((s) => String(s.id) === bingeShowId) ?? tvShows[0] ?? null;
            const totalEps = selectedShow ? Math.max(1, selectedShow.number_of_episodes || 10) : 10;
            const watchedEps = selectedShow ? Math.min(totalEps, getShowWatchedCount(selectedShow.id)) : 0;
            const remainingEps = Math.max(0, totalEps - watchedEps);
            const avgMin = selectedShow?.runtime && selectedShow.runtime > 0 ? selectedShow.runtime : bingeRuntimeOverride;
            const totalMins = remainingEps * avgMin;
            const daysNeeded = remainingEps > 0 ? Math.ceil(remainingEps / Math.max(1, bingeEpsPerDay)) : 0;
            const finish = new Date();
            finish.setDate(finish.getDate() + daysNeeded);
            const finishStr =
              remainingEps === 0
                ? 'Finished!'
                : finish.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

            return (
              <div className="rounded-2xl border border-[var(--cinema-accent)]/40 bg-[var(--cinema-surface)] p-6 lg:col-span-3">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--cinema-border)] pb-4">
                  <div>
                    <p className="font-data text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--cinema-accent)]">
                      TV Binge Planner
                    </p>
                    <h3 className="font-display text-xl font-bold text-[var(--cinema-ink)]">
                      TV Series Binge Calculator
                    </h3>
                  </div>
                  <span className="font-data text-xs text-[var(--cinema-muted)]">
                    Pick any series to compute your exact finish date
                  </span>
                </div>

                <div className="mt-5 grid gap-5 lg:grid-cols-[1.2fr_1.8fr]">
                  <div className="space-y-4">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-[var(--cinema-ink)]">Series</span>
                      <select
                        value={selectedShow ? String(selectedShow.id) : ''}
                        onChange={(e) => {
                          setBingeShowId(e.target.value);
                          const match = tvShows.find((s) => String(s.id) === e.target.value);
                          if (match?.runtime && match.runtime > 0) setBingeRuntimeOverride(match.runtime);
                        }}
                        className="h-10 w-full cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-sm text-[var(--cinema-ink)]"
                      >
                        {tvShows.length === 0 && <option value="">No TV series in catalog</option>}
                        {tvShows.map((s) => (
                          <option key={s.id} value={String(s.id)}>
                            {s.title} ({s.number_of_episodes || 10} eps)
                          </option>
                        ))}
                      </select>
                    </label>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="font-semibold text-[var(--cinema-ink)]">Episodes per Day</span>
                        <span className="font-data font-bold text-[var(--cinema-accent)]">
                          {bingeEpsPerDay} ep{bingeEpsPerDay === 1 ? '' : 's'} / day
                        </span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={8}
                        value={bingeEpsPerDay}
                        onChange={(e) => setBingeEpsPerDay(Number(e.target.value))}
                        className="h-2 w-full cursor-pointer accent-[var(--cinema-accent)]"
                      />
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="font-semibold text-[var(--cinema-ink)]">Avg. Episode Runtime</span>
                        <span className="font-data font-bold text-[var(--cinema-ink)]">{avgMin} min</span>
                      </div>
                      <input
                        type="range"
                        min={20}
                        max={90}
                        step={5}
                        value={bingeRuntimeOverride}
                        onChange={(e) => setBingeRuntimeOverride(Number(e.target.value))}
                        className="h-2 w-full cursor-pointer accent-[var(--cinema-accent)]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-4">
                      <p className="text-[11px] text-[var(--cinema-muted)]">Remaining Eps</p>
                      <p className="font-display mt-1 text-2xl font-bold text-[var(--cinema-ink)]">
                        {remainingEps}
                      </p>
                      <p className="font-data text-[10px] text-[var(--cinema-faint)]">
                        {watchedEps}/{totalEps} done
                      </p>
                    </div>
                    <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-4">
                      <p className="text-[11px] text-[var(--cinema-muted)]">Watch Time</p>
                      <p className="font-display mt-1 text-2xl font-bold text-[var(--cinema-ink)]">
                        {formatTotalDuration(totalMins)}
                      </p>
                      <p className="font-data text-[10px] text-[var(--cinema-faint)]">
                        {(bingeEpsPerDay * avgMin / 60).toFixed(1)}h / day
                      </p>
                    </div>
                    <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-4">
                      <p className="text-[11px] text-[var(--cinema-muted)]">Days to Finish</p>
                      <p className="font-display mt-1 text-2xl font-bold text-[var(--cinema-accent)]">
                        {daysNeeded}
                      </p>
                      <p className="font-data text-[10px] text-[var(--cinema-faint)]">
                        starting today
                      </p>
                    </div>
                    <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-4">
                      <p className="text-[11px] text-[var(--cinema-muted)]">Finish Date</p>
                      <p className="font-display mt-1 text-base font-bold text-[var(--cinema-ink)]">
                        {finishStr}
                      </p>
                      {selectedShow && (
                        <button
                          type="button"
                          onClick={() => onOpenDetails(selectedShow.id, 'tv')}
                          className="mt-1 cursor-pointer text-[10px] font-semibold text-[var(--cinema-accent)] hover:underline"
                        >
                          Track episodes →
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </section>
  );
}
