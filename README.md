# FM Cinema

A sleek, dual-theme (dark & light) cinema discovery web app with **5 custom accent color themes**, built with **React 19**, **TypeScript**, **Vite**, **Tailwind CSS v4**, and an **Express** API proxy for The Movie Database (TMDb). Browse movies and TV series with customizable shelves and Smart "What Next?" picks, crown favorites in the **Head-to-Head Bracket Cup** with PNG export, play **Higher or Lower** box office & rating showdowns, design **Review & Quote Card PNGs**, schedule nights in the **Weekly Watch Planner** with downloadable `.ics` events & **Double-Feature Roulette**, track **Franchise & Director completion rings**, export **Watchlist Poster Collage PNGs**, and back everything up with unified **v8 JSON/CSV exports**.

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white" alt="HTML5" />
  <img src="https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white" alt="CSS3" />
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" alt="JavaScript" />
</p>

---

## Languages & Tech Stack

<p align="center">
  <img src="https://skillicons.dev/icons?i=ts,react,vite,tailwind,nodejs,express,html,css,js" alt="Languages and frameworks used" />
</p>

| Icon | Technology | Role in FM Cinema |
| :---: | --- | --- |
| <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/typescript/typescript-original.svg" width="24" height="24" alt="TypeScript" /> | **TypeScript** | End-to-end static typing across React components, hooks, formatting helpers, and `server.ts`. |
| <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/react/react-original.svg" width="24" height="24" alt="React" /> | **React 19** | Component-driven UI for discovery rows, hero spotlight, search overlay, detail modal, and watchlist. |
| <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/vite/vite-original.svg" width="24" height="24" alt="Vite" /> | **Vite** | Fast development middleware and optimized production frontend bundler. |
| <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/tailwindcss/tailwindcss-original.svg" width="24" height="24" alt="Tailwind CSS" /> | **Tailwind CSS v4** | Utility-first styling with custom dark cinema surface tokens (`#0A0A0B`, `#121215`) and lime accents (`#A3E635`). |
| <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/nodejs/nodejs-original.svg" width="24" height="24" alt="Node.js" /> | **Node.js** | Server runtime powering the backend proxy and production static file hosting. |
| <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/express/express-original.svg" width="24" height="24" alt="Express" /> | **Express** | Server-side `/api/*` proxy routes that keep `TMDB_API_KEY` off the client, plus input validation and fallback catalog serving. |
| <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/html5/html5-original.svg" width="24" height="24" alt="HTML5" /> | **HTML5** | Semantic document entry point (`index.html`), OpenGraph metadata, and accessible dialog/list markup. |
| <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/css3/css3-original.svg" width="24" height="24" alt="CSS3" /> | **CSS3** | Custom typography (`Outfit`, `Plus Jakarta Sans`, `JetBrains Mono`), dark/light CSS tokens, reduced-motion animations, and scrollbar styling. |
| <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/javascript/javascript-original.svg" width="24" height="24" alt="JavaScript" /> | **JavaScript** | Runtime browser APIs (`localStorage`, Canvas PNG export, Clipboard, and History deep-linking). |

---

## App Screenshots & Explanations

> *Note: Screenshots below are visual previews illustrating each view of the FM Cinema interface.*

### 1. Discover Home & Featured Film Spotlight

![Discover home and featured film spotlight](docs/screenshots/discover-hero.jpg)

The landing view opens with a full-bleed **Featured Film** backdrop blended into the dark cinema canvas using directional gradient scrims for crisp readability.
- **3-zone top navigation bar** with quick switching between `Discover`, `Trending`, `Popular`, and `Watchlist` (with live saved count), plus a prominent `Search` action.
- **Clean unboxed metadata** displaying release year, genres, runtime, and audience score with subtle typographic separators.
- **Direct actions** to play the official trailer, inspect full details, or toggle the movie in your watchlist.
- **Horizontally scrollable discovery rows** below the fold for **Trending This Week**, **Popular Now**, and **Critically Acclaimed**, each with left/right arrow controls and quick-save bookmark icons on poster hover.

---

### 2. Instant Search Overlay (`⌘K` / `/`)

![Instant movie search overlay](docs/screenshots/search-overlay.jpg)

Clicking **Search** (or pressing `⌘K`, `Ctrl+K`, or `/`) opens a centered command-style search modal over a blurred backdrop.
- **Debounced live queries** routed safely through `/api/movies/search?q=...` on the Express server.
- **Full keyboard navigation** with `ArrowUp`, `ArrowDown`, `Enter` to open the highlighted film, and `Esc` to dismiss.
- **Rich suggestion rows** displaying poster thumbnails, title, release year, rating, and a concise synopsis preview.
- **Default trending suggestions** appear before typing, alongside clear empty and error states.

---

### 3. Movie Detail Modal & Trailer Player

![Movie detail modal with box office figures and top cast](docs/screenshots/movie-detail.jpg)

