import { useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X, Pencil, Trash2, ArrowLeft, ArrowRight, MapPin, Route, Star } from "lucide-react";
import { useStore } from "../store";
import { tripOf, tripDateRange, getPlaceVisitsMap } from "../derive";
import { countryAt, formatDate, formatDateRange, getDurationDays, haversineKm } from "../geo";
import { MOODS, TYPES } from "../types";
import { usePhotoUrl } from "../photos";
import MemoryForm from "./MemoryForm";
import { PanelShell } from "./PanelShell";

function Photo({ id, className, onClick }: { id: string; className?: string; onClick?: () => void }) {
  const url = usePhotoUrl(id);
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative bg-white/5 overflow-hidden transition-all hover:brightness-110 group ${className}`}
    >
      {url ? (
        <img
          src={url}
          alt=""
          loading="lazy"
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      ) : (
        <div className="w-full h-full bg-white/5 animate-pulse" />
      )}
    </button>
  );
}

const item = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.2, 0.8, 0.2, 1] as const } },
};

function Story({ id }: { id: string }) {
  const memories = useStore((s) => s.memories);
  const trips = useStore((s) => s.trips);
  const m = memories.find((x) => x.id === id);
  const trip = m ? tripOf(trips, m.id) : undefined;
  const byId = useMemo(() => new Map(memories.map((x) => [x.id, x])), [memories]);
  const placeVisits = useMemo(() => getPlaceVisitsMap(memories), [memories]);
  if (!m) return null;
  const placeGroup = placeVisits.get(m.id)?.group;
  const t = TYPES[m.type];
  const mood = MOODS[m.mood];
  const idx = trip ? trip.memoryIds.indexOf(m.id) : -1;
  const prev = trip && idx > 0 ? byId.get(trip.memoryIds[idx - 1]) : undefined;
  const next = trip && idx >= 0 ? byId.get(trip.memoryIds[idx + 1]) : undefined;
  const country = countryAt(m.lat, m.lng);

  return (
    <PanelShell color={t.color}>
      <motion.div key={m.id} initial="hidden" animate="show" transition={{ staggerChildren: 0.08, delayChildren: 0.15 }}>
        <motion.div variants={item} className="flex items-center justify-between">
          <div className="flex gap-2 flex-wrap">
            <span className="text-[11px] px-3 py-1 rounded-full border" style={{ borderColor: t.color + "88", color: t.color, background: t.color + "14" }}>
              {t.glyph} {t.label}
            </span>
            <span className="text-[11px] px-3 py-1 rounded-full border border-white/15 text-white/75 bg-white/5">
              {mood.emoji} {mood.label}
            </span>
            {m.isCore && (
              <span className="text-[11px] px-3 py-1 rounded-full border border-[#ffd700]/50 text-[#ffd700] bg-[#ffd700]/10 font-medium flex items-center gap-1 shadow-[0_0_12px_rgba(255,215,0,0.2)]">
                <Star size={11} className="fill-[#ffd700]" /> Core Memory
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => useStore.getState().startEdit(m.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-medium transition-all border border-white/20 hover:border-[#ffb25b]/60"
            >
              <Pencil size={12} className="text-[#ffb25b]" /> Edit story
            </button>
            <button onClick={() => useStore.getState().select(null)} className="w-9 h-9 grid place-items-center rounded-full hover:bg-white/10 text-white/70" aria-label="Close">
              <X size={18} />
            </button>
          </div>
        </motion.div>

        <motion.div variants={item} className="mt-6 flex items-center gap-2.5 flex-wrap">
          <span className="text-[11px] tracking-[0.25em] uppercase text-white/50 font-medium">
            {formatDateRange(m.date, m.endDate)}
          </span>
          {m.endDate && m.endDate !== m.date && (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#ffb25b]/15 text-[#ffb25b] border border-[#ffb25b]/30 font-semibold">
              {getDurationDays(m.date, m.endDate)} days
            </span>
          )}
        </motion.div>
        <motion.h2 variants={item} className="font-display italic text-[34px] sm:text-[40px] leading-[1.05] mt-2 text-white">
          {m.title}
        </motion.h2>
        <motion.div variants={item} className="mt-2 flex items-center gap-1.5 text-sm text-white/55">
          <MapPin size={13} /> {m.place || country || `${m.lat.toFixed(2)}°, ${m.lng.toFixed(2)}°`}
        </motion.div>

        {placeGroup && placeGroup.visitCount > 1 && (
          <motion.div variants={item} className="mt-4 flex items-center gap-2 flex-wrap">
            <span className="text-[10px] tracking-[0.18em] uppercase text-white/45 font-medium">
              Visits ({placeGroup.visitCount}):
            </span>
            {placeGroup.visits.map((v) => {
              const isCurrent = v.id === m.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => useStore.getState().select(v.id)}
                  className={`text-[11px] px-2.5 py-1 rounded-full border transition-all ${
                    isCurrent
                      ? "bg-[#ffb25b]/20 text-[#ffd08a] border-[#ffb25b]/60 font-semibold"
                      : "bg-white/5 text-white/70 border-white/15 hover:bg-white/12 hover:text-white"
                  }`}
                >
                  {formatDateRange(v.date, v.endDate, false)}
                </button>
              );
            })}
          </motion.div>
        )}

        {m.photos.length > 0 && (
          <motion.div variants={item} className="mt-6 grid grid-cols-6 gap-2">
            {m.photos.map((p, i) => (
              <Photo
                key={p}
                id={p}
                onClick={() => useStore.setState({ lightbox: { photos: m.photos, index: i } })}
                className={`rounded-2xl ${
                  m.photos.length === 1 ? "col-span-6 aspect-[4/3]" : i === 0 ? "col-span-6 aspect-[16/10]" : m.photos.length === 2 ? "col-span-6 aspect-[16/10]" : "col-span-3 aspect-square"
                } ${i % 2 === 0 ? "" : ""}`}
              />
            ))}
          </motion.div>
        )}

        {m.note && (
          <motion.p variants={item} className="mt-6 font-display text-[17px] leading-relaxed text-white/80 whitespace-pre-line">
            “{m.note}”
          </motion.p>
        )}

        {trip && (
          <motion.div variants={item} className="mt-8 pt-5 border-t border-white/10">
            <div className="flex items-center justify-between text-[11px] tracking-[0.2em] uppercase text-white/45 flex-wrap gap-2">
              <span className="flex items-center gap-2">
                <Route size={12} className="text-[#ffb25b]" /> {trip.name} · stop {idx + 1} of {trip.memoryIds.length}
              </span>
              {tripDateRange(trip, memories) && (
                <span className="text-[10px] text-white/40 tracking-normal capitalize font-sans">
                  {formatDateRange(tripDateRange(trip, memories)!.start, tripDateRange(trip, memories)!.end, false)}
                </span>
              )}
            </div>
            <div className="mt-3 flex gap-2">
              {prev ? (
                <button onClick={() => useStore.getState().select(prev.id)} className="flex-1 text-left glass rounded-2xl px-3 py-2.5 hover:bg-white/10 transition-colors">
                  <span className="flex items-center gap-1 text-[10px] text-white/40"><ArrowLeft size={11} /> {Math.round(haversineKm(prev, m)).toLocaleString()} km back</span>
                  <span className="block text-[13px] truncate mt-0.5">{prev.title}</span>
                </button>
              ) : <div className="flex-1" />}
              {next ? (
                <button onClick={() => useStore.getState().select(next.id)} className="flex-1 text-right glass rounded-2xl px-3 py-2.5 hover:bg-white/10 transition-colors">
                  <span className="flex items-center justify-end gap-1 text-[10px] text-white/40">{Math.round(haversineKm(m, next)).toLocaleString()} km onward <ArrowRight size={11} /></span>
                  <span className="block text-[13px] truncate mt-0.5">{next.title}</span>
                </button>
              ) : <div className="flex-1" />}
            </div>
          </motion.div>
        )}

        <motion.div variants={item} className="mt-8 pt-4 border-t border-white/10 flex items-center justify-between gap-3 text-xs text-white/60">
          <button
            onClick={() => useStore.getState().toggleCore(m.id)}
            className={`flex items-center gap-1.5 transition-colors ${m.isCore ? "text-[#ffd700]" : "hover:text-white"}`}
          >
            <Star size={13} className={m.isCore ? "fill-[#ffd700]" : ""} /> {m.isCore ? "Core Memory" : "Make Core"}
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={() => useStore.getState().startEdit(m.id)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#ffd08a] to-[#ffb25b] text-black font-semibold text-xs transition-all shadow-[0_0_15px_rgba(255,178,91,0.3)] hover:brightness-105 active:scale-95"
            >
              <Pencil size={12} /> Edit story & photos
            </button>
            <button
              onClick={() => {
                if (confirm("Delete this memory?")) {
                  useStore.getState().deleteMemory(m.id);
                }
              }}
              className="p-2 rounded-xl hover:bg-rose-500/20 text-white/50 hover:text-rose-300 transition-colors"
              title="Delete memory"
            >
              <Trash2 size={13} />
            </button>
          </div>
        </motion.div>
      </motion.div>
    </PanelShell>
  );
}

export default function RightPanel() {
  const selectedId = useStore((s) => s.selectedId);
  const draft = useStore((s) => s.draft);
  const editingId = useStore((s) => s.editingId);
  const playing = useStore((s) => s.playing);

  const formOpen = !!editingId || !!draft?.open;
  const key = editingId ? "edit-" + editingId : `new-${draft?.lat}-${draft?.lng}`;

  return (
    <AnimatePresence mode="wait">
      {!playing && formOpen && <MemoryForm key={key} />}
      {!playing && !formOpen && selectedId && <Story key={"story-" + selectedId} id={selectedId} />}
    </AnimatePresence>
  );
}
