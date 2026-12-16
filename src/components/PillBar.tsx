import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Plus, Search, Play, Square, SlidersHorizontal, Sun, Map as MapIcon, BarChart3, RotateCw,
  Image as ImageIcon, Download, Upload, RefreshCcw, Trash2, MapPin, Layers, Bookmark,
} from "lucide-react";
import { useStore, playYear, stopPlay, type Prefs } from "../store";
import { CITIES, formatDateRange, searchPlaces, type Place } from "../geo";
import { TYPES } from "../types";

function PillButton({
  icon, label, onClick, active, accent,
}: { icon: React.ReactNode; label: string; onClick: () => void; active?: boolean; accent?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 h-11 px-3.5 sm:px-4 rounded-full text-[13px] font-medium transition-all active:scale-95 ${
        accent
          ? "bg-gradient-to-br from-[#ffd08a] to-[#ffb25b] text-[#1a1000] shadow-[0_0_24px_rgba(255,178,91,0.4)] hover:brightness-105"
          : active
            ? "bg-white/15 text-white"
            : "text-white/80 hover:text-white hover:bg-white/10"
      }`}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

export default function PillBar() {
  const popover = useStore((s) => s.popover);
  const pickMode = useStore((s) => s.pickMode);
  const playing = useStore((s) => s.playing);
  const wishlistOpen = useStore((s) => s.wishlistOpen);
  const setPopover = useStore((s) => s.setPopover);
  const setPickMode = useStore((s) => s.setPickMode);
  const setWishlistOpen = useStore((s) => s.setWishlistOpen);

  return (
    <div className="fixed bottom-5 sm:bottom-7 inset-x-0 z-30 flex flex-col items-center pointer-events-none px-3">
      <AnimatePresence>
        {popover === "search" && <SearchPopover key="s" />}
        {popover === "mode" && <ModeMenu key="m" />}
      </AnimatePresence>
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.6, type: "spring", stiffness: 160, damping: 20 }}
        className="glass pointer-events-auto flex items-center gap-1 p-1.5 rounded-full shadow-[0_10px_50px_rgba(0,0,0,0.5)]"
      >
        <PillButton
          icon={<Plus size={17} />}
          label={pickMode ? "Tap the globe…" : "Add memory"}
          accent
          onClick={() => {
            if (playing) stopPlay();
            setPickMode(!pickMode);
          }}
        />
        <PillButton
          icon={<Search size={16} />}
          label="Search"
          active={popover === "search"}
          onClick={() => setPopover(popover === "search" ? null : "search")}
        />
        {playing ? (
          <PillButton icon={<Square size={14} fill="currentColor" />} label="Stop" onClick={stopPlay} active />
        ) : (
          <PillButton icon={<Play size={15} fill="currentColor" />} label="Play my year" onClick={playYear} />
        )}
        <PillButton
          icon={<Bookmark size={15} />}
          label="Bucket List"
          active={wishlistOpen}
          onClick={() => setWishlistOpen(!wishlistOpen)}
        />
        <PillButton
          icon={<SlidersHorizontal size={16} />}
          label="Mode"
          active={popover === "mode"}
          onClick={() => setPopover(popover === "mode" ? null : "mode")}
        />
      </motion.div>
    </div>
  );
}

// ---------------------------------------------------------------- search
function SearchPopover() {
  const memories = useStore((s) => s.memories);
  const [q, setQ] = useState("");
  const [remote, setRemote] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => inputRef.current?.focus(), []);

  useEffect(() => {
    setRemote([]);
    if (q.trim().length < 3) return setLoading(false);
    setLoading(true);
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      searchPlaces(q, ctrl.signal)
        .then((r) => setRemote(r))
        .catch(() => undefined)
        .finally(() => setLoading(false));
    }, 450);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  const needle = q.trim().toLowerCase();
  const mine = needle ? memories.filter((m) => (m.title + " " + (m.place ?? "")).toLowerCase().includes(needle)).slice(0, 4) : [];
  const local = needle ? CITIES.filter((c) => c.name.toLowerCase().includes(needle)).slice(0, 4) : [];
  const seen = new Set(local.map((c) => c.name.toLowerCase()));
  const extra = remote.filter((r) => !seen.has(r.name.toLowerCase()));

  const pickPlace = (p: Place) => {
    const s = useStore.getState();
    s.setPopover(null);
    s.flyTo(p.lat, p.lng, 1.2, 1600);
    useStore.setState({ draft: { lat: p.lat, lng: p.lng, open: true, title: p.name, place: [p.name, p.sub.split(",").pop()?.trim()].filter(Boolean).join(", ") }, selectedId: null });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.97 }}
      transition={{ duration: 0.2 }}
      className="glass pointer-events-auto w-[min(420px,92vw)] mb-3 rounded-3xl overflow-hidden shadow-[0_10px_50px_rgba(0,0,0,0.5)]"
    >
      <div className="flex items-center gap-3 px-4 h-12 border-b border-white/10">
        <Search size={15} className="text-white/50" />
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Find a place, or one of your memories…"
          className="flex-1 bg-transparent outline-none text-sm placeholder:text-white/35"
        />
        {loading && <span className="w-3 h-3 rounded-full border-2 border-white/30 border-t-white animate-spin" />}
      </div>
      <div className="max-h-[40vh] overflow-y-auto no-scrollbar py-1">
        {!needle && <p className="px-4 py-4 text-xs text-white/45">Type a city to fly there and drop a pin. Results also come from OpenStreetMap.</p>}
        {mine.map((m) => (
          <Row
            key={m.id}
            icon={<span>{TYPES[m.type].glyph}</span>}
            title={m.title}
            sub={`Your memory · ${formatDateRange(m.date, m.endDate, false)}${m.place ? ` · ${m.place}` : ""}`}
            onClick={() => useStore.getState().select(m.id)}
          />
        ))}
        {[...local, ...extra].map((p, i) => (
          <Row key={p.name + i} icon={<MapPin size={14} className="text-[#ffb25b]" />} title={p.name} sub={p.sub} onClick={() => pickPlace(p)} />
        ))}
        {needle && !mine.length && !local.length && !extra.length && !loading && (
          <p className="px-4 py-4 text-xs text-white/45">No matches yet…</p>
        )}
      </div>
    </motion.div>
  );
}

function Row({ icon, title, sub, onClick }: { icon: React.ReactNode; title: string; sub: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-white/8 transition-colors">
      <span className="w-7 h-7 grid place-items-center rounded-full bg-white/8 text-sm">{icon}</span>
      <span className="min-w-0">
        <span className="block text-sm truncate">{title}</span>
        <span className="block text-[11px] text-white/45 truncate">{sub}</span>
      </span>
    </button>
  );
}

// ---------------------------------------------------------------- mode menu
function Toggle({ on }: { on: boolean }) {
  return (
    <span className={`w-9 h-5 rounded-full p-0.5 transition-colors ${on ? "bg-[#ffb25b]" : "bg-white/15"}`}>
      <span className={`block w-4 h-4 rounded-full bg-white shadow transition-transform ${on ? "translate-x-4" : ""}`} />
    </span>
  );
}

function ModeMenu() {
  const prefs = useStore((s) => s.prefs);
  const setPref = useStore((s) => s.setPref);
  const fileRef = useRef<HTMLInputElement>(null);

  const toggles: { key: keyof Prefs; icon: React.ReactNode; label: string; hint: string }[] = [
    { key: "clusterTrips", icon: <Layers size={15} />, label: "Group by trips", hint: "One center pin expands on click" },
    { key: "daynight", icon: <Sun size={15} />, label: "Day & night", hint: "Live sunlight, city lights" },
    { key: "scratch", icon: <MapIcon size={15} />, label: "Scratch map", hint: "Visited countries light up" },
    { key: "stats", icon: <BarChart3 size={15} />, label: "Stats overlay", hint: "Countries, distance, longest trip" },
    { key: "autorotate", icon: <RotateCw size={15} />, label: "Auto-rotate", hint: "Slow idle spin" },
  ];

  const act = (fn: () => void) => () => {
    fn();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.97 }}
      transition={{ duration: 0.2 }}
      className="glass pointer-events-auto w-[min(340px,92vw)] mb-3 rounded-3xl p-2 shadow-[0_10px_50px_rgba(0,0,0,0.5)]"
    >
      {toggles.map((t) => (
        <button
          key={t.key}
          onClick={() => setPref(t.key, !prefs[t.key])}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl hover:bg-white/8 text-left"
        >
          <span className="w-8 h-8 grid place-items-center rounded-full bg-white/8 text-white/80">{t.icon}</span>
          <span className="flex-1 min-w-0">
            <span className="block text-sm">{t.label}</span>
            <span className="block text-[11px] text-white/45">{t.hint}</span>
          </span>
          <Toggle on={prefs[t.key]} />
        </button>
      ))}
      <div className="h-px bg-white/10 my-1.5 mx-2" />
      <div className="space-y-1">
        <MenuAction icon={<ImageIcon size={14} />} label="Share poster" onClick={act(() => useStore.setState({ poster: true, popover: null }))} />
        <div className="grid grid-cols-2 gap-1">
          <MenuAction icon={<Download size={14} />} label="Export JSON" onClick={act(() => useStore.getState().exportData())} />
          <MenuAction icon={<Upload size={14} />} label="Import JSON" onClick={() => fileRef.current?.click()} />
        </div>
      </div>
      <MenuAction
        icon={<Trash2 size={14} />}
        label="Start a blank journal"
        danger
        onClick={act(() => {
          if (window.confirm("Remove every memory and photo from this browser? Export first if you want a backup.")) useStore.getState().clearAll();
        })}
      />
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) await useStore.getState().importData(await f.text());
          e.target.value = "";
        }}
      />
    </motion.div>
  );
}

function MenuAction({ icon, label, onClick, danger }: { icon: React.ReactNode; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-3 py-2.5 rounded-2xl text-[13px] hover:bg-white/8 text-left w-full ${danger ? "text-rose-300/90" : "text-white/85"}`}
    >
      {icon}
      {label}
    </button>
  );
}