Selecting any film opens a focused detail modal with rich metadata and media playback.
- **Embedded YouTube trailer player** using privacy-enhanced `youtube-nocookie.com` embeds—toggle seamlessly between the widescreen backdrop and the official trailer.
- **Key figures strip** formatted with tabular numerals for **Release Date**, **Runtime**, **Box Office**, and **Rating**.
- **Production details** listing director, production companies, and countries, plus a validated external **Official Site** link when available.
- **Top Cast carousel** displaying vertical actor portraits (with styled initials fallback containers if a portrait is missing), character names, and smooth horizontal scrolling.

---

### 4. Personal Watchlist (Browser Storage)

![Personal watchlist poster grid](docs/screenshots/watchlist.jpg)

The **Watchlist** tab stores movies locally in `localStorage` so your saved list persists across page refreshes with zero account setup required.
- **Responsive poster grid** showing every saved film with its release year and rating.
- **One-click management** to remove individual titles directly from any card or clear the entire list at once.
- **Guided empty state** with a direct button back to **Discover** when no movies are saved yet.

---

## Key Features

- **Movies & TV Discovery** — Explore trending, now playing, popular, upcoming, and top-rated movies and TV series with **Load More** pagination, **Smart "What Next?" Picks** scored from your ratings and genres, **Customizable Shelves** (pin, hide, reorder), **Decade pills**, **Max Runtime slider**, **Mood & Vibe presets**, **poster quick-action buttons**, and a swipeable **Hero Carousel** with pause/resume and optional muted **trailer preview auto-play**.
- **Franchise & Director Completion Tracker** — Visual SVG completion progress rings for franchises, collections, directors, and actors synced with your watched items and manual filmography checklists inside every `PersonModal`.
- **Interactive Watch Time & Marathon Calculator** — Estimate total remaining runtime, movie vs TV breakdown, nights needed, and projected finish date for your Watchlist or any franchise at your chosen daily viewing pace.
- **Curated Film Marathons & Watch Challenges** — Track themed movie and TV marathons, build custom playlists, copy **shareable challenge links**, launch a **Trailer Marathon** queue, or send unwatched picks straight to the Decision Wheel.
- **Custom Themes & Display Personalization** — Choose from **Dark / Light mode** (`T`), **5 accent color themes** (*Lime, Amber, Cyan, Rose, Violet*), and **Comfortable / Compact** card density from the Appearance menu.
- **Head-to-Head Cinema Bracket Cup (`B`)** — Run 8- or 16-title single-elimination tournaments from the catalog, your Watchlist, Movies, or TV Shows with undo support, champion podium, saved history, and **exportable Champion PNG** cards.
- **Higher or Lower Showdown** — Inside the Quiz tab, switch to a streak-based **Box Office** or **Ratings** showdown with `↑`/`↓` keyboard controls and persistent best streaks.
- **Shareable Review & Quote Card PNG Studio** — Open any title's detail modal and click **Share Card** to design 1:1 Square or 9:16 Story PNG cards in *Accent Glow*, *Dark Slate*, or *Editorial Light* themes with optional ratings and spoiler badges.
- **Weekly Watch Planner (`P`) & Double-Feature Roulette** — Schedule movies across a 7-day Mon–Sun calendar with daily runtime totals, download single-event or full-week RFC 5545 **`.ics`** calendar files, and spin up mood-matched double features with one-click scheduling and trailer playback.
- **Quick-Save Search, Inline Trailers & Onboarding Tour** — Bookmark titles directly inside the `⌘K` search overlay without closing it, launch trailers inline from Watchlist cards, explore a 3-step quick-start onboarding tour, and enjoy auto-save confirmation toasts.
- **Watchlist Bulk Actions, Collage PNG & v8 Backups** — Multi-select bulk actions, live unwatched runtime badge, **Export Watchlist Poster Collage PNG**, **Letterboxd / IMDb / FM Cinema CSV import**, richer empty states, Backup Status reminders, refreshed mobile **More** drawer, and unified **v8 JSON / CSV backups** preserving watchlist, lists, episodes, diary logs, tier lists, challenges, quiz streaks, tracker checklists, bracket history, weekly watch plans, and display preferences.

---

## Keyboard Shortcuts

| Keys | Action |
| --- | --- |
| `⌘ / Ctrl + K` or `/` | Open unified search overlay |
| `1` – `0`, `C`, `B`, `P` | Switch tabs: Discover (`1`), TV (`2`), Diary (`3`), Tiers (`4`), Quiz & Higher/Lower (`5`), Compare (`6`), Wheel (`7`), Saved (`8`), Taste Profile (`9`), Marathons (`0`), Franchises & Directors (`C`), Bracket Cup (`B`), Watch Planner (`P`) |
| `T` | Toggle dark / light cinema theme |
| `?` | Open Keyboard Shortcuts guide |
| `1` – `4` / `Enter` | Answer & advance inside the Cinema Trivia Quiz |
| `↑` / `↓` | Guess Higher or Lower during Box Office / Ratings showdown |
| `←` / `→` | Step through Trailer Marathon queue or backdrop stills lightbox |
| `Esc` | Close active modal, overlay, or lightbox |

---

## Project Structure

