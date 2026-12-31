import { useMemo, useRef, useState } from 'react';
import {
  Award,
  Bookmark,
  CalendarDays,
  CheckCircle2,
  Download,
  Film,
  Flame,
  HeartHandshake,
  Layers,
  Lock,
  RotateCw,
  Sparkles,
  Star,
  Trophy,
  Tv,
  Upload,
  Users,
} from 'lucide-react';
import type {
  CustomList,
  DiaryEntry,
  MediaType,
  MovieSummary,
  TierList,
  TrackerCatalogItem,
  WatchlistEntry,
} from '../types/movie';
import type { QuizStatsState } from '../hooks/useQuizStats';
import type { TopFourByYear } from '../hooks/useTopFour';
import type { WatchGoalsState } from '../hooks/useWatchGoals';
import { formatYear, tmdbImageUrl } from '../lib/format';
import { exportRadarChartPng, type RadarAxis } from '../lib/bingoExport';
import { exportWatchGoalBadgePng } from '../lib/festivalExport';
import { ProgressRing } from './ProgressRing';
import { SafeImage } from './SafeImage';

interface ProfileViewProps {
  watchlistItems: WatchlistEntry[];
  lists: CustomList[];
  diaryEntries: DiaryEntry[];
  episodeProgress: Record<string, string[]>;
  tierLists: TierList[];
  quizStats: QuizStatsState;
  dailyStreakCurrent: number;
  dailyStreakLongest: number;
  onOpenDetails: (id: number, type: MediaType) => void;
  onSendMutualToWheel: (items: MovieSummary[]) => void;
  topFourByYear?: TopFourByYear;
  catalogPool?: MovieSummary[];
  onSetTopFourItem?: (year: string, slotIdx: number, movie: MovieSummary | null) => void;
  onAutoFillTopFour?: (year: string, items: MovieSummary[]) => void;
  accentHex?: string;
  watchGoals?: WatchGoalsState;
  onUpdateWatchGoals?: (patch: Partial<WatchGoalsState>) => void;
  trackerCatalog?: TrackerCatalogItem[];
}

interface BadgeDef {
  id: string;
  title: string;
  description: string;
  current: number;
  goal: number;
  icon: typeof Award;
}

interface MatchItem {
  id: number;
  media_type: MediaType;
  title: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string;
  vote_average: number;
  vote_count: number;
  myWatched: boolean;
  friendWatched: boolean;
  myRating: number | null;
  friendRating: number | null;
}

interface MatchReport {
  friendCount: number;
  overlapCount: number;
  compatibilityPct: number;
  mutualUnwatched: MatchItem[];
  sharedFavorites: MatchItem[];
}

