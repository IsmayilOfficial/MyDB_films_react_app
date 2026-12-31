import { Award, Brain, CloudRain, Flame, Laugh, Moon, Palette, Sparkles, X } from 'lucide-react';
import type { MediaType } from '../types/movie';
import { getMoodsForMediaType, type MoodPreset } from '../lib/moods';

interface MoodPresetsBarProps {
  mediaType: MediaType;
  activeMoodId: string | null;
  onSelectMood: (preset: MoodPreset | null) => void;
}

const MOOD_ICONS: Record<string, typeof CloudRain> = {
  'rainy-night': CloudRain,
  'edge-of-seat': Flame,
  'crime-binge': Flame,
  'mind-benders': Brain,
  'other-worlds': Sparkles,
  'late-night-laughs': Laugh,
  'after-dark': Moon,
  'critics-gold': Award,
  'family-cozy': Palette,
};

export function MoodPresetsBar({
  mediaType,
  activeMoodId,
  onSelectMood,
}: MoodPresetsBarProps) {
  const moods = getMoodsForMediaType(mediaType);
  const activeMood = moods.find((m) => m.id === activeMoodId) ?? null;

  return (
    <section
      aria-label="Mood and vibe presets"
      className="mx-auto w-full max-w-[1360px] px-5 pt-5 sm:px-8"
    >
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
        {moods.map((mood) => {
          const Icon = MOOD_ICONS[mood.id] ?? Sparkles;
          const isActive = mood.id === activeMoodId;
          return (
            <button
              key={mood.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelectMood(isActive ? null : mood)}
              className={`inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border px-3.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cinema-accent)] ${
                isActive
                  ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                  : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)]/60 hover:text-[var(--cinema-ink)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
              <span>{mood.label}</span>
            </button>
          );
        })}

        {activeMood && (
          <button
            type="button"
            onClick={() => onSelectMood(null)}
            aria-label="Clear mood filter"
            className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-transparent px-2.5 text-xs font-medium text-[var(--cinema-faint)] hover:text-[var(--cinema-ink)]"
          >
            <X className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>
        )}
      </div>

      {activeMood && (
        <p className="mt-2.5 text-xs text-[var(--cinema-muted)]">
          <span className="font-semibold text-[var(--cinema-accent)]">{activeMood.label}:</span>{' '}
          {activeMood.description}
        </p>
      )}
    </section>
  );
}
