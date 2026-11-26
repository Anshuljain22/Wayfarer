# Wayfarer 🌍 — 3D Travel Journal Globe

> **A personal travel journal mapped across a 3D Earth.**  
> Add your trips, memories, routes, and polaroid collages. As you scroll, the globe glides and rotates to tell the story of your journeys.

[![Wayfarer Hero](docs/screenshots/01-hero-globe.png)](https://github.com/Anshuljain22/Wayfarer)

---

## 📸 Visual Showcase

### 1. Pinned 3D Earth & Narrative Journey Feed
As you scroll down from the Hero view, the 3D globe stays pinned on the screen while your chronological journey chapters scroll past on the right. Chapters feature formatted dates, travel notes, connecting route lines with calculated distances, and organic tilted polaroids.

![Journey Chapters & Polaroid Collages](docs/screenshots/02-journey-chapters.png)

### 2. Core Memories — Hall of Journeys
Starred trips receive special gold-ring glowing pins on the 3D Earth (`✦`) and are showcased in a dedicated closing strip with large cinematic cards.

![Core Memories Strip](docs/screenshots/03-core-memories.png)

### 3. Mobile Responsive Experience
Designed mobile-first. On phones, the layout seamlessly transitions into a stacked view: the 3D globe is anchored at the top with touch rotation and pinch-to-zoom, while chapters scroll smoothly beneath with swipeable full-screen photo lightboxes.

<p align="center">
  <img src="docs/screenshots/04-mobile-hero.png" width="45%" alt="Mobile Hero" />
  &nbsp; &nbsp;
  <img src="docs/screenshots/05-mobile-chapters.png" width="45%" alt="Mobile Chapters" />
</p>

---

## ✨ Core Features

- **🌐 Interactive 3D Earth:** High-resolution globe with day/night illumination computed from live solar ephemeris, atmospheric rim glow, and Great-Circle flight arcs connecting your stops.
- **🗺️ Scratch Map Mode:** Visited countries automatically light up in glowing colors as you drop pins.
- **📜 Bi-Directional Scroll Synchronization:**
  - Scrolling to a chapter automatically commands the 3D globe to fly to that stop, pulse its pin, and light up the timeline dot.
  - Clicking any pin on the globe or dot on the timeline smoothly scrolls directly to that chapter.
- **📸 Tilted Polaroid Collages:** Photos appear in organic, tilted instant-photo stacks with zoom preview and full-screen swipeable lightbox.
- **⭐ Core Memories:** Star your most unforgettable milestones to highlight them with glowing gold rings and feature them in the closing carousel.
- **✈️ Route Distance Calculators:** Displays real Haversine flight distances between consecutive destinations (e.g. *2,410 km from Tokyo*).
- **🔒 Offline-First & 100% Private:** Operates entirely client-side using `localStorage` and `IndexedDB`. No server required to use the journal.
- **🛡️ EXIF GPS Privacy Stripping:** Photos are compressed and stripped of private location metadata via client-side canvas before saving.
- **📊 Live Storage Meter:** Real-time indicator showing your browser's offline storage usage (MB used vs 1 GB cap).
- **🎨 Shareable Map Poster Generator:** Render a 1200×1600 printable orthographic map poster with your lifetime stats and routes, exportable as PNG.
- **☁️ Cloud Sync (Supabase):** Optional multi-device sync and authentication so your phone and laptop stay in sync even when your computer is off.

---

## 🛠️ Tech Stack

- **Framework:** React 19, TypeScript, Vite
- **Styling & Motion:** Tailwind CSS v4, Framer Motion
- **3D Geospatial:** `globe.gl`, `three`, `d3-geo`
- **Offline Storage:** Zustand (with persist middleware) + `IndexedDB`
- **Typography:** Self-hosted `@fontsource/fraunces` and `@fontsource/inter` (Zero third-party CDNs)
- **Cloud Backend (Optional):** Supabase (PostgreSQL, Storage, RLS Auth)
- **Deployment:** Vercel / Cloudflare Pages

---

## 🚀 Quick Start (Local Setup)

```bash
# 1. Clone the repository
git clone https://github.com/Anshuljain22/Wayfarer.git
cd Wayfarer

# 2. Install dependencies
npm install

# 3. Start development server
npm run dev
# or preview production build:
npm run build && npm run preview
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## ☁️ Deployment Guide (Vercel + Supabase)

Wayfarer can be deployed 100% free on **Vercel** with **Supabase** cloud storage:

### 1. Database Setup (Supabase)
1. Create a free project at [supabase.com](https://supabase.com).
2. Go to **SQL Editor** -> **New Query**.
3. Paste and run the pre-written migration file: `supabase/migrations/20261126000000_init_wayfarer.sql`.
4. Copy your **Project URL** and **Anon Key** from **Project Settings** -> **API**.

### 2. Deploy on Vercel
1. Import your GitHub repository into [Vercel](https://vercel.com).
2. Under **Environment Variables**, add:
   - `VITE_SUPABASE_URL`: `https://your-project.supabase.co`
   - `VITE_SUPABASE_ANON_KEY`: `your-anon-key-here`
3. Click **Deploy**.

---

## 💾 Backups & Export

You can export and import your entire journal anytime as a single `.json` file from the **Mode** menu or footer. Backups contain all metadata, routes, and Base64-encoded offline photos.

---

## 📄 License

MIT License. Designed and built with ❤️ for travelers and explorers.
