import { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUT_GROUPS: Array<{
  title: string;
  items: Array<{ keys: string[]; action: string }>;
}> = [
  {
    title: 'Search & Actions',
    items: [
      { keys: ['⌘ / Ctrl', 'K'], action: 'Open unified search overlay' },
      { keys: ['/'], action: 'Quick search titles, people, and shows' },
      { keys: ['T'], action: 'Toggle dark / light theme' },
      { keys: ['?'], action: 'Open or close this shortcuts guide' },
    ],
  },
  {
    title: 'Navigate Tabs',
    items: [
      { keys: ['1'], action: 'Discover movies' },
      { keys: ['2'], action: 'TV Shows' },
      { keys: ['3'], action: 'Viewing Diary & charts' },
      { keys: ['4'], action: 'Tier List Maker' },
      { keys: ['5'], action: 'Cinema Trivia Quiz' },
      { keys: ['6'], action: 'Side-by-side Compare' },
      { keys: ['7'], action: 'Movie Night Decision Wheel' },
      { keys: ['8'], action: 'Saved Watchlist' },
      { keys: ['9'], action: 'Taste Profile & Badges' },
      { keys: ['0'], action: 'Marathons & Challenges' },
      { keys: ['C'], action: 'Franchises & Directors Tracker' },
      { keys: ['B'], action: 'Cinema Bracket Cup' },
      { keys: ['P'], action: 'Weekly Watch Planner' },
      { keys: ['N'], action: 'Quotes & Notes Journal' },
      { keys: ['L'], action: 'Cinema Timeline Explorer' },
      { keys: ['W'], action: 'Cinema World Passport & Map' },
      { keys: ['A'], action: 'Box Office & ROI Analytics' },
      { keys: ['G'], action: 'Cinema Bingo & Awards Ballot' },
      { keys: ['D'], action: 'Double-Feature Pairings' },
      { keys: ['E'], action: 'Custom Film Festival Hub' },
      { keys: ['R'], action: 'Franchise & Universe Roadmaps' },
      { keys: ['M'], action: 'Movie Mashup Pitch Studio' },
      { keys: ['F'], action: 'What to Watch Mood Finder Wizard' },
    ],
  },
  {
    title: 'Poster Grid Navigation',
    items: [
      { keys: ['J', 'K'], action: 'Jump to next or previous poster card' },
      { keys: ['S'], action: 'Save focused card to Watchlist' },
      { keys: ['Enter'], action: 'Open details for focused poster card' },
    ],
  },
  {
    title: 'Trivia Quiz Controls',
    items: [
      { keys: ['1', '4'], action: 'Select an answer choice during a round' },
      { keys: ['Enter', 'Space'], action: 'Advance to the next question or results' },
    ],
  },
  {
    title: 'Modals & Gallery',
    items: [
      { keys: ['Esc'], action: 'Close active modal, overlay, or lightbox' },
      { keys: ['←', '→'], action: 'Step through backdrop stills in lightbox' },
      { keys: ['↑', '↓'], action: 'Move through search results' },
    ],
  },
];

export function KeyboardShortcutsModal({ isOpen, onClose }: KeyboardShortcutsModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <button
        type="button"
        aria-label="Close shortcuts"
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-black/75 backdrop-blur-sm"
      />

      <div className="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] shadow-2xl animate-cinema-in">
        <div className="flex items-center justify-between border-b border-[var(--cinema-border)] px-6 py-4">
          <h2 className="font-display flex items-center gap-2.5 text-lg font-semibold text-[var(--cinema-ink)]">
            <Keyboard className="h-5 w-5 text-[var(--cinema-accent)]" />
            <span>Keyboard Shortcuts</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close keyboard shortcuts"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-6 overflow-y-auto p-6">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title}>
              <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--cinema-faint)]">
                {group.title}
              </h3>
              <ul className="mt-3 divide-y divide-[var(--cinema-border)]/70">
                {group.items.map((item) => (
                  <li key={item.action} className="flex items-center justify-between gap-4 py-2.5">
                    <span className="text-sm text-[var(--cinema-ink)]/90">{item.action}</span>
                    <div className="flex shrink-0 items-center gap-1">
                      {item.keys.map((k) => (
                        <kbd
                          key={k}
                          className="font-data rounded-md border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--cinema-accent)]"
                        >
                          {k}
                        </kbd>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
