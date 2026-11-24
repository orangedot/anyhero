# ANYHERO (Kalimba Hero)

> **Tuner, Studio & Rhythm Trainer for Kalimbas & Custom Scales** — precision browser tuning for Hokema, 5–17 key kalimbas, and custom scales, paired with a 3D interactive rhythm trainer and browser audio studio.

Live: [https://anyhero.org/](https://anyhero.org/) · Workers: [https://kalimba-hero.steffen-klaue.workers.dev](https://kalimba-hero.steffen-klaue.workers.dev)

---

## Features

- **Resonance Bench (Real-Time Tuner & Studio):**
  - Live acoustic microphone pitch detection with cent ruler (`-50` to `+50` cents), animated tine ripples, and adjustable **Noise Sensitivity** (`-75 dB` to `-30 dB`, persisted in `localStorage`).
  - Interactive tine plucking, tone-roll recording, looping playback, and custom scale / tine layout editing (including tier-flipping for upper/lower tine rows).
- **3D Rhythm Trainer:**
  - Three.js / React Three Fiber note highway with per-lane hit ripples, particle bursts, combo tracking, and tempo presets (`0.35× Learn` through `1.3× Pro`).
  - **Play** and **Watch Demo** modes with automatic countdown transitions.
- **Instrument & Scale Support:**
  - Built-in presets for **Hokema B-Series** (e.g., B9 A Minor), **Sansula**, 5–17 key kalimbas, and custom user-built scales.
  - Automatic instrument-fit scoring (`Native`, `Good fit`, `Adapted`) and key transposition matching against your active tines.
- **Repertoire Folio & MIDI Library:**
  - Curated Public Domain `.mid` repertoire with instant polyphony-based difficulty (`Easy`, `Medium`, `Hard`), debounced search, **Fits My Kalimba** filtering, inline audio previews, local `.mid` upload, Archive.org search, and Cloudflare KV-backed community sharing.
- **Social Share & Technical SEO:**
  - Automated build-time `1200×630` Open Graph image (`public/og-image.png`) via `satori` + `@resvg/resvg-js`, `WebApplication` JSON-LD schema, `robots.txt`, `sitemap.xml`, and `site.webmanifest`.

---

## Tech Stack

- **Frontend:** React 18, Vite 6, Zustand
- **3D & Visuals:** Three.js, `@react-three/fiber`, `@react-three/drei`
- **Audio & MIDI:** Tone.js, `@tonejs/midi`, `ml5`, Web Audio API
- **Build & OG Assets:** `satori`, `@resvg/resvg-js` (with bundled Inter fonts under SIL OFL 1.1 in `scripts/fonts/`)
- **Hosting & Backend:** Cloudflare Workers (`src/worker.js`), Static Assets (`./dist`), Cloudflare KV (`KALIMBA_KV`)

---

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### Production Build & Deploy

```bash
npm run build
npm run deploy
```

`npm run build` automatically runs `prebuild` (`node scripts/generate-og.mjs`) to regenerate `public/og-image.png` before bundling `dist/`.

### Linting & Screenshots

```bash
npm run lint
npm run screenshots
```

---

## Project Structure

```text
├── index.html                  # Suite metadata, OG/Twitter tags, WebApplication JSON-LD
├── package.json                # Scripts and dependencies
├── wrangler.toml               # Cloudflare Worker & KV configuration
├── public/
│   ├── og-image.png            # Build-time generated 1200×630 Open Graph card
│   ├── apple-touch-icon.png    # 180×180 touch icon
│   ├── favicon.svg             # SVG favicon
│   ├── site.webmanifest        # Web app manifest
│   ├── robots.txt              # Crawler rules + sitemap pointer
│   ├── sitemap.xml             # Canonical sitemap
│   ├── songs/                  # Curated built-in .mid repertoire
│   └── kalimba_pd_clean/       # Filtered Public Domain .mid collection
├── scripts/
│   ├── generate-og.mjs         # Satori + Resvg OG image generator
│   ├── fonts/                  # Local Inter .woff fonts + OFL.txt
│   ├── import_midi_folder.py   # Imports & polyphony-analyzes MIDI folders
│   ├── extract_pd_midis.py     # Filters Public Domain MIDIs & checks headers
│   ├── analyze_midi_playability.mjs
│   ├── clean_midi_dataset.mjs
│   ├── build_arrangement_queue.py
│   ├── split_midi_dataset.py
│   ├── build_release_manifests.mjs
│   └── capture-screenshots.mjs
└── src/
    ├── worker.js               # Cloudflare Worker entrypoint & KV API
    ├── components/
    │   ├── canvas/             # 3D Scene, Lane, FallingNote
    │   └── dom/                # Menu, Tuner, HUD, SongLibrary, PlayerBoard, Modals
    ├── hooks/                  # Game loop & audio hooks
    ├── store/                  # Zustand stores (game, tuner, player)
    ├── styles/                 # Modular CSS
    └── utils/                  # MIDI loader, audio engine, catalog & scales
```

---

## MIDI Dataset Scripts

| Script | Command | Purpose |
| :--- | :--- | :--- |
| Import MIDI folder | `npm run import:midi` | Scans `public/kalimba_pd_clean`, analyzes polyphony (`Easy` / `Medium` / `Hard`) & note sets, and updates `src/utils/importedCatalog.js` |
| Analyze playability | `npm run analyze:midi` | Evaluates MIDI playability metrics into `reports/` |
| Clean dataset | `npm run clean:midi` | Cleans and deduplicates MIDI files |
| Queue arrangements | `npm run queue:midi` | Builds arrangement queue |
| Split dataset | `npm run split:midi` | Splits dataset between playable public assets and queue |
| Release manifests | `npm run manifest:midi` | Generates release manifests |

---

## License

- Bundled Inter fonts in `scripts/fonts/` are licensed under the **SIL Open Font License 1.1** (`scripts/fonts/OFL.txt`).
