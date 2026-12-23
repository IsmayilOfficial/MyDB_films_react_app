import { useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import type { PersonDetail } from '../types/movie';
import { formatReleaseDate, formatYear, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

interface PersonModalProps {
  personId: number | null;
  onClose: () => void;
  onSelectMovie: (movieId: number) => void;
}

export function PersonModal({ personId, onClose, onSelectMovie }: PersonModalProps) {
  const [person, setPerson] = useState<PersonDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (personId === null) {
      setPerson(null);
      setError(null);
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
      .then((data) => {
        setPerson(data.person);
      })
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
        className="fixed inset-0 cursor-default bg-black/80 backdrop-blur-sm"
      />

      <div className="relative z-10 flex max-h-screen w-full max-w-4xl flex-col overflow-hidden bg-[#121215] shadow-2xl animate-cinema-in sm:max-h-[88vh] sm:rounded-2xl sm:border sm:border-[#26262C]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close filmography modal"
          className="absolute right-4 top-4 z-30 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#3F3F46]/80 bg-[#0A0A0B]/75 text-[#F4F4F5] backdrop-blur-md transition-colors hover:border-[#A3E635] hover:text-[#A3E635] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635]"
        >
          <X className="h-5 w-5" />
        </button>

        {loading && (
          <div className="flex min-h-[360px] flex-col items-center justify-center gap-3 text-[#A1A1AA]">
            <Loader2 className="h-7 w-7 animate-spin text-[#A3E635]" />
            <span className="text-sm">Loading filmography...</span>
          </div>
        )}

        {!loading && error && (
          <div className="flex min-h-[320px] flex-col items-center justify-center gap-4 p-8 text-center">
            <p className="text-base font-medium text-[#FCA5A5]">{error}</p>
            <button
              type="button"
              onClick={onClose}
              className="h-10 cursor-pointer rounded-lg border border-[#3F3F46] px-5 text-sm font-medium text-[#F4F4F5] hover:border-[#A3E635]"
            >
              Close
            </button>
          </div>
        )}

        {!loading && !error && person && (
          <div className="overflow-y-auto p-6 sm:p-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
              <div className="w-[140px] shrink-0 overflow-hidden rounded-xl border border-[#26262C] bg-[#1A1A1F]">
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
                <h2 className="font-display text-3xl font-bold tracking-tight text-[#F4F4F5]">
                  {person.name}
                </h2>
                {meta.length > 0 && (
                  <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#A1A1AA]">
                    {meta.map((part, i) => (
                      <span key={`${part}-${i}`} className="inline-flex items-center gap-2.5">
                        {i > 0 && <span aria-hidden="true" className="text-[#52525B]">·</span>}
                        <span>{part}</span>
                      </span>
                    ))}
                  </p>
                )}
                {person.biography ? (
                  <p className="mt-4 line-clamp-6 max-w-[65ch] text-sm leading-relaxed text-[#D4D4D8]">
                    {person.biography}
                  </p>
                ) : (
                  <p className="mt-4 text-sm text-[#A1A1AA]">
                    Showing known credits from the available catalog. Set{' '}
                    <span className="font-data text-[#D4D4D8]">TMDB_API_KEY</span> in server secrets
                    for full biographies and complete filmographies.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-8 border-t border-[#26262C] pt-6">
              <h3 className="font-display text-xl font-semibold text-[#F4F4F5]">
                Filmography ({person.credits.length})
              </h3>
              <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4">
                {person.credits.map((credit) => {
                  const poster = tmdbImageUrl(credit.poster_path, 'w342');
                  const year = formatYear(credit.release_date);
                  return (
                    <button
                      key={`${credit.id}-${credit.role}`}
                      type="button"
                      onClick={() => onSelectMovie(credit.id)}
                      className="group cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] rounded-lg"
                    >
                      <div className="aspect-[2/3] overflow-hidden rounded-xl border border-[#26262C] bg-[#1A1A1F] transition-colors group-hover:border-[#A3E635]/60">
                        <SafeImage
                          src={poster}
                          alt={credit.title}
                          label={credit.title}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      </div>
                      <p className="mt-2.5 truncate text-sm font-semibold text-[#F4F4F5] group-hover:text-[#BEF264]">
                        {credit.title}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-[#A1A1AA]">
                        {year ? `${year} · ` : ''}
                        {credit.role}
                      </p>
                    </button>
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
