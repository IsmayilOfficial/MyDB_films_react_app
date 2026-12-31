import { useMemo, useState } from 'react';
import {
  Download,
  History,
  Info,
  RotateCcw,
  Sparkles,
  Trash2,
  Trophy,
  Undo2,
} from 'lucide-react';
import type { BracketChampionRecord } from '../hooks/useBracketHistory';
import { exportBracketPng } from '../lib/bracketExport';
import { formatYear, tmdbImageUrl } from '../lib/format';
import type { MediaType, MovieSummary } from '../types/movie';
import { SafeImage } from './SafeImage';

interface BracketViewProps {
  catalog: MovieSummary[];
  watchlistItems: MovieSummary[];
  history: BracketChampionRecord[];
  accentHex?: string;
  onRecordChampion: (entry: Omit<BracketChampionRecord, 'id' | 'wonAt'>) => void;
  onDeleteHistory: (id: string) => void;
  onOpenDetails: (id: number, mediaType: MediaType) => void;
  onNotify?: (msg: string) => void;
}

type BracketSource = 'all' | 'watchlist' | 'movies' | 'tv';

interface MatchRecord {
  roundIndex: number;
  matchIndex: number;
  a: MovieSummary;
  b: MovieSummary;
  winner: MovieSummary;
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function roundLabel(participantsInRound: number): string {
  if (participantsInRound === 2) return 'Grand Final';
  if (participantsInRound === 4) return 'Semifinals';
  if (participantsInRound === 8) return 'Quarterfinals';
  return 'Round of 16';
}

export function BracketView({
  catalog,
  watchlistItems,
  history,
  accentHex,
  onRecordChampion,
  onDeleteHistory,
  onOpenDetails,
  onNotify,
}: BracketViewProps) {
  const [name, setName] = useState('Ultimate Cinema Cup');
  const [size, setSize] = useState<8 | 16>(8);
  const [source, setSource] = useState<BracketSource>('all');

  const [phase, setPhase] = useState<'setup' | 'playing' | 'champion'>('setup');
  const [roundItems, setRoundItems] = useState<MovieSummary[]>([]);
  const [nextRound, setNextRound] = useState<MovieSummary[]>([]);
  const [matchIdx, setMatchIdx] = useState(0);
  const [roundIdx, setRoundIdx] = useState(0);
  const [matchLog, setMatchLog] = useState<MatchRecord[]>([]);
  const [champion, setChampion] = useState<MovieSummary | null>(null);
  const [runnerUp, setRunnerUp] = useState<MovieSummary | null>(null);
  const [semifinalists, setSemifinalists] = useState<MovieSummary[]>([]);
  const [exporting, setExporting] = useState(false);

  const uniqueCatalog = useMemo(() => {
    const map = new Map<string, MovieSummary>();
    for (const item of catalog) {
      const t = item.media_type === 'tv' ? 'tv' : 'movie';
      map.set(`${t}:${item.id}`, { ...item, media_type: t });
    }
    return [...map.values()];
  }, [catalog]);

  const poolForSource = useMemo(() => {
    if (source === 'watchlist') {
      const map = new Map<string, MovieSummary>();
      for (const item of watchlistItems) {
        const t = item.media_type === 'tv' ? 'tv' : 'movie';
        map.set(`${t}:${item.id}`, { ...item, media_type: t });
      }
      return [...map.values()];
    }
    if (source === 'movies') return uniqueCatalog.filter((m) => m.media_type === 'movie');
    if (source === 'tv') return uniqueCatalog.filter((m) => m.media_type === 'tv');
    return uniqueCatalog;
  }, [source, uniqueCatalog, watchlistItems]);

  const canStart = poolForSource.length >= size;

  const startTournament = () => {
    const basePool = poolForSource.length >= size ? poolForSource : uniqueCatalog;
    if (basePool.length < 2) return;
    const picked = shuffle(basePool).slice(0, Math.min(size, basePool.length));
    const effectiveSize: 8 | 16 = picked.length >= 16 ? 16 : 8;
    const trimmed = picked.slice(0, Math.min(effectiveSize, picked.length));
    // Ensure even count
    const even = trimmed.length % 2 === 0 ? trimmed : trimmed.slice(0, -1);
    setRoundItems(even);
    setNextRound([]);
    setMatchIdx(0);
    setRoundIdx(0);
    setMatchLog([]);
    setChampion(null);
    setRunnerUp(null);
    setSemifinalists([]);
    setPhase('playing');
  };

  const pickWinner = (winner: MovieSummary) => {
    const a = roundItems[matchIdx * 2];
    const b = roundItems[matchIdx * 2 + 1];
    if (!a || !b) return;
    const loser = winner.id === a.id && winner.media_type === a.media_type ? b : a;
    const record: MatchRecord = { roundIndex: roundIdx, matchIndex: matchIdx, a, b, winner };
    const updatedLog = [...matchLog, record];
    const updatedNext = [...nextRound, winner];

    setMatchLog(updatedLog);

    if (roundItems.length === 2) {
      const finalsRoundSemis = updatedLog
        .filter((m) => m.roundIndex === roundIdx - 1)
        .flatMap((m) => [m.a, m.b]);
      const finalFour = finalsRoundSemis.length >= 2 ? finalsRoundSemis : [winner, loser];
      setChampion(winner);
      setRunnerUp(loser);
      setSemifinalists(finalFour);
      setPhase('champion');
      const finalName = name.trim() || 'Ultimate Cinema Cup';
      onRecordChampion({
        name: finalName,
        size,
        championId: winner.id,
        championType: winner.media_type === 'tv' ? 'tv' : 'movie',
        championTitle: winner.title,
        championPoster: winner.poster_path,
        runnerUpTitle: loser.title,
      });
      onNotify?.(`Crowned "${winner.title}" as champion!`);
      return;
    }

    const totalMatches = Math.floor(roundItems.length / 2);
    if (matchIdx + 1 < totalMatches) {
      setNextRound(updatedNext);
      setMatchIdx(matchIdx + 1);
    } else {
      setRoundItems(updatedNext);
      setNextRound([]);
      setMatchIdx(0);
      setRoundIdx(roundIdx + 1);
    }
  };

  const handleUndo = () => {
    if (matchLog.length === 0) return;
    const prev = matchLog[matchLog.length - 1];
    const remaining = matchLog.slice(0, -1);
    setMatchLog(remaining);

    // Rebuild the exact state for prev.roundIndex, prev.matchIndex
    const prevRoundMatches = remaining.filter((m) => m.roundIndex === prev.roundIndex);
    const sameRoundRemaining = roundIdx === prev.roundIndex;

    if (sameRoundRemaining) {
      setMatchIdx(prev.matchIndex);
      setNextRound((nr) => nr.slice(0, -1));
    } else {
      // Reconstruct the roundItems array from prev round's matches + current roundItems
      const reconstructedRoundItems: MovieSummary[] = [];
      for (const m of prevRoundMatches) {
        reconstructedRoundItems.push(m.a, m.b);
      }
      reconstructedRoundItems.push(prev.a, prev.b);
      // Any remaining matches in that previous round were already recorded in roundItems[prev.matchIndex+1..]
      setRoundItems(
        reconstructedRoundItems.length >= 2 ? reconstructedRoundItems : [prev.a, prev.b]
      );
      setRoundIdx(prev.roundIndex);
      setMatchIdx(prev.matchIndex);
      setNextRound(prevRoundMatches.map((m) => m.winner));
    }
    setPhase('playing');
  };

  const handleExportPng = async () => {
    if (!champion) return;
    setExporting(true);
    try {
      const ok = await exportBracketPng({
        tournamentName: name.trim() || 'Ultimate Cinema Cup',
        champion,
        runnerUp,
        semifinalists,
        size,
        accentHex,
      });
      onNotify?.(ok ? 'Bracket champion PNG exported.' : 'Could not export bracket PNG.');
    } finally {
      setExporting(false);
    }
  };

  const totalMatchesOverall = size - 1;
  const completedMatches = matchLog.length;
  const contenderA = roundItems[matchIdx * 2];
  const contenderB = roundItems[matchIdx * 2 + 1];
  const totalInCurrentRound = Math.max(1, Math.floor(roundItems.length / 2));

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--cinema-border)] pb-6">
        <div>
          <p className="font-data text-xs uppercase tracking-[0.2em] text-[var(--cinema-accent)]">
            Head-to-Head Tournament
          </p>
          <h1 className="font-display mt-2 text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
            Cinema Bracket Cup
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-[var(--cinema-muted)]">
            Pit movies and shows head-to-head in a single-elimination showdown, crown your champion, and export a shareable PNG card.
          </p>
        </div>

        {phase !== 'setup' && (
          <div className="flex items-center gap-2">
            {matchLog.length > 0 && phase === 'playing' && (
              <button
                type="button"
                onClick={handleUndo}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3.5 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span>Undo</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setPhase('setup')}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3.5 text-xs font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>New Cup</span>
            </button>
          </div>
        )}
      </div>

      {phase === 'setup' && (
        <div className="grid gap-8 lg:grid-cols-[1.25fr_0.9fr]">
          <div className="space-y-6 rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-6">
            <div>
              <label className="text-xs font-medium text-[var(--cinema-muted)]" htmlFor="bracket-cup-name">
                Tournament Name
              </label>
              <input
                id="bracket-cup-name"
                type="text"
                maxLength={50}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Friday Night Showdown"
                className="mt-2 h-11 w-full rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-4 text-sm text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
              />
            </div>

            <div>
              <p className="text-xs font-medium text-[var(--cinema-muted)]">Bracket Size</p>
              <div className="mt-2 grid grid-cols-2 gap-3">
                {([8, 16] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setSize(n)}
                    className={`cursor-pointer rounded-xl border px-4 py-3 text-left transition-colors ${
                      size === n
                        ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)]'
                        : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] hover:border-[var(--cinema-ink)]/30'
                    }`}
                  >
                    <p className="font-display text-lg font-bold text-[var(--cinema-ink)]">{n} Titles</p>
                    <p className="font-data text-[11px] text-[var(--cinema-muted)]">
                      {n === 8 ? 'Quarterfinals · 7 picks' : 'Round of 16 · 15 picks'}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-[var(--cinema-muted)]">Contender Pool</p>
              <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {(
                  [
                    { id: 'all', label: 'All-Stars', count: uniqueCatalog.length },
                    { id: 'watchlist', label: 'Watchlist', count: watchlistItems.length },
                    {
                      id: 'movies',
                      label: 'Movies',
                      count: uniqueCatalog.filter((m) => m.media_type === 'movie').length,
                    },
                    {
                      id: 'tv',
                      label: 'TV Shows',
                      count: uniqueCatalog.filter((m) => m.media_type === 'tv').length,
                    },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSource(opt.id)}
                    className={`cursor-pointer rounded-xl border px-3 py-2.5 text-left transition-colors ${
                      source === opt.id
                        ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)]'
                        : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] hover:border-[var(--cinema-ink)]/30'
                    }`}
                  >
                    <p className="text-xs font-semibold text-[var(--cinema-ink)]">{opt.label}</p>
                    <p className="font-data mt-0.5 text-[11px] text-[var(--cinema-muted)]">
                      {opt.count} titles
                    </p>
                  </button>
                ))}
              </div>
              {!canStart && (
                <p className="mt-2.5 text-xs text-amber-400">
                  Selected pool has {poolForSource.length} titles (needs {size}). Starting will use the full All-Stars catalog instead.
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={startTournament}
              disabled={uniqueCatalog.length < 2}
              className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--cinema-accent)] px-6 text-sm font-semibold text-[var(--cinema-accent-ink)] transition-transform hover:opacity-95 active:scale-[0.99] disabled:opacity-50"
            >
              <Trophy className="h-4 w-4" />
              <span>Start {size}-Title Tournament</span>
            </button>
          </div>

          <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-6">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-[var(--cinema-accent)]" />
              <h2 className="font-display text-base font-semibold text-[var(--cinema-ink)]">
                Past Champions ({history.length})
              </h2>
            </div>

            {history.length === 0 ? (
              <div className="mt-6 rounded-xl border border-dashed border-[var(--cinema-border)] px-4 py-8 text-center">
                <Trophy className="mx-auto h-7 w-7 text-[var(--cinema-faint)]" />
                <p className="mt-2 text-sm font-medium text-[var(--cinema-ink)]">No cups completed yet</p>
                <p className="mt-1 text-xs text-[var(--cinema-muted)]">
                  Crown your first champion and it will be archived here and in your v8 JSON backup.
                </p>
              </div>
            ) : (
              <ul className="mt-4 max-h-96 space-y-2.5 overflow-y-auto pr-1">
                {history.map((rec) => (
                  <li
                    key={rec.id}
                    className="flex items-center gap-3 rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenDetails(rec.championId, rec.championType)}
                      className="h-14 w-10 shrink-0 cursor-pointer overflow-hidden rounded-md bg-[var(--cinema-surface-subtle)]"
                    >
                      <SafeImage
                        src={tmdbImageUrl(rec.championPoster, 'w185')}
                        alt={rec.championTitle}
                        label=""
                        className="h-full w-full object-cover"
                      />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[var(--cinema-ink)]">
                        {rec.championTitle}
                      </p>
                      <p className="truncate text-[11px] text-[var(--cinema-muted)]">
                        {rec.name} · {rec.size}-title cup
                      </p>
                      <p className="font-data text-[10px] text-[var(--cinema-faint)]">
                        def. {rec.runnerUpTitle} · {new Date(rec.wonAt).toLocaleDateString()}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteHistory(rec.id)}
                      aria-label={`Delete ${rec.name}`}
                      className="cursor-pointer rounded-md p-1.5 text-[var(--cinema-faint)] hover:bg-[var(--cinema-surface)] hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {phase === 'playing' && contenderA && contenderB && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-5 py-3.5">
            <div>
              <p className="font-data text-xs uppercase tracking-[0.18em] text-[var(--cinema-accent)]">
                {roundLabel(roundItems.length)} · Match {matchIdx + 1} of {totalInCurrentRound}
              </p>
              <p className="text-sm font-medium text-[var(--cinema-ink)]">
                {name.trim() || 'Ultimate Cinema Cup'}
              </p>
            </div>
            <div className="w-full max-w-xs">
              <div className="flex items-center justify-between text-[11px] text-[var(--cinema-muted)]">
                <span>Tournament Progress</span>
                <span className="font-data">
                  {completedMatches} / {Math.max(completedMatches + 1, totalMatchesOverall)}
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--cinema-bg)]">
                <div
                  className="h-full rounded-full bg-[var(--cinema-accent)] transition-all duration-300"
                  style={{
                    width: `${Math.min(100, Math.round((completedMatches / Math.max(1, size - 1)) * 100))}%`,
                  }}
                />
              </div>
            </div>
          </div>

          <div className="grid items-stretch gap-5 md:grid-cols-[1fr_auto_1fr]">
            {[contenderA, contenderB].map((item) => {
              const year = formatYear(item.release_date);
              return (
                <button
                  key={`${item.media_type}:${item.id}`}
                  type="button"
                  onClick={() => pickWinner(item)}
                  className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-left transition-all duration-200 hover:-translate-y-1 hover:border-[var(--cinema-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cinema-accent)]"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[var(--cinema-surface-subtle)] sm:aspect-[4/3]">
                    <SafeImage
                      src={tmdbImageUrl(item.backdrop_path || item.poster_path, 'w780')}
                      alt={item.title}
                      label={item.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                    <div className="absolute bottom-3 left-3 flex items-center gap-2">
                      <span className="font-data rounded-md bg-black/70 px-2 py-0.5 text-[11px] font-semibold text-white">
                        {item.media_type === 'tv' ? 'TV' : 'Film'}
                      </span>
                      {year && (
                        <span className="font-data rounded-md bg-black/70 px-2 py-0.5 text-[11px] text-zinc-200">
                          {year}
                        </span>
                      )}
                      {item.vote_average > 0 && (
                        <span className="font-data rounded-md bg-[var(--cinema-accent)] px-2 py-0.5 text-[11px] font-bold text-[var(--cinema-accent-ink)]">
                          ★ {item.vote_average.toFixed(1)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <h2 className="font-display text-2xl font-bold text-[var(--cinema-ink)] group-hover:text-[var(--cinema-accent)]">
                        {item.title}
                      </h2>
                      <p className="mt-2 line-clamp-3 text-sm text-[var(--cinema-muted)]">
                        {item.overview || 'Pick this title to advance to the next round.'}
                      </p>
                    </div>
                    <div className="mt-5 flex items-center justify-between border-t border-[var(--cinema-border)] pt-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--cinema-accent)]">
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Advance to next round</span>
                      </span>
                      <span className="font-data text-[11px] text-[var(--cinema-faint)]">Click to pick</span>
                    </div>
                  </div>
                </button>
              );
            })}

            <div className="flex items-center justify-center">
              <span className="font-display flex h-12 w-12 items-center justify-center rounded-full border border-[var(--cinema-accent)] bg-[var(--cinema-surface)] text-sm font-bold text-[var(--cinema-accent)]">
                VS
              </span>
            </div>
          </div>

          {matchLog.length > 0 && (
            <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5">
              <p className="font-data text-[11px] uppercase tracking-[0.18em] text-[var(--cinema-faint)]">
                Recent Results
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {matchLog.slice(-6).reverse().map((m, i) => (
                  <div
                    key={`${m.roundIndex}-${m.matchIndex}-${i}`}
                    className="rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 py-1.5 text-xs text-[var(--cinema-muted)]"
                  >
                    <span className="font-semibold text-[var(--cinema-accent)]">{m.winner.title}</span>{' '}
                    <span className="text-[var(--cinema-faint)]">beat</span>{' '}
                    <span>{m.winner.id === m.a.id && m.winner.media_type === m.a.media_type ? m.b.title : m.a.title}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {phase === 'champion' && champion && (
        <div className="space-y-8 rounded-2xl border border-[var(--cinema-accent)]/50 bg-[var(--cinema-surface)] p-6 sm:p-10">
          <div className="grid items-center gap-8 md:grid-cols-[260px_1fr]">
            <div className="mx-auto w-56 overflow-hidden rounded-2xl border-2 border-[var(--cinema-accent)] shadow-2xl md:w-full">
              <SafeImage
                src={tmdbImageUrl(champion.poster_path, 'w500')}
                alt={champion.title}
                label={champion.title}
                className="aspect-[2/3] w-full object-cover"
              />
            </div>

            <div>
              <p className="font-data inline-flex items-center gap-1.5 rounded-full bg-[var(--cinema-accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--cinema-accent)]">
                <Trophy className="h-3.5 w-3.5" />
                <span>{name.trim() || 'Ultimate Cinema Cup'} Champion</span>
              </p>
              <h2 className="font-display mt-4 text-4xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-5xl">
                {champion.title}
              </h2>
              <p className="font-data mt-2 text-xs text-[var(--cinema-muted)]">
                {[
                  champion.media_type === 'tv' ? 'TV Series' : 'Movie',
                  formatYear(champion.release_date),
                  champion.vote_average > 0 ? `${champion.vote_average.toFixed(1)} / 10` : '',
                  runnerUp ? `def. ${runnerUp.title}` : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              {champion.overview && (
                <p className="mt-4 max-w-xl text-sm leading-relaxed text-[var(--cinema-muted)]">
                  {champion.overview}
                </p>
              )}

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleExportPng}
                  disabled={exporting}
                  className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-[var(--cinema-accent)] px-5 text-sm font-semibold text-[var(--cinema-accent-ink)] disabled:opacity-60"
                >
                  <Download className="h-4 w-4" />
                  <span>{exporting ? 'Rendering PNG…' : 'Export Champion PNG'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenDetails(champion.id, champion.media_type === 'tv' ? 'tv' : 'movie')}
                  className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-5 text-sm font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
                >
                  <Info className="h-4 w-4" />
                  <span>View Details</span>
                </button>
                <button
                  type="button"
                  onClick={startTournament}
                  className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-5 text-sm font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Rematch</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
