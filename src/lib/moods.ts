import type { DiscoverFilters, MediaType } from '../types/movie';

export interface MoodPreset {
  id: string;
  label: string;
  description: string;
  mediaTypes: MediaType[];
  filters: DiscoverFilters;
}

export const MOOD_PRESETS: MoodPreset[] = [
  {
    id: 'rainy-night',
    label: 'Rainy Night',
    description: 'Slow-burn mysteries and atmospheric dramas built for quiet evenings.',
    mediaTypes: ['movie', 'tv'],
    filters: { genre: '18', year: '', minRating: '7', sort: 'vote_average.desc' },
  },
  {
    id: 'edge-of-seat',
    label: 'Edge of Your Seat',
    description: 'High-stakes thrillers and tense crime stories that keep you locked in.',
    mediaTypes: ['movie'],
    filters: { genre: '53', year: '', minRating: '6', sort: 'popularity.desc' },
  },
  {
    id: 'crime-binge',
    label: 'Crime Binge',
    description: 'Gripping detective arcs and prestige crime series made for back-to-back nights.',
    mediaTypes: ['tv'],
    filters: { genre: '80', year: '', minRating: '7', sort: 'popularity.desc' },
  },
  {
    id: 'mind-benders',
    label: 'Mind-Benders',
    description: 'Big-idea sci-fi, alternate worlds, and twists that stick with you.',
    mediaTypes: ['movie'],
    filters: { genre: '878', year: '', minRating: '', sort: 'popularity.desc' },
  },
  {
    id: 'other-worlds',
    label: 'Epic Worlds',
    description: 'Sweeping sci-fi and fantasy series with rich world-building.',
    mediaTypes: ['tv'],
    filters: { genre: '10765', year: '', minRating: '', sort: 'popularity.desc' },
  },
  {
    id: 'late-night-laughs',
    label: 'Late-Night Laughs',
    description: 'Sharp comedies and easygoing favorites to unwind.',
    mediaTypes: ['movie', 'tv'],
    filters: { genre: '35', year: '', minRating: '', sort: 'popularity.desc' },
  },
  {
    id: 'after-dark',
    label: 'After Dark',
    description: 'Chilling horror and eerie late-night picks with the lights low.',
    mediaTypes: ['movie'],
    filters: { genre: '27', year: '', minRating: '', sort: 'popularity.desc' },
  },
  {
    id: 'critics-gold',
    label: "Critics' Gold",
    description: 'Acclaimed standouts rated 8.0+ across audiences and fans.',
    mediaTypes: ['movie', 'tv'],
    filters: { genre: '', year: '', minRating: '8', sort: 'vote_average.desc' },
  },
  {
    id: 'family-cozy',
    label: 'Cozy & Animated',
    description: 'Heartwarming animated journeys great solo or with the family.',
    mediaTypes: ['movie', 'tv'],
    filters: { genre: '16', year: '', minRating: '', sort: 'vote_average.desc' },
  },
];

export function getMoodsForMediaType(mediaType: MediaType): MoodPreset[] {
  return MOOD_PRESETS.filter((preset) => preset.mediaTypes.includes(mediaType));
}
