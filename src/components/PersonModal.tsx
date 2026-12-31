import { useEffect, useMemo, useState } from 'react';
import { Check, Loader2, X } from 'lucide-react';
import type { MediaType, PersonDetail } from '../types/movie';
import { formatReleaseDate, formatYear, tmdbImageUrl } from '../lib/format';
import { ProgressRing } from './ProgressRing';
import { SafeImage } from './SafeImage';

interface PersonModalProps {
  personId: number | null;
  onClose: () => void;
  onSelectMedia: (id: number, type: MediaType) => void;
  isCreditWatched?: (id: number, type: MediaType) => boolean;
  onToggleCreditWatched?: (id: number, type: MediaType) => void;
}

type CreditFilter = 'all' | 'unwatched' | 'watched';

export function PersonModal({
  personId,
  onClose,
  onSelectMedia,
  isCreditWatched,
  onToggleCreditWatched,
}: PersonModalProps) {
  const [person, setPerson] = useState<PersonDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<CreditFilter>('all');

  useEffect(() => {
    if (personId === null) {
      setPerson(null);
      setError(null);
      setFilter('all');
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetch(`/api/people/${personId}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error || 'Could not load filmography.');
        }
        return res.json() as Promise<{ person: PersonDetail }>;
      })
      .then((data) => setPerson(data.person))
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError((err as Error).message || 'Could not load filmography.');
        }
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [personId]);

  useEffect(() => {
    if (personId === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [personId, onClose]);

  const stats = useMemo(() => {
    if (!person || !isCreditWatched) return { done: 0, total: person?.credits.length ?? 0, pct: 0 };
    const unique = new Map<string, { id: number; type: MediaType }>();
    for (const c of person.credits) {
      const t: MediaType = c.media_type === 'tv' ? 'tv' : 'movie';
      unique.set(`${t}:${c.id}`, { id: c.id, type: t });
    }
    const vals = [...unique.values()];
    const done = vals.filter((v) => isCreditWatched(v.id, v.type)).length;
    return { done, total: vals.length, pct: vals.length > 0 ? (done / vals.length) * 100 : 0 };
  }, [person, isCreditWatched]);

  const visibleCredits = useMemo(() => {
    if (!person) return [];
    if (!isCreditWatched || filter === 'all') return person.credits;
    return person.credits.filter((c) => {
      const t: MediaType = c.media_type === 'tv' ? 'tv' : 'movie';
      const watched = isCreditWatched(c.id, t);
      return filter === 'watched' ? watched : !watched;
    });
  }, [person, isCreditWatched, filter]);

  if (personId === null) return null;

  const profileUrl = tmdbImageUrl(person?.profile_path, 'w342');
  const meta = [
    person?.known_for_department || '',
    person?.birthday ? `Born ${formatReleaseDate(person.birthday)}` : '',
    person?.place_of_birth || '',
  ].filter(Boolean);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={person ? `${person.name} filmography` : 'Filmography'}
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-6"
    >
      <button
        type="button"
        aria-label="Close filmography"
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-black/75 backdrop-blur-sm"
      />

      <div className="relative z-10 flex max-h-screen w-full max-w-4xl flex-col overflow-hidden bg-[var(--cinema-surface)] shadow-2xl animate-cinema-in sm:max-h-[88vh] sm:rounded-2xl sm:border sm:border-[var(--cinema-border)]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close filmography modal"
          className="absolute right-4 top-4 z-30 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[var(--cinema-border)] bg-[var(--cinema-bg)]/80 text-[var(--cinema-ink)] backdrop-blur-md hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-accent)]"
        >
          <X className="h-5 w-5" />
        </button>

        {loading && (
          <div className="flex min-h-[360px] flex-col items-center justify-center gap-3 text-[var(--cinema-muted)]">
            <Loader2 className="h-7 w-7 animate-spin text-[var(--cinema-accent)]" />
            <span className="text-sm">Loading filmography...</span>
          </div>
        )}

        {!loading && error && (
          <div className="flex min-h-[320px] flex-col items-center justify-center gap-4 p-8 text-center">
            <p className="text-base font-medium text-red-400">{error}</p>
            <button
              type="button"
              onClick={onClose}
              className="h-10 cursor-pointer rounded-lg border border-[var(--cinema-border)] px-5 text-sm font-medium text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
            >
              Close
            </button>
          </div>
        )}

        {!loading && !error && person && (
          <div className="overflow-y-auto p-6 sm:p-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
              <div className="w-[140px] shrink-0 overflow-hidden rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface-subtle)]">
                <div className="aspect-[3/4]">
                  <SafeImage
                    src={profileUrl}
                    alt={person.name}
                    label={person.name}
                    variant="portrait"
                    className="h-full w-full object-cover object-top"
                  />
                </div>
              </div>

              <div className="min-w-0 flex-1 pr-10">
                <h2 className="font-display text-3xl font-bold tracking-tight text-[var(--cinema-ink)]">
                  {person.name}
                </h2>
                {meta.length > 0 && (
                  <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--cinema-muted)]">
                    {meta.map((part, i) => (
                      <span key={`${part}-${i}`} className="inline-flex items-center gap-2.5">
                        {i > 0 && <span aria-hidden="true" className="opacity-50">·</span>}
                        <span>{part}</span>
                      </span>
                    ))}
                  </p>
                )}

                {isCreditWatched && stats.total > 0 && (
                  <div className="mt-4 inline-flex items-center gap-3.5 rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-4 py-2.5">
                    <ProgressRing percent={stats.pct} size={44} strokeWidth={4} />
                    <div>
                      <p className="font-data text-xs font-bold text-[var(--cinema-ink)]">
                        {stats.done} of {stats.total} watched
                      </p>
                      <p className="text-[11px] text-[var(--cinema-muted)]">Filmography checklist</p>
                    </div>
                  </div>
                )}

                {person.biography ? (
                  <p className="mt-4 line-clamp-5 max-w-[65ch] text-sm leading-relaxed text-[var(--cinema-muted)]">
                    {person.biography}
                  </p>
                ) : (
                  <p className="mt-4 text-sm text-[var(--cinema-muted)]">
                    Showing known credits from the available catalog. Set{' '}
                    <span className="font-data text-[var(--cinema-ink)]">TMDB_API_KEY</span> for
                    full biographies and complete filmographies.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-8 border-t border-[var(--cinema-border)] pt-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-xl font-semibold text-[var(--cinema-ink)]">
                  Credits ({visibleCredits.length})
                </h3>
                {isCreditWatched && (
                  <div className="flex items-center gap-1.5">
                    {(['all', 'unwatched', 'watched'] as const).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setFilter(opt)}
                        className={`h-8 cursor-pointer rounded-full border px-3 text-xs font-semibold capitalize transition-colors ${
                          filter === opt
                            ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                            : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4">
                {visibleCredits.map((credit) => {
                  const mediaType: MediaType = credit.media_type === 'tv' ? 'tv' : 'movie';
                  const poster = tmdbImageUrl(credit.poster_path, 'w342');
                  const year = formatYear(credit.release_date);
                  const watched = isCreditWatched ? isCreditWatched(credit.id, mediaType) : false;

                  return (
                    <div key={`${mediaType}-${credit.id}-${credit.role}`} className="group relative">
                      <button
                        type="button"
                        onClick={() => onSelectMedia(credit.id, mediaType)}
                        className="block w-full cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cinema-accent)] rounded-lg"
                      >
                        <div className="relative aspect-[2/3] overflow-hidden rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface-subtle)] group-hover:border-[var(--cinema-accent)]/60">
                          <SafeImage
                            src={poster}
                            alt={credit.title}
                            label={credit.title}
                            className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
                              watched ? 'opacity-80' : ''
                            }`}
                          />
                        </div>
                        <p className="mt-2.5 truncate text-sm font-semibold text-[var(--cinema-ink)] group-hover:text-[var(--cinema-accent)]">
                          {credit.title}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-[var(--cinema-muted)]">
                          {mediaType === 'tv' ? 'TV · ' : ''}
                          {year ? `${year} · ` : ''}
                          {credit.role}
                        </p>
                      </button>

                      {onToggleCreditWatched && (
                        <button
                          type="button"
                          onClick={() => onToggleCreditWatched(credit.id, mediaType)}
                          aria-label={watched ? `Mark ${credit.title} unwatched` : `Mark ${credit.title} watched`}
                          title={watched ? 'Watched (click to uncheck)' : 'Mark watched'}
                          className={`absolute right-2 top-2 flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border backdrop-blur-md transition-colors ${
                            watched
                              ? 'border-emerald-400 bg-emerald-500 text-black'
                              : 'border-white/30 bg-black/70 text-white hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-accent)]'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
