import { useEffect, useMemo, useState } from 'react';
import { Check, CheckCheck, Eye, EyeOff, Loader2, MessageSquareText, RotateCcw, Trash2, Tv } from 'lucide-react';
import type { EpisodeNote, SeasonDetail, SeasonSummary } from '../types/movie';
import { formatReleaseDate, formatRuntime, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

interface SeasonEpisodeGuideProps {
  tvId: number;
  tvTitle: string;
  seasons: SeasonSummary[];
  totalEpisodes?: number;
  spoilerFree?: boolean;
  isEpisodeWatched: (tvId: number, seasonNumber: number, episodeNumber: number) => boolean;
  onToggleEpisode: (tvId: number, seasonNumber: number, episodeNumber: number) => void;
  onMarkSeason: (
    tvId: number,
    seasonNumber: number,
    episodeNumbers: number[],
    watched: boolean
  ) => void;
  getSeasonWatchedCount: (tvId: number, seasonNumber: number) => number;
  getShowWatchedCount: (tvId: number) => number;
  getNextEpisode: (
    tvId: number,
    seasons: SeasonSummary[]
  ) => { seasonNumber: number; episodeNumber: number } | null;
  getEpisodeNote?: (tvId: number, seasonNumber: number, episodeNumber: number) => EpisodeNote | null;
  onSetEpisodeNote?: (
    tvId: number,
    seasonNumber: number,
    episodeNumber: number,
    note: string,
    isSpoiler: boolean
  ) => void;
  onClearEpisodeNote?: (tvId: number, seasonNumber: number, episodeNumber: number) => void;
  onEnsureTracked?: () => void;
}

export function SeasonEpisodeGuide({
  tvId,
  tvTitle,
  seasons,
  totalEpisodes,
  spoilerFree = false,
  isEpisodeWatched,
  onToggleEpisode,
  onMarkSeason,
  getSeasonWatchedCount,
  getShowWatchedCount,
  getNextEpisode,
  getEpisodeNote,
  onSetEpisodeNote,
  onClearEpisodeNote,
  onEnsureTracked,
}: SeasonEpisodeGuideProps) {
  const validSeasons = useMemo(
    () => [...seasons].filter((s) => s.season_number > 0).sort((a, b) => a.season_number - b.season_number),
    [seasons]
  );

  const [selectedSeason, setSelectedSeason] = useState<number>(
    validSeasons[0]?.season_number ?? 1
  );
  const [seasonDetail, setSeasonDetail] = useState<SeasonDetail | null>(null);
  const [source, setSource] = useState<'live' | 'catalog'>('catalog');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingEpKey, setEditingEpKey] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState('');
  const [draftSpoiler, setDraftSpoiler] = useState(true);
  const [revealedSpoilers, setRevealedSpoilers] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const firstValid = validSeasons[0]?.season_number ?? 1;
    setSelectedSeason((prev) =>
      validSeasons.some((s) => s.season_number === prev) ? prev : firstValid
    );
  }, [tvId, validSeasons]);

  useEffect(() => {
    if (validSeasons.length === 0) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetch(`/api/tv/${tvId}/season/${selectedSeason}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error('Could not load episodes for this season.');
        }
        return res.json() as Promise<{ source?: 'live' | 'catalog'; season: SeasonDetail }>;
      })
      .then((data) => {
        setSeasonDetail(data.season);
        setSource(data.source === 'live' ? 'live' : 'catalog');
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError((err as Error).message || 'Could not load episodes.');
          setSeasonDetail(null);
        }
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [tvId, selectedSeason, validSeasons.length]);

  if (validSeasons.length === 0) return null;

  const computedTotal =
    validSeasons.reduce((sum, s) => sum + (s.episode_count || 0), 0) || totalEpisodes || 0;
  const totalWatched = getShowWatchedCount(tvId);
  const clampedWatched = computedTotal > 0 ? Math.min(totalWatched, computedTotal) : totalWatched;
  const progressPct =
    computedTotal > 0 ? Math.min(100, Math.round((clampedWatched / computedTotal) * 100)) : 0;
  const nextEp = getNextEpisode(tvId, validSeasons);

  const episodes = seasonDetail?.episodes ?? [];
  const episodeNumbers = episodes.map((e) => e.episode_number);
  const seasonWatchedCount = getSeasonWatchedCount(tvId, selectedSeason);
  const seasonTotal = episodes.length || validSeasons.find((s) => s.season_number === selectedSeason)?.episode_count || 0;
  const allSeasonWatched = seasonTotal > 0 && seasonWatchedCount >= seasonTotal;

  const handleToggle = (epNum: number) => {
    onToggleEpisode(tvId, selectedSeason, epNum);
    onEnsureTracked?.();
  };

  const handleMarkSeason = (watched: boolean) => {
    if (episodeNumbers.length === 0) return;
    onMarkSeason(tvId, selectedSeason, episodeNumbers, watched);
    if (watched) onEnsureTracked?.();
  };

  return (
    <div className="mt-8 border-t border-[var(--cinema-border)] pt-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-display flex items-center gap-2 text-lg font-semibold text-[var(--cinema-ink)]">
            <Tv className="h-4 w-4 text-[var(--cinema-accent)]" />
            <span>Season Guide &amp; Episode Tracker</span>
          </h3>
          <p className="font-data mt-1 text-xs text-[var(--cinema-muted)]">
            {clampedWatched} of {computedTotal} episodes watched ({progressPct}%)
            {nextEp && clampedWatched < computedTotal
              ? ` · Next up: S${nextEp.seasonNumber}E${nextEp.episodeNumber}`
              : computedTotal > 0 && clampedWatched >= computedTotal
              ? ' · Series completed'
              : ''}
          </p>
        </div>

        {episodes.length > 0 && (
          <button
            type="button"
            onClick={() => handleMarkSeason(!allSeasonWatched)}
            className={`inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors ${
              allSeasonWatched
                ? 'border-[var(--cinema-border)] bg-[var(--cinema-surface-hover)] text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]'
                : 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)] hover:bg-[var(--cinema-accent)] hover:text-[var(--cinema-accent-ink)]'
            }`}
          >
            {allSeasonWatched ? (
              <>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Unmark Season</span>
              </>
            ) : (
              <>
                <CheckCheck className="h-3.5 w-3.5" />
                <span>Mark Season Watched</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Overall Series Progress Bar */}
      <div
        role="progressbar"
        aria-label={`${tvTitle} viewing progress`}
        aria-valuenow={progressPct}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--cinema-surface-subtle)]"
      >
        <div
          className="h-full rounded-full bg-[var(--cinema-accent)] transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Season Selector */}
      <div className="mt-4">
        {validSeasons.length <= 10 ? (
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
            {validSeasons.map((season) => {
              const active = season.season_number === selectedSeason;
              const sWatched = getSeasonWatchedCount(tvId, season.season_number);
              return (
                <button
                  key={season.season_number}
                  type="button"
                  onClick={() => setSelectedSeason(season.season_number)}
                  className={`inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors ${
                    active
                      ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                      : 'border-[var(--cinema-border)] bg-[var(--cinema-surface-hover)] text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)]/60 hover:text-[var(--cinema-ink)]'
                  }`}
                >
                  <span>{season.name}</span>
                  <span
                    className={`font-data text-[11px] ${
                      active ? 'opacity-85' : 'text-[var(--cinema-faint)]'
                    }`}
                  >
                    {sWatched}/{season.episode_count}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <select
            aria-label="Select season"
            value={selectedSeason}
            onChange={(e) => setSelectedSeason(Number(e.target.value))}
            className="h-10 cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface-hover)] px-3 text-sm text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
          >
            {validSeasons.map((season) => {
              const sWatched = getSeasonWatchedCount(tvId, season.season_number);
              return (
                <option key={season.season_number} value={season.season_number}>
                  {season.name} ({sWatched}/{season.episode_count} watched)
                </option>
              );
            })}
          </select>
        )}
      </div>

      {/* Episodes List */}
      <div className="mt-4">
        {loading ? (
          <div className="flex items-center gap-2.5 py-8 text-xs text-[var(--cinema-muted)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--cinema-accent)]" />
            <span>Loading episodes...</span>
          </div>
        ) : error ? (
          <p className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-4 py-6 text-center text-xs text-red-400">
            {error}
          </p>
        ) : episodes.length === 0 ? (
          <p className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-4 py-6 text-center text-xs text-[var(--cinema-muted)]">
            No episode listings available for this season yet.
          </p>
        ) : (
          <div className="divide-y divide-[var(--cinema-border)] overflow-hidden rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)]">
            {episodes.map((ep) => {
              const watched = isEpisodeWatched(tvId, ep.season_number, ep.episode_number);
              const stillUrl = tmdbImageUrl(ep.still_path, 'w342');
              const epId = `${ep.season_number}:${ep.episode_number}`;
              const savedNote = getEpisodeNote?.(tvId, ep.season_number, ep.episode_number) ?? null;
              const isEditing = editingEpKey === epId;
              const isMasked = Boolean(savedNote && (savedNote.isSpoiler || spoilerFree) && !revealedSpoilers[epId]);

              return (
                <div
                  key={`${ep.season_number}-${ep.episode_number}`}
                  className={`p-3.5 transition-colors ${
                    watched ? 'bg-[var(--cinema-accent-soft)]/50' : 'hover:bg-[var(--cinema-surface-hover)]/60'
                  }`}
                >
                  <div className="flex items-start gap-3.5 sm:items-center sm:gap-4">
                    <button
                      type="button"
                      aria-pressed={watched}
                      aria-label={
                        watched
                          ? `Mark Season ${ep.season_number} Episode ${ep.episode_number} unwatched`
                          : `Mark Season ${ep.season_number} Episode ${ep.episode_number} watched`
                      }
                      onClick={() => handleToggle(ep.episode_number)}
                      className={`mt-1 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors sm:mt-0 ${
                        watched
                          ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                          : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-transparent hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-accent)]/60'
                      }`}
                    >
                      <Check className="h-4 w-4" strokeWidth={2.5} />
                    </button>

                    <div className="hidden aspect-video w-[124px] shrink-0 overflow-hidden rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface-subtle)] sm:block">
                      <SafeImage
                        src={stillUrl}
                        alt={`${tvTitle} S${ep.season_number}E${ep.episode_number}`}
                        variant="backdrop"
                        className="h-full w-full object-cover"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p
                          className={`text-sm font-semibold ${
                            watched ? 'text-[var(--cinema-ink)]/80' : 'text-[var(--cinema-ink)]'
                          }`}
                        >
                          <span className="font-data mr-2 text-xs text-[var(--cinema-accent)]">
                            E{String(ep.episode_number).padStart(2, '0')}
                          </span>
                          {ep.name}
                        </p>
                        <div className="flex items-center gap-2">
                          <span className="font-data shrink-0 text-[11px] text-[var(--cinema-faint)]">
                            {ep.air_date ? formatReleaseDate(ep.air_date) : 'TBA'}
                            {ep.runtime > 0 ? ` · ${formatRuntime(ep.runtime)}` : ''}
                            {ep.vote_average > 0 ? ` · ${ep.vote_average.toFixed(1)}` : ''}
                          </span>
                          {onSetEpisodeNote && (
                            <button
                              type="button"
                              onClick={() => {
                                if (isEditing) {
                                  setEditingEpKey(null);
                                } else {
                                  setEditingEpKey(epId);
                                  setDraftNote(savedNote?.note ?? '');
                                  setDraftSpoiler(savedNote?.isSpoiler ?? true);
                                }
                              }}
                              aria-label={`Episode ${ep.episode_number} note`}
                              className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors ${
                                savedNote || isEditing
                                  ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                                  : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                              }`}
                            >
                              <MessageSquareText className="h-3 w-3" />
                              <span>{savedNote ? 'Note' : 'Add Note'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                      {ep.overview && !spoilerFree && (
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--cinema-muted)]">
                          {ep.overview}
                        </p>
                      )}
                      {savedNote && !isEditing && (
                        <div className="mt-2 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3 py-2 text-xs">
                          {isMasked ? (
                            <button
                              type="button"
                              onClick={() => setRevealedSpoilers((prev) => ({ ...prev, [epId]: true }))}
                              className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-[var(--cinema-muted)] hover:text-[var(--cinema-accent)]"
                            >
                              <Eye className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
                              <span>Spoiler-safe episode note hidden — Click to reveal</span>
                            </button>
                          ) : (
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-[var(--cinema-ink)]/90">{savedNote.note}</p>
                              {(savedNote.isSpoiler || spoilerFree) && (
                                <button
                                  type="button"
                                  onClick={() => setRevealedSpoilers((prev) => ({ ...prev, [epId]: false }))}
                                  aria-label="Hide spoiler note"
                                  className="shrink-0 cursor-pointer text-[var(--cinema-faint)] hover:text-[var(--cinema-ink)]"
                                >
                                  <EyeOff className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {isEditing && onSetEpisodeNote && (
                    <div className="mt-3 space-y-2 rounded-xl border border-[var(--cinema-accent)]/40 bg-[var(--cinema-surface)] p-3">
                      <textarea
                        rows={2}
                        maxLength={500}
                        value={draftNote}
                        onChange={(e) => setDraftNote(e.target.value)}
                        placeholder={`Jot your reaction for S${ep.season_number}E${ep.episode_number}...`}
                        className="w-full rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-2.5 text-xs text-[var(--cinema-ink)] placeholder:text-[var(--cinema-faint)] focus:border-[var(--cinema-accent)] focus:outline-none"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--cinema-muted)]">
                          <input
                            type="checkbox"
                            checked={draftSpoiler}
                            onChange={(e) => setDraftSpoiler(e.target.checked)}
                            className="accent-[var(--cinema-accent)]"
                          />
                          <span>Spoiler-safe blur (hide until clicked)</span>
                        </label>
                        <div className="flex items-center gap-2">
                          {savedNote && onClearEpisodeNote && (
                            <button
                              type="button"
                              onClick={() => {
                                onClearEpisodeNote(tvId, ep.season_number, ep.episode_number);
                                setEditingEpKey(null);
                              }}
                              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-red-400/40 px-2.5 text-[11px] font-medium text-red-400 hover:bg-red-500/10"
                            >
                              <Trash2 className="h-3 w-3" />
                              <span>Delete</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setEditingEpKey(null)}
                            className="h-7 cursor-pointer rounded-md border border-[var(--cinema-border)] px-2.5 text-[11px] text-[var(--cinema-muted)]"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onSetEpisodeNote(tvId, ep.season_number, ep.episode_number, draftNote, draftSpoiler);
                              setEditingEpKey(null);
                            }}
                            className="h-7 cursor-pointer rounded-md bg-[var(--cinema-accent)] px-3 text-[11px] font-semibold text-[var(--cinema-accent-ink)]"
                          >
                            Save Note
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {source === 'catalog' && episodes.length > 0 && (
          <p className="mt-2.5 text-[11px] text-[var(--cinema-faint)]">
            Episode progress is saved in your browser. Add <span className="font-data">TMDB_API_KEY</span>{' '}
            in server secrets to pull full live episode titles, stills, and synopses.
          </p>
        )}
      </div>
    </div>
  );
}
