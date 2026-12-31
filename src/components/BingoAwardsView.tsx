import { useMemo, useState } from 'react';
import {
  Award,
  Check,
  Download,
  Grid3x3,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import type { MediaType, MovieSummary, TrackerCatalogItem, WatchlistEntry } from '../types/movie';
import type { AwardsNomineeRef } from '../hooks/useBingoAwards';
import { exportAwardsBallotPng, exportBingoCardPng } from '../lib/bingoExport';
import { formatYear, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

interface BingoAwardsViewProps {
  catalog: TrackerCatalogItem[];
  watchlistItems: WatchlistEntry[];
  stampedCells: Record<string, boolean>;
  cellNotes: Record<string, string>;
  customCards: Array<{ id: string; title: string; subtitle: string; cells: string[] }>;
  awardsByYear: Record<string, Record<string, AwardsNomineeRef>>;
  accentHex: string;
  onToggleStamp: (cardId: string, cellIndex: number, note?: string) => void;
  onSetCellNote: (cardId: string, cellIndex: number, note: string) => void;
  onResetCard: (cardId: string) => void;
  onCreateCustomCard: (title: string, subtitle: string, cells: string[]) => string | null;
  onDeleteCustomCard: (cardId: string) => void;
  onSetAwardWinner: (year: string, categoryId: string, nominee: AwardsNomineeRef | null) => void;
  onOpenDetails: (id: number, type: MediaType) => void;
  onNotify?: (msg: string) => void;
}

interface BingoCardDef {
  id: string;
  title: string;
  subtitle: string;
  cells: string[];
  isCustom?: boolean;
}

const BUILTIN_CARDS: BingoCardDef[] = [
  {
    id: 'cinephile',
    title: 'Cinephile Challenge',
    subtitle: 'Complete any 5 in a row, column, or diagonal to score Bingo.',
    cells: [
      'A film from before 1995',
      'Directed by a woman',
      'Won Best Picture',
      'Runtime over 150 min',
      'Non-English film',
      'Animated masterpiece',
      'Sci-Fi mindbender',
      'Shot in black & white',
      'Based on a true story',
      'Score by Hans Zimmer',
      'Plot twist you loved',
      'Cozy Sunday rewatch',
      'FREE SPACE',
      'Film set in Tokyo',
      'Heist or caper movie',
      'Under 95 min runtime',
      'Debut feature film',
      'Movie with a single location',
      'Classic 2000s thriller',
      'A film rated 8.5+',
      'Buddy comedy night',
      'Horror or suspense gem',
      'Epic space adventure',
      'Documentary pick',
      'Watched with friends',
    ],
  },
  {
    id: 'world-bingo',
    title: 'World Cinema Passport',
    subtitle: 'Stamp global stories across continents, languages, and eras.',
    cells: [
      'South Korean thriller',
      'Japanese anime classic',
      'French New Wave vibe',
      'Spanish mystery drama',
      'Indian epic or musical',
      'British period piece',
      'Nordic noir series',
      'Italian neo-realism',
      'Mexican auteur film',
      'Hong Kong action gem',
      'Australian outback tale',
      'Polish drama classic',
      'FREE SPACE',
      'Film set in Paris',
      'Film set in London',
      'Road trip across borders',
      'Two+ spoken languages',
      'Festival prize winner',
      'Debut international pick',
      'Regional comedy',
      'Historical war epic',
      'Modern crime saga',
      'Coming-of-age abroad',
      'Nature documentary',
      'Hidden gem recommendation',
    ],
  },
  {
    id: 'comfort',
    title: 'Cozy & Rewatch Night',
    subtitle: 'Low-stress cinema staples, nostalgic favorites, and comfort TV.',
    cells: [
      'Rainy day favorite',
      '90s nostalgia pick',
      'Feel-good ending',
      'Rewatched 3+ times',
      'Killer soundtrack',
      'Food-centric movie',
      'Animated comfort film',
      'Autumn vibes aesthetic',
      'Rom-com classic',
      'Found family theme',
      'Wholesome adventure',
      'Pilot episode binge',
      'FREE SPACE',
      'Watched in pajamas',
      'Popcorn double feature',
      'Holiday tradition pick',
      'Ensemble cast comedy',
      'Coming-of-age gem',
      'Studio Ghibli mood',
      'Nostalgic mystery',
      'Road trip movie',
      'Music biopic or concert',
      'Short & breezy (<100m)',
      'Recommended by a friend',
      'Instant 5-star mood',
    ],
  },
];

const AWARDS_CATEGORIES = [
  { id: 'picture', label: 'Best Picture' },
  { id: 'director', label: 'Best Director' },
  { id: 'screenplay', label: 'Best Screenplay' },
  { id: 'cinematography', label: 'Best Cinematography' },
  { id: 'score', label: 'Best Score & Sound' },
  { id: 'lead', label: 'Best Lead Performance' },
  { id: 'surprise', label: 'Biggest Surprise' },
  { id: 'rewatchable', label: 'Most Rewatchable' },
];

const AWARD_YEARS = ['2026', '2025', '2024', '2023', '2022'];

function findBingoLines(stamped: Set<number>): { lineCount: number; cellsInLines: Set<number> } {
  const lines: number[][] = [];
  for (let r = 0; r < 5; r += 1) {
    lines.push([r * 5, r * 5 + 1, r * 5 + 2, r * 5 + 3, r * 5 + 4]);
  }
  for (let c = 0; c < 5; c += 1) {
    lines.push([c, c + 5, c + 10, c + 15, c + 20]);
  }
  lines.push([0, 6, 12, 18, 24]);
  lines.push([4, 8, 12, 16, 20]);

  const cellsInLines = new Set<number>();
  let lineCount = 0;
  for (const line of lines) {
    if (line.every((idx) => stamped.has(idx))) {
      lineCount += 1;
      for (const idx of line) cellsInLines.add(idx);
    }
  }
  return { lineCount, cellsInLines };
}

export function BingoAwardsView({
  catalog,
  watchlistItems,
  stampedCells,
  cellNotes,
  customCards,
  awardsByYear,
  accentHex,
  onToggleStamp,
  onSetCellNote,
  onResetCard,
  onCreateCustomCard,
  onDeleteCustomCard,
  onSetAwardWinner,
  onOpenDetails,
  onNotify,
}: BingoAwardsViewProps) {
  const [subTab, setSubTab] = useState<'bingo' | 'awards'>('bingo');
  const [activeCardId, setActiveCardId] = useState<string>('cinephile');
  const [editingCell, setEditingCell] = useState<number | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [showCreator, setShowCreator] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newPromptsText, setNewPromptsText] = useState('');

  const [awardYear, setAwardYear] = useState<string>('2026');
  const [pickingCat, setPickingCat] = useState<string | null>(null);
  const [pickQuery, setPickQuery] = useState('');

  const allCards: BingoCardDef[] = useMemo(
    () => [
      ...BUILTIN_CARDS,
      ...customCards.map((c) => ({ ...c, isCustom: true })),
    ],
    [customCards]
  );

  const activeCard = allCards.find((c) => c.id === activeCardId) ?? allCards[0];

  const stampedSet = useMemo(() => {
    const s = new Set<number>();
    for (let i = 0; i < 25; i += 1) {
      if (i === 12 || stampedCells[`${activeCard.id}:${i}`]) s.add(i);
    }
    return s;
  }, [activeCard.id, stampedCells]);

  const notesByIndex = useMemo(() => {
    const out: Record<number, string> = {};
    for (let i = 0; i < 25; i += 1) {
      const val = cellNotes[`${activeCard.id}:${i}`];
      if (val) out[i] = val;
    }
    return out;
  }, [activeCard.id, cellNotes]);

  const { lineCount, cellsInLines } = useMemo(() => findBingoLines(stampedSet), [stampedSet]);

  const yearWinners = awardsByYear[awardYear] ?? {};
  const lockedCount = AWARDS_CATEGORIES.filter((c) => Boolean(yearWinners[c.id])).length;

  const pickerCandidates = useMemo(() => {
    const map = new Map<string, MovieSummary>();
    for (const item of [...watchlistItems, ...catalog]) {
      const t: MediaType = item.media_type === 'tv' ? 'tv' : 'movie';
      map.set(`${t}:${item.id}`, { ...item, media_type: t });
    }
    const q = pickQuery.trim().toLowerCase();
    return [...map.values()]
      .filter((m) => (!q ? true : m.title.toLowerCase().includes(q)))
      .slice(0, 24);
  }, [catalog, watchlistItems, pickQuery]);

  const handleCreateCard = () => {
    const rawLines = newPromptsText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const cells: string[] = [];
    for (let i = 0; i < 25; i += 1) {
      if (i === 12) cells.push('FREE SPACE');
      else cells.push(rawLines[i > 12 ? i - 1 : i] || `Watch prompt #${i + 1}`);
    }
    const createdId = onCreateCustomCard(newTitle || 'My Movie Bingo', newSubtitle, cells);
    if (createdId) {
      setActiveCardId(createdId);
      setShowCreator(false);
      setNewTitle('');
      setNewSubtitle('');
      setNewPromptsText('');
      onNotify?.('Created custom 5×5 Bingo card.');
    }
  };

  return (
    <section className="mx-auto max-w-[1180px] px-5 py-10 pb-24 sm:px-8 md:pb-14 animate-cinema-in">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--cinema-border)] pb-5">
        <div>
          <p className="font-data text-xs font-medium uppercase tracking-[0.14em] text-[var(--cinema-accent)]">
            Challenges &amp; Honors
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
            Cinema Bingo &amp; Awards
          </h1>
          <p className="mt-1.5 text-sm text-[var(--cinema-muted)]">
            Stamp 5×5 movie challenge boards or lock in your personal annual awards ballot and export crisp PNGs.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-1">
          <button
            type="button"
            onClick={() => setSubTab('bingo')}
            className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-4 text-xs font-semibold transition-colors ${
              subTab === 'bingo'
                ? 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                : 'text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
            }`}
          >
            <Grid3x3 className="h-3.5 w-3.5" />
            <span>Bingo Cards</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('awards')}
            className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-4 text-xs font-semibold transition-colors ${
              subTab === 'awards'
                ? 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                : 'text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
            }`}
          >
            <Award className="h-3.5 w-3.5" />
            <span>Awards Ballot</span>
          </button>
        </div>
      </div>

      {subTab === 'bingo' ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {allCards.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setActiveCardId(card.id)}
                  className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                    card.id === activeCard.id
                      ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                      : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                  }`}
                >
                  <span>{card.title}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowCreator((v) => !v)}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-[var(--cinema-border)] px-3 text-xs font-semibold text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Custom Card</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetCard(activeCard.id);
                  onNotify?.(`Reset "${activeCard.title}" stamps.`);
                }}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3 text-xs font-semibold text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
              {activeCard.isCustom && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteCustomCard(activeCard.id);
                    setActiveCardId('cinephile');
                    onNotify?.('Deleted custom Bingo card.');
                  }}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3 text-xs font-semibold text-red-400 hover:bg-red-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  exportBingoCardPng({
                    cardTitle: activeCard.title,
                    cardSubtitle: activeCard.subtitle,
                    cells: activeCard.cells,
                    stampedIndexes: stampedSet,
                    bingoIndexes: cellsInLines,
                    notesByIndex,
                    accentHex,
                  });
                  onNotify?.('Exported Bingo card PNG!');
                }}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--cinema-accent)] px-4 text-xs font-semibold text-[var(--cinema-accent-ink)] hover:bg-[var(--cinema-accent-bright)]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export PNG</span>
              </button>
            </div>
          </div>

          {showCreator && (
            <div className="rounded-2xl border border-[var(--cinema-accent)]/50 bg-[var(--cinema-surface)] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-[var(--cinema-ink)]">
                  Create Custom 5×5 Bingo Card
                </h2>
                <button
                  type="button"
                  onClick={() => setShowCreator(false)}
                  aria-label="Close card creator"
                  className="cursor-pointer text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Card title (e.g. Summer Sci-Fi Bingo)"
                  className="h-10 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-sm text-[var(--cinema-ink)] placeholder:text-[var(--cinema-faint)] focus:border-[var(--cinema-accent)] focus:outline-none"
                />
                <input
                  type="text"
                  value={newSubtitle}
                  onChange={(e) => setNewSubtitle(e.target.value)}
                  placeholder="Short subtitle"
                  className="h-10 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-sm text-[var(--cinema-ink)] placeholder:text-[var(--cinema-faint)] focus:border-[var(--cinema-accent)] focus:outline-none"
                />
              </div>
              <textarea
                value={newPromptsText}
                onChange={(e) => setNewPromptsText(e.target.value)}
                rows={4}
                placeholder="Enter up to 24 prompts (one per line). Center square is automatically FREE SPACE."
                className="w-full rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-3 text-xs text-[var(--cinema-ink)] placeholder:text-[var(--cinema-faint)] focus:border-[var(--cinema-accent)] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCreateCard}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--cinema-accent)] px-4 text-xs font-semibold text-[var(--cinema-accent-ink)]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Create Bingo Card</span>
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-5 py-3.5">
            <div>
              <h2 className="font-display text-lg font-bold text-[var(--cinema-ink)]">{activeCard.title}</h2>
              <p className="text-xs text-[var(--cinema-muted)]">{activeCard.subtitle}</p>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="font-data text-xl font-bold text-[var(--cinema-accent)]">{stampedSet.size}/25</p>
                <p className="text-[11px] text-[var(--cinema-faint)]">Stamped</p>
              </div>
              {lineCount > 0 && (
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] px-3 py-1.5 text-xs font-bold text-[var(--cinema-accent)]">
                  <Sparkles className="h-4 w-4" />
                  <span>{lineCount} BINGO{lineCount > 1 ? 'S' : ''}!</span>
                </div>
              )}
            </div>
          </div>

          <div className="overflow-x-auto pb-2">
            <div className="min-w-[600px]">
              <div className="mb-2 grid grid-cols-5 gap-2.5">
                {['B', 'I', 'N', 'G', 'O'].map((letter) => (
                  <div
                    key={letter}
                    className="font-display flex h-10 items-center justify-center rounded-lg border border-[var(--cinema-accent)]/40 bg-[var(--cinema-surface)] text-lg font-extrabold text-[var(--cinema-accent)]"
                  >
                    {letter}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-5 gap-2.5">
                {activeCard.cells.map((label, idx) => {
                  const isFree = idx === 12;
                  const stamped = stampedSet.has(idx);
                  const inLine = cellsInLines.has(idx);
                  const note = notesByIndex[idx];
                  return (
                    <div
                      key={`${activeCard.id}-${idx}`}
                      className={`group relative flex min-h-[112px] flex-col justify-between rounded-xl border p-3 text-center transition-all ${
                        inLine
                          ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] shadow-sm'
                          : stamped
                          ? 'border-[var(--cinema-accent)]/60 bg-[var(--cinema-surface-subtle)]'
                          : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] hover:border-[var(--cinema-accent)]/50'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={isFree}
                        onClick={() => onToggleStamp(activeCard.id, idx)}
                        className="flex flex-1 cursor-pointer flex-col items-center justify-center gap-1 text-center disabled:cursor-default"
                      >
                        {stamped && (
                          <span className="font-data inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--cinema-accent)] text-[10px] font-bold text-[var(--cinema-accent-ink)]">
                            {isFree ? '★' : <Check className="h-3 w-3" strokeWidth={3} />}
                          </span>
                        )}
                        <span
                          className={`text-xs font-semibold leading-snug ${
                            isFree ? 'font-display text-sm font-bold text-[var(--cinema-accent)]' : 'text-[var(--cinema-ink)]'
                          }`}
                        >
                          {label}
                        </span>
                      </button>

                      {!isFree && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCell(idx);
                            setNoteInput(note || '');
                          }}
                          className="font-data mt-1 truncate rounded px-1 py-0.5 text-[10px] font-medium text-[var(--cinema-accent)] opacity-85 hover:bg-[var(--cinema-bg)]"
                        >
                          {note ? note : '+ add movie'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {editingCell !== null && (
            <div
              role="dialog"
              aria-modal="true"
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
            >
              <button
                type="button"
                aria-label="Close note dialog"
                onClick={() => setEditingCell(null)}
                className="fixed inset-0 cursor-default bg-black/70 backdrop-blur-sm"
              />
              <div className="relative z-10 w-full max-w-md rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5 shadow-2xl space-y-4">
                <h3 className="font-display text-base font-semibold text-[var(--cinema-ink)]">
                  Stamp with a Title
                </h3>
                <p className="text-xs text-[var(--cinema-muted)]">{activeCard.cells[editingCell]}</p>
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Movie or TV title (e.g. Arrival)"
                  className="h-10 w-full rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-sm text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
                />
                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                  {catalog.slice(0, 12).map((m) => (
                    <button
                      key={`${m.media_type}:${m.id}`}
                      type="button"
                      onClick={() => setNoteInput(m.title)}
                      className="cursor-pointer rounded-md border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-2 py-1 text-[11px] text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]"
                    >
                      {m.title}
                    </button>
                  ))}
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingCell(null)}
                    className="h-9 cursor-pointer rounded-lg border border-[var(--cinema-border)] px-3 text-xs font-medium text-[var(--cinema-muted)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSetCellNote(activeCard.id, editingCell, noteInput);
                      setEditingCell(null);
                      onNotify?.('Stamped square with your movie pick!');
                    }}
                    className="h-9 cursor-pointer rounded-lg bg-[var(--cinema-accent)] px-4 text-xs font-semibold text-[var(--cinema-accent-ink)]"
                  >
                    Stamp Square
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {AWARD_YEARS.map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setAwardYear(yr)}
                  className={`font-data h-9 cursor-pointer rounded-lg border px-3.5 text-xs font-semibold transition-colors ${
                    awardYear === yr
                      ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                      : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                  }`}
                >
                  {yr}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <span className="font-data text-xs font-semibold text-[var(--cinema-muted)]">
                {lockedCount}/{AWARDS_CATEGORIES.length} locked
              </span>
              <button
                type="button"
                onClick={() => {
                  exportAwardsBallotPng({
                    yearLabel: awardYear,
                    categories: AWARDS_CATEGORIES,
                    winners: yearWinners,
                    accentHex,
                  });
                  onNotify?.(`Exported ${awardYear} Awards Ballot PNG!`);
                }}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--cinema-accent)] px-4 text-xs font-semibold text-[var(--cinema-accent-ink)] hover:bg-[var(--cinema-accent-bright)]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export Ballot PNG</span>
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {AWARDS_CATEGORIES.map((cat) => {
              const winner = yearWinners[cat.id];
              return (
                <div
                  key={cat.id}
                  className={`flex items-center justify-between gap-4 rounded-2xl border p-4 transition-colors ${
                    winner
                      ? 'border-[var(--cinema-accent)]/60 bg-[var(--cinema-surface)]'
                      : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    {winner?.poster_path ? (
                      <button
                        type="button"
                        onClick={() => onOpenDetails(winner.id, winner.media_type)}
                        className="h-16 w-11 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-[var(--cinema-border)]"
                      >
                        <SafeImage
                          src={tmdbImageUrl(winner.poster_path, 'w92')}
                          alt={winner.title}
                          label={winner.title}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ) : (
                      <div className="flex h-16 w-11 shrink-0 items-center justify-center rounded-lg border border-dashed border-[var(--cinema-border)] bg-[var(--cinema-bg)] text-[var(--cinema-faint)]">
                        <Trophy className="h-4 w-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-data text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--cinema-accent)]">
                        {cat.label}
                      </p>
                      <p className={`mt-0.5 truncate text-sm font-bold ${winner ? 'text-[var(--cinema-ink)]' : 'text-[var(--cinema-faint)]'}`}>
                        {winner ? winner.title : 'Pick a winner'}
                      </p>
                      {winner?.release_date && (
                        <p className="font-data text-[11px] text-[var(--cinema-muted)]">
                          {formatYear(winner.release_date)} · {winner.media_type === 'tv' ? 'TV Series' : 'Film'}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setPickingCat(cat.id);
                        setPickQuery('');
                      }}
                      className="h-8 cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-xs font-semibold text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
                    >
                      {winner ? 'Change' : 'Select'}
                    </button>
                    {winner && (
                      <button
                        type="button"
                        onClick={() => onSetAwardWinner(awardYear, cat.id, null)}
                        aria-label={`Clear ${cat.label}`}
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-faint)] hover:text-red-400"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {pickingCat && (
            <div
              role="dialog"
              aria-modal="true"
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
            >
              <button
                type="button"
                aria-label="Close nominee picker"
                onClick={() => setPickingCat(null)}
                className="fixed inset-0 cursor-default bg-black/70 backdrop-blur-sm"
              />
              <div className="relative z-10 w-full max-w-lg rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5 shadow-2xl space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-semibold text-[var(--cinema-ink)]">
                    Select Winner — {AWARDS_CATEGORIES.find((c) => c.id === pickingCat)?.label} ({awardYear})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setPickingCat(null)}
                    className="cursor-pointer text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--cinema-faint)]" />
                  <input
                    type="text"
                    value={pickQuery}
                    onChange={(e) => setPickQuery(e.target.value)}
                    placeholder="Search catalog or your watchlist..."
                    className="h-10 w-full rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] pl-9 pr-3 text-sm text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
                  />
                </div>
                <div className="grid max-h-72 gap-2 overflow-y-auto pr-1">
                  {pickerCandidates.map((m) => {
                    const type: MediaType = m.media_type === 'tv' ? 'tv' : 'movie';
                    return (
                      <button
                        key={`${type}:${m.id}`}
                        type="button"
                        onClick={() => {
                          onSetAwardWinner(awardYear, pickingCat, {
                            id: m.id,
                            media_type: type,
                            title: m.title,
                            poster_path: m.poster_path,
                            release_date: m.release_date,
                          });
                          setPickingCat(null);
                          onNotify?.(`Locked in "${m.title}"!`);
                        }}
                        className="flex cursor-pointer items-center gap-3 rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-2 text-left transition-colors hover:border-[var(--cinema-accent)]"
                      >
                        <div className="h-12 w-8 shrink-0 overflow-hidden rounded">
                          <SafeImage
                            src={tmdbImageUrl(m.poster_path, 'w92')}
                            alt={m.title}
                            label={m.title}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-[var(--cinema-ink)]">{m.title}</p>
                          <p className="font-data text-[11px] text-[var(--cinema-muted)]">
                            {formatYear(m.release_date) || '—'} · {type === 'tv' ? 'TV Series' : 'Movie'}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
