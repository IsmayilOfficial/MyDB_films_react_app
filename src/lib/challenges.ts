import type { MediaType } from '../types/movie';

export interface ChallengeRef {
  id: number;
  media_type: MediaType;
}

export interface CuratedChallenge {
  id: string;
  title: string;
  subtitle: string;
  themeColor: string;
  refs: ChallengeRef[];
  custom?: boolean;
}

export const BUILTIN_CHALLENGES: CuratedChallenge[] = [
  {
    id: 'blockbuster-2026',
    title: 'Event Season Blockbusters',
    subtitle: 'Big-screen spectacles, sequels, and major tentpoles to conquer.',
    themeColor: '#A3E635',
    refs: [
      { id: 1003596, media_type: 'movie' },
      { id: 1170608, media_type: 'movie' },
      { id: 969681, media_type: 'movie' },
      { id: 1560520, media_type: 'movie' },
      { id: 1260649, media_type: 'movie' },
    ],
  },
  {
    id: 'acclaimed-legends',
    title: 'All-Time Classics & Legends',
    subtitle: 'Timeless stories, standout dramas, and unforgettable television.',
    themeColor: '#F59E0B',
    refs: [
      { id: 278, media_type: 'movie' },
      { id: 1396, media_type: 'tv' },
      { id: 771, media_type: 'movie' },
      { id: 420818, media_type: 'movie' },
    ],
  },
  {
    id: 'animation-fantasy',
    title: 'Animation & Fantasy Realms',
    subtitle: 'Sweeping animated epics, mythic quests, and imaginative worlds.',
    themeColor: '#38BDF8',
    refs: [
      { id: 1311031, media_type: 'movie' },
      { id: 980431, media_type: 'movie' },
      { id: 224377, media_type: 'tv' },
      { id: 312359, media_type: 'tv' },
      { id: 940009, media_type: 'movie' },
    ],
  },
  {
    id: 'dark-thrillers',
    title: 'Dark Crime & Mystery Night',
    subtitle: 'High-tension dramas, revivals, and late-night suspense binges.',
    themeColor: '#F43F5E',
    refs: [
      { id: 259909, media_type: 'tv' },
      { id: 1396, media_type: 'tv' },
      { id: 254630, media_type: 'tv' },
      { id: 1562642, media_type: 'movie' },
      { id: 1620334, media_type: 'movie' },
    ],
  },
];
