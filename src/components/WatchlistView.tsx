import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  CheckSquare,
  Clock,
  Compass,
  Download,
  Eye,
  FileText,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Palette,
  Pin,
  Play,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Square,
  Tag,
  Ticket,
  Trash2,
  Trophy,
  Upload,
  X,
} from 'lucide-react';
import type {
  CustomList,
  MediaType,
  MovieSummary,
  RatingScale,
  RuntimeBucket,
  TrackerCatalogItem,
  WatchlistEntry,
} from '../types/movie';
import { formatPersonalRating, formatYear, tmdbImageUrl } from '../lib/format';
import { extractTitlesFromCsv, matchCsvTitlesToCatalog } from '../lib/csvImport';
import { exportWatchlistCollagePng } from '../lib/collageExport';
import { exportTopTenPosterPng } from '../lib/v13Export';
import { formatTotalDuration } from '../lib/recommendations';
import { SafeImage } from './SafeImage';
import { DiscussionSheetModal } from './DiscussionSheetModal';
import { TicketStubsModal } from './TicketStubsModal';

interface WatchlistViewProps {
  items: WatchlistEntry[];
  lists: CustomList[];
  catalogPool?: MovieSummary[];
  lastBackupAt?: string | null;
  onSelectMedia: (id: number, type: MediaType) => void;
  onRemove: (id: number, type: MediaType) => void;
  onToggleWatched: (movie: MovieSummary, watched: boolean) => void;
  onCreateList: (name: string) => void;
  onDeleteList: (listId: string) => void;
  onClearAll: () => void;
  onExplore: () => void;
  onExportJson: () => void;
  onExportCsv: () => void;
  onImportJson: (file: File) => Promise<{ ok: boolean; message: string }>;
  onAddMany?: (movies: MovieSummary[]) => number;
  onBulkSetWatched?: (keys: string[], watched: boolean) => void;
  onBulkAssignList?: (keys: string[], listId: string) => void;
  onBulkRemove?: (keys: string[]) => void;
  onPlayTrailers?: (title: string, items: MovieSummary[]) => void;
  onPlayTrailerSingle?: (id: number, type: MediaType) => void;
  onOpenBracket?: () => void;
  onOpenTour?: () => void;
  onSendToWheel?: (items: MovieSummary[]) => void;
  onSurpriseMe: () => void;
  getShowWatchedCount: (tvId: number) => number;
  trackerCatalog?: TrackerCatalogItem[];
  onToggleTag?: (movie: MovieSummary, tag: string) => void;
  onTogglePinList?: (listId: string) => void;
  onUpdateListMeta?: (
    listId: string,
    patch: Partial<Pick<CustomList, 'name' | 'icon' | 'coverAccent' | 'bannerPosterPath'>>
  ) => void;
  initialListId?: string | null;
  onConsumeInitialListId?: () => void;
  ratingScale?: RatingScale;
}

const PRESET_TAGS = ['Comfort', 'Mind-Bending', 'Date Night', 'Late Night', 'Rewatchable', 'Masterpiece'];
const LIST_ICON_CHOICES = ['🎬', '🔥', '🌙', '🏆', '🍿', '🚀', '🎭', '🖤', '📺', '✨'];
const LIST_ACCENT_SWATCHES = ['#A3E635', '#F59E0B', '#38BDF8', '#FB7185', '#A78BFA', '#34D399'];

type StatusFilter = 'all' | 'unwatched' | 'watched';
type SortOption = 'added' | 'tmdb_rating' | 'my_rating' | 'year' | 'title';

