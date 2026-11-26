# Wayfarer 🌍 — A 3D Travel Journal Globe

Wayfarer is an offline-first 3D travel journal. You add your journeys, photos, and routes across a responsive 3D Earth. As you explore, the globe becomes an interactive story of your memories.

## Features

- **Interactive 3D Earth:** High-resolution globe with day/night illumination powered by solar ephemeris, atmospheric rim glow, and Great-Circle flight arcs.
- **Scratch Map Mode:** Visited countries automatically illuminate in color as you drop pins.
- **Offline-First:** All memories and compressed photos are stored directly in your browser (`localStorage` + `IndexedDB`). It works completely offline with zero server dependencies.
- **Journey Timeline & Scrubbing:** Vertical scrubbable timeline grouped by year; dynamic camera fly-to on every stop.
- **Core Memories:** Special visual highlighting with golden rings and dedicated showcase treatment for life's biggest milestones.
- **Cinematic "Play My Year":** Automated tour visiting every stop of your journey with synchronized music/caption pacing.
- **High-Resolution Poster Generator:** One-click generation of a 1200×1600 printable orthographic map poster with your stats and route arcs.
- **Full Privacy & Security:** Client-side canvas resizing automatically strips EXIF GPS location metadata before photos ever touch storage.

## Tech Stack

- **Framework:** React 19, TypeScript, Vite
- **Styling:** Tailwind CSS v4, Framer Motion
- **3D & Geospatial:** `globe.gl`, `three`, `d3-geo`
- **Storage:** Zustand with persistence middleware + IndexedDB

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Run local development server
npm run dev

# 3. Build for production
npm run build
```

## Data Schema & Backups

You can export and import your entire journal anytime as a single JSON file from the **Mode** menu. Backups contain all metadata and Base64-encoded offline photos.
