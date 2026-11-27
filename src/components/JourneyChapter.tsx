import { motion } from "framer-motion";
import { MapPin, Route, Star, Compass, Pencil, Trash2 } from "lucide-react";
import { type Memory, MOODS, TYPES } from "../types";
import { formatDate, formatDateRange, formatKm, getDurationDays, haversineKm } from "../geo";
import { useStore } from "../store";
import PolaroidCollage from "./PolaroidCollage";

interface JourneyChapterProps {
  memory: Memory;
  prevMemory?: Memory;
  isActive: boolean;
  onSelect: () => void;
}

export default function JourneyChapter({
  memory: m,
  prevMemory: prev,
  isActive,
  onSelect,
}: JourneyChapterProps) {
  const type = TYPES[m.type];
  const mood = MOODS[m.mood];
  const distanceKm = prev ? haversineKm(prev, m) : 0;
  const isCore = !!m.isCore;

  return (
    <article
      id={`chapter-${m.id}`}
      data-chapter-id={m.id}
      className={`relative scroll-mt-24 sm:scroll-mt-32 transition-all duration-500 mb-20 sm:mb-28 ${
        isActive ? "opacity-100" : "opacity-75 hover:opacity-100"
      }`}
    >
      {/* Route distance indicator connecting from previous chapter */}
      {prev && (
        <div className="flex items-center gap-3 my-8 pl-4 sm:pl-6 text-white/40">
          <div className="w-px h-10 bg-gradient-to-b from-white/30 via-white/15 to-transparent -ml-px" />
          <div className="flex items-center gap-2 text-xs tracking-wider uppercase font-medium bg-white/5 border border-white/10 px-3.5 py-1.5 rounded-full">
            <Route size={13} className="text-[#ffb25b]" />
            <span>
              {formatKm(distanceKm)} km from {prev.place?.split(",")[0] || prev.title}
            </span>
          </div>
        </div>
      )}

      {/* Chapter Card */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-10%" }}
        transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
        className={`glass rounded-3xl p-6 sm:p-8 transition-all duration-500 border ${
          isActive
            ? isCore
              ? "border-[#ffd700] shadow-[0_0_40px_rgba(255,215,0,0.25)] bg-[#0d1330]/80"
              : "border-white/30 shadow-[0_15px_50px_rgba(0,0,0,0.6)] bg-[#0a0f28]/75"
            : isCore
              ? "border-[#ffd700]/50 shadow-[0_0_24px_rgba(255,215,0,0.15)]"
              : "border-white/10 hover:border-white/20"
        }`}
      >
        {/* Header badges */}
        <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="text-[11px] px-3 py-1 rounded-full border font-medium flex items-center gap-1.5"
              style={{
                borderColor: type.color + "88",
                color: type.color,
                background: type.color + "14",
              }}
            >
              <span>{type.glyph}</span> {type.label}
            </span>
            <span className="text-[11px] px-3 py-1 rounded-full border border-white/15 text-white/75 bg-white/5 flex items-center gap-1.5">
              <span>{mood.emoji}</span> {mood.label}
            </span>
            {isCore && (
              <span className="text-[11px] px-3 py-1 rounded-full border border-[#ffd700]/50 text-[#ffd700] bg-[#ffd700]/10 font-medium flex items-center gap-1 shadow-[0_0_12px_rgba(255,215,0,0.25)]">
                <Star size={11} className="fill-[#ffd700]" /> Core Memory
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] tracking-[0.2em] uppercase text-white/50 font-medium">
              {formatDateRange(m.date, m.endDate)}
            </span>
            {m.endDate && m.endDate !== m.date && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#ffb25b]/15 text-[#ffb25b] border border-[#ffb25b]/30 font-semibold tracking-normal lowercase">
                {getDurationDays(m.date, m.endDate)} days
              </span>
            )}
          </div>
        </div>

        {/* Title */}
        <h3
          onClick={onSelect}
          className="font-display italic text-2xl sm:text-4xl text-white leading-tight cursor-pointer hover:text-[#ffd08a] transition-colors"
        >
          {m.title}
        </h3>

        {/* Place */}
        <div className="mt-2.5 flex items-center gap-1.5 text-sm text-white/60">
          <MapPin size={14} className="text-[#ffb25b] shrink-0" />
          <span>{m.place || `${m.lat.toFixed(2)}°, ${m.lng.toFixed(2)}°`}</span>
        </div>

        {/* Note quote */}
        {m.note && (
          <p className="mt-5 font-display text-[16px] sm:text-[18px] leading-relaxed text-white/85 italic border-l-2 border-[#ffb25b]/50 pl-4 py-1">
            “{m.note}”
          </p>
        )}

        {/* Tilted Polaroid photo collage */}
        {m.photos.length > 0 && (
          <PolaroidCollage
            photos={m.photos}
            title={m.title}
            onPhotoClick={(index) =>
              useStore.setState({ lightbox: { photos: m.photos, index } })
            }
          />
        )}

        {/* Action bar */}
        <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between text-xs text-white/50">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onSelect}
              className="flex items-center gap-1.5 text-white/80 hover:text-white transition-colors"
            >
              <Compass size={13} className="text-[#ffb25b]" /> Fly to globe
            </button>
            <button
              type="button"
              onClick={() => useStore.getState().toggleCore(m.id)}
              className={`flex items-center gap-1.5 transition-colors ${
                isCore ? "text-[#ffd700]" : "hover:text-white"
              }`}
            >
              <Star size={13} className={isCore ? "fill-[#ffd700]" : ""} />
              {isCore ? "Starred" : "Star"}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => useStore.getState().startEdit(m.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/8 hover:bg-white/15 text-white/90 text-xs font-medium transition-all border border-white/15 hover:border-[#ffb25b]/50"
              title="Edit memory notes, photos, or date"
            >
              <Pencil size={12} className="text-[#ffb25b]" />
              <span>Edit story</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirm(`Delete “${m.title}”?`)) {
                  useStore.getState().deleteMemory(m.id);
                }
              }}
              className="p-1.5 rounded-full hover:bg-rose-500/20 text-white/50 hover:text-rose-300 transition-colors"
              title="Delete memory"
            >
              <Trash2 size={13} />
            </button>
          </div>
        </div>
      </motion.div>
    </article>
  );
}
