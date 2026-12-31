import { useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Copy,
  Film,
  Shuffle,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import type { MediaType, TrackerCatalogItem } from '../types/movie';
import type { SavedMashupPitch } from '../hooks/useMashupPitches';
import { formatYear, tmdbImageUrl } from '../lib/format';
import { SafeImage } from './SafeImage';

interface MashupPitchViewProps {
  catalog: TrackerCatalogItem[];
  pitches: SavedMashupPitch[];
  onSavePitch: (pitch: Omit<SavedMashupPitch, 'id' | 'createdAt'>) => void;
  onDeletePitch: (id: string) => void;
  onOpenDetails: (id: number, type: MediaType) => void;
  onNotify?: (msg: string) => void;
}

const TONE_PRESETS = [
  { id: 'blockbuster', label: 'Prestige Blockbuster', hook: 'in an IMAX-scale collision of worlds' },
  { id: 'noir', label: 'Neon Neo-Noir', hook: 'under rain-slicked midnight neon and buried secrets' },
  { id: 'scifi', label: 'Mind-Bending Sci-Fi', hook: 'across fracturing timelines where memory is currency' },
  { id: 'comedy', label: 'Chaotic Buddy Comedy', hook: 'when an unlikely duo must improvise their way out' },
  { id: 'horror', label: 'Midnight Cult Thriller', hook: 'as paranoia closes in before sunrise' },
] as const;

type ToneId = (typeof TONE_PRESETS)[number]['id'];

function buildPortmanteau(titleA: string, titleB: string): string {
  const cleanA = titleA.split(':')[0].trim();
  const cleanB = titleB.split(':')[0].trim();
  const wordsA = cleanA.split(/\s+/).filter(Boolean);
  const wordsB = cleanB.split(/\s+/).filter(Boolean);
  const firstHalf = wordsA.slice(0, Math.max(1, Math.ceil(wordsA.length / 2))).join(' ');
  const secondHalf = wordsB.slice(Math.floor(wordsB.length / 2)).join(' ');
  if (firstHalf.toLowerCase() === secondHalf.toLowerCase()) {
    return `${cleanA} × ${cleanB}: Double Crossing`;
  }
  return `${firstHalf}: ${secondHalf}`;
}

function firstSentence(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return 'an unexpected collision of high-stakes obsessions';
  const idx = trimmed.search(/[.!?]\s/);
  const sentence = idx > 20 ? trimmed.slice(0, idx) : trimmed.slice(0, 120);
  return sentence.replace(/[.!?]+$/, '');
}

export function MashupPitchView({
  catalog,
  pitches,
  onSavePitch,
  onDeletePitch,
  onOpenDetails,
  onNotify,
}: MashupPitchViewProps) {
  const [keyA, setKeyA] = useState('');
  const [keyB, setKeyB] = useState('');
  const [tone, setTone] = useState<ToneId>('blockbuster');
  const [remixSeed, setRemixSeed] = useState(0);
  const [copied, setCopied] = useState(false);

  const sortedCatalog = useMemo(
    () => [...catalog].sort((a, b) => a.title.localeCompare(b.title)),
    [catalog]
  );

  useEffect(() => {
    if (sortedCatalog.length < 2) return;
    if (!keyA) {
      const a = sortedCatalog[0];
      setKeyA(`${a.media_type}:${a.id}`);
    }
    if (!keyB) {
      const b = sortedCatalog[Math.min(5, sortedCatalog.length - 1)];
      setKeyB(`${b.media_type}:${b.id}`);
    }
  }, [sortedCatalog, keyA, keyB]);

  const itemA = useMemo(
    () => sortedCatalog.find((c) => `${c.media_type}:${c.id}` === keyA) ?? sortedCatalog[0] ?? null,
    [sortedCatalog, keyA]
  );
  const itemB = useMemo(
    () => sortedCatalog.find((c) => `${c.media_type}:${c.id}` === keyB) ?? sortedCatalog[1] ?? sortedCatalog[0] ?? null,
    [sortedCatalog, keyB]
  );

  const generated = useMemo(() => {
    if (!itemA || !itemB) return null;
    const toneMeta = TONE_PRESETS.find((t) => t.id === tone) ?? TONE_PRESETS[0];
    const blendedGenres = [...new Set([...itemA.genres, ...itemB.genres])].slice(0, 4);
    const castHighlight = [
      ...itemA.cast.slice(0, 2).map((c) => c.name),
      ...itemB.cast.slice(0, 2).map((c) => c.name),
    ];
    const uniqueCast = [...new Set(castHighlight)];

    const directorLead = itemA.director || itemB.director || 'an acclaimed auteur';
    const premiseA = firstSentence(itemA.overview);
    const premiseB = firstSentence(itemB.overview);

    const templates = [
      `Set ${toneMeta.hook}, the world of "${itemA.title}" collides with "${itemB.title}" when ${premiseA.toLowerCase()} — forcing ${uniqueCast[0] || 'a reluctant hero'} and ${uniqueCast[1] || 'a rogue rival'} into an impossible alliance as ${premiseB.toLowerCase()}.`,
      `Directed with the tonal audacity of ${directorLead}, this ${blendedGenres.slice(0, 2).join(' / ') || 'cinema'} crossover fuses the heart of "${itemA.title}" with the stakes of "${itemB.title}" ${toneMeta.hook}.`,
      `One part "${itemA.title}", one part "${itemB.title}": ${premiseA}, until a sudden twist triggers the chaos of ${itemB.title} — ${toneMeta.hook}.`,
    ];

    const logline = templates[remixSeed % templates.length];
    const pitchTitle = buildPortmanteau(itemA.title, itemB.title);
    const tagline =
      itemA.tagline || itemB.tagline
        ? `${(itemA.tagline || 'Two worlds.').replace(/[.]+$/, '')} — ${(itemB.tagline || 'One impossible cut.').replace(/^[A-Z]/, (m) => m.toLowerCase())}`
        : `${toneMeta.label}: When ${itemA.title} meets ${itemB.title}.`;

    const greenlightScore = Math.min(
      99,
      Math.max(64, Math.round(((itemA.vote_average + itemB.vote_average) / 2) * 10 + (blendedGenres.length * 2)))
    );

    return {
      pitchTitle,
      logline,
      tagline,
      toneLabel: toneMeta.label,
      genres: blendedGenres,
      castHighlight: uniqueCast,
      greenlightScore,
    };
  }, [itemA, itemB, tone, remixSeed]);

  const handleRandomize = () => {
    if (sortedCatalog.length < 2) return;
    const idxA = Math.floor(Math.random() * sortedCatalog.length);
    let idxB = Math.floor(Math.random() * sortedCatalog.length);
    if (idxB === idxA) idxB = (idxA + 1) % sortedCatalog.length;
    const a = sortedCatalog[idxA];
    const b = sortedCatalog[idxB];
    setKeyA(`${a.media_type}:${a.id}`);
    setKeyB(`${b.media_type}:${b.id}`);
    setTone(TONE_PRESETS[Math.floor(Math.random() * TONE_PRESETS.length)].id);
    setRemixSeed((s) => s + 1);
  };

  const handleSave = () => {
    if (!itemA || !itemB || !generated) return;
    onSavePitch({
      pitchTitle: generated.pitchTitle,
      logline: generated.logline,
      tagline: generated.tagline,
      tone: generated.toneLabel,
      genres: generated.genres,
      castHighlight: generated.castHighlight,
      titleA: {
        id: itemA.id,
        media_type: itemA.media_type,
        title: itemA.title,
        poster_path: itemA.poster_path,
      },
      titleB: {
        id: itemB.id,
        media_type: itemB.media_type,
        title: itemB.title,
        poster_path: itemB.poster_path,
      },
    });
    onNotify?.(`Saved mashup pitch "${generated.pitchTitle}"!`);
  };

  const handleCopy = async () => {
    if (!itemA || !itemB || !generated) return;
    const text = [
      `PITCH: ${generated.pitchTitle} (${generated.toneLabel})`,
      `"${generated.tagline}"`,
      `FUSION: ${itemA.title} × ${itemB.title}`,
      `LOGLINE: ${generated.logline}`,
      generated.castHighlight.length ? `STARRING: ${generated.castHighlight.join(', ')}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="mx-auto min-h-[70vh] w-full max-w-[1360px] px-5 py-10 pb-24 sm:px-8 md:pb-14">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--cinema-border)] pb-6">
        <div>
          <p className="font-data text-xs font-semibold uppercase tracking-[0.14em] text-[var(--cinema-accent)]">
            Writers&apos; Room Generator
          </p>
          <h1 className="font-display mt-1.5 flex items-center gap-3 text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
            <Wand2 className="h-8 w-8 text-[var(--cinema-accent)]" />
            <span>Movie Mashup Pitch Studio</span>
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--cinema-muted)]">
            Fuse any two movies or TV shows into an instant crossover pitch with blended genres, dream cast, and studio greenlight score.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRandomize}
          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-[var(--cinema-accent)] px-4 text-xs font-semibold text-[var(--cinema-accent-ink)] hover:bg-[var(--cinema-accent-bright)]"
        >
          <Shuffle className="h-4 w-4" />
          <span>Spin Random Mashup</span>
        </button>
      </div>

      {/* Controls */}
      <div className="mb-8 grid gap-4 rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5 md:grid-cols-3">
        <label className="block space-y-1.5">
          <span className="font-data text-[11px] font-bold uppercase tracking-wider text-[var(--cinema-muted)]">
            DNA Title A
          </span>
          <select
            value={keyA}
            onChange={(e) => setKeyA(e.target.value)}
            className="h-10 w-full cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-sm text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
          >
            {sortedCatalog.map((c) => (
              <option key={`a-${c.media_type}:${c.id}`} value={`${c.media_type}:${c.id}`}>
                {c.title} ({formatYear(c.release_date) || '—'})
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1.5">
          <span className="font-data text-[11px] font-bold uppercase tracking-wider text-[var(--cinema-muted)]">
            DNA Title B
          </span>
          <select
            value={keyB}
            onChange={(e) => setKeyB(e.target.value)}
            className="h-10 w-full cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-sm text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
          >
            {sortedCatalog.map((c) => (
              <option key={`b-${c.media_type}:${c.id}`} value={`${c.media_type}:${c.id}`}>
                {c.title} ({formatYear(c.release_date) || '—'})
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1.5">
          <span className="font-data text-[11px] font-bold uppercase tracking-wider text-[var(--cinema-muted)]">
            Pitch Tone
          </span>
          <select
            value={tone}
            onChange={(e) => setTone(e.target.value as ToneId)}
            className="h-10 w-full cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-sm text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
          >
            {TONE_PRESETS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Pitch Card Preview */}
      {itemA && itemB && generated && (
        <div className="mb-10 grid gap-6 rounded-2xl border border-[var(--cinema-accent)]/50 bg-[var(--cinema-surface)] p-6 lg:grid-cols-[260px_minmax(0,1fr)]">
          {/* Dual Poster Collision */}
          <div className="flex flex-col items-center justify-center">
            <div className="relative flex items-center justify-center">
              <button
                type="button"
                onClick={() => onOpenDetails(itemA.id, itemA.media_type)}
                className="h-44 w-28 -rotate-6 cursor-pointer overflow-hidden rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] shadow-lg transition-transform hover:rotate-0"
              >
                <SafeImage
                  src={tmdbImageUrl(itemA.poster_path, 'w342')}
                  alt={itemA.title}
                  label={itemA.title}
                  className="h-full w-full object-cover"
                />
              </button>
              <button
                type="button"
                onClick={() => onOpenDetails(itemB.id, itemB.media_type)}
                className="-ml-6 h-44 w-28 rotate-6 cursor-pointer overflow-hidden rounded-xl border border-[var(--cinema-accent)]/70 bg-[var(--cinema-bg)] shadow-xl transition-transform hover:rotate-0"
              >
                <SafeImage
                  src={tmdbImageUrl(itemB.poster_path, 'w342')}
                  alt={itemB.title}
                  label={itemB.title}
                  className="h-full w-full object-cover"
                />
              </button>
            </div>
            <p className="font-data mt-4 text-center text-[11px] text-[var(--cinema-muted)]">
              {itemA.title} × {itemB.title}
            </p>
          </div>

          {/* Pitch Copy */}
          <div className="flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="font-data inline-flex items-center gap-1.5 rounded-md bg-[var(--cinema-accent-soft)] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--cinema-accent)]">
                  <Sparkles className="h-3 w-3" />
                  <span>{generated.toneLabel}</span>
                </span>
                <span className="font-data text-xs font-bold text-[var(--cinema-accent)]">
                  Greenlight Score: {generated.greenlightScore}%
                </span>
              </div>

              <h2 className="font-display mt-3 text-3xl font-extrabold tracking-tight text-[var(--cinema-ink)]">
                {generated.pitchTitle}
              </h2>
              <p className="mt-1 text-sm italic text-[var(--cinema-accent)]/90">
                “{generated.tagline}”
              </p>

              <p className="mt-4 text-sm leading-relaxed text-[var(--cinema-ink)]/90">
                {generated.logline}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                {generated.genres.map((g) => (
                  <span
                    key={g}
                    className="font-data rounded-md border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-2.5 py-1 text-[11px] text-[var(--cinema-muted)]"
                  >
                    {g}
                  </span>
                ))}
              </div>

              {generated.castHighlight.length > 0 && (
                <p className="mt-4 text-xs text-[var(--cinema-muted)]">
                  <strong className="text-[var(--cinema-ink)]">Dream Crossover Cast:</strong>{' '}
                  {generated.castHighlight.join(' · ')}
                </p>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-[var(--cinema-border)] pt-4">
              <button
                type="button"
                onClick={() => setRemixSeed((s) => s + 1)}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3.5 text-xs font-semibold text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
              >
                <Shuffle className="h-3.5 w-3.5 text-[var(--cinema-accent)]" />
                <span>Remix Logline</span>
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3.5 text-xs font-semibold text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[var(--cinema-accent)]" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied Pitch' : 'Copy Pitch'}</span>
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--cinema-accent)] px-4 text-xs font-semibold text-[var(--cinema-accent-ink)] hover:bg-[var(--cinema-accent-bright)]"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                <span>Save to Studio Slate</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Saved Studio Slate */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display flex items-center gap-2 text-xl font-bold text-[var(--cinema-ink)]">
            <Film className="h-5 w-5 text-[var(--cinema-accent)]" />
            <span>Saved Studio Slate ({pitches.length})</span>
          </h2>
        </div>

        {pitches.length === 0 ? (
          <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-6 py-12 text-center text-sm text-[var(--cinema-muted)]">
            No pitches saved yet. Spin a crossover above and click &ldquo;Save to Studio Slate&rdquo; to build your archive.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {pitches.map((p) => (
              <article
                key={p.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="font-data text-[10px] font-bold uppercase tracking-wider text-[var(--cinema-accent)]">
                        {p.tone} · {p.titleA.title} × {p.titleB.title}
                      </span>
                      <h3 className="font-display mt-1 text-lg font-bold text-[var(--cinema-ink)]">
                        {p.pitchTitle}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeletePitch(p.id)}
                      aria-label={`Delete pitch ${p.pitchTitle}`}
                      className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-faint)] hover:border-red-400 hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--cinema-muted)]">{p.logline}</p>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--cinema-border)] pt-3">
                  <button
                    type="button"
                    onClick={() => onOpenDetails(p.titleA.id, p.titleA.media_type)}
                    className="cursor-pointer text-[11px] font-semibold text-[var(--cinema-accent)] hover:underline"
                  >
                    {p.titleA.title}
                  </button>
                  <span className="text-xs text-[var(--cinema-faint)]">×</span>
                  <button
                    type="button"
                    onClick={() => onOpenDetails(p.titleB.id, p.titleB.media_type)}
                    className="cursor-pointer text-[11px] font-semibold text-[var(--cinema-accent)] hover:underline"
                  >
                    {p.titleB.title}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
