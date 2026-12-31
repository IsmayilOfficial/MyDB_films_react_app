import { useMemo } from 'react';
import { Printer, Sparkles, X } from 'lucide-react';
import { formatYear } from '../lib/format';

export interface DiscussionTitle {
  id: number;
  title: string;
  release_date?: string;
  genres?: string[];
  director?: string | null;
}

interface DiscussionSheetModalProps {
  heading: string;
  subtitle?: string;
  titles: DiscussionTitle[];
  onClose: () => void;
}

function buildPromptsForTitle(item: DiscussionTitle): string[] {
  const genres = new Set((item.genres ?? []).map((g) => g.toLowerCase()));
  const prompts: string[] = [
    `What single scene or image from "${item.title}" lingered with you longest after the credits rolled?`,
  ];

  if (genres.has('science fiction') || genres.has('sci-fi & fantasy') || genres.has('fantasy')) {
    prompts.push(
      `How does the world-building in "${item.title}" mirror a real dilemma or anxiety we face today?`
    );
  } else if (genres.has('thriller') || genres.has('mystery') || genres.has('crime')) {
    prompts.push(
      `At what moment did your theory about who to trust shift, and did the ending earn its twist?`
    );
  } else if (genres.has('drama')) {
    prompts.push(
      `Which character made a choice you strongly disagreed with—yet still understood why they made it?`
    );
  } else if (genres.has('action') || genres.has('adventure')) {
    prompts.push(
      `Which set-piece told you the most about the protagonist without needing a single line of dialogue?`
    );
  } else if (genres.has('horror')) {
    prompts.push(
      `Was the scariest part of "${item.title}" what was shown on screen or what was kept off-screen?`
    );
  } else if (genres.has('comedy')) {
    prompts.push(
      `Did the humor land purely as laughs, or was it masking a sharper emotional truth underneath?`
    );
  } else {
    prompts.push(
      `If you could rewrite one turning point in "${item.title}", which beat would you change and why?`
    );
  }

  if (item.director) {
    prompts.push(
      `Where do you see ${item.director}'s signature visual or storytelling instincts most clearly here?`
    );
  } else {
    prompts.push(
      `How did the pacing, editing, or musical score shape the mood during the film's climax?`
    );
  }

  return prompts;
}

export function DiscussionSheetModal({
  heading,
  subtitle,
  titles,
  onClose,
}: DiscussionSheetModalProps) {
  const sections = useMemo(
    () =>
      titles.slice(0, 6).map((t) => ({
        item: t,
        prompts: buildPromptsForTitle(t),
      })),
    [titles]
  );

  const generalPrompts = [
    'Opening icebreaker: Give each screening a 3-word vibe check before diving into spoilers.',
    'Double-bill question: Which two titles on this slate feel like unexpected spiritual siblings?',
    'Soundtrack & craft: Which title deserves Best Cinematography and which deserves Best Score?',
    'Closing vote: Pick one movie to revisit five years from now and explain why it will age well.',
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Printable Movie Club Discussion Sheet"
      className="fixed inset-0 z-[85] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm print:static print:bg-white print:p-0"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6 text-zinc-900 shadow-2xl sm:p-8 print:max-h-none print:rounded-none print:border-0 print:shadow-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b-2 border-zinc-900 pb-4">
          <div>
            <p className="font-data inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-500">
              <Sparkles className="h-3.5 w-3.5" />
              <span>FM Cinema · Movie Club Guide</span>
            </p>
            <h2 className="font-display mt-1 text-2xl font-black tracking-tight text-zinc-900 sm:text-3xl">
              {heading}
            </h2>
            <p className="mt-1 text-xs text-zinc-600">
              {subtitle || `${titles.length} featured ${titles.length === 1 ? 'title' : 'titles'} · Discussion prompts & ballot notes`}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print Sheet</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close discussion sheet"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-zinc-300 text-zinc-600 hover:bg-zinc-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-zinc-200 bg-zinc-50 p-4">
          <h3 className="text-xs font-bold uppercase tracking-[0.1em] text-zinc-700">
            Group Warm-Up &amp; Wrap-Up
          </h3>
          <ol className="mt-2.5 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-zinc-700">
            {generalPrompts.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ol>
        </div>

        {sections.length === 0 ? (
          <p className="mt-8 text-center text-sm text-zinc-500">
            Add at least one film or series to generate tailored discussion prompts.
          </p>
        ) : (
          <div className="mt-6 space-y-6">
            {sections.map(({ item, prompts }, idx) => (
              <article key={`${item.id}-${idx}`} className="border-b border-zinc-200 pb-5 last:border-b-0">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-display text-lg font-bold text-zinc-900">
                    {idx + 1}. {item.title}
                  </h3>
                  <span className="font-data text-[11px] font-medium text-zinc-500">
                    {[
                      formatYear(item.release_date || ''),
                      ...(item.genres ?? []).slice(0, 2),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </div>
                <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-zinc-800">
                  {prompts.map((prompt, pIdx) => (
                    <li key={pIdx} className="space-y-2">
                      <p>
                        <span className="font-data mr-1.5 font-bold text-zinc-400">Q{pIdx + 1}</span>
                        {prompt}
                      </p>
                      <div className="h-5 border-b border-dashed border-zinc-300" aria-hidden="true" />
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        )}

        <footer className="mt-6 flex items-center justify-between border-t border-zinc-200 pt-3 font-data text-[10px] text-zinc-400">
          <span>Host / Date: _______________________</span>
          <span>Group Favorite: _______________________</span>
        </footer>
      </div>
    </div>
  );
}