```text
.
├── docs/
│   └── screenshots/          # README UI showcase previews
├── server/
│   └── catalog.json          # Starter movie & TV catalog (used when TMDB_API_KEY is unset)
├── src/
│   ├── components/
│   │   ├── ChallengesView.tsx
│   │   ├── CompareView.tsx
│   │   ├── ContinueWatchingShelf.tsx
│   │   ├── DiaryView.tsx
│   │   ├── DiscoverFiltersBar.tsx
│   │   ├── Footer.tsx
│   │   ├── HeroCarousel.tsx
│   │   ├── KeyboardShortcutsModal.tsx
│   │   ├── MobileBottomNav.tsx
│   │   ├── MoodPresetsBar.tsx
│   │   ├── MovieDetailModal.tsx
│   │   ├── MovieNightWheelView.tsx
│   │   ├── MovieRow.tsx
│   │   ├── Navbar.tsx
│   │   ├── PersonModal.tsx
│   │   ├── ProfileView.tsx
│   │   ├── QuizView.tsx
│   │   ├── SafeImage.tsx
│   │   ├── SearchOverlay.tsx
│   │   ├── SeasonEpisodeGuide.tsx
│   │   ├── SurprisePickerModal.tsx
│   │   ├── TierListView.tsx
│   │   ├── TrailerMarathonModal.tsx
│   │   └── WatchlistView.tsx
│   ├── hooks/
│   │   ├── useChallenges.ts
│   │   ├── useEpisodeTracker.ts
│   │   ├── useQuizStats.ts
│   │   ├── useRecentlyViewed.ts
│   │   ├── useRecentSearches.ts
│   │   ├── useTheme.ts
│   │   ├── useTierLists.ts
│   │   ├── useViewingDiary.ts
│   │   └── useWatchlist.ts
│   ├── lib/
│   │   ├── challenges.ts     # Curated movie & TV marathon playlists
│   │   ├── csvImport.ts      # Letterboxd/IMDb/FM Cinema CSV watchlist importer
│   │   ├── format.ts         # Image URL, runtime, share links, and validation helpers
│   │   └── moods.ts          # Curated Mood & Vibe discovery presets
│   ├── types/
│   │   └── movie.ts          # Shared TypeScript interfaces
│   ├── App.tsx
│   ├── index.css             # Tailwind CSS v4 & dual-theme --cinema-* tokens
│   ├── main.tsx
│   └── vite-env.d.ts
├── server.ts                 # Express API proxy + Vite middleware / static server
├── index.html                # HTML entry point & fonts
├── vite.config.ts
├── tsconfig.json
├── .env.example
└── package.json
```

---

## Server API Routes

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/search?q=<query>` | Unified search across movies, TV shows, and people |
| `GET` | `/api/discover` | Filter and sort movies or TV by `mediaType`, `genre`, `year`, `minRating`, `sort`, and `page` |
| `GET` | `/api/movies/genres` | Movie genre list for filtering |
| `GET` | `/api/movies/trending` | Weekly trending movies |
| `GET` | `/api/movies/popular?page=<n>` | Paginated popular movies |
| `GET` | `/api/movies/top-rated` | Top-rated movies |
| `GET` | `/api/movies/now-playing` | Movies currently playing in theaters |
| `GET` | `/api/movies/upcoming` | Upcoming theatrical releases |
| `GET` | `/api/movies/:id?region=<code>` | Full movie details, cast, watch providers, videos, gallery, reviews, and recommendations |
| `GET` | `/api/tv/genres` | TV genre list for filtering |
| `GET` | `/api/tv/trending` | Weekly trending TV series |
| `GET` | `/api/tv/popular?page=<n>` | Paginated popular TV series |
| `GET` | `/api/tv/top-rated` | Top-rated TV series |
| `GET` | `/api/tv/:id?region=<code>` | Full TV details, seasons, cast, watch providers, videos, gallery, and recommendations |
| `GET` | `/api/tv/:id/season/:seasonNumber` | Episode guide for a specific TV season |
| `GET` | `/api/collections/:id` | Collection overview and ordered series lineup |
| `GET` | `/api/people/:id` | Actor/director biography and combined filmography |
| `GET` | `/api/quiz/pool` | Normalized movie & TV catalog pool powering the Cinema Trivia Quiz |
| `GET` | `/api/tracker/catalog` | Normalized catalog metadata powering Franchises, Directors, Watch Time calculator, and Smart Picks |

---

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure your TMDb API key (optional)

Copy `.env.example` to `.env` and add your API key from [The Movie Database](https://www.themoviedb.org/settings/api):

```env
TMDB_API_KEY=your_tmdb_api_key_here
```

If `TMDB_API_KEY` is omitted, FM Cinema automatically serves the bundled starter catalog so all discovery rows, search, trailers, details, and watchlist features remain interactive.

### 3. Run the app

```bash
# Development (Express API proxy + Vite dev middleware on port 3000)
npm run dev

# Type-check
npm run lint

# Build frontend for production
npm run build

# Run production server
NODE_ENV=production npm start
```

Open `http://localhost:3000` in your browser.

---

## Attribution & License

- Movie metadata, posters, backdrops, cast, and trailer references come from [The Movie Database (TMDb)](https://www.themoviedb.org/).
- Released under the [MIT License](LICENSE).