export function WatchlistView({
  items,
  lists,
  catalogPool = [],
  lastBackupAt = null,
  onSelectMedia,
  onRemove,
  onToggleWatched,
  onCreateList,
  onDeleteList,
  onClearAll,
  onExplore,
  onExportJson,
  onExportCsv,
  onImportJson,
  onAddMany,
  onBulkSetWatched,
  onBulkAssignList,
  onBulkRemove,
  onPlayTrailers,
  onPlayTrailerSingle,
  onOpenBracket,
  onOpenTour,
  onSendToWheel,
  onSurpriseMe,
  getShowWatchedCount,
  trackerCatalog = [],
  onToggleTag,
  onTogglePinList,
  onUpdateListMeta,
  initialListId = null,
  onConsumeInitialListId,
  ratingScale = '10',
}: WatchlistViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedListId, setSelectedListId] = useState<string>(() => initialListId || 'all');
  const [selectedTag, setSelectedTag] = useState<string>('');
  const [selectedDirector, setSelectedDirector] = useState<string>('');
  const [selectedFranchise, setSelectedFranchise] = useState<string>('');
  const [runtimeBucket, setRuntimeBucket] = useState<RuntimeBucket>('');
  const [selectedRatingBucket, setSelectedRatingBucket] = useState<number | null>(null);
  const [editingListCover, setEditingListCover] = useState(false);
  const [showTicketStubs, setShowTicketStubs] = useState(false);
  const [exportingTopTen, setExportingTopTen] = useState(false);
  const [taggingItem, setTaggingItem] = useState<WatchlistEntry | null>(null);
  const [customTagInput, setCustomTagInput] = useState('');
  const [showPrintSheet, setShowPrintSheet] = useState(false);
  const [groupBy, setGroupBy] = useState<'none' | 'decade' | 'genre' | 'tag'>('none');
  const [showCleanup, setShowCleanup] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showClubSheet, setShowClubSheet] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('added');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [addingList, setAddingList] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [importNotice, setImportNotice] = useState<{ ok: boolean; message: string } | null>(null);
  const [importingCsv, setImportingCsv] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [bulkListId, setBulkListId] = useState('');

  useEffect(() => {
    if (initialListId) {
      setSelectedListId(initialListId);
      onConsumeInitialListId?.();
    }
  }, [initialListId, onConsumeInitialListId]);

  const catalogByKey = useMemo(() => {
    const map = new Map<string, TrackerCatalogItem>();
    for (const c of trackerCatalog) map.set(`${c.media_type}:${c.id}`, c);
    return map;
  }, [trackerCatalog]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const i of items) {
      for (const t of i.tags ?? []) set.add(t);
    }
    return [...set].sort();
  }, [items]);

  const directorChips = useMemo(() => {
    const counts = new Map<string, number>();
    for (const i of items) {
      const d = catalogByKey.get(`${i.media_type}:${i.id}`)?.director;
      if (d) counts.set(d, (counts.get(d) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [items, catalogByKey]);

  const franchiseChips = useMemo(() => {
    const counts = new Map<string, number>();
    for (const i of items) {
      const col = catalogByKey.get(`${i.media_type}:${i.id}`)?.collection?.name;
      if (col) counts.set(col, (counts.get(col) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [items, catalogByKey]);

  const stats = useMemo(() => {
    const watchedItems = items.filter((item) => item.watched);
    const totalMinutes = watchedItems.reduce((sum, item) => sum + (item.runtime ?? 0), 0);
    const ratedItems = items.filter((item) => item.personalRating !== null);
    const avgPersonal =
      ratedItems.length > 0
        ? ratedItems.reduce((sum, item) => sum + (item.personalRating ?? 0), 0) / ratedItems.length
        : null;
    const genreCounts = new Map<string, number>();
    for (const item of items) {
      for (const g of item.genreNames ?? []) {
        genreCounts.set(g, (genreCounts.get(g) ?? 0) + 1);
      }
    }
    const topGenres = [...genreCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([name]) => name);

    const totalTrackedEpsWatched = items.reduce(
      (sum, item) => sum + (item.media_type === 'tv' ? getShowWatchedCount(item.id) : 0),
      0
    );

    return {
      total: items.length,
      watched: watchedItems.length,
      unwatched: items.length - watchedItems.length,
      hoursWatched: Math.round((totalMinutes / 60) * 10) / 10,
      totalTrackedEpsWatched,
      avgPersonal,
      topGenres,
    };
  }, [items, getShowWatchedCount]);

  const similarMoodRecs = useMemo(() => {
    if (trackerCatalog.length === 0 || items.length === 0) return [];
    const savedKeys = new Set(items.map((i) => `${i.media_type}:${i.id}`));
    const genreWeights = new Map<string, number>();
    for (const item of items) {
      const w = item.personalRating && item.personalRating >= 8 ? 3 : 1;
      for (const g of item.genreNames ?? []) {
        genreWeights.set(g, (genreWeights.get(g) ?? 0) + w);
      }
      const cat = catalogByKey.get(`${item.media_type}:${item.id}`);
      for (const g of cat?.genres ?? []) {
        genreWeights.set(g, (genreWeights.get(g) ?? 0) + 1);
      }
    }
    if (genreWeights.size === 0) return [];
    return trackerCatalog
      .filter((c) => !savedKeys.has(`${c.media_type}:${c.id}`))
      .map((c) => {
        const matchedGenres = c.genres.filter((g) => genreWeights.has(g));
        const score = matchedGenres.reduce((s, g) => s + (genreWeights.get(g) ?? 0), 0) + c.vote_average * 0.4;
        return { item: c, matchedGenres, score };
      })
      .filter((x) => x.matchedGenres.length > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);
  }, [trackerCatalog, items, catalogByKey]);

  const ratingDistribution = useMemo(() => {
    const counts = Array<number>(10).fill(0);
    let totalRated = 0;
    for (const item of items) {
      if (item.personalRating && item.personalRating >= 1 && item.personalRating <= 10) {
        counts[item.personalRating - 1] += 1;
        totalRated += 1;
      }
    }
    const maxCount = Math.max(1, ...counts);
    return { counts, totalRated, maxCount };
  }, [items]);

  const activeCustomList = useMemo(
    () => (selectedListId !== 'all' ? lists.find((l) => l.id === selectedListId) ?? null : null),
    [lists, selectedListId]
  );

  const activeListItems = useMemo(
    () => (activeCustomList ? items.filter((i) => i.listIds.includes(activeCustomList.id)) : []),
    [items, activeCustomList]
  );

  const visibleItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = items.filter((item) => {
      if (statusFilter === 'watched' && !item.watched) return false;
      if (statusFilter === 'unwatched' && item.watched) return false;
      if (selectedListId !== 'all' && !item.listIds.includes(selectedListId)) return false;
      if (selectedTag && !(item.tags ?? []).includes(selectedTag)) return false;
      if (selectedRatingBucket !== null && item.personalRating !== selectedRatingBucket) return false;
      if (runtimeBucket) {
        const rt = item.runtime ?? catalogByKey.get(`${item.media_type}:${item.id}`)?.runtime ?? 0;
        if (rt <= 0) return false;
        if (runtimeBucket === 'short' && rt >= 90) return false;
        if (runtimeBucket === 'standard' && (rt < 90 || rt > 120)) return false;
        if (runtimeBucket === 'epic' && rt <= 120) return false;
      }
      if (selectedDirector) {
        const d = catalogByKey.get(`${item.media_type}:${item.id}`)?.director;
        if (d !== selectedDirector) return false;
      }
      if (selectedFranchise) {
        const col = catalogByKey.get(`${item.media_type}:${item.id}`)?.collection?.name;
        if (col !== selectedFranchise) return false;
      }
      if (q) {
        const cat = catalogByKey.get(`${item.media_type}:${item.id}`);
        const hay = [
          item.title,
          item.note,
          item.favoriteQuote ?? '',
          ...(item.tags ?? []),
          ...(item.genreNames ?? []),
          cat?.director ?? '',
          cat?.collection?.name ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'tmdb_rating':
          return b.vote_average - a.vote_average;
        case 'my_rating':
          return (b.personalRating ?? 0) - (a.personalRating ?? 0);
        case 'year':
          return (b.release_date || '').localeCompare(a.release_date || '');
        case 'title':
          return a.title.localeCompare(b.title);
        default:
          return (b.addedAt || '').localeCompare(a.addedAt || '');
      }
    });
  }, [
    items,
    statusFilter,
    selectedListId,
    selectedTag,
    selectedRatingBucket,
    runtimeBucket,
    selectedDirector,
    selectedFranchise,
    catalogByKey,
    searchQuery,
    sortBy,
  ]);

  const handleCreateList = (event: React.FormEvent) => {
    event.preventDefault();
    if (!newListName.trim()) return;
    onCreateList(newListName);
    setNewListName('');
    setAddingList(false);
  };

  const cleanupData = useMemo(() => {
    const now = Date.now();
    const staleMs = 30 * 24 * 60 * 60 * 1000;
    const stale = items.filter(
      (i) => !i.watched && now - new Date(i.addedAt).getTime() > staleMs
    );
    const quickWins = items.filter(
      (i) => !i.watched && i.media_type === 'movie' && i.runtime && i.runtime > 0 && i.runtime <= 105
    );
    const gems = [...items]
      .filter((i) => !i.watched && i.vote_average >= 8.0)
      .sort((a, b) => b.vote_average - a.vote_average)
      .slice(0, 6);
    const rewatches = [...items]
      .filter((i) => i.watched && ((i.personalRating ?? 0) >= 8 || i.tags?.includes('Rewatchable')))
      .sort((a, b) => (b.personalRating ?? 0) - (a.personalRating ?? 0))
      .slice(0, 6);
    return { stale, quickWins, gems, rewatches };
  }, [items]);

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const result = await onImportJson(file);
    setImportNotice(result);
    window.setTimeout(() => setImportNotice(null), 4000);
  };

  const handleImportCsvFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !onAddMany) return;
    if (file.size > 2 * 1024 * 1024) {
      setImportNotice({ ok: false, message: 'CSV file is too large (max 2 MB).' });
      return;
    }
    setImportingCsv(true);
    try {
      const text = await file.text();
      const parsed = extractTitlesFromCsv(text);
      if (parsed.length === 0) {
        setImportNotice({ ok: false, message: 'No Title or Name column found in that CSV.' });
        return;
      }
      const matches = await matchCsvTitlesToCatalog(parsed, catalogPool);
      if (matches.length === 0) {
        setImportNotice({ ok: false, message: 'No matching movies or TV shows found from CSV.' });
        return;
      }
      const added = onAddMany(matches);
      setImportNotice({
        ok: true,
        message: `Matched ${matches.length} of ${parsed.length} CSV rows (${added} new added).`,
      });
    } catch {
      setImportNotice({ ok: false, message: 'Could not read CSV file.' });
    } finally {
      setImportingCsv(false);
      window.setTimeout(() => setImportNotice(null), 5000);
    }
  };

  const backupStatus = useMemo(() => {
    if (!lastBackupAt) {
      return {
        label: 'No backup exported yet',
        stale: items.length >= 5,
      };
    }
    const diffDays = Math.floor((Date.now() - new Date(lastBackupAt).getTime()) / 86_400_000);
    if (diffDays <= 0) return { label: 'Last backup: Today', stale: false };
    if (diffDays === 1) return { label: 'Last backup: Yesterday', stale: false };
    return { label: `Last backup: ${diffDays} days ago`, stale: diffDays >= 7 };
  }, [lastBackupAt, items.length]);

  const [exportingCollage, setExportingCollage] = useState(false);

  const unwatchedMinutes = useMemo(() => {
    return items
      .filter((i) => !i.watched)
      .reduce((acc, item) => {
        if (item.media_type === 'tv') {
          const perEp = item.runtime && item.runtime > 0 ? item.runtime : 45;
          const totalEps = Math.min(item.totalEpisodes || 8, 120);
          const watchedEps = getShowWatchedCount(item.id);
          return acc + Math.max(0, totalEps - watchedEps) * perEp;
        }
        return acc + (item.runtime && item.runtime > 0 ? item.runtime : 115);
      }, 0);
  }, [items, getShowWatchedCount]);

  const handleExportCollage = async () => {
    if (visibleItems.length === 0) return;
    setExportingCollage(true);
    try {
      const accentHex = getComputedStyle(document.documentElement)
        .getPropertyValue('--cinema-accent')
        .trim();
      const result = await exportWatchlistCollagePng(visibleItems, {
        title: selectedListId === 'all' ? 'My Watchlist' : lists.find((l) => l.id === selectedListId)?.name || 'My Watchlist',
        accentHex: /^#[0-9A-Fa-f]{6}$/.test(accentHex) ? accentHex : '#A3E635',
        maxCount: 12,
      });
      setImportNotice(
        result.ok
          ? { ok: true, message: `Exported poster collage PNG (${result.count} titles).` }
          : { ok: false, message: 'No titles to export.' }
      );
    } catch {
      setImportNotice({ ok: false, message: 'Could not generate poster collage.' });
    } finally {
      setExportingCollage(false);
      window.setTimeout(() => setImportNotice(null), 4000);
    }
  };

  const handleExportTopTen = async () => {
    if (visibleItems.length === 0) return;
    setExportingTopTen(true);
    try {
      const accentHex = getComputedStyle(document.documentElement)
        .getPropertyValue('--cinema-accent')
        .trim();
      const ranked = [...visibleItems].sort(
        (a, b) => (b.personalRating ?? b.vote_average) - (a.personalRating ?? a.vote_average)
      );
      const listTitle =
        selectedListId === 'all'
          ? 'My Top 10 Watchlist'
          : `${lists.find((l) => l.id === selectedListId)?.name || 'Top 10'}`;
      const result = await exportTopTenPosterPng(ranked, {
        title: listTitle,
        accentHex: activeCustomList?.coverAccent || (/^#[0-9A-Fa-f]{6}$/.test(accentHex) ? accentHex : '#A3E635'),
      });
      setImportNotice(
        result.ok
          ? { ok: true, message: `Exported Top 10 poster PNG (${result.count} titles).` }
          : { ok: false, message: 'No titles to export.' }
      );
    } catch {
      setImportNotice({ ok: false, message: 'Could not generate Top 10 poster.' });
    } finally {
      setExportingTopTen(false);
      window.setTimeout(() => setImportNotice(null), 4000);
    }
  };

  const toggleSelectKey = (k: string) => {
    setSelectedKeys((prev) => (prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]));
  };

  const selectedItems = useMemo(
    () => items.filter((i) => selectedKeys.includes(`${i.media_type}:${i.id}`)),
    [items, selectedKeys]
  );

  return (
    <section className="mx-auto min-h-[65vh] w-full max-w-[1360px] px-5 py-12 sm:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--cinema-border)] pb-6">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
            Watchlist
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-2.5 text-sm text-[var(--cinema-muted)]">
            <span>Track saved movies and TV shows, ratings, notes, and backups stored in your browser.</span>
            {items.length > 0 && unwatchedMinutes > 0 && (
              <span className="font-data inline-flex items-center gap-1 rounded-md bg-[var(--cinema-accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--cinema-accent)]">
                <Clock className="h-3.5 w-3.5" />
                <span>{formatTotalDuration(unwatchedMinutes)} unwatched</span>
              </span>
            )}
            {items.length > 0 && (
              <span
                className={`font-data inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                  backupStatus.stale
                    ? 'bg-amber-500/15 text-amber-400'
                    : 'bg-[var(--cinema-surface-hover)] text-[var(--cinema-faint)]'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{backupStatus.label}</span>
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input ref={fileInputRef} type="file" accept="application/json,.json" onChange={handleImportFile} className="hidden" />
          <input ref={csvInputRef} type="file" accept="text/csv,.csv" onChange={handleImportCsvFile} className="hidden" />
          {onPlayTrailers && visibleItems.length > 0 && (
            <button
              type="button"
              onClick={() => onPlayTrailers('Watchlist Trailers', visibleItems)}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--cinema-accent)] px-3 text-xs font-semibold text-[var(--cinema-accent-ink)] hover:bg-[var(--cinema-accent-bright)]"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Trailer Queue</span>
            </button>
          )}
          <button
            type="button"
            onClick={onSurpriseMe}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
          >
            <Shuffle className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
            <span>Surprise Me</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Import JSON</span>
          </button>
          {onAddMany && (
            <button
              type="button"
              disabled={importingCsv}
              onClick={() => csvInputRef.current?.click()}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)] disabled:opacity-60"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{importingCsv ? 'Importing CSV...' : 'Import CSV'}</span>
            </button>
          )}
          {items.length > 0 && (
            <>
              <button
                type="button"
                disabled={visibleItems.length === 0}
                onClick={() => setShowPrintSheet(true)}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)] disabled:opacity-60"
              >
                <Printer className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
                <span>Print Checklist</span>
              </button>
              <button
                type="button"
                disabled={visibleItems.length === 0}
                onClick={() => setShowTicketStubs(true)}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)] disabled:opacity-60"
              >
                <Ticket className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
                <span>Ticket Stubs</span>
              </button>
              <button
                type="button"
                disabled={exportingTopTen || visibleItems.length === 0}
                onClick={handleExportTopTen}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)] disabled:opacity-60"
              >
                <Trophy className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
                <span>{exportingTopTen ? 'Rendering...' : 'Top 10 PNG'}</span>
              </button>
              <button
                type="button"
                disabled={exportingCollage || visibleItems.length === 0}
                onClick={handleExportCollage}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)] disabled:opacity-60"
              >
                <ImageIcon className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
                <span>{exportingCollage ? 'Rendering...' : 'Collage PNG'}</span>
              </button>
              <button
                type="button"
                onClick={onExportJson}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>JSON</span>
              </button>
              <button
                type="button"
                onClick={onExportCsv}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>CSV</span>
              </button>
              <button
                type="button"
                onClick={onClearAll}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--cinema-border)] px-3 text-xs font-medium text-[var(--cinema-muted)] hover:border-red-400 hover:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear</span>
              </button>
            </>
          )}
        </div>
      </div>

      {importNotice && (
        <p className={`mb-5 text-xs font-medium ${importNotice.ok ? 'text-[var(--cinema-accent)]' : 'text-red-400'}`}>
          {importNotice.message}
        </p>
      )}

      {items.length > 0 && (
        <dl className="mb-8 grid grid-cols-2 gap-6 rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-6 py-5 sm:grid-cols-4">
          <div>
            <dt className="text-xs text-[var(--cinema-faint)]">Saved Titles</dt>
            <dd className="font-data mt-1 text-2xl font-semibold text-[var(--cinema-ink)]">
              {stats.total}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--cinema-faint)]">
              {stats.totalTrackedEpsWatched > 0 ? 'Hours / Episodes' : 'Watched Hours'}
            </dt>
            <dd className="font-data mt-1 text-2xl font-semibold text-[var(--cinema-ink)]">
              {stats.totalTrackedEpsWatched > 0
                ? `${stats.hoursWatched > 0 ? `${stats.hoursWatched}h · ` : ''}${stats.totalTrackedEpsWatched} ep`
                : stats.hoursWatched > 0
                ? `${stats.hoursWatched}h`
                : `${stats.watched} done`}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--cinema-faint)]">Avg. My Rating</dt>
            <dd className="font-data mt-1 text-2xl font-semibold text-[var(--cinema-accent)]">
              {stats.avgPersonal !== null ? `${stats.avgPersonal.toFixed(1)} / 10` : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--cinema-faint)]">Top Genres</dt>
            <dd className="mt-1.5 truncate text-sm font-medium text-[var(--cinema-ink)]">
              {stats.topGenres.length > 0 ? stats.topGenres.join(', ') : '—'}
            </dd>
          </div>
        </dl>
      )}

      {/* Personal Rating Distribution Histogram */}
      {ratingDistribution.totalRated > 0 && (
        <div className="mb-8 rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-data text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--cinema-accent)]">
                Score Curve · {ratingDistribution.totalRated} Rated
              </p>
              <h2 className="font-display text-base font-bold text-[var(--cinema-ink)]">
                Personal Rating Distribution
              </h2>
            </div>
            {selectedRatingBucket !== null ? (
              <button
                type="button"
                onClick={() => setSelectedRatingBucket(null)}
                className="cursor-pointer text-xs font-semibold text-[var(--cinema-accent)] hover:underline"
              >
                Filtering {selectedRatingBucket}/10 — Clear
              </button>
            ) : (
              <span className="font-data text-[11px] text-[var(--cinema-faint)]">
                Click any bar to filter by score
              </span>
            )}
          </div>
          <div className="mt-4 grid grid-cols-10 items-end gap-1.5 sm:gap-2">
            {ratingDistribution.counts.map((count, idx) => {
              const score = idx + 1;
              const active = selectedRatingBucket === score;
              const pct = count > 0 ? Math.max(14, (count / ratingDistribution.maxCount) * 100) : 6;
              return (
                <button
                  key={score}
                  type="button"
                  onClick={() => setSelectedRatingBucket((prev) => (prev === score ? null : score))}
                  title={`${score}/10: ${count} ${count === 1 ? 'title' : 'titles'}`}
                  className="group flex cursor-pointer flex-col items-center gap-1"
                >
                  <span className="font-data text-[10px] text-[var(--cinema-muted)]">
                    {count > 0 ? count : ''}
                  </span>
                  <div className="flex h-16 w-full items-end">
                    <div
                      className={`w-full rounded-t transition-all ${
                        active
                          ? 'bg-[var(--cinema-accent)] ring-2 ring-[var(--cinema-accent)]/60'
                          : count > 0
                          ? 'bg-[var(--cinema-accent)]/65 group-hover:bg-[var(--cinema-accent)]'
                          : 'bg-[var(--cinema-surface-subtle)]'
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span
                    className={`font-data text-[11px] font-semibold ${
                      active ? 'text-[var(--cinema-accent)]' : 'text-[var(--cinema-muted)]'
                    }`}
                  >
                    {score}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="mb-8 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-1">
            {(
              [
                { id: 'all', label: `All (${stats.total})` },
                { id: 'unwatched', label: `To Watch (${stats.unwatched})` },
                { id: 'watched', label: `Watched (${stats.watched})` },
              ] as Array<{ id: StatusFilter; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`h-8 cursor-pointer whitespace-nowrap rounded-md px-3 text-xs font-medium transition-colors ${
                  statusFilter === tab.id
                    ? 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                    : 'text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {items.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectMode((prev) => !prev);
                  setSelectedKeys([]);
                }}
                className={`inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                  selectMode
                    ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                    : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]'
                }`}
              >
                {selectMode ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}
                <span>{selectMode ? 'Done' : 'Select'}</span>
              </button>
            )}

            <select
              aria-label="Sort watchlist"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="h-10 cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3 text-sm text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
            >
              <option value="added">Recently Added</option>
              <option value="tmdb_rating">TMDb Rating</option>
              <option value="my_rating">My Rating</option>
              <option value="year">Release Year</option>
              <option value="title">Title (A–Z)</option>
            </select>

            <div className="flex items-center gap-1 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-1">
              <button
                type="button"
                aria-label="Poster grid view"
                onClick={() => setViewMode('grid')}
                className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-md ${
                  viewMode === 'grid'
                    ? 'bg-[var(--cinema-surface-subtle)] text-[var(--cinema-accent)]'
                    : 'text-[var(--cinema-muted)]'
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Compact list view"
                onClick={() => setViewMode('list')}
                className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-md ${
                  viewMode === 'list'
                    ? 'bg-[var(--cinema-surface-subtle)] text-[var(--cinema-accent)]'
                    : 'text-[var(--cinema-muted)]'
                }`}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowCleanup((v) => !v)}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                showCleanup
                  ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                  : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Smart Cleanup</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--cinema-faint)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Live search title, tag, director, quote, or note..."
              aria-label="Search saved watchlist"
              className="h-9 w-full rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] pl-9 pr-8 text-xs text-[var(--cinema-ink)] placeholder:text-[var(--cinema-faint)] focus:border-[var(--cinema-accent)] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear watchlist search"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-[var(--cinema-faint)] hover:text-[var(--cinema-ink)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-data mr-1 text-[10px] font-bold uppercase tracking-wider text-[var(--cinema-faint)]">
              Group by
            </span>
            {(['none', 'decade', 'genre', 'tag'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setGroupBy(mode)}
                className={`h-7 cursor-pointer rounded-md border px-2.5 text-[11px] font-semibold capitalize transition-colors ${
                  groupBy === mode
                    ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                    : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                }`}
              >
                {mode === 'none' ? 'Flat Grid' : mode}
              </button>
            ))}
            {visibleItems.length > 0 && (
              <button
                type="button"
                onClick={() => setShowClubSheet(true)}
                className="ml-1 inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-2.5 text-[11px] font-semibold text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
              >
                <FileText className="h-3 w-3 text-[var(--cinema-accent)]" />
                <span>Club Sheet</span>
              </button>
            )}
          </div>
        </div>

        {showCleanup && (
          <div className="grid gap-3 rounded-2xl border border-[var(--cinema-accent)]/40 bg-[var(--cinema-surface)] p-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { title: 'Quick Wins (≤105m)', items: cleanupData.quickWins, empty: 'No short unwatched films saved.' },
              { title: 'Top Unwatched Gems', items: cleanupData.gems, empty: 'No 8.0+ unwatched picks yet.' },
              { title: 'Stale Unwatched (30d+)', items: cleanupData.stale, empty: 'Your queue is fresh and tidy!' },
              { title: 'Rewatch Candidates', items: cleanupData.rewatches, empty: 'Rate watched titles 8+ to surface favorites.' },
            ].map((bucket) => (
              <div key={bucket.title} className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-[var(--cinema-ink)]">{bucket.title}</h3>
                  <span className="font-data text-[10px] font-bold text-[var(--cinema-accent)]">{bucket.items.length}</span>
                </div>
                {bucket.items.length === 0 ? (
                  <p className="text-[11px] text-[var(--cinema-faint)]">{bucket.empty}</p>
                ) : (
                  <ul className="space-y-1.5">
                    {bucket.items.slice(0, 4).map((m) => (
                      <li key={`${m.media_type}:${m.id}`} className="flex items-center justify-between gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => onSelectMedia(m.id, m.media_type)}
                          className="cursor-pointer truncate text-left text-[var(--cinema-ink)] hover:text-[var(--cinema-accent)]"
                        >
                          {m.title}
                        </button>
                        {!m.watched ? (
                          <button
                            type="button"
                            onClick={() => onToggleWatched(m, true)}
                            title="Mark watched"
                            className="shrink-0 cursor-pointer rounded border border-[var(--cinema-border)] px-1.5 py-0.5 text-[10px] text-[var(--cinema-accent)] hover:border-[var(--cinema-accent)]"
                          >
                            Done
                          </button>
                        ) : (
                          <span className="font-data shrink-0 text-[10px] text-[var(--cinema-accent)]">
                            {formatPersonalRating(m.personalRating, ratingScale)}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}

        {selectMode && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--cinema-accent)]/60 bg-[var(--cinema-surface)] px-4 py-3">
            <div className="flex items-center gap-3 text-xs">
              <span className="font-data font-semibold text-[var(--cinema-accent)]">
                {selectedKeys.length} selected
              </span>
              <button
                type="button"
                onClick={() =>
                  setSelectedKeys(
                    selectedKeys.length === visibleItems.length
                      ? []
                      : visibleItems.map((i) => `${i.media_type}:${i.id}`)
                  )
                }
                className="cursor-pointer font-medium text-[var(--cinema-ink)] hover:underline"
              >
                {selectedKeys.length === visibleItems.length ? 'Clear all' : 'Select visible'}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onBulkSetWatched && (
                <button
                  type="button"
                  disabled={selectedKeys.length === 0}
                  onClick={() => {
                    onBulkSetWatched(selectedKeys, true);
                    setSelectedKeys([]);
                  }}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md border border-[var(--cinema-border)] px-2.5 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)] disabled:opacity-40"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Mark Watched</span>
                </button>
              )}
              {onBulkAssignList && lists.length > 0 && (
                <select
                  aria-label="Move selected to list"
                  disabled={selectedKeys.length === 0}
                  value={bulkListId}
                  onChange={(e) => {
                    const target = e.target.value;
                    if (target) {
                      onBulkAssignList(selectedKeys, target);
                      setBulkListId('');
                    }
                  }}
                  className="h-8 cursor-pointer rounded-md border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-2 text-xs text-[var(--cinema-ink)] disabled:opacity-40"
                >
                  <option value="">Add to List...</option>
                  {lists.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              )}
              {onSendToWheel && (
                <button
                  type="button"
                  disabled={selectedItems.length === 0}
                  onClick={() => {
                    onSendToWheel(selectedItems);
                    setSelectedKeys([]);
                    setSelectMode(false);
                  }}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md border border-[var(--cinema-border)] px-2.5 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)] disabled:opacity-40"
                >
                  <Compass className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
                  <span>To Wheel</span>
                </button>
              )}
              {onBulkRemove && (
                <button
                  type="button"
                  disabled={selectedKeys.length === 0}
                  onClick={() => {
                    onBulkRemove(selectedKeys);
                    setSelectedKeys([]);
                  }}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md border border-red-400/50 px-2.5 text-xs font-medium text-red-400 hover:bg-red-500/10 disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove</span>
                </button>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedListId('all')}
            className={`h-8 cursor-pointer whitespace-nowrap rounded-md border px-3 text-xs font-medium ${
              selectedListId === 'all'
                ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)]'
            }`}
          >
            All Saved
          </button>

          {lists.map((list) => {
            const count = items.filter((i) => i.listIds.includes(list.id)).length;
            const active = selectedListId === list.id;
            const isDefault = list.id === 'favorites' || list.id === 'weekend';
            return (
              <div key={list.id} className="inline-flex items-center">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedListId(list.id);
                    setEditingListCover(false);
                  }}
                  className={`inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-l-md border px-3 text-xs font-medium ${
                    active
                      ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                      : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)]'
                  } ${onTogglePinList || !isDefault ? 'border-r-0' : 'rounded-r-md'}`}
                >
                  {list.icon && <span>{list.icon}</span>}
                  <span>{list.name} {count > 0 ? `(${count})` : ''}</span>
                </button>
                {onTogglePinList && (
                  <button
                    type="button"
                    aria-label={list.pinned ? `Unpin list ${list.name} from navigation` : `Pin list ${list.name} to navigation`}
                    title={list.pinned ? 'Pinned to top navigation' : 'Pin to top navigation'}
                    onClick={() => onTogglePinList(list.id)}
                    className={`flex h-8 w-7 cursor-pointer items-center justify-center border bg-[var(--cinema-surface)] ${
                      !isDefault ? 'border-r-0' : 'rounded-r-md'
                    } ${
                      list.pinned
                        ? 'border-[var(--cinema-accent)] text-[var(--cinema-accent)]'
                        : 'border-[var(--cinema-border)] text-[var(--cinema-faint)] hover:text-[var(--cinema-ink)]'
                    }`}
                  >
                    <Pin className="h-3 w-3" />
                  </button>
                )}
                {!isDefault && (
                  <button
                    type="button"
                    aria-label={`Delete list ${list.name}`}
                    onClick={() => {
                      onDeleteList(list.id);
                      if (selectedListId === list.id) setSelectedListId('all');
                    }}
                    className="flex h-8 w-7 cursor-pointer items-center justify-center rounded-r-md border border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-faint)] hover:text-red-400"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            );
          })}

          {addingList ? (
            <form onSubmit={handleCreateList} className="inline-flex items-center gap-1.5">
              <input
                type="text"
                autoFocus
                maxLength={32}
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                placeholder="List name..."
                className="h-8 w-36 rounded-md border border-[var(--cinema-accent)] bg-[var(--cinema-surface)] px-2.5 text-xs text-[var(--cinema-ink)] focus:outline-none"
              />
              <button type="submit" className="h-8 cursor-pointer rounded-md bg-[var(--cinema-accent)] px-2.5 text-xs font-semibold text-[var(--cinema-accent-ink)]">
                Add
              </button>
              <button type="button" onClick={() => { setAddingList(false); setNewListName(''); }} className="h-8 cursor-pointer rounded-md px-2 text-xs text-[var(--cinema-muted)]">
                Cancel
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAddingList(true)}
              className="inline-flex h-8 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-dashed border-[var(--cinema-border)] px-3 text-xs font-medium text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-accent)]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New List</span>
            </button>
          )}
        </div>

        {(allTags.length > 0 || directorChips.length > 0 || franchiseChips.length > 0) && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {allTags.map((tag) => (
              <button
                key={`tag-${tag}`}
                type="button"
                onClick={() => setSelectedTag((t) => (t === tag ? '' : tag))}
                className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2.5 text-[11px] font-medium transition-colors ${
                  selectedTag === tag
                    ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                    : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                }`}
              >
                <Tag className="h-2.5 w-2.5" />
                <span>{tag}</span>
              </button>
            ))}
            {directorChips.map(([dir, cnt]) => (
              <button
                key={`dir-${dir}`}
                type="button"
                onClick={() => setSelectedDirector((d) => (d === dir ? '' : dir))}
                className={`h-7 cursor-pointer rounded-md border px-2.5 text-[11px] font-medium transition-colors ${
                  selectedDirector === dir
                    ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                    : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] text-[var(--cinema-faint)] hover:text-[var(--cinema-ink)]'
                }`}
              >
                Dir: {dir} ({cnt})
              </button>
            ))}
            {franchiseChips.map(([col, cnt]) => (
              <button
                key={`col-${col}`}
                type="button"
                onClick={() => setSelectedFranchise((f) => (f === col ? '' : col))}
                className={`h-7 cursor-pointer rounded-md border px-2.5 text-[11px] font-medium transition-colors ${
                  selectedFranchise === col
                    ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                    : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] text-[var(--cinema-faint)] hover:text-[var(--cinema-ink)]'
                }`}
              >
                {col} ({cnt})
              </button>
            ))}
            {(selectedTag || selectedDirector || selectedFranchise || runtimeBucket || selectedRatingBucket !== null) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedTag('');
                  setSelectedDirector('');
                  setSelectedFranchise('');
                  setRuntimeBucket('');
                  setSelectedRatingBucket(null);
                }}
                className="ml-1 cursor-pointer text-[11px] font-medium text-[var(--cinema-accent)] hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        )}

        {/* Smart Runtime Buckets Row */}
        {items.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1" role="group" aria-label="Watchlist runtime buckets">
            <span className="font-data mr-1 text-[10px] font-bold uppercase tracking-wider text-[var(--cinema-faint)]">
              Length
            </span>
            {(
              [
                { value: '', label: 'All Lengths' },
                { value: 'short', label: '<90m Quick' },
                { value: 'standard', label: '90–120m Standard' },
                { value: 'epic', label: '>120m Epic' },
              ] as Array<{ value: RuntimeBucket; label: string }>
            ).map((b) => (
              <button
                key={b.value || 'all-rt'}
                type="button"
                onClick={() => setRuntimeBucket(b.value)}
                className={`font-data h-7 cursor-pointer rounded-md border px-2.5 text-[11px] font-medium transition-colors ${
                  runtimeBucket === b.value
                    ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                    : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>
        )}

        {/* Custom List Cover Banner Header */}
        {activeCustomList && (
          <div
            className="relative overflow-hidden rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5"
            style={
              activeCustomList.coverAccent
                ? { borderColor: `${activeCustomList.coverAccent}80` }
                : undefined
            }
          >
            {(activeCustomList.bannerPosterPath || activeListItems[0]?.poster_path) && (
              <div className="pointer-events-none absolute inset-0 opacity-20">
                <SafeImage
                  src={tmdbImageUrl(
                    activeCustomList.bannerPosterPath ?? activeListItems[0]?.poster_path ?? null,
                    'w500'
                  )}
                  alt=""
                  className="h-full w-full object-cover blur-md scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[var(--cinema-bg)] via-[var(--cinema-bg)]/85 to-transparent" />
              </div>
            )}

            <div className="relative flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] text-2xl"
                  style={
                    activeCustomList.coverAccent
                      ? { borderColor: activeCustomList.coverAccent }
                      : undefined
                  }
                >
                  {activeCustomList.icon || '🎬'}
                </div>
                <div>
                  <p
                    className="font-data text-[10px] font-bold uppercase tracking-[0.14em]"
                    style={{ color: activeCustomList.coverAccent || 'var(--cinema-accent)' }}
                  >
                    Custom List Collection
                  </p>
                  <h2 className="font-display text-xl font-bold text-[var(--cinema-ink)]">
                    {activeCustomList.name}
                  </h2>
                  <p className="font-data text-xs text-[var(--cinema-muted)]">
                    {activeListItems.length} saved · {activeListItems.filter((i) => i.watched).length} watched
                  </p>
                </div>
              </div>

              {onUpdateListMeta && (
                <button
                  type="button"
                  onClick={() => setEditingListCover((v) => !v)}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)]/90 px-3 text-xs font-semibold text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
                >
                  <Palette className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
                  <span>{editingListCover ? 'Done Editing' : 'Customize Cover'}</span>
                </button>
              )}
            </div>

            {editingListCover && onUpdateListMeta && (
              <div className="relative mt-4 space-y-3 border-t border-[var(--cinema-border)] pt-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-data mr-1 text-[11px] font-semibold text-[var(--cinema-muted)]">Icon:</span>
                  {LIST_ICON_CHOICES.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => onUpdateListMeta(activeCustomList.id, { icon: emoji })}
                      className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border text-base ${
                        activeCustomList.icon === emoji
                          ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)]'
                          : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)]'
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-data mr-1 text-[11px] font-semibold text-[var(--cinema-muted)]">Accent:</span>
                  {LIST_ACCENT_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Set cover color ${hex}`}
                      onClick={() => onUpdateListMeta(activeCustomList.id, { coverAccent: hex })}
                      className={`h-6 w-6 cursor-pointer rounded-full border-2 ${
                        activeCustomList.coverAccent === hex ? 'border-white scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>

                {activeListItems.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-data mr-1 text-[11px] font-semibold text-[var(--cinema-muted)]">
                      Cover Art:
                    </span>
                    {activeListItems.slice(0, 6).map((item) => (
                      <button
                        key={`cover-${item.media_type}:${item.id}`}
                        type="button"
                        onClick={() =>
                          onUpdateListMeta(activeCustomList.id, { bannerPosterPath: item.poster_path })
                        }
                        className={`h-10 w-7 cursor-pointer overflow-hidden rounded border ${
                          activeCustomList.bannerPosterPath === item.poster_path
                            ? 'border-[var(--cinema-accent)] ring-2 ring-[var(--cinema-accent)]'
                            : 'border-[var(--cinema-border)]'
                        }`}
                        title={`Use ${item.title} as banner`}
                      >
                        <SafeImage
                          src={tmdbImageUrl(item.poster_path, 'w185')}
                          alt={item.title}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-6 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]">
            <Bookmark className="h-7 w-7" strokeWidth={1.7} />
          </div>
          <h2 className="font-display mt-5 text-2xl font-bold text-[var(--cinema-ink)]">
            Your watchlist is ready for its first title
          </h2>
          <p className="mt-2 max-w-md text-sm text-[var(--cinema-muted)]">
            Save movies or TV shows with one click while browsing, import a Letterboxd/IMDb CSV, or kick off a head-to-head Bracket Cup.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onExplore}
              className="h-10 cursor-pointer rounded-lg bg-[var(--cinema-accent)] px-5 text-sm font-semibold text-[var(--cinema-accent-ink)]"
            >
              Browse Catalog
            </button>
            <button
              type="button"
              onClick={() => csvInputRef.current?.click()}
              className="h-10 cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-4 text-sm font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
            >
              Import CSV
            </button>
            {onOpenBracket && (
              <button
                type="button"
                onClick={onOpenBracket}
                className="h-10 cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-4 text-sm font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
              >
                Launch Bracket Cup
              </button>
            )}
            {onOpenTour && (
              <button
                type="button"
                onClick={onOpenTour}
                className="h-10 cursor-pointer rounded-lg border border-dashed border-[var(--cinema-border)] px-4 text-sm font-medium text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-accent)]"
              >
                Take Quick Tour
              </button>
            )}
          </div>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-6 py-16 text-center">
          <p className="text-sm text-[var(--cinema-ink)]">No saved titles match the current filter.</p>
          <button
            type="button"
            onClick={() => { setStatusFilter('all'); setSelectedListId('all'); }}
            className="mt-4 h-9 cursor-pointer rounded-lg border border-[var(--cinema-border)] px-4 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
          >
            Show All Saved
          </button>
        </div>
      ) : viewMode === 'list' ? (
        <div className="divide-y divide-[var(--cinema-border)] overflow-hidden rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)]">
          {visibleItems.map((movie) => {
            const mediaType: MediaType = movie.media_type === 'tv' ? 'tv' : 'movie';
            const watchedEps = mediaType === 'tv' ? getShowWatchedCount(movie.id) : 0;
            const totalEps = mediaType === 'tv' ? movie.totalEpisodes ?? 0 : 0;
            const epPct = totalEps > 0 ? Math.min(100, Math.round((watchedEps / totalEps) * 100)) : 0;
            const rowKey = `${mediaType}:${movie.id}`;
            const isSelected = selectedKeys.includes(rowKey);
            return (
              <div key={`${mediaType}-${movie.id}`} className={`flex items-center gap-4 px-4 py-3 hover:bg-[var(--cinema-surface-hover)] ${isSelected ? 'bg-[var(--cinema-accent-soft)]' : ''}`}>
                {selectMode && (
                  <button
                    type="button"
                    aria-label={`Select ${movie.title}`}
                    onClick={() => toggleSelectKey(rowKey)}
                    className={`flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md border ${
                      isSelected ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]' : 'border-[var(--cinema-border)] text-transparent'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                )}
                <button type="button" onClick={() => selectMode ? toggleSelectKey(rowKey) : onSelectMedia(movie.id, mediaType)} className="h-14 w-10 shrink-0 cursor-pointer overflow-hidden rounded-md bg-[var(--cinema-surface-subtle)]">
                  <SafeImage src={tmdbImageUrl(movie.poster_path, 'w185')} alt={movie.title} label="" className="h-full w-full object-cover" />
                </button>
                <button type="button" onClick={() => selectMode ? toggleSelectKey(rowKey) : onSelectMedia(movie.id, mediaType)} className="min-w-0 flex-1 cursor-pointer text-left">
                  <p className="truncate text-sm font-semibold text-[var(--cinema-ink)]">{movie.title}</p>
                  <p className="font-data mt-0.5 text-xs text-[var(--cinema-muted)]">
                    {mediaType === 'tv' ? 'TV' : 'Movie'} · {formatYear(movie.release_date) || '—'}
                    {movie.vote_average > 0 ? ` · ${movie.vote_average.toFixed(1)}` : ''}
                    {movie.personalRating !== null ? ` · Mine: ${movie.personalRating}` : ''}
                    {mediaType === 'tv' && watchedEps > 0
                      ? ` · ${watchedEps}${totalEps > 0 ? `/${totalEps}` : ''} eps`
                      : movie.watched
                      ? ' · Watched'
                      : ''}
                  </p>
                  {mediaType === 'tv' && watchedEps > 0 && totalEps > 0 && (
                    <div className="mt-1.5 h-1.5 max-w-[180px] overflow-hidden rounded-full bg-[var(--cinema-surface-subtle)]">
                      <div className="h-full rounded-full bg-[var(--cinema-accent)]" style={{ width: `${epPct}%` }} />
                    </div>
                  )}
                  {movie.note && (
                    <p className="mt-0.5 truncate text-xs text-[var(--cinema-faint)]">
                      {movie.noteIsSpoiler ? 'Spoiler note hidden — open to view' : movie.note}
                    </p>
                  )}
                  {movie.favoriteQuote && (
                    <p className="mt-0.5 truncate text-xs italic text-[var(--cinema-accent)]/90">
                      “{movie.favoriteQuote}”
                    </p>
                  )}
                </button>
                {onPlayTrailerSingle && (
                  <button
                    type="button"
                    onClick={() => onPlayTrailerSingle(movie.id, mediaType)}
                    aria-label={`Play trailer for ${movie.title}`}
                    title="Play trailer"
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-accent)]"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                  </button>
                )}
                {onToggleTag && (
                  <button
                    type="button"
                    onClick={() => {
                      setTaggingItem(movie);
                      setCustomTagInput('');
                    }}
                    aria-label={`Manage tags for ${movie.title}`}
                    title="Mood tags"
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-accent)]"
                  >
                    <Tag className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onToggleWatched(movie, !movie.watched)}
                  aria-label="Toggle watched"
                  className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border ${
                    movie.watched
                      ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                      : 'border-[var(--cinema-border)] text-[var(--cinema-muted)]'
                  }`}
                >
                  <Eye className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onRemove(movie.id, mediaType)}
                  aria-label={`Remove ${movie.title}`}
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:border-red-400 hover:text-red-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-8">
          {(groupBy === 'none'
            ? [{ label: '', list: visibleItems }]
            : (() => {
                const buckets = new Map<string, WatchlistEntry[]>();
                for (const movie of visibleItems) {
                  let keys: string[] = ['Other'];
                  if (groupBy === 'decade') {
                    const y = formatYear(movie.release_date);
                    keys = [y ? `${y.slice(0, 3)}0s` : 'Unknown Era'];
                  } else if (groupBy === 'genre') {
                    keys = (movie.genreNames && movie.genreNames.length > 0)
                      ? [movie.genreNames[0]]
                      : ['Uncategorized'];
                  } else if (groupBy === 'tag') {
                    keys = (movie.tags && movie.tags.length > 0) ? movie.tags : ['Untagged'];
                  }
                  for (const k of keys) {
                    const arr = buckets.get(k) ?? [];
                    arr.push(movie);
                    buckets.set(k, arr);
                  }
                }
                return [...buckets.entries()]
                  .sort((a, b) => (groupBy === 'decade' ? b[0].localeCompare(a[0]) : a[0].localeCompare(b[0])))
                  .map(([label, list]) => ({ label, list }));
              })()
          ).map((group) => (
            <div key={group.label || 'all'} className="space-y-4">
              {group.label && (
                <div className="flex items-center justify-between border-b border-[var(--cinema-border)] pb-2">
                  <h3 className="font-display text-lg font-bold text-[var(--cinema-ink)]">{group.label}</h3>
                  <span className="font-data text-xs font-semibold text-[var(--cinema-accent)]">
                    {group.list.length} title{group.list.length === 1 ? '' : 's'}
                  </span>
                </div>
              )}
              <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {group.list.map((movie) => {
                  const mediaType: MediaType = movie.media_type === 'tv' ? 'tv' : 'movie';
                  const year = formatYear(movie.release_date);
                  const tmdbRating = movie.vote_average > 0 ? movie.vote_average.toFixed(1) : '';
                  const watchedEps = mediaType === 'tv' ? getShowWatchedCount(movie.id) : 0;
                  const totalEps = mediaType === 'tv' ? movie.totalEpisodes ?? 0 : 0;
                  const epPct = totalEps > 0 ? Math.min(100, Math.round((watchedEps / totalEps) * 100)) : 0;
                  const rowKey = `${mediaType}:${movie.id}`;
                  const isSelected = selectedKeys.includes(rowKey);
                  return (
                    <article key={`${group.label}-${mediaType}-${movie.id}`} className="group flex flex-col">
                      <div className={`relative aspect-[2/3] w-full overflow-hidden rounded-xl border bg-[var(--cinema-surface)] ${isSelected ? 'border-[var(--cinema-accent)] ring-2 ring-[var(--cinema-accent)]/60' : 'border-[var(--cinema-border)] group-hover:border-[var(--cinema-accent)]/60'}`}>
                        <button type="button" onClick={() => selectMode ? toggleSelectKey(rowKey) : onSelectMedia(movie.id, mediaType)} className="block h-full w-full cursor-pointer">
                          <SafeImage src={tmdbImageUrl(movie.poster_path, 'w342')} alt={`${movie.title} poster`} label={movie.title} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                        </button>
                        {selectMode && (
                          <button
                            type="button"
                            aria-label={`Select ${movie.title}`}
                            onClick={() => toggleSelectKey(rowKey)}
                            className={`absolute left-2.5 top-2.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border backdrop-blur-md ${
                              isSelected ? 'border-[#A3E635] bg-[#A3E635] text-[#0A0A0B]' : 'border-white/50 bg-black/70 text-transparent'
                            }`}
                          >
                            <Check className="h-4 w-4" strokeWidth={2.6} />
                          </button>
                        )}
                        <div className="absolute right-2.5 top-2.5 flex flex-col gap-1.5">
                          {onPlayTrailerSingle && (
                            <button
                              type="button"
                              onClick={() => onPlayTrailerSingle(movie.id, mediaType)}
                              aria-label={`Play trailer for ${movie.title}`}
                              title="Play trailer"
                              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/25 bg-black/65 text-white backdrop-blur-md hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-accent)]"
                            >
                              <Play className="h-3.5 w-3.5 fill-current" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onToggleWatched(movie, !movie.watched)}
                            aria-label={movie.watched ? `Mark ${movie.title} unwatched` : `Mark ${movie.title} watched`}
                            className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border backdrop-blur-md ${
                              movie.watched
                                ? 'border-[#A3E635]/80 bg-black/85 text-[#A3E635]'
                                : 'border-white/25 bg-black/65 text-white hover:border-[#A3E635]'
                            }`}
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {onToggleTag && (
                            <button
                              type="button"
                              onClick={() => {
                                setTaggingItem(movie);
                                setCustomTagInput('');
                              }}
                              aria-label={`Manage tags for ${movie.title}`}
                              title="Mood tags"
                              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/25 bg-black/65 text-white backdrop-blur-md hover:border-[#A3E635] hover:text-[#A3E635]"
                            >
                              <Tag className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onRemove(movie.id, mediaType)}
                            aria-label={`Remove ${movie.title}`}
                            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/25 bg-black/65 text-white backdrop-blur-md hover:border-red-400 hover:text-red-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        {mediaType === 'tv' && watchedEps > 0 && totalEps > 0 && (
                          <div className="absolute inset-x-0 bottom-0 h-1.5 bg-black/70">
                            <div className="h-full bg-[#A3E635] transition-all duration-300" style={{ width: `${epPct}%` }} />
                          </div>
                        )}
                      </div>
                      <button type="button" onClick={() => onSelectMedia(movie.id, mediaType)} className="mt-3 block cursor-pointer text-left">
                        <h3 className="truncate text-[15px] font-semibold text-[var(--cinema-ink)] group-hover:text-[var(--cinema-accent)]">
                          {movie.title}
                        </h3>
                        <p className="font-data mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--cinema-muted)]">
                          <span>{mediaType === 'tv' ? 'TV' : 'Movie'}</span>
                          {year && <span>· {year}</span>}
                          {tmdbRating && <span>· {tmdbRating}</span>}
                          {mediaType === 'tv' && watchedEps > 0 && (
                            <span className="text-[var(--cinema-accent)]">
                              · {watchedEps}{totalEps > 0 ? `/${totalEps}` : ''} eps
                            </span>
                          )}
                          {movie.personalRating !== null && (
                            <span className="text-[var(--cinema-accent)]">
                              · Mine: {formatPersonalRating(movie.personalRating, ratingScale)}
                            </span>
                          )}
                        </p>
                        {movie.note && (
                          <p className="mt-1 line-clamp-1 text-xs text-[var(--cinema-faint)]">
                            {movie.noteIsSpoiler ? 'Spoiler note hidden' : movie.note}
                          </p>
                        )}
                        {(movie.tags?.length ?? 0) > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {movie.tags!.slice(0, 3).map((t) => (
                              <span
                                key={t}
                                className="rounded border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-1.5 py-0.5 font-data text-[9px] text-[var(--cinema-accent)]"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        )}
                      </button>
                    </article>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tag editor modal */}
      {taggingItem && onToggleTag && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setTaggingItem(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-[var(--cinema-border)] pb-3">
              <h3 className="font-display truncate text-base font-bold text-[var(--cinema-ink)]">
                Mood Tags · {taggingItem.title}
              </h3>
              <button
                type="button"
                onClick={() => setTaggingItem(null)}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-muted)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {PRESET_TAGS.map((tag) => {
                const live = items.find((i) => i.id === taggingItem.id && i.media_type === taggingItem.media_type);
                const active = (live?.tags ?? []).includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => onToggleTag(taggingItem, tag)}
                    className={`h-8 cursor-pointer rounded-lg border px-3 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                        : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!customTagInput.trim()) return;
                onToggleTag(taggingItem, customTagInput.trim());
                setCustomTagInput('');
              }}
              className="mt-4 flex gap-2"
            >
              <input
                type="text"
                maxLength={24}
                value={customTagInput}
                onChange={(e) => setCustomTagInput(e.target.value)}
                placeholder="Add custom tag..."
                className="h-9 flex-1 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-xs text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
              />
              <button
                type="submit"
                className="h-9 cursor-pointer rounded-lg bg-[var(--cinema-accent)] px-4 text-xs font-semibold text-[var(--cinema-accent-ink)]"
              >
                Add
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Printable Watchlist Checklist Modal */}
      {showPrintSheet && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm print:static print:bg-white print:p-0"
          onClick={() => setShowPrintSheet(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--cinema-border)] bg-white p-6 text-zinc-900 shadow-2xl print:max-h-none print:rounded-none print:border-0 print:shadow-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-zinc-200 pb-4">
              <div>
                <h2 className="font-display text-2xl font-black text-zinc-900">
                  FM Cinema Marathon Checklist
                </h2>
                <p className="font-data text-xs text-zinc-500">
                  {visibleItems.length} titles · {formatTotalDuration(unwatchedMinutes)} unwatched
                </p>
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 text-xs font-semibold text-white"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrintSheet(false)}
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-zinc-300 text-zinc-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <ul className="mt-4 divide-y divide-zinc-200 text-xs">
              {visibleItems.map((m) => (
                <li key={`${m.media_type}:${m.id}`} className="flex items-center justify-between gap-4 py-2.5">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border border-zinc-400">
                      {m.watched ? '✓' : ''}
                    </span>
                    <div>
                      <p className="font-semibold text-zinc-900">{m.title}</p>
                      <p className="text-[11px] text-zinc-500">
                        {m.media_type === 'tv' ? 'TV Series' : 'Movie'} · {formatYear(m.release_date) || '—'}
                        {(m.tags?.length ?? 0) > 0 ? ` · ${m.tags!.join(', ')}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="font-data shrink-0 text-right text-[11px] text-zinc-600">
                    <p>{m.runtime ? `${m.runtime}m` : '—'}</p>
                    <p>★ {m.personalRating ?? m.vote_average.toFixed(1)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Smart Similar-Mood Recommendations */}
      {similarMoodRecs.length > 0 && (
        <div className="mt-10 rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <p className="font-data text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--cinema-accent)]">
                Similar-Mood Picks
              </p>
              <h2 className="font-display text-lg font-bold text-[var(--cinema-ink)]">
                Because You Saved These Vibes
              </h2>
            </div>
            <span className="font-data text-xs text-[var(--cinema-muted)]">
              Matched by genre &amp; ratings
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {similarMoodRecs.map(({ item, matchedGenres }) => (
              <div
                key={`rec-${item.media_type}:${item.id}`}
                className="group flex flex-col rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-2 transition-colors hover:border-[var(--cinema-accent)]"
              >
                <button
                  type="button"
                  onClick={() => onSelectMedia(item.id, item.media_type)}
                  className="aspect-[2/3] w-full cursor-pointer overflow-hidden rounded-lg bg-[var(--cinema-surface)]"
                >
                  <SafeImage
                    src={tmdbImageUrl(item.poster_path, 'w342')}
                    alt={item.title}
                    label={item.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => onSelectMedia(item.id, item.media_type)}
                  className="mt-2 truncate text-left text-xs font-semibold text-[var(--cinema-ink)] group-hover:text-[var(--cinema-accent)] cursor-pointer"
                >
                  {item.title}
                </button>
                <p className="font-data truncate text-[10px] text-[var(--cinema-muted)]">
                  {matchedGenres.slice(0, 2).join(' · ')}
                </p>
                {onAddMany && (
                  <button
                    type="button"
                    onClick={() => onAddMany([item])}
                    className="mt-2 h-7 w-full cursor-pointer rounded-md border border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[10px] font-semibold text-[var(--cinema-accent)] hover:border-[var(--cinema-accent)]"
                  >
                    + Save to List
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Printable Movie Club Discussion Question Sheet */}
      {showClubSheet && (
        <DiscussionSheetModal
          heading="Watchlist Movie Club Discussion Guide"
          subtitle={`Generated from ${visibleItems.length} titles in your current Watchlist view`}
          titles={visibleItems.slice(0, 6).map((m) => {
            const cat = catalogByKey.get(`${m.media_type}:${m.id}`);
            return {
              id: m.id,
              title: m.title,
              release_date: m.release_date,
              genres: m.genreNames ?? cat?.genres ?? [],
              director: cat?.director ?? null,
            };
          })}
          onClose={() => setShowClubSheet(false)}
        />
      )}

      {/* Printable Home Theater Ticket Stubs Sheet */}
      {showTicketStubs && (
        <TicketStubsModal
          titles={visibleItems}
          listTitle={activeCustomList?.name ?? 'Watchlist Screening'}
          onClose={() => setShowTicketStubs(false)}
        />
      )}
    </section>
  );
}
