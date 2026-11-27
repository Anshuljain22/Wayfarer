import { useRef } from "react";
import { motion } from "framer-motion";
import { Star, MapPin, Compass, ChevronLeft, ChevronRight } from "lucide-react";
import { useStore } from "../store";
import { formatDate, formatDateRange } from "../geo";
import { usePhotoUrl } from "../photos";
import type { Memory } from "../types";

function CoreCard({ memory: m }: { memory: Memory }) {
  const photoId = m.coverPhoto || m.photos[0];
  const url = usePhotoUrl(photoId);

  const handleClick = () => {
    useStore.getState().select(m.id);
    const el = document.getElementById(`chapter-${m.id}`);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <motion.div
      whileHover={{ y: -6, scale: 1.02 }}
      transition={{ duration: 0.3 }}
      onClick={handleClick}
      className="group relative flex-shrink-0 w-[300px] sm:w-[380px] h-[480px] rounded-3xl overflow-hidden cursor-pointer border border-[#ffd700]/30 hover:border-[#ffd700] shadow-[0_15px_40px_rgba(0,0,0,0.8)] hover:shadow-[0_20px_50px_rgba(255,215,0,0.25)] transition-all bg-[#0a0f24]"
    >
      {/* Background Cover Photo */}
      {url ? (
        <img
          src={url}
          alt={m.title}
          loading="eager"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-[#1b2555] to-[#070b1a] flex items-center justify-center text-white/20">
          <Star size={48} className="animate-pulse" />
        </div>
      )}

      {/* Dark Vignette Gradient */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#030614] via-[#050b20]/65 to-black/30 group-hover:via-[#050b20]/50 transition-colors" />

      {/* Golden halo border accent */}
      <div className="absolute inset-0 pointer-events-none rounded-3xl border border-[#ffd700]/30 group-hover:border-[#ffd700]/80 transition-colors" />

      {/* Content */}
      <div className="relative h-full p-6 sm:p-7 flex flex-col justify-between z-10">
        {/* Top Badges */}
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-[#ffd700]/60 text-[#ffd700] text-[11px] font-semibold tracking-wider uppercase shadow-lg">
            <Star size={11} className="fill-[#ffd700]" /> Core Memory
          </span>
          <span className="text-[11px] font-medium tracking-widest text-white/60 uppercase">
            {formatDateRange(m.date, m.endDate, false)}
          </span>
        </div>

        {/* Bottom Details */}
        <div>
          <div className="flex items-center gap-1.5 text-xs text-[#ffd08a] mb-2 font-medium">
            <MapPin size={13} /> {m.place || `${m.lat.toFixed(2)}°, ${m.lng.toFixed(2)}°`}
          </div>

          <h3 className="font-display italic text-2xl sm:text-3xl text-white leading-tight drop-shadow-md group-hover:text-[#ffe4a0] transition-colors">
            {m.title}
          </h3>

          {m.note && (
            <p className="mt-3 text-xs sm:text-sm text-white/75 line-clamp-3 font-display italic leading-relaxed">
              “{m.note}”
            </p>
          )}

          <div className="mt-5 pt-3 border-t border-white/15 flex items-center justify-between text-xs text-white/60 group-hover:text-white">
            <span className="inline-flex items-center gap-1.5 text-[#ffb25b] font-medium">
              <Compass size={14} /> Fly to stop
            </span>
            <span>{m.photos.length} {m.photos.length === 1 ? "photo" : "photos"}</span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export default function CoreMemoriesStrip() {
  const memories = useStore((s) => s.memories);
  const coreMemories = memories.filter((m) => m.isCore);
  const scrollRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: "left" | "right") => {
    if (scrollRef.current) {
      const offset = direction === "left" ? -380 : 380;
      scrollRef.current.scrollBy({ left: offset, behavior: "smooth" });
    }
  };

  if (!coreMemories.length) return null;

  return (
    <section className="relative z-10 py-20 px-4 sm:px-8 border-t border-white/10 bg-gradient-to-b from-transparent via-[#060a1d]/60 to-[#030614]">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-end justify-between mb-8 sm:mb-12">
          <div>
            <div className="text-[11px] tracking-[0.3em] uppercase text-[#ffd700] font-semibold flex items-center gap-1.5">
              <Star size={12} className="fill-[#ffd700]" /> Hall of Journeys
            </div>
            <h2 className="font-display italic text-3xl sm:text-5xl mt-2 text-white">
              Core Memories
            </h2>
            <p className="mt-2 text-sm text-white/55 max-w-lg">
              The milestones that altered your perspective. The summit at sunrise, the neon rain, the quiet moments that stay with you forever.
            </p>
          </div>

          {/* Carousel Arrows */}
          {coreMemories.length > 2 && (
            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                onClick={() => scroll("left")}
                className="w-10 h-10 rounded-full glass grid place-items-center text-white/70 hover:text-white hover:bg-white/15 transition-colors"
                aria-label="Scroll left"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                onClick={() => scroll("right")}
                className="w-10 h-10 rounded-full glass grid place-items-center text-white/70 hover:text-white hover:bg-white/15 transition-colors"
                aria-label="Scroll right"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          )}
        </div>

        {/* Carousel track */}
        <div
          ref={scrollRef}
          className="flex gap-6 overflow-x-auto no-scrollbar pb-6 pt-2 scroll-smooth"
        >
          {coreMemories.map((m) => (
            <CoreCard key={m.id} memory={m} />
          ))}
        </div>
      </div>
    </section>
  );
}
