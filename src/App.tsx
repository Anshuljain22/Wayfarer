import { useEffect, useRef, useState } from "react";
import GlobeView from "./components/GlobeView";
import Timeline from "./components/Timeline";
import PillBar from "./components/PillBar";
import RightPanel from "./components/StoryPanel";
import WishlistPanel from "./components/WishlistPanel";
import PosterDialog from "./components/PosterDialog";
import Journey from "./components/Journey";
import CoreMemoriesStrip from "./components/CoreMemoriesStrip";
import Footer from "./components/Footer";
import MemoryOfTheDay from "./components/MemoryOfTheDay";
import AuthDialog from "./components/AuthDialog";
import { Brand, StatsOverlay, PlaybackCaption, Hints, Lightbox } from "./components/Overlays";
import { useStore, stopPlay } from "./store";
import { subscribeToTripsRealtime } from "./lib/supabase";
import { ChevronDown, ArrowUp } from "lucide-react";

function Stars() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const draw = () => {
      c.width = window.innerWidth;
      c.height = window.innerHeight;
      const ctx = c.getContext("2d")!;
      let seed = 42;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      const n = Math.floor((c.width * c.height) / 5000);
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = `rgba(${200 + rnd() * 55},${210 + rnd() * 45},255,${0.12 + rnd() * 0.65})`;
        ctx.beginPath();
        ctx.arc(rnd() * c.width, rnd() * c.height, rnd() * 1.2 + 0.2, 0, 7);
        ctx.fill();
      }
    };
    draw();
    window.addEventListener("resize", draw);
    return () => window.removeEventListener("resize", draw);
  }, []);
  return <canvas ref={ref} className="fixed inset-0 z-0 pointer-events-none" />;
}

function Hero() {
  const memories = useStore((s) => s.memories);
  const cloudLoaded = useStore((s) => s.cloudLoaded);
  const scrollDown = () => {
    const el = document.getElementById("journey-feed");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const hasMemories = memories.length > 0;

  return (
    <section className="relative min-h-[92vh] sm:min-h-screen flex flex-col justify-end items-center pb-28 sm:pb-32 px-4 pointer-events-none">
      <div className="text-center max-w-xl mx-auto pointer-events-auto">
        {!hasMemories && (
          <>
            <h1 className="font-display italic text-4xl sm:text-6xl text-white tracking-tight drop-shadow-2xl">
              Your Travel Journal
            </h1>
            <p className="mt-3 text-sm sm:text-base text-white/70 max-w-md mx-auto leading-relaxed drop-shadow-md">
              {!cloudLoaded
                ? "Connecting to your cloud journal..."
                : "Spin the globe with your mouse, tap anywhere on Earth, or click below to mark your first city."}
            </p>
          </>
        )}

        <div className="mt-6 flex items-center justify-center gap-3">
          {hasMemories ? (
            <button
              type="button"
              onClick={scrollDown}
              className="flex items-center gap-2 px-5 py-2.5 rounded-full glass hover:bg-white/15 text-xs sm:text-sm text-white font-medium transition-all shadow-lg active:scale-95"
            >
              Explore the chapters <ChevronDown size={15} className="animate-bounce" />
            </button>
          ) : !cloudLoaded ? (
            <div className="flex items-center gap-2.5 px-6 py-3 rounded-full glass text-xs sm:text-sm text-white/75 shadow-lg">
              <span className="w-3.5 h-3.5 rounded-full border-2 border-white/30 border-t-[#ffb25b] animate-spin" />
              Loading your journeys...
            </div>
          ) : (
            <button
              type="button"
              onClick={() => useStore.getState().setPickMode(true)}
              className="flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-[#ffd08a] to-[#ffb25b] text-black font-semibold text-xs sm:text-sm transition-all shadow-[0_0_30px_rgba(255,178,91,0.5)] active:scale-95 hover:brightness-105"
            >
              Drop your first pin on Earth ✦
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

function ScrollToTopButton() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 360);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      aria-label="Scroll to top"
      className="fixed z-30 bottom-20 sm:bottom-6 right-4 sm:right-6 flex items-center gap-1.5 px-3.5 py-2.5 rounded-full glass hover:bg-white/15 text-xs font-medium text-white shadow-lg border border-white/15 transition-all active:scale-95"
    >
      <ArrowUp size={14} className="text-[#ffb25b]" />
      <span className="hidden sm:inline">Top</span>
    </button>
  );
}

export default function App() {
  useEffect(() => {
    // Seamless cloud hydration on initial load
    useStore.getState().initCloudSync();

    // Subscribe to live Postgres changes across all devices
    const unsub = subscribeToTripsRealtime(() => {
      useStore.getState().initCloudSync();
    });

    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);

      if (e.key === "Escape") {
        const s = useStore.getState();
        if (s.authModal) return s.setAuthModal(false);
        if (s.lightbox) return useStore.setState({ lightbox: null });
        if (s.poster) return useStore.setState({ poster: false });
        if (s.playing) return stopPlay();
        if (s.popover) return s.setPopover(null);
        if (s.pickMode) return s.setPickMode(false);
        if (s.draft || s.editingId) return s.closeForm();
        if (s.wishlistOpen) return s.setWishlistOpen(false);
        if (s.activePlaceKey) return s.setActivePlaceKey(null);
        if (s.selectedId) s.select(null);
        return;
      }

      if (!isInput && (e.key === "n" || e.key === "N")) {
        const s = useStore.getState();
        if (!s.draft && !s.editingId && !s.lightbox && !s.poster) {
          e.preventDefault();
          s.setPickMode(!s.pickMode);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      unsub();
    };
  }, []);

  return (
    <div className="relative min-h-screen text-white select-text">
      {/* Background Starfield */}
      <Stars />

      {/* Pinned 3D Earth Canvas */}
      <GlobeView />

      {/* Overlays & Nav */}
      <Brand />
      <StatsOverlay />
      <MemoryOfTheDay />
      <Timeline />

      {/* Foreground Scrollable Narrative Feed */}
      <main className="relative z-10 pointer-events-none">
        <Hero />
        <div className="lg:ml-[46vw] xl:ml-[48vw] pointer-events-auto">
          <Journey />
        </div>
        <div className="pointer-events-auto">
          <CoreMemoriesStrip />
          <Footer />
        </div>
      </main>

      {/* Floating HUD Elements */}
      <RightPanel />
      <WishlistPanel />
      <PlaybackCaption />
      <PillBar />
      <ScrollToTopButton />
      <Hints />
      <Lightbox />
      <PosterDialog />
      <AuthDialog />
    </div>
  );
}
