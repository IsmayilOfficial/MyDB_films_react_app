import { useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  CheckSquare,
  Clock,
  Compass,
  Download,
  Eye,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Play,
  Plus,
  ShieldCheck,
  Shuffle,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { CustomList, MediaType, MovieSummary, WatchlistEntry } from '../types/movie';
import { formatYear, tmdbImageUrl } from '../lib/format';
import { extractTitlesFromCsv, matchCsvTitlesToCatalog } from '../lib/csvImport';
import { exportWatchlistCollagePng } from '../lib/collageExport';
import { formatTotalDuration } from '../lib/recommendations';
import { SafeImage } from './SafeImage';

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
}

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
}: WatchlistViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedListId, setSelectedListId] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('added');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [addingList, setAddingList] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [importNotice, setImportNotice] = useState<{ ok: boolean; message: string } | null>(null);
  const [importingCsv, setImportingCsv] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [bulkListId, setBulkListId] = useState('');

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

  const visibleItems = useMemo(() => {
    const filtered = items.filter((item) => {
      if (statusFilter === 'watched' && !item.watched) return false;
      if (statusFilter === 'unwatched' && item.watched) return false;
      if (selectedListId !== 'all' && !item.listIds.includes(selectedListId)) return false;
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
  }, [items, statusFilter, selectedListId, sortBy]);

  const handleCreateList = (event: React.FormEvent) => {
    event.preventDefault();
    if (!newListName.trim()) return;
    onCreateList(newListName);
    setNewListName('');
    setAddingList(false);
  };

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
          </div>
        </div>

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
                  onClick={() => setSelectedListId(list.id)}
                  className={`h-8 cursor-pointer whitespace-nowrap rounded-md border px-3 text-xs font-medium ${
                    active
                      ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                      : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)]'
                  } ${!isDefault ? 'rounded-r-none border-r-0' : ''}`}
                >
                  {list.name} {count > 0 ? `(${count})` : ''}
                </button>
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
        <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {visibleItems.map((movie) => {
            const mediaType: MediaType = movie.media_type === 'tv' ? 'tv' : 'movie';
            const year = formatYear(movie.release_date);
            const tmdbRating = movie.vote_average > 0 ? movie.vote_average.toFixed(1) : '';
            const watchedEps = mediaType === 'tv' ? getShowWatchedCount(movie.id) : 0;
            const totalEps = mediaType === 'tv' ? movie.totalEpisodes ?? 0 : 0;
            const epPct = totalEps > 0 ? Math.min(100, Math.round((watchedEps / totalEps) * 100)) : 0;
            const rowKey = `${mediaType}:${movie.id}`;
            const isSelected = selectedKeys.includes(rowKey);
            return (
              <article key={`${mediaType}-${movie.id}`} className="group flex flex-col">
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
                    {movie.personalRating !== null && <span className="text-[var(--cinema-accent)]">· Mine: {movie.personalRating}</span>}
                  </p>
                  {movie.note && (
                    <p className="mt-1 line-clamp-1 text-xs text-[var(--cinema-faint)]">
                      {movie.noteIsSpoiler ? 'Spoiler note hidden' : movie.note}
                    </p>
                  )}
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