function keyFor(id: number, type: MediaType): string {
  return `${type}:${id}`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function ProfileView({
  watchlistItems,
  lists,
  diaryEntries,
  episodeProgress,
  tierLists,
  quizStats,
  dailyStreakCurrent,
  dailyStreakLongest,
  onOpenDetails,
  onSendMutualToWheel,
  topFourByYear = {},
  catalogPool = [],
  onSetTopFourItem,
  onAutoFillTopFour,
  accentHex = '#A3E635',
  watchGoals,
  onUpdateWatchGoals,
  trackerCatalog = [],
}: ProfileViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [matchReport, setMatchReport] = useState<MatchReport | null>(null);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [exportingCard, setExportingCard] = useState(false);
  const currentYearStr = String(new Date().getFullYear());
  const [trophyYear, setTrophyYear] = useState(currentYearStr);
  const [pickingSlot, setPickingSlot] = useState<number | null>(null);
  const [slotSearch, setSlotSearch] = useState('');

  const dna = useMemo(() => {
    const movieCount = watchlistItems.filter((i) => i.media_type === 'movie').length;
    const tvCount = watchlistItems.filter((i) => i.media_type === 'tv').length;
    const watchedItems = watchlistItems.filter((i) => i.watched);
    const totalEpisodes = Object.values(episodeProgress).reduce((sum, arr) => sum + arr.length, 0);
    const rewatchCount = diaryEntries.filter((e) => e.rewatch).length;

    // Hours watched estimate: movie runtimes (or 110m default) + ~42m per episode + diary extras
    const movieMins = watchlistItems
      .filter((i) => i.media_type === 'movie' && i.watched)
      .reduce((sum, i) => sum + (i.runtime && i.runtime > 0 ? i.runtime : 110), 0);
    const episodeMins = totalEpisodes * 42;
    const extraDiaryMins = diaryEntries
      .filter((e) => e.rewatch)
      .reduce((sum, e) => sum + (e.runtime && e.runtime > 0 ? e.runtime : 110), 0);
    const hoursWatched = Math.round(((movieMins + episodeMins + extraDiaryMins) / 60) * 10) / 10;

    // Weighted genre distribution across watchlist + diary
    const genreCounts = new Map<string, number>();
    for (const item of watchlistItems) {
      for (const g of item.genreNames ?? []) {
        genreCounts.set(g, (genreCounts.get(g) ?? 0) + (item.watched ? 2 : 1));
      }
    }
    for (const entry of diaryEntries) {
      for (const g of entry.genreNames ?? []) {
        genreCounts.set(g, (genreCounts.get(g) ?? 0) + 1);
      }
    }
    const topGenres = [...genreCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    // Decade preferences
    const decadeCounts = new Map<string, number>();
    for (const item of watchlistItems) {
      const y = Number.parseInt(formatYear(item.release_date), 10);
      if (Number.isFinite(y) && y >= 1920) {
        const decade = `${Math.floor(y / 10) * 10}s`;
        decadeCounts.set(decade, (decadeCounts.get(decade) ?? 0) + 1);
      }
    }
    const decades = [...decadeCounts.entries()].sort((a, b) => a[0].localeCompare(b[0]));

    // Personal rating vs TMDb delta
    const rated = watchlistItems.filter((i) => i.personalRating !== null);
    const avgPersonal =
      rated.length > 0
        ? rated.reduce((sum, i) => sum + (i.personalRating ?? 0), 0) / rated.length
        : null;
    const avgTmdbOnRated =
      rated.length > 0
        ? rated.reduce((sum, i) => sum + i.vote_average, 0) / rated.length
        : null;
    const ratingDelta =
      avgPersonal !== null && avgTmdbOnRated !== null ? avgPersonal - avgTmdbOnRated : null;

    let criticLabel = 'Unrated Yet';
    if (ratingDelta !== null) {
      if (ratingDelta <= -0.6) criticLabel = 'Discerning Critic';
      else if (ratingDelta >= 0.6) criticLabel = 'Enthusiastic Fan';
      else criticLabel = 'Crowd-Aligned';
    }

    // Favorites
    const favorites = [...watchlistItems]
      .sort((a, b) => (b.personalRating ?? b.vote_average) - (a.personalRating ?? a.vote_average))
      .slice(0, 4);

    // Cinema Persona
    const leadGenre = topGenres[0]?.[0] ?? '';
    let persona = 'Emerging Cinephile';
    let personaSub = 'Save, rate, and log more titles to sharpen your Cinema DNA.';
    if (quizStats.bestScore >= 1000 || dailyStreakLongest >= 5) {
      persona = 'Trivia Grandmaster';
      personaSub = 'Sharp memory for release dates, credits, and iconic taglines.';
    } else if (totalEpisodes >= 20 && tvCount >= movieCount) {
      persona = 'Prestige Binge-Watcher';
      personaSub = 'Deep into serialized storytelling and season-long arcs.';
    } else if (rewatchCount >= 3) {
      persona = 'Comfort Rewatcher';
      personaSub = 'Values beloved favorites worth returning to again and again.';
    } else if (leadGenre === 'Science Fiction' || leadGenre === 'Sci-Fi & Fantasy') {
      persona = 'Sci-Fi Visionary';
      personaSub = 'Drawn to ambitious worlds, speculative ideas, and spectacle.';
    } else if (leadGenre === 'Drama') {
      persona = 'Character Study Devotee';
      personaSub = 'Prefers layered performances and emotionally resonant storytelling.';
    } else if (leadGenre === 'Thriller' || leadGenre === 'Mystery' || leadGenre === 'Crime') {
      persona = 'Suspense Strategist';
      personaSub = 'Thrives on tension, twists, and razor-sharp pacing.';
    } else if (leadGenre === 'Action' || leadGenre === 'Adventure') {
      persona = 'Blockbuster Thrill-Seeker';
      personaSub = 'Here for kinetic choreography and big-screen momentum.';
    } else if (watchedItems.length >= 5) {
      persona = 'Curated Cinephile';
      personaSub = 'Thoughtful eclectic taste across eras and formats.';
    }

    const tierCount = tierLists.reduce(
      (sum, list) => sum + list.tiers.reduce((tSum, row) => tSum + row.items.length, 0),
      0
    );

    return {
      movieCount,
      tvCount,
      watchedCount: watchedItems.length,
      ratedCount: rated.length,
      totalEpisodes,
      rewatchCount,
      hoursWatched,
      topGenres,
      decades,
      avgPersonal,
      ratingDelta,
      criticLabel,
      favorites,
      persona,
      personaSub,
      uniqueGenresCount: genreCounts.size,
      rankedItemsCount: tierCount,
      customListsCount: lists.length,
    };
  }, [watchlistItems, diaryEntries, episodeProgress, quizStats, dailyStreakLongest, tierLists, lists.length]);

  const radarAxes = useMemo<RadarAxis[]>(() => {
    const scoreGenre = (keywords: string[]) => {
      const hits = dna.topGenres
        .filter(([g]) => keywords.some((k) => g.toLowerCase().includes(k)))
        .reduce((s, [, w]) => s + w, 0);
      const total = Math.max(1, dna.topGenres.reduce((s, [, w]) => s + w, 0));
      return Math.min(100, Math.round(28 + (hits / total) * 140));
    };
    return [
      { label: 'Thrills', value: scoreGenre(['action', 'thrill', 'crime', 'adventure']) },
      { label: 'Drama', value: scoreGenre(['drama', 'history', 'war', 'biography']) },
      { label: 'Wonder', value: scoreGenre(['sci', 'fantasy', 'anim', 'mystery']) },
      { label: 'Heart', value: scoreGenre(['comedy', 'romance', 'family', 'music']) },
      { label: 'Variety', value: Math.min(100, Math.round(25 + dna.uniqueGenresCount * 10)) },
      { label: 'Acclaim', value: Math.min(100, Math.round((dna.avgPersonal ? dna.avgPersonal * 10 : 68))) },
    ];
  }, [dna.topGenres, dna.uniqueGenresCount, dna.avgPersonal]);

  const badges: BadgeDef[] = useMemo(
    () => [
      {
        id: 'first-save',
        title: 'First Ticket',
        description: 'Save your first movie or TV show',
        current: watchlistItems.length,
        goal: 1,
        icon: Bookmark,
      },
      {
        id: 'curator',
        title: 'Curator',
        description: 'Build a library of 10 saved titles',
        current: watchlistItems.length,
        goal: 10,
        icon: Film,
      },
      {
        id: 'critic',
        title: 'Critic’s Voice',
        description: 'Rate 5 titles personally',
        current: dna.ratedCount,
        goal: 5,
        icon: Star,
      },
      {
        id: 'diary-keeper',
        title: 'Diary Keeper',
        description: 'Log 5 entries in your Viewing Diary',
        current: diaryEntries.length,
        goal: 5,
        icon: CalendarDays,
      },
      {
        id: 'rewatcher',
        title: 'Double Feature',
        description: 'Log at least 2 rewatches',
        current: dna.rewatchCount,
        goal: 2,
        icon: RotateCw,
      },
      {
        id: 'episode-tracker',
        title: 'Episode Devotee',
        description: 'Check off 10 TV episodes',
        current: dna.totalEpisodes,
        goal: 10,
        icon: Tv,
      },
      {
        id: 'tier-architect',
        title: 'Tier Architect',
        description: 'Rank 5 titles inside Tier Lists',
        current: dna.rankedItemsCount,
        goal: 5,
        icon: Layers,
      },
      {
        id: 'genre-explorer',
        title: 'Genre Explorer',
        description: 'Sample 4 distinct genres',
        current: dna.uniqueGenresCount,
        goal: 4,
        icon: Sparkles,
      },
      {
        id: 'quiz-champion',
        title: 'Quiz Champion',
        description: 'Score 800+ points in a quiz round',
        current: quizStats.bestScore,
        goal: 800,
        icon: Trophy,
      },
      {
        id: 'streak-master',
        title: 'Streak Master',
        description: 'Reach a 3-day daily or quiz streak',
        current: Math.max(dailyStreakLongest, quizStats.bestStreak),
        goal: 3,
        icon: Flame,
      },
      {
        id: 'list-host',
        title: 'Programmer',
        description: 'Maintain 3+ custom lists',
        current: dna.customListsCount,
        goal: 3,
        icon: Users,
      },
      {
        id: 'marathoner',
        title: 'Marathon Runner',
        description: 'Watch an estimated 15+ hours',
        current: Math.floor(dna.hoursWatched),
        goal: 15,
        icon: Award,
      },
    ],
    [watchlistItems.length, dna, diaryEntries.length, quizStats.bestScore, quizStats.bestStreak, dailyStreakLongest]
  );

  const unlockedCount = badges.filter((b) => b.current >= b.goal).length;
  const maxGenre = Math.max(1, ...dna.topGenres.map((g) => g[1]));
  const maxDecade = Math.max(1, ...dna.decades.map((d) => d[1]));
  const mediaTotal = Math.max(1, dna.movieCount + dna.tvCount);
  const moviePct = Math.round((dna.movieCount / mediaTotal) * 100);

  const handleExportTasteCard = () => {
    setExportingCard(true);
    try {
      const width = 1080;
      const height = 640;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Deep dark cinema canvas
      const bg = ctx.createLinearGradient(0, 0, width, height);
      bg.addColorStop(0, '#0A0A0B');
      bg.addColorStop(1, '#171A14');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Subtle lime glow corner
      const glow = ctx.createRadialGradient(width - 140, 80, 10, width - 140, 80, 360);
      glow.addColorStop(0, 'rgba(163, 230, 53, 0.22)');
      glow.addColorStop(1, 'rgba(163, 230, 53, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      // Outer border
      ctx.strokeStyle = '#2A2E25';
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, 28, 28, width - 56, height - 56, 24);
      ctx.stroke();

      // Header branding
      ctx.fillStyle = '#A3E635';
      ctx.font = '700 18px ui-monospace, monospace';
      ctx.fillText('FM CINEMA · TASTE DNA', 68, 86);

      ctx.fillStyle = '#71717A';
      ctx.font = '500 16px ui-monospace, monospace';
      ctx.fillText(new Date().getFullYear().toString(), width - 115, 86);

      // Persona headline
      ctx.fillStyle = '#F4F4F5';
      ctx.font = '700 50px system-ui, sans-serif';
      ctx.fillText(dna.persona, 68, 152);

      ctx.fillStyle = '#A1A1AA';
      ctx.font = '400 21px system-ui, sans-serif';
      ctx.fillText(dna.personaSub.slice(0, 74), 68, 192);

      // Stat boxes
      const statCards = [
        { label: 'SAVED TITLES', value: String(watchlistItems.length) },
        { label: 'HOURS WATCHED', value: `${dna.hoursWatched}h` },
        { label: 'AVG RATING', value: dna.avgPersonal !== null ? `${dna.avgPersonal.toFixed(1)}/10` : '—' },
        { label: 'BADGES', value: `${unlockedCount}/${badges.length}` },
      ];
      statCards.forEach((card, i) => {
        const bx = 68 + i * 240;
        const by = 232;
        ctx.fillStyle = '#141614';
        ctx.strokeStyle = '#262922';
        ctx.lineWidth = 1.5;
        drawRoundedRect(ctx, bx, by, 222, 108, 16);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#71717A';
        ctx.font = '600 13px ui-monospace, monospace';
        ctx.fillText(card.label, bx + 20, by + 36);

        ctx.fillStyle = i === 1 || i === 3 ? '#A3E635' : '#F4F4F5';
        ctx.font = '700 34px ui-monospace, monospace';
        ctx.fillText(card.value, bx + 20, by + 82);
      });

      // Top genres bars
      ctx.fillStyle = '#A1A1AA';
      ctx.font = '600 15px ui-monospace, monospace';
      ctx.fillText('TOP GENRES', 68, 392);

      const genreSlice = dna.topGenres.slice(0, 4);
      if (genreSlice.length === 0) {
        ctx.fillStyle = '#52525B';
        ctx.font = '400 18px system-ui, sans-serif';
        ctx.fillText('Save movies & shows to map your genres.', 68, 434);
      } else {
        genreSlice.forEach(([name, count], idx) => {
          const gy = 418 + idx * 44;
          ctx.fillStyle = '#E4E4E7';
          ctx.font = '600 18px system-ui, sans-serif';
          ctx.fillText(name, 68, gy + 18);

          ctx.fillStyle = '#232620';
          drawRoundedRect(ctx, 250, gy + 4, 290, 14, 7);
          ctx.fill();

          const ratio = Math.max(0.1, count / maxGenre);
          ctx.fillStyle = '#A3E635';
          drawRoundedRect(ctx, 250, gy + 4, Math.round(290 * ratio), 14, 7);
          ctx.fill();
        });
      }

      // Standout picks
      ctx.fillStyle = '#A1A1AA';
      ctx.font = '600 15px ui-monospace, monospace';
      ctx.fillText('STANDOUT PICKS', 606, 392);

      if (dna.favorites.length === 0) {
        ctx.fillStyle = '#52525B';
        ctx.font = '400 18px system-ui, sans-serif';
        ctx.fillText('No favorites saved yet.', 606, 434);
      } else {
        dna.favorites.forEach((fav, idx) => {
          const fy = 424 + idx * 42;
          ctx.fillStyle = '#A3E635';
          ctx.font = '700 16px ui-monospace, monospace';
          ctx.fillText(`0${idx + 1}`, 606, fy);

          ctx.fillStyle = '#F4F4F5';
          ctx.font = '600 19px system-ui, sans-serif';
          ctx.fillText(fav.title.slice(0, 30), 646, fy);
        });
      }

      // Footer
      ctx.fillStyle = '#52525B';
      ctx.font = '500 14px ui-monospace, monospace';
      ctx.fillText(
        `MOVIES ${dna.movieCount} · TV ${dna.tvCount} · DAILY STREAK ${dailyStreakCurrent}D · ${dna.criticLabel.toUpperCase()}`,
        68,
        594
      );

      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = 'fm-cinema-taste-card.png';
      document.body.appendChild(link);
      link.click();
      link.remove();
    } finally {
      setExportingCard(false);
    }
  };

  const handleFriendUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setMatchError(null);
    if (file.size > 3 * 1024 * 1024) {
      setMatchError('File is too large (max 3 MB).');
      return;
    }
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { items?: unknown } | unknown[];
      const rawItems = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.items)
          ? parsed.items
          : null;
      if (!rawItems) {
        setMatchError('Expected an FM Cinema JSON backup file with saved titles.');
        return;
      }

      const myMap = new Map<string, WatchlistEntry>();
      for (const item of watchlistItems) {
        myMap.set(keyFor(item.id, item.media_type), item);
      }

      const friendMap = new Map<string, WatchlistEntry>();
      for (const raw of rawItems) {
        if (!raw || typeof raw !== 'object') continue;
        const r = raw as Record<string, unknown>;
        if (typeof r.id !== 'number' || typeof r.title !== 'string') continue;
        const mediaType: MediaType = r.media_type === 'tv' ? 'tv' : 'movie';
        friendMap.set(keyFor(r.id, mediaType), {
          id: Math.trunc(r.id),
          media_type: mediaType,
          title: r.title.slice(0, 200),
          original_title: typeof r.original_title === 'string' ? r.original_title : r.title,
          overview: '',
          poster_path: typeof r.poster_path === 'string' && r.poster_path.startsWith('/') ? r.poster_path : null,
          backdrop_path: typeof r.backdrop_path === 'string' && r.backdrop_path.startsWith('/') ? r.backdrop_path : null,
          release_date: typeof r.release_date === 'string' ? r.release_date : '',
          vote_average: typeof r.vote_average === 'number' ? r.vote_average : 0,
          vote_count: typeof r.vote_count === 'number' ? r.vote_count : 0,
          addedAt: '',
          watched: Boolean(r.watched),
          personalRating: typeof r.personalRating === 'number' ? r.personalRating : null,
          note: '',
          listIds: [],
        });
      }

      if (friendMap.size === 0) {
        setMatchError('No saved movies or TV shows found in that backup file.');
        return;
      }

      const overlap: MatchItem[] = [];
      for (const [k, fItem] of friendMap.entries()) {
        const mine = myMap.get(k);
        if (mine) {
          overlap.push({
            id: mine.id,
            media_type: mine.media_type,
            title: mine.title,
            poster_path: mine.poster_path ?? fItem.poster_path,
            backdrop_path: mine.backdrop_path ?? fItem.backdrop_path,
            release_date: mine.release_date || fItem.release_date,
            vote_average: mine.vote_average || fItem.vote_average,
            vote_count: mine.vote_count || fItem.vote_count,
            myWatched: mine.watched,
            friendWatched: fItem.watched,
            myRating: mine.personalRating,
            friendRating: fItem.personalRating,
          });
        }
      }

      const minSize = Math.max(1, Math.min(myMap.size, friendMap.size));
      const compat = Math.min(100, Math.round((overlap.length / minSize) * 100));

      const mutualUnwatched = overlap.filter((x) => !x.myWatched || !x.friendWatched);
      const sharedFavorites = overlap
        .filter((x) => (x.myRating ?? 0) >= 7 || (x.friendRating ?? 0) >= 7 || x.vote_average >= 7.8)
        .sort((a, b) => (b.myRating ?? b.vote_average) - (a.myRating ?? a.vote_average));

      setMatchReport({
        friendCount: friendMap.size,
        overlapCount: overlap.length,
        compatibilityPct: myMap.size === 0 ? 0 : compat,
        mutualUnwatched,
        sharedFavorites,
      });
    } catch {
      setMatchError('Could not read that JSON file. Please pick a valid FM Cinema export.');
    }
  };

  return (
    <section className="mx-auto max-w-[1200px] space-y-8 px-5 py-10 pb-24 sm:px-8 md:pb-16 animate-cinema-in">
      {/* Header + Export Taste Card */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--cinema-border)] pb-6">
        <div>
          <p className="font-data text-xs font-semibold uppercase tracking-[0.14em] text-[var(--cinema-accent)]">
            Cinema Identity
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-[var(--cinema-ink)] sm:text-4xl">
            {dna.persona}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--cinema-muted)]">{dna.personaSub}</p>
        </div>

        <button
          type="button"
          onClick={handleExportTasteCard}
          disabled={exportingCard}
          className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-[var(--cinema-accent)] px-5 text-sm font-semibold text-[var(--cinema-accent-ink)] transition-colors hover:bg-[var(--cinema-accent-bright)] disabled:opacity-60"
        >
          <Download className="h-4 w-4" />
          <span>{exportingCard ? 'Rendering...' : 'Download Taste Card (PNG)'}</span>
        </button>
      </div>

      {/* Key DNA Stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
          <p className="text-xs text-[var(--cinema-faint)]">Saved Library</p>
          <p className="font-data mt-1 text-2xl font-bold text-[var(--cinema-ink)]">
            {watchlistItems.length}
          </p>
          <p className="font-data mt-0.5 text-[11px] text-[var(--cinema-muted)]">
            {dna.movieCount} films · {dna.tvCount} TV
          </p>
        </div>
        <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
          <p className="text-xs text-[var(--cinema-faint)]">Hours Watched</p>
          <p className="font-data mt-1 text-2xl font-bold text-[var(--cinema-accent)]">
            {dna.hoursWatched}h
          </p>
          <p className="font-data mt-0.5 text-[11px] text-[var(--cinema-muted)]">
            {dna.watchedCount} done · {dna.totalEpisodes} eps
          </p>
        </div>
        <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
          <p className="text-xs text-[var(--cinema-faint)]">Rating Style</p>
          <p className="mt-1 text-lg font-bold text-[var(--cinema-ink)]">{dna.criticLabel}</p>
          <p className="font-data mt-0.5 text-[11px] text-[var(--cinema-muted)]">
            {dna.avgPersonal !== null
              ? `Avg ${dna.avgPersonal.toFixed(1)} (${dna.ratingDelta !== null && dna.ratingDelta >= 0 ? '+' : ''}${dna.ratingDelta?.toFixed(1) ?? '0'})`
              : 'Rate titles to unlock'}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4">
          <p className="text-xs text-[var(--cinema-faint)]">Daily Streak</p>
          <p className="font-data mt-1 flex items-center gap-1.5 text-2xl font-bold text-[var(--cinema-ink)]">
            <Flame className="h-5 w-5 text-amber-400" />
            <span>{dailyStreakCurrent}d</span>
          </p>
          <p className="font-data mt-0.5 text-[11px] text-[var(--cinema-muted)]">
            Longest: {dailyStreakLongest}d
          </p>
        </div>
        <div className="col-span-2 rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-4 sm:col-span-1">
          <p className="text-xs text-[var(--cinema-faint)]">Badges Earned</p>
          <p className="font-data mt-1 text-2xl font-bold text-[var(--cinema-accent)]">
            {unlockedCount}/{badges.length}
          </p>
          <p className="font-data mt-0.5 text-[11px] text-[var(--cinema-muted)]">
            {Math.round((unlockedCount / badges.length) * 100)}% complete
          </p>
        </div>
      </div>

      {/* Personal Annual Watch Goals with Progress Rings */}
      {watchGoals && (() => {
        const yearStr = String(watchGoals.year);
        const moviesDone = Math.max(
          watchlistItems.filter((i) => i.media_type === 'movie' && i.watched).length,
          diaryEntries.filter((e) => e.media_type === 'movie' && e.watchedDate.startsWith(yearStr)).length
        );
        const catMap = new Map(trackerCatalog.map((c) => [`${c.media_type}:${c.id}`, c]));
        const countriesSet = new Set<string>();
        for (const w of watchlistItems) {
          if (!w.watched) continue;
          const cat = catMap.get(`${w.media_type}:${w.id}`);
          for (const pc of cat?.production_countries ?? []) countriesSet.add(pc.iso_3166_1);
        }
        const metrics = [
          { id: 'moviesTarget' as const, label: 'Movies', current: moviesDone, target: watchGoals.moviesTarget },
          { id: 'episodesTarget' as const, label: 'TV Episodes', current: dna.totalEpisodes, target: watchGoals.episodesTarget },
          { id: 'hoursTarget' as const, label: 'Watch Hours', current: Math.round(dna.hoursWatched), target: watchGoals.hoursTarget, suffix: 'h' },
          { id: 'countriesTarget' as const, label: 'Countries', current: countriesSet.size, target: watchGoals.countriesTarget },
        ];
        const overallPct =
          metrics.reduce((sum, m) => sum + Math.min(100, (m.current / Math.max(1, m.target)) * 100), 0) /
          metrics.length;

        return (
          <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--cinema-border)] pb-4">
              <div>
                <p className="font-data text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--cinema-accent)]">
                  Annual Targets · {watchGoals.year}
                </p>
                <h2 className="font-display text-lg font-semibold text-[var(--cinema-ink)]">
                  Personal Watch Goals
                </h2>
              </div>
              <button
                type="button"
                onClick={() =>
                  exportWatchGoalBadgePng({
                    year: watchGoals.year,
                    metrics,
                    overallPct,
                    accentHex,
                  })
                }
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--cinema-accent)] px-3.5 text-xs font-semibold text-[var(--cinema-accent-ink)] hover:bg-[var(--cinema-accent-bright)]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Goal Badge PNG</span>
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
              {metrics.map((m) => {
                const pct = Math.min(100, (m.current / Math.max(1, m.target)) * 100);
                return (
                  <div
                    key={m.id}
                    className="flex flex-col items-center rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-4 text-center"
                  >
                    <ProgressRing percent={pct} size={78} strokeWidth={7} />
                    <p className="mt-3 text-sm font-semibold text-[var(--cinema-ink)]">{m.label}</p>
                    <p className="font-data text-xs text-[var(--cinema-muted)]">
                      {m.current}{m.suffix ?? ''} / {m.target}{m.suffix ?? ''}
                    </p>
                    {onUpdateWatchGoals && (
                      <div className="mt-2.5 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateWatchGoals({ [m.id]: Math.max(1, m.target - (m.id === 'hoursTarget' || m.id === 'episodesTarget' ? 10 : 5)) })
                          }
                          className="h-6 w-6 cursor-pointer rounded border border-[var(--cinema-border)] text-xs text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]"
                          aria-label={`Decrease ${m.label} goal`}
                        >
                          −
                        </button>
                        <span className="font-data text-[10px] text-[var(--cinema-faint)]">goal</span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateWatchGoals({ [m.id]: m.target + (m.id === 'hoursTarget' || m.id === 'episodesTarget' ? 10 : 5) })
                          }
                          className="h-6 w-6 cursor-pointer rounded border border-[var(--cinema-border)] text-xs text-[var(--cinema-muted)] hover:border-[var(--cinema-accent)] hover:text-[var(--cinema-ink)]"
                          aria-label={`Increase ${m.label} goal`}
                        >
                          +
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Format Split + Genres + Decades */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Format Split & Standouts */}
        <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5">
          <h2 className="font-display text-base font-semibold text-[var(--cinema-ink)]">
            Movies vs. TV Split
          </h2>
          <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-[var(--cinema-surface-subtle)]">
            <div
              className="h-full bg-[var(--cinema-accent)] transition-all"
              style={{ width: `${watchlistItems.length ? moviePct : 50}%` }}
            />
            <div
              className="h-full bg-sky-400 transition-all"
              style={{ width: `${watchlistItems.length ? 100 - moviePct : 50}%` }}
            />
          </div>
          <div className="font-data mt-2.5 flex items-center justify-between text-xs text-[var(--cinema-muted)]">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--cinema-accent)]" />
              Movies ({watchlistItems.length ? moviePct : 0}%)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
              TV ({watchlistItems.length ? 100 - moviePct : 0}%)
            </span>
          </div>

          <h3 className="mt-6 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--cinema-faint)]">
            Standout Picks
          </h3>
          {dna.favorites.length === 0 ? (
            <p className="mt-3 text-xs text-[var(--cinema-muted)]">
              Save and rate movies or shows to highlight your favorites here.
            </p>
          ) : (
            <div className="mt-3 grid grid-cols-4 gap-2">
              {dna.favorites.map((item) => (
                <button
                  key={`${item.media_type}:${item.id}`}
                  type="button"
                  onClick={() => onOpenDetails(item.id, item.media_type)}
                  className="group cursor-pointer overflow-hidden rounded-lg border border-[var(--cinema-border)] hover:border-[var(--cinema-accent)]"
                  title={item.title}
                >
                  <SafeImage
                    src={tmdbImageUrl(item.poster_path, 'w185')}
                    alt={item.title}
                    label={item.title}
                    className="aspect-[2/3] w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Genre DNA */}
        <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-[var(--cinema-ink)]">
              Genre DNA &amp; Radar
            </h2>
            <button
              type="button"
              onClick={() =>
                exportRadarChartPng({
                  personaTitle: dna.persona,
                  axes: radarAxes,
                  totalSaved: watchlistItems.length,
                  totalWatched: dna.watchedCount,
                  accentHex,
                })
              }
              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-2.5 text-[11px] font-semibold text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
            >
              <Download className="h-3 w-3 text-[var(--cinema-accent)]" />
              <span>Radar PNG</span>
            </button>
          </div>
          <svg viewBox="0 0 260 220" className="mx-auto mt-3 h-48 w-full max-w-[260px]" aria-label="Cinema DNA Radar Chart">
            {[0.25, 0.5, 0.75, 1].map((scale) => {
              const pts = radarAxes
                .map((_, i) => {
                  const a = -Math.PI / 2 + (i * Math.PI * 2) / radarAxes.length;
                  return `${130 + Math.cos(a) * 72 * scale},${112 + Math.sin(a) * 72 * scale}`;
                })
                .join(' ');
              return (
                <polygon
                  key={scale}
                  points={pts}
                  fill="none"
                  stroke="var(--cinema-border)"
                  strokeWidth="1"
                />
              );
            })}
            {radarAxes.map((ax, i) => {
              const a = -Math.PI / 2 + (i * Math.PI * 2) / radarAxes.length;
              const x = 130 + Math.cos(a) * 72;
              const y = 112 + Math.sin(a) * 72;
              const lx = 130 + Math.cos(a) * 94;
              const ly = 112 + Math.sin(a) * 89;
              return (
                <g key={ax.label}>
                  <line x1="130" y1="112" x2={x} y2={y} stroke="var(--cinema-border)" strokeWidth="1" />
                  <text
                    x={lx}
                    y={ly + 4}
                    textAnchor="middle"
                    fill="var(--cinema-muted)"
                    fontSize="10"
                    fontWeight="600"
                  >
                    {ax.label}
                  </text>
                </g>
              );
            })}
            <polygon
              points={radarAxes
                .map((ax, i) => {
                  const a = -Math.PI / 2 + (i * Math.PI * 2) / radarAxes.length;
                  const r = 72 * (Math.max(12, ax.value) / 100);
                  return `${130 + Math.cos(a) * r},${112 + Math.sin(a) * r}`;
                })
                .join(' ')}
              fill={`${accentHex}40`}
              stroke={accentHex}
              strokeWidth="2"
            />
          </svg>
          {dna.topGenres.length === 0 ? (
            <p className="mt-2 text-center text-xs text-[var(--cinema-muted)]">
              Save titles or log diary entries to map your top genres.
            </p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {dna.topGenres.slice(0, 4).map(([genre, weight]) => (
                <div key={genre} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--cinema-ink)]">{genre}</span>
                    <span className="font-data text-[var(--cinema-muted)]">
                      {Math.round((weight / dna.topGenres.reduce((s, g) => s + g[1], 0)) * 100)}%
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-[var(--cinema-surface-subtle)]">
                    <div
                      className="h-full rounded-full bg-[var(--cinema-accent)] transition-all"
                      style={{ width: `${Math.max((weight / maxGenre) * 100, 10)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Preferred Decades */}
        <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5">
          <h2 className="font-display text-base font-semibold text-[var(--cinema-ink)]">
            Era &amp; Decade Mix
          </h2>
          {dna.decades.length === 0 ? (
            <p className="mt-4 text-xs text-[var(--cinema-muted)]">
              Your release-decade timeline will appear once you save titles.
            </p>
          ) : (
            <div className="mt-5 flex h-40 items-end gap-2.5">
              {dna.decades.map(([label, count]) => (
                <div key={label} className="flex flex-1 flex-col items-center gap-1.5">
                  <span className="font-data text-[11px] font-semibold text-[var(--cinema-ink)]">
                    {count}
                  </span>
                  <div className="flex h-24 w-full items-end">
                    <div
                      className="w-full rounded-t-md bg-[var(--cinema-accent)]/85 transition-all"
                      style={{ height: `${Math.max((count / maxDecade) * 100, 12)}%` }}
                    />
                  </div>
                  <span className="font-data text-[10px] text-[var(--cinema-muted)]">{label}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Achievement Badges */}
      <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--cinema-border)] pb-4">
          <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-[var(--cinema-ink)]">
            <Award className="h-5 w-5 text-[var(--cinema-accent)]" />
            <span>Achievement Badges</span>
          </h2>
          <span className="font-data text-xs font-medium text-[var(--cinema-muted)]">
            {unlockedCount} of {badges.length} unlocked
          </span>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {badges.map((badge) => {
            const Icon = badge.icon;
            const unlocked = badge.current >= badge.goal;
            const pct = Math.min(100, Math.round((badge.current / badge.goal) * 100));
            return (
              <div
                key={badge.id}
                className={`rounded-xl border p-4 transition-colors ${
                  unlocked
                    ? 'border-[var(--cinema-accent)]/70 bg-[var(--cinema-accent-soft)]'
                    : 'border-[var(--cinema-border)] bg-[var(--cinema-bg)]/60 opacity-80'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                        unlocked
                          ? 'bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                          : 'bg-[var(--cinema-surface-hover)] text-[var(--cinema-faint)]'
                      }`}
                    >
                      {unlocked ? <Icon className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--cinema-ink)]">{badge.title}</p>
                      <p className="mt-0.5 text-xs text-[var(--cinema-muted)]">{badge.description}</p>
                    </div>
                  </div>
                  {unlocked && <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--cinema-accent)]" />}
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--cinema-surface-subtle)]">
                    <div
                      className={`h-full rounded-full ${
                        unlocked ? 'bg-[var(--cinema-accent)]' : 'bg-[var(--cinema-faint)]/60'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="font-data text-[10px] text-[var(--cinema-muted)]">
                    {Math.min(badge.current, badge.goal)}/{badge.goal}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Two-Person Watchlist Overlap & Match Finder */}
      <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--cinema-border)] pb-4">
          <div>
            <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-[var(--cinema-ink)]">
              <HeartHandshake className="h-5 w-5 text-[var(--cinema-accent)]" />
              <span>Two-Person Watchlist Match Finder</span>
            </h2>
            <p className="mt-1 text-xs text-[var(--cinema-muted)]">
              Upload a friend&apos;s exported FM Cinema JSON backup to discover shared favorites and
              mutual picks for movie night.
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFriendUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-4 text-xs font-semibold text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
          >
            <Upload className="h-4 w-4 text-[var(--cinema-accent)]" />
            <span>Compare Friend&apos;s JSON</span>
          </button>
        </div>

        {matchError && <p className="mt-4 text-xs font-medium text-red-400">{matchError}</p>}

        {!matchReport ? (
          <div className="mt-4 rounded-xl border border-dashed border-[var(--cinema-border)] bg-[var(--cinema-bg)]/50 px-5 py-8 text-center">
            <p className="text-sm font-medium text-[var(--cinema-ink)]">No friend backup loaded yet</p>
            <p className="mt-1 text-xs text-[var(--cinema-muted)]">
              Tip: Ask a friend to click Export JSON in their Saved tab, then upload the file here —
              comparison runs 100% locally in your browser.
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            <div className="grid grid-cols-3 gap-4">
              <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-4 text-center">
                <p className="text-[11px] text-[var(--cinema-faint)]">Compatibility</p>
                <p className="font-data mt-1 text-2xl font-bold text-[var(--cinema-accent)]">
                  {matchReport.compatibilityPct}%
                </p>
              </div>
              <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-4 text-center">
                <p className="text-[11px] text-[var(--cinema-faint)]">Titles in Common</p>
                <p className="font-data mt-1 text-2xl font-bold text-[var(--cinema-ink)]">
                  {matchReport.overlapCount}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-4 text-center">
                <p className="text-[11px] text-[var(--cinema-faint)]">Friend&apos;s Library</p>
                <p className="font-data mt-1 text-2xl font-bold text-[var(--cinema-ink)]">
                  {matchReport.friendCount}
                </p>
              </div>
            </div>

            {matchReport.mutualUnwatched.length > 0 && (
              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--cinema-faint)]">
                    Mutual Watchlist Picks ({matchReport.mutualUnwatched.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      onSendMutualToWheel(
                        matchReport.mutualUnwatched.slice(0, 12).map((m) => ({
                          id: m.id,
                          media_type: m.media_type,
                          title: m.title,
                          original_title: m.title,
                          overview: '',
                          poster_path: m.poster_path,
                          backdrop_path: m.backdrop_path,
                          release_date: m.release_date,
                          vote_average: m.vote_average,
                          vote_count: m.vote_count,
                        }))
                      )
                    }
                    className="cursor-pointer rounded-md bg-[var(--cinema-accent)] px-3 py-1 text-xs font-semibold text-[var(--cinema-accent-ink)] hover:bg-[var(--cinema-accent-bright)]"
                  >
                    Send Picks to Movie Night Wheel
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
                  {matchReport.mutualUnwatched.slice(0, 12).map((item) => (
                    <button
                      key={`mu-${item.media_type}-${item.id}`}
                      type="button"
                      onClick={() => onOpenDetails(item.id, item.media_type)}
                      className="group cursor-pointer text-left"
                    >
                      <div className="aspect-[2/3] overflow-hidden rounded-lg border border-[var(--cinema-border)] group-hover:border-[var(--cinema-accent)]">
                        <SafeImage
                          src={tmdbImageUrl(item.poster_path, 'w185')}
                          alt={item.title}
                          label={item.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <p className="mt-1 truncate text-xs font-medium text-[var(--cinema-ink)] group-hover:text-[var(--cinema-accent)]">
                        {item.title}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {matchReport.overlapCount === 0 && (
              <p className="text-xs text-[var(--cinema-muted)]">
                No overlapping titles found yet — try exporting more picks or exploring trending
                rows together!
              </p>
            )}
          </div>
        )}
      </div>

      {/* Yearly Top 4 Favorites Trophy Showcase */}
      <div className="mt-8 rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--cinema-border)] pb-4">
          <div className="flex items-center gap-2.5">
            <Trophy className="h-5 w-5 text-[var(--cinema-accent)]" />
            <div>
              <h2 className="font-display text-lg font-bold text-[var(--cinema-ink)]">
                Yearly Top 4 Trophy Showcase
              </h2>
              <p className="text-xs text-[var(--cinema-muted)]">
                Curate your four standout favorites for {trophyYear} — saved in v9 JSON backups.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Showcase year"
              value={trophyYear}
              onChange={(e) => setTrophyYear(e.target.value)}
              className="font-data h-9 cursor-pointer rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-xs text-[var(--cinema-ink)]"
            >
              {[currentYearStr, String(Number(currentYearStr) - 1), String(Number(currentYearStr) - 2), String(Number(currentYearStr) - 3)].map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
            {onAutoFillTopFour && (
              <button
                type="button"
                onClick={() => {
                  const rated = [...watchlistItems]
                    .sort((a, b) => (b.personalRating ?? 0) - (a.personalRating ?? 0) || b.vote_average - a.vote_average);
                  const src = rated.length >= 4 ? rated : [...rated, ...catalogPool];
                  const seen = new Set<string>();
                  const picks: MovieSummary[] = [];
                  for (const m of src) {
                    const k = `${m.media_type === 'tv' ? 'tv' : 'movie'}:${m.id}`;
                    if (seen.has(k)) continue;
                    seen.add(k);
                    picks.push(m);
                    if (picks.length === 4) break;
                  }
                  onAutoFillTopFour(trophyYear, picks);
                }}
                className="h-9 cursor-pointer rounded-lg border border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] px-3 text-xs font-semibold text-[var(--cinema-accent)]"
              >
                Auto-fill Top 4
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[0, 1, 2, 3].map((slotIdx) => {
            const slot = topFourByYear[trophyYear]?.[slotIdx];
            return (
              <div key={slotIdx} className="flex flex-col">
                <div className="relative aspect-[2/3] overflow-hidden rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)]">
                  {slot ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onOpenDetails(slot.id, slot.media_type)}
                        className="block h-full w-full cursor-pointer"
                      >
                        <SafeImage
                          src={tmdbImageUrl(slot.poster_path, 'w342')}
                          alt={slot.title}
                          label={slot.title}
                          className="h-full w-full object-cover"
                        />
                      </button>
                      <span className="font-data absolute left-2 top-2 rounded bg-black/80 px-2 py-0.5 text-[10px] font-bold text-[var(--cinema-accent)]">
                        #{slotIdx + 1}
                      </span>
                      {onSetTopFourItem && (
                        <button
                          type="button"
                          onClick={() => setPickingSlot(slotIdx)}
                          className="absolute bottom-2 right-2 cursor-pointer rounded-md bg-black/80 px-2 py-1 text-[10px] font-semibold text-white hover:text-[var(--cinema-accent)]"
                        >
                          Change
                        </button>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPickingSlot(slotIdx)}
                      className="flex h-full w-full cursor-pointer flex-col items-center justify-center gap-2 border-dashed text-[var(--cinema-faint)] hover:text-[var(--cinema-accent)]"
                    >
                      <Trophy className="h-6 w-6" />
                      <span className="font-data text-xs font-semibold">Pick #{slotIdx + 1}</span>
                    </button>
                  )}
                </div>
                {slot && (
                  <p className="mt-2 truncate text-xs font-semibold text-[var(--cinema-ink)]">{slot.title}</p>
                )}
              </div>
            );
          })}
        </div>

        {pickingSlot !== null && onSetTopFourItem && (
          <div
            className="fixed inset-0 z-[75] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            onClick={() => setPickingSlot(null)}
          >
            <div
              className="w-full max-w-md rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-[var(--cinema-ink)]">
                  Pick #{pickingSlot + 1} for {trophyYear}
                </h3>
                {topFourByYear[trophyYear]?.[pickingSlot] && (
                  <button
                    type="button"
                    onClick={() => {
                      onSetTopFourItem(trophyYear, pickingSlot, null);
                      setPickingSlot(null);
                    }}
                    className="cursor-pointer text-xs text-red-400 hover:underline"
                  >
                    Clear slot
                  </button>
                )}
              </div>
              <input
                type="text"
                value={slotSearch}
                onChange={(e) => setSlotSearch(e.target.value)}
                placeholder="Search saved titles or catalog..."
                className="mt-3 h-10 w-full rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-sm text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
              />
              <ul className="mt-3 max-h-64 space-y-1.5 overflow-y-auto pr-1">
                {(() => {
                  const map = new Map<string, MovieSummary>();
                  for (const m of [...watchlistItems, ...catalogPool]) {
                    const t: MediaType = m.media_type === 'tv' ? 'tv' : 'movie';
                    map.set(`${t}:${m.id}`, { ...m, media_type: t });
                  }
                  const q = slotSearch.trim().toLowerCase();
                  return [...map.values()]
                    .filter((m) => !q || m.title.toLowerCase().includes(q))
                    .slice(0, 20)
                    .map((m) => (
                      <li key={`${m.media_type}:${m.id}`}>
                        <button
                          type="button"
                          onClick={() => {
                            onSetTopFourItem(trophyYear, pickingSlot, m);
                            setPickingSlot(null);
                            setSlotSearch('');
                          }}
                          className="flex w-full cursor-pointer items-center gap-3 rounded-lg p-2 text-left hover:bg-[var(--cinema-bg)]"
                        >
                          <div className="h-11 w-8 shrink-0 overflow-hidden rounded bg-[var(--cinema-surface-subtle)]">
                            <SafeImage
                              src={tmdbImageUrl(m.poster_path, 'w185')}
                              alt={m.title}
                              label=""
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[var(--cinema-ink)]">{m.title}</p>
                            <p className="font-data text-[10px] text-[var(--cinema-faint)]">
                              {formatYear(m.release_date) || '—'} · ★ {m.vote_average.toFixed(1)}
                            </p>
                          </div>
                        </button>
                      </li>
                    ));
                })()}
              </ul>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
