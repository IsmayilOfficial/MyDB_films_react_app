import { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Layers,
  Plus,
  RotateCcw,
  Settings2,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import type { Genre, MediaType, MovieSummary, TierList, WatchlistEntry } from '../types/movie';
import { TIER_COLOR_SWATCHES } from '../hooks/useTierLists';
import { buildTierShareUrl, formatYear, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

interface TierListViewProps {
  lists: TierList[];
  activeList: TierList;
  onSelectList: (id: string) => void;
  onCreateList: (title: string) => void;
  onDeleteList: (id: string) => void;
  onRenameList: (title: string) => void;
  onUpdateTierRow: (tierId: string, patch: { label?: string; color?: string }) => void;
  onAddTierRow: () => void;
  onRemoveTierRow: (tierId: string) => void;
  onMoveItem: (item: MovieSummary, targetTierId: string | 'unranked') => void;
  onAddUnrankedItems: (items: MovieSummary[]) => void;
  onRemoveItem: (id: number, mediaType: MediaType) => void;
  onClearRanks: () => void;
  catalogPool: MovieSummary[];
  watchlistItems: WatchlistEntry[];
  genres: Genre[];
  onOpenDetails: (id: number, type: MediaType) => void;
}

function renderTierListToPng(list: TierList) {
  const width = 1280;
  const padding = 48;
  const rowGap = 14;
  const labelW = 140;
  const cardW = 152;
  const cardH = 68;
  const cardGap = 10;
  const usableW = width - padding * 2 - labelW - 24;
  const cols = Math.max(1, Math.floor((usableW + cardGap) / (cardW + cardGap)));

  const rowHeights = list.tiers.map((tier) => {
    const rowsNeeded = Math.max(1, Math.ceil(tier.items.length / cols));
    return Math.max(92, rowsNeeded * (cardH + cardGap) + 18);
  });

  const headerH = 128;
  const footerH = 56;
  const totalH =
    headerH +
    rowHeights.reduce((sum, h) => sum + h, 0) +
    Math.max(0, list.tiers.length - 1) * rowGap +
    footerH;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background
  ctx.fillStyle = '#0A0A0B';
  ctx.fillRect(0, 0, width, totalH);

  // Title
  ctx.fillStyle = '#A3E635';
  ctx.font = '600 14px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('FM CINEMA · TIER LIST', padding, 54);

  ctx.fillStyle = '#F4F4F5';
  ctx.font = '700 38px "Outfit", system-ui, sans-serif';
  ctx.fillText(list.title.slice(0, 46), padding, 98);

  let y = headerH;
  list.tiers.forEach((tier, idx) => {
    const rh = rowHeights[idx];

    // Tier row shell
    ctx.fillStyle = '#141418';
    ctx.strokeStyle = '#26262C';
    ctx.lineWidth = 1.5;
    ctx.fillRect(padding, y, width - padding * 2, rh);
    ctx.strokeRect(padding, y, width - padding * 2, rh);

    // Tier label block
    ctx.fillStyle = tier.color;
    ctx.fillRect(padding, y, labelW, rh);

    ctx.fillStyle = '#0A0A0B';
    ctx.font = '700 26px "Outfit", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tier.label.slice(0, 10), padding + labelW / 2, y + rh / 2);

    // Cards
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    tier.items.forEach((item, iIdx) => {
      const col = iIdx % cols;
      const row = Math.floor(iIdx / cols);
      const cx = padding + labelW + 14 + col * (cardW + cardGap);
      const cy = y + 12 + row * (cardH + cardGap);

      ctx.fillStyle = '#1E1E24';
      ctx.strokeStyle = '#31313A';
      ctx.fillRect(cx, cy, cardW, cardH);
      ctx.strokeRect(cx, cy, cardW, cardH);

      ctx.fillStyle = tier.color;
      ctx.fillRect(cx, cy, 4, cardH);

      ctx.fillStyle = '#F4F4F5';
      ctx.font = '600 13px "Plus Jakarta Sans", system-ui, sans-serif';
      const label = item.title.length > 18 ? `${item.title.slice(0, 17)}…` : item.title;
      ctx.fillText(label, cx + 12, cy + 16);

      ctx.fillStyle = '#A1A1AA';
      ctx.font = '400 11px "JetBrains Mono", monospace';
      const meta = `${item.media_type === 'tv' ? 'TV' : 'Movie'}${item.release_date ? ` · ${item.release_date.slice(0, 4)}` : ''}`;
      ctx.fillText(meta, cx + 12, cy + 40);
    });

    y += rh + rowGap;
  });

  // Footer
  ctx.fillStyle = '#71717A';
  ctx.font = '400 13px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Exported ${new Date().toLocaleDateString('en-US')}`, width - padding, totalH - 28);

  const link = document.createElement('a');
  link.download = `${list.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'tier-list'}.png`;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function TierListView({
  lists,
  activeList,
  onSelectList,
  onCreateList,
  onDeleteList,
  onRenameList,
  onUpdateTierRow,
  onAddTierRow,
  onRemoveTierRow,
  onMoveItem,
  onAddUnrankedItems,
  onRemoveItem,
  onClearRanks,
  catalogPool,
  watchlistItems,
  genres,
  onOpenDetails,
}: TierListViewProps) {
  const [draggingItem, setDraggingItem] = useState<MovieSummary | null>(null);
  const [dragOverZone, setDragOverZone] = useState<string | null>(null);
  const [editingTierId, setEditingTierId] = useState<string | null>(null);
  const [newListName, setNewListName] = useState('');
  const [showNewList, setShowNewList] = useState(false);
  const [pickToAdd, setPickToAdd] = useState('');
  const [genreFilling, setGenreFilling] = useState(false);
  const [copied, setCopied] = useState(false);

  const usedKeys = useMemo(() => {
    const s = new Set<string>();
    for (const t of activeList.tiers) for (const i of t.items) s.add(`${i.media_type === 'tv' ? 'tv' : 'movie'}:${i.id}`);
    for (const i of activeList.unranked) s.add(`${i.media_type === 'tv' ? 'tv' : 'movie'}:${i.id}`);
    return s;
  }, [activeList]);

  const availableToAdd = useMemo(() => {
    const map = new Map<string, MovieSummary>();
    for (const item of [...watchlistItems, ...catalogPool]) {
      const t: MediaType = item.media_type === 'tv' ? 'tv' : 'movie';
      const k = `${t}:${item.id}`;
      if (!usedKeys.has(k) && !map.has(k)) {
        map.set(k, { ...item, media_type: t });
      }
    }
    return [...map.values()].sort((a, b) => a.title.localeCompare(b.title));
  }, [watchlistItems, catalogPool, usedKeys]);

  const handleDrop = (targetZone: string | 'unranked') => {
    if (draggingItem) {
      onMoveItem(draggingItem, targetZone);
    }
    setDraggingItem(null);
    setDragOverZone(null);
  };

  const handleCopyShare = async () => {
    try {
      const url = buildTierShareUrl(activeList.title, activeList.tiers);
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const handleFillGenre = async (genreId: string) => {
    if (!genreId || genreFilling) return;
    setGenreFilling(true);
    try {
      const res = await fetch(`/api/discover?mediaType=movie&genre=${encodeURIComponent(genreId)}&sort=popularity.desc`);
      if (res.ok) {
        const data = (await res.json()) as { results?: MovieSummary[] };
        if (Array.isArray(data.results)) {
          onAddUnrankedItems(data.results.slice(0, 10));
        }
      }
    } finally {
      setGenreFilling(false);
    }
  };

  const handleCreateListSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    onCreateList(newListName);
    setNewListName('');
    setShowNewList(false);
  };

  const renderTile = (item: MovieSummary, currentZone: string) => {
    const type: MediaType = item.media_type === 'tv' ? 'tv' : 'movie';
    return (
      <div
        key={`${type}-${item.id}`}
        draggable
        onDragStart={(e) => {
          setDraggingItem(item);
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', `${type}:${item.id}`);
        }}
        onDragEnd={() => {
          setDraggingItem(null);
          setDragOverZone(null);
        }}
        className="group relative flex w-[108px] shrink-0 cursor-grab flex-col overflow-hidden rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface-subtle)] active:cursor-grabbing"
      >
        <button
          type="button"
          onClick={() => onOpenDetails(item.id, type)}
          className="relative aspect-[2/3] w-full cursor-pointer overflow-hidden"
        >
          <SafeImage
            src={tmdbImageUrl(item.poster_path, 'w185')}
            alt={item.title}
            label={item.title}
            className="h-full w-full object-cover"
          />
        </button>

        <button
          type="button"
          aria-label={`Remove ${item.title}`}
          onClick={() => onRemoveItem(item.id, type)}
          className="absolute right-1 top-1 flex h-6 w-6 cursor-pointer items-center justify-center rounded bg-black/75 text-white opacity-0 transition-opacity hover:text-red-400 group-hover:opacity-100 focus:opacity-100"
        >
          <X className="h-3.5 w-3.5" />
        </button>

        <div className="space-y-1 p-1.5">
          <p className="truncate text-[11px] font-semibold text-[var(--cinema-ink)]" title={item.title}>
            {item.title}
          </p>
          <select
            aria-label={`Move ${item.title} to tier`}
            value={currentZone}
            onChange={(e) => onMoveItem(item, e.target.value)}
            className="font-data h-6 w-full cursor-pointer rounded border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-1 text-[10px] text-[var(--cinema-muted)] focus:border-[var(--cinema-accent)] focus:outline-none"
          >
            {activeList.tiers.map((t) => (
              <option key={t.id} value={t.id}>
                Tier: {t.label}
              </option>
            ))}
            <option value="unranked">Unranked</option>
          </select>
        </div>
      </div>
    );
  };

  return (
    <section className="mx-auto min-h-[70vh] w-full max-w-[1360px] px-5 py-12 sm:px-8">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--cinema-border)] pb-6">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--cinema-accent)]">
            <Layers className="h-4 w-4" />
            <span>Tier List Maker</span>
          </p>
          <input
            type="text"
            aria-label="Tier list title"
            value={activeList.title}
            maxLength={60}
            onChange={(e) => onRenameList(e.target.value)}
            className="font-display mt-1.5 w-full max-w-xl bg-transparent text-3xl font-bold tracking-tight text-[var(--cinema-ink)] focus:outline-none focus:underline sm:text-4xl"
          />
          <p className="mt-1.5 text-xs text-[var(--cinema-muted)]">
            Drag posters between tiers (or use the selector under each poster), customize labels and
            colors, then share a link or export a PNG image.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyShare}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] px-3.5 text-xs font-semibold text-[var(--cinema-accent)] hover:bg-[var(--cinema-accent)] hover:text-[var(--cinema-accent-ink)]"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
            <span>{copied ? 'Link Copied' : 'Share Link'}</span>
          </button>
          <button
            type="button"
            onClick={() => renderTierListToPng(activeList)}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3.5 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
          >
            <Download className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
            <span>Export PNG</span>
          </button>
          <button
            type="button"
            onClick={onAddTierRow}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Tier</span>
          </button>
          <button
            type="button"
            onClick={onClearRanks}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--cinema-border)] px-3 text-xs font-medium text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Saved Lists Switcher */}
      <div className="mb-6 flex flex-wrap items-center gap-2">
        {lists.map((l) => {
          const active = l.id === activeList.id;
          return (
            <div key={l.id} className="inline-flex items-center">
              <button
                type="button"
                onClick={() => onSelectList(l.id)}
                className={`h-8 cursor-pointer whitespace-nowrap rounded-md border px-3 text-xs font-medium ${
                  active
                    ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                    : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                } ${lists.length > 1 ? 'rounded-r-none border-r-0' : ''}`}
              >
                {l.title}
              </button>
              {lists.length > 1 && (
                <button
                  type="button"
                  aria-label={`Delete tier list ${l.title}`}
                  onClick={() => onDeleteList(l.id)}
                  className="flex h-8 w-7 cursor-pointer items-center justify-center rounded-r-md border border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-faint)] hover:text-red-400"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>
          );
        })}

        {showNewList ? (
          <form onSubmit={handleCreateListSubmit} className="inline-flex items-center gap-1.5">
            <input
              type="text"
              autoFocus
              maxLength={60}
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
              placeholder="New list title..."
              className="h-8 w-44 rounded-md border border-[var(--cinema-accent)] bg-[var(--cinema-surface)] px-2.5 text-xs text-[var(--cinema-ink)] focus:outline-none"
            />
            <button type="submit" className="h-8 cursor-pointer rounded-md bg-[var(--cinema-accent)] px-2.5 text-xs font-semibold text-[var(--cinema-accent-ink)]">
              Create
            </button>
            <button type="button" onClick={() => setShowNewList(false)} className="h-8 cursor-pointer px-2 text-xs text-[var(--cinema-muted)]">
              Cancel
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setShowNewList(true)}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md border border-dashed border-[var(--cinema-border)] px-3 text-xs font-medium text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-accent)]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Ranking</span>
          </button>
        )}
      </div>

      {/* Tier Board */}
      <div className="space-y-3">
        {activeList.tiers.map((tier) => {
          const isOver = dragOverZone === tier.id;
          const isEditing = editingTierId === tier.id;
          return (
            <div
              key={tier.id}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverZone(tier.id);
              }}
              onDragLeave={() => setDragOverZone((prev) => (prev === tier.id ? null : prev))}
              onDrop={(e) => {
                e.preventDefault();
                handleDrop(tier.id);
              }}
              className={`flex min-h-[150px] flex-col overflow-hidden rounded-xl border bg-[var(--cinema-surface)] transition-colors sm:flex-row ${
                isOver ? 'border-[var(--cinema-accent)] ring-2 ring-[var(--cinema-accent)]/30' : 'border-[var(--cinema-border)]'
              }`}
            >
              {/* Tier Label Block */}
              <div
                className="relative flex w-full shrink-0 flex-col items-center justify-center gap-2 p-3 text-[#0A0A0B] sm:w-[128px]"
                style={{ backgroundColor: tier.color }}
              >
                <span className="font-display break-words text-center text-2xl font-bold leading-tight">
                  {tier.label}
                </span>
                <button
                  type="button"
                  aria-label={`Customize ${tier.label} tier`}
                  onClick={() => setEditingTierId(isEditing ? null : tier.id)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded bg-black/15 px-2 py-0.5 text-[10px] font-semibold hover:bg-black/25"
                >
                  <Settings2 className="h-3 w-3" />
                  <span>Edit</span>
                </button>
              </div>

              {/* Tier Items Area */}
              <div className="flex flex-1 flex-col justify-between p-3">
                {isEditing && (
                  <div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-3">
                    <input
                      type="text"
                      maxLength={24}
                      value={tier.label}
                      aria-label="Tier row label"
                      onChange={(e) => onUpdateTierRow(tier.id, { label: e.target.value })}
                      className="h-8 w-36 rounded-md border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-2.5 text-xs text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      {TIER_COLOR_SWATCHES.map((swatch) => (
                        <button
                          key={swatch}
                          type="button"
                          aria-label={`Set tier color ${swatch}`}
                          onClick={() => onUpdateTierRow(tier.id, { color: swatch })}
                          className={`h-6 w-6 cursor-pointer rounded-full border-2 ${
                            tier.color.toUpperCase() === swatch ? 'border-[var(--cinema-ink)] scale-110' : 'border-transparent'
                          }`}
                          style={{ backgroundColor: swatch }}
                        />
                      ))}
                    </div>
                    {activeList.tiers.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          onRemoveTierRow(tier.id);
                          setEditingTierId(null);
                        }}
                        className="ml-auto cursor-pointer text-xs font-medium text-red-400 hover:underline"
                      >
                        Delete Row
                      </button>
                    )}
                  </div>
                )}

                {tier.items.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-[var(--cinema-border)]/70 py-8 text-xs text-[var(--cinema-faint)]">
                    Drop titles here
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2.5">
                    {tier.items.map((item) => renderTile(item, tier.id))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Unranked Pool + Quick Fill */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOverZone('unranked');
        }}
        onDragLeave={() => setDragOverZone((prev) => (prev === 'unranked' ? null : prev))}
        onDrop={(e) => {
          e.preventDefault();
          handleDrop('unranked');
        }}
        className={`mt-8 rounded-2xl border bg-[var(--cinema-surface)] p-5 transition-colors ${
          dragOverZone === 'unranked'
            ? 'border-[var(--cinema-accent)] ring-2 ring-[var(--cinema-accent)]/30'
            : 'border-[var(--cinema-border)]'
        }`}
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--cinema-border)] pb-4">
          <h2 className="font-display text-lg font-semibold text-[var(--cinema-ink)]">
            Unranked Tray ({activeList.unranked.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            {watchlistItems.length > 0 && (
              <button
                type="button"
                onClick={() => onAddUnrankedItems(watchlistItems)}
                className="h-9 cursor-pointer whitespace-nowrap rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
              >
                + Fill from Watchlist
              </button>
            )}

            <select
              aria-label="Quick fill by genre"
              defaultValue=""
              disabled={genreFilling}
              onChange={(e) => {
                const val = e.target.value;
                e.target.value = '';
                void handleFillGenre(val);
              }}
              className="h-9 cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-xs text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
            >
              <option value="">{genreFilling ? 'Loading...' : '+ Fill by Genre...'}</option>
              {genres.map((g) => (
                <option key={g.id} value={String(g.id)}>
                  {g.name}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5">
              <select
                aria-label="Add single movie or TV show"
                value={pickToAdd}
                onChange={(e) => setPickToAdd(e.target.value)}
                className="h-9 max-w-[200px] cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-2.5 text-xs text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
              >
                <option value="">Add title...</option>
                {availableToAdd.map((item) => {
                  const t: MediaType = item.media_type === 'tv' ? 'tv' : 'movie';
                  return (
                    <option key={`${t}:${item.id}`} value={`${t}:${item.id}`}>
                      {item.title} ({formatYear(item.release_date) || (t === 'tv' ? 'TV' : 'Film')})
                    </option>
                  );
                })}
              </select>
              <button
                type="button"
                disabled={!pickToAdd}
                aria-label="Add selected title to tray"
                onClick={() => {
                  const [t, idStr] = pickToAdd.split(':');
                  const found = availableToAdd.find(
                    (x) => (x.media_type === 'tv' ? 'tv' : 'movie') === t && String(x.id) === idStr
                  );
                  if (found) {
                    onAddUnrankedItems([found]);
                    setPickToAdd('');
                  }
                }}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)] disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {activeList.unranked.length === 0 ? (
          <p className="py-10 text-center text-xs text-[var(--cinema-muted)]">
            Add titles from your Watchlist, pick a Genre, or select individual titles above to start
            ranking.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2.5">
            {activeList.unranked.map((item) => renderTile(item, 'unranked'))}
          </div>
        )}
      </div>
    </section>
  );
}
