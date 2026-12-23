# FM Cinema

A sleek, dark cinema movie discovery web app built with modern **React 19**, **TypeScript**, **Vite**, **Tailwind CSS**, and an **Express** API proxy for The Movie Database (TMDb). Browse trending and popular films, search instantaneously with keyboard navigation, watch embedded trailers, explore cast and box office details, and curate a personal watchlist saved in your browser.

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
| <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/express/express-original.svg" width="24" height="24" alt="Express" /> | **Express** | Server-side `/api/movies/*` proxy routes that keep `TMDB_API_KEY` off the client, plus input validation and fallback catalog serving. |
| <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/html5/html5-original.svg" width="24" height="24" alt="HTML5" /> | **HTML5** | Semantic document entry point (`index.html`), OpenGraph metadata, and accessible dialog/list markup. |
| <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/css3/css3-original.svg" width="24" height="24" alt="CSS3" /> | **CSS3** | Custom typography (`Outfit`, `Plus Jakarta Sans`, `JetBrains Mono`), reduced-motion animations, and scrollbar styling. |
| <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/javascript/javascript-original.svg" width="24" height="24" alt="JavaScript" /> | **JavaScript** | Original imported React 15 + Typeahead source preserved under `MovieDB_react_APP/`. |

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

- **Server-side TMDb proxy** — keeps API credentials strictly on the server via `process.env.TMDB_API_KEY`.
- **Starter catalog fallback** — works immediately out of the box using `server/catalog.json` until a live `TMDB_API_KEY` is configured.
- **Input validation & security headers** — validates movie IDs, search query length, YouTube trailer keys, and external URLs, while sending `X-Content-Type-Options` and `Referrer-Policy` headers.
- **Resilient imagery** — `SafeImage` handles missing or failed posters/portraits with styled fallbacks and `no-referrer` policy.
- **Accessible interactions** — keyboard shortcuts, visible lime focus rings, `prefers-reduced-motion` support, and high-contrast dark mode typography.

---

## Project Structure

```text
.
├── docs/
│   └── screenshots/          # README UI showcase previews
├── server/
│   └── catalog.json          # Starter catalog used when TMDB_API_KEY is unset
├── src/
│   ├── components/
│   │   ├── Footer.tsx
│   │   ├── HeroSpotlight.tsx
│   │   ├── MovieDetailModal.tsx
│   │   ├── MovieRow.tsx
│   │   ├── Navbar.tsx
│   │   ├── SafeImage.tsx
│   │   ├── SearchOverlay.tsx
│   │   └── WatchlistView.tsx
│   ├── hooks/
│   │   └── useWatchlist.ts   # localStorage watchlist persistence
│   ├── lib/
│   │   └── format.ts         # Image URL, runtime, currency, date & URL helpers
│   ├── types/
│   │   └── movie.ts          # Shared TypeScript interfaces
│   ├── App.tsx
│   ├── index.css             # Tailwind CSS v4 & dark cinema tokens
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
| `GET` | `/api/movies/genres` | Movie genre list for filtering |
| `GET` | `/api/movies/trending` | Weekly trending movies |
| `GET` | `/api/movies/popular` | Currently popular releases |
| `GET` | `/api/movies/top-rated` | Top-rated movies |
| `GET` | `/api/movies/now-playing` | Movies currently playing in theaters |
| `GET` | `/api/movies/upcoming` | Upcoming theatrical releases |
| `GET` | `/api/movies/discover` | Filter and sort by `genre`, `year`, `minRating`, and `sort` |
| `GET` | `/api/movies/search?q=<query>` | Movie search (up to 12 results, query max 100 chars) |
| `GET` | `/api/movies/:id` | Full details with cast, director, budget/revenue, watch providers, reviews, recommendations, and trailer |
| `GET` | `/api/collections/:id` | Collection overview and ordered series lineup |
| `GET` | `/api/people/:id` | Actor/director biography and filmography |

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
