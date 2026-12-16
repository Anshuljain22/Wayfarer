import { useEffect, useMemo, useRef } from "react";
import { Compass, Plus } from "lucide-react";
import { useStore } from "../store";
import { sortMemories } from "../derive";
import JourneyChapter from "./JourneyChapter";

export default function Journey() {
  const memories = useStore((s) => s.memories);
  const cloudLoaded = useStore((s) => s.cloudLoaded);
  const selectedId = useStore((s) => s.selectedId);
  const editingId = useStore((s) => s.editingId);
  const draftOpen = useStore((s) => !!s.draft?.open);
  const wishlistOpen = useStore((s) => s.wishlistOpen);
  const panelOpen = !!selectedId || !!editingId || draftOpen || wishlistOpen;
  const sorted = useMemo(() => sortMemories(memories), [memories]);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const isAutoScrolling = useRef(false);

  // Group chapters by Year for faint year dividers
  const groups = useMemo(() => {
    const g: { year: string; items: (typeof sorted)[number][] }[] = [];
    sorted.forEach((m) => {
      const y = m.date.slice(0, 4);
      let last = g[g.length - 1];
      if (!last || last.year !== y) g.push((last = { year: y, items: [] }));
      last.items.push(m);
    });
    return g;
  }, [sorted]);

  // Section 4: A chapter reaching mid-screen makes the globe fly there, the pin pulse, and the timeline dot light up.
  useEffect(() => {
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    observerRef.current?.disconnect();
    const observer = new IntersectionObserver(
      (entries) => {
        if (isAutoScrolling.current) return;
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const chapterId = entry.target.getAttribute("data-chapter-id");
            if (!chapterId) return;
            const targetMemory = sorted.find((m) => m.id === chapterId);
            if (targetMemory) {
              useStore.getState().setScrollActiveId(targetMemory.id);
              // Fly globe to focus the chapter on scroll without covering the feed
              useStore
                .getState()
                .flyTo(
                  targetMemory.lat,
                  targetMemory.lng,
                  1.2,
                  prefersReducedMotion ? 400 : 1400
                );
            }
          }
        });
      },
      {
        root: null,
        rootMargin: "-35% 0px -40% 0px", // Trigger when chapter is centered in viewport
        threshold: 0.1,
      }
    );
    observerRef.current = observer;

    sorted.forEach((m) => {
      const el = document.getElementById(`chapter-${m.id}`);
      if (el) observer.observe(el);
    });

    const onScrollTopReset = () => {
      if (window.scrollY < 180 && useStore.getState().scrollActiveId) {
        useStore.getState().setScrollActiveId(null);
      }
    };
    window.addEventListener("scroll", onScrollTopReset, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScrollTopReset);
    };
  }, [sorted]);

  // Scroll to chapter when selected from timeline dot or globe click
  useEffect(() => {
    if (!selectedId) return;
    const el = document.getElementById(`chapter-${selectedId}`);
    if (el) {
      isAutoScrolling.current = true;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      const timer = setTimeout(() => {
        isAutoScrolling.current = false;
      }, 900);
      return () => clearTimeout(timer);
    }
  }, [selectedId]);

  if (!sorted.length) {
    if (!cloudLoaded) {
      return (
        <section id="journey-feed" className="relative z-10 max-w-2xl mx-auto px-4 sm:px-8 py-14">
          <div className="glass-panel p-8 sm:p-10 rounded-3xl border border-white/15 text-center max-w-md mx-auto shadow-2xl backdrop-blur-xl">
            <div className="w-12 h-12 rounded-2xl bg-[#ffb25b]/15 text-[#ffb25b] grid place-items-center mx-auto mb-4 border border-[#ffb25b]/30">
              <Compass size={24} className="animate-spin" style={{ animationDuration: "3s" }} />
            </div>
            <h3 className="font-display italic text-2xl text-white">Loading your journey...</h3>
            <p className="mt-2 text-xs text-white/60">Fetching memories and photos from the cloud.</p>
          </div>
        </section>
      );
    }

    return (
      <section id="journey-feed" className="relative z-10 max-w-2xl mx-auto px-4 sm:px-8 py-14">
        <div className="glass-panel p-8 sm:p-10 rounded-3xl border border-white/15 text-center max-w-md mx-auto shadow-2xl backdrop-blur-xl">
          <div className="w-14 h-14 rounded-2xl bg-[#ffb25b]/15 text-[#ffb25b] grid place-items-center mx-auto mb-4 border border-[#ffb25b]/30 shadow-[0_0_20px_rgba(255,178,91,0.25)]">
            <Compass size={28} />
          </div>
          <h3 className="font-display italic text-2xl sm:text-3xl text-white">Your voyage begins here</h3>
          <p className="mt-2 text-xs sm:text-sm text-white/60 leading-relaxed max-w-xs mx-auto">
            Spin the globe freely with your mouse, tap anywhere on Earth, or click below to mark your first city.
          </p>
          <button
            type="button"
            onClick={() => useStore.getState().setPickMode(true)}
            className="mt-6 inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-gradient-to-r from-[#ffd08a] to-[#ffb25b] text-black font-semibold text-xs transition-all shadow-lg active:scale-95 hover:brightness-105"
          >
            <Plus size={15} /> Drop first pin on Earth
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      id="journey-feed"
      className={`relative z-10 max-w-2xl mx-auto px-4 sm:px-8 py-12 transition-opacity duration-300 ${
        panelOpen ? "opacity-10 pointer-events-none" : "opacity-100"
      }`}
    >
      {/* Journey Section Intro */}
      <div className="mb-14 text-center sm:text-left">
        <div className="text-[11px] tracking-[0.3em] uppercase text-[#ffb25b] font-medium">
          The Journey
        </div>
        <h2 className="font-display italic text-3xl sm:text-5xl mt-2 text-white">
          Chapters of the Road
        </h2>
        <p className="mt-2 text-sm text-white/55 max-w-md">
          Scroll through every stop. The globe turns with your footsteps, connecting cities, mountains, and memories into one continuous voyage.
        </p>
      </div>

      {groups.map((group) => (
        <div key={group.year} className="relative">
          {/* Faint year divider */}
          <div className="sticky top-20 z-20 flex items-center gap-4 my-10 py-2">
            <span className="font-display italic text-3xl sm:text-4xl text-white/40 tracking-wider">
              {group.year}
            </span>
            <div className="flex-1 h-px bg-gradient-to-r from-white/20 via-white/5 to-transparent" />
          </div>

          {/* Chapters in this year */}
          {group.items.map((m, idx) => {
            const globalIdx = sorted.findIndex((x) => x.id === m.id);
            const prevMemory = globalIdx > 0 ? sorted[globalIdx - 1] : undefined;
            return (
              <JourneyChapter
                key={m.id}
                memory={m}
                prevMemory={prevMemory}
                isActive={selectedId === m.id}
                onSelect={() => {
                  useStore.getState().select(m.id);
                }}
              />
            );
          })}
        </div>
      ))}
    </section>
  );
}
