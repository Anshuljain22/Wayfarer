import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Square, X } from "lucide-react";
import { useStore, stopPlay } from "../store";
import { computeStats, sortMemories } from "../derive";
import { formatDate } from "../geo";
import { TYPES } from "../types";
import { usePhotoUrl } from "../photos";

// ------------------------------------------------------------ brand
export function Brand() {
  const user = useStore((s) => s.user);
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3, duration: 0.8 }}
      className="fixed top-4 left-4 sm:top-6 sm:left-7 z-20 pointer-events-none flex items-center gap-3 sm:gap-4"
    >
      <div>
        <div className="font-display italic text-[22px] sm:text-[26px] leading-none tracking-tight text-white">Wayfarer</div>
        <div className="mt-1 text-[10px] tracking-[0.28em] uppercase text-white/40">a travel journal globe</div>
      </div>
      <button
        type="button"
        onClick={() => useStore.getState().setAuthModal(true)}
        className="pointer-events-auto px-3 py-1.5 rounded-full glass hover:bg-white/15 text-[11px] font-medium text-white/80 hover:text-white transition-all flex items-center gap-1.5 shadow-md active:scale-95 border border-white/10"
        title="Connect cloud sync or login"
      >
        <span className={`w-2 h-2 rounded-full ${user ? "bg-emerald-400 shadow-[0_0_8px_#34d399]" : "bg-[#ffb25b]"}`} />
        <span>{user ? user.email.split("@")[0] : "Cloud Sync"}</span>
      </button>
    </motion.div>
  );
}

// ------------------------------------------------------------ stats
function CountUp({ value, format = (n: number) => Math.round(n).toLocaleString("en-US") }: { value: number; format?: (n: number) => string }) {
  const [v, setV] = useState(0);
  const cur = useRef(0);
  useEffect(() => {
    const from = cur.current;
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / 1100);
      const e = 1 - Math.pow(1 - p, 3);
      cur.current = from + (value - from) * e;
      setV(cur.current);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{format(v)}</>;
}

export function StatsOverlay() {
  const memories = useStore((s) => s.memories);
  const trips = useStore((s) => s.trips);
  const show = useStore((s) => s.prefs.stats);
  const hide = useStore((s) => !!s.selectedId || !!s.draft?.open || !!s.editingId || s.playing);
  const stats = useMemo(() => computeStats(memories, trips), [memories, trips]);

  return (
    <AnimatePresence>
      {show && !hide && (
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 20 }}
          transition={{ duration: 0.5 }}
          className="fixed z-10 pointer-events-none top-4 right-4 sm:top-7 sm:right-8 text-right flex flex-col gap-3 sm:gap-5"
        >
          <Stat n={<CountUp value={stats.countries.length} />} label={stats.countries.length === 1 ? "country" : "countries"} sub={stats.countries.slice(0, 3).join(" · ") + (stats.countries.length > 3 ? " …" : "")} />
          <Stat n={<><CountUp value={stats.km} /><span className="text-sm sm:text-base text-white/50 ml-1">km</span></>} label="flown & travelled" />
          {stats.longest && (
            <Stat
              n={<><CountUp value={stats.longest.km} /><span className="text-sm sm:text-base text-white/50 ml-1">km</span></>}
              label="longest trip"
              sub={stats.longest.name}
              hideMobile
            />
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Stat({ n, label, sub, hideMobile }: { n: React.ReactNode; label: string; sub?: string; hideMobile?: boolean }) {
  return (
    <div className={hideMobile ? "hidden sm:block" : ""} style={{ textShadow: "0 2px 20px rgba(0,0,0,0.8)" }}>
      <div className="font-display text-[26px] sm:text-[40px] leading-none text-white font-normal tabular-nums">{n}</div>
      <div className="mt-1 text-[10px] sm:text-[11px] tracking-[0.2em] uppercase text-[#ffb25b]/90">{label}</div>
      {sub && <div className="text-[11px] text-white/45 mt-0.5 max-w-[220px] ml-auto truncate">{sub}</div>}
    </div>
  );
}

// ------------------------------------------------------------ playback caption
export function PlaybackCaption() {
  const playing = useStore((s) => s.playing);
  const playIndex = useStore((s) => s.playIndex);
  const memories = useStore((s) => s.memories);
  const sorted = useMemo(() => sortMemories(memories), [memories]);
  const m = playIndex >= 0 ? sorted[playIndex] : null;
  const done = playing && playIndex >= sorted.length;

  return (
    <div className="fixed z-20 inset-x-0 bottom-24 sm:bottom-28 flex justify-center pointer-events-none px-4">
      <AnimatePresence mode="wait">
        {playing && (m || done || playIndex === -1) && (
          <motion.div
            key={m?.id ?? (done ? "done" : "intro")}
            initial={{ opacity: 0, y: 18, filter: "blur(8px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -10, filter: "blur(6px)" }}
            transition={{ duration: 0.7 }}
            className="text-center max-w-[560px]"
            style={{ textShadow: "0 2px 24px rgba(0,0,0,0.9)" }}
          >
            {m ? (
              <>
                <div className="text-[11px] tracking-[0.3em] uppercase" style={{ color: TYPES[m.type].color }}>
                  {formatDate(m.date)} · {m.place}
                </div>
                <div className="font-display italic text-3xl sm:text-5xl mt-2 text-white">{m.title}</div>
                <p className="mt-3 text-sm text-white/70 line-clamp-2 hidden sm:block">{m.note}</p>
                <div className="mt-4 flex justify-center gap-1.5">
                  {sorted.map((x, i) => (
                    <span key={x.id} className="h-1 rounded-full transition-all duration-500" style={{ width: i === playIndex ? 22 : 6, background: i <= playIndex ? TYPES[x.type].color : "rgba(255,255,255,0.2)" }} />
                  ))}
                </div>
              </>
            ) : done ? (
              <div className="font-display italic text-3xl sm:text-4xl text-white">…and that was the year.</div>
            ) : (
              <div className="font-display italic text-2xl sm:text-3xl text-white/90">Take off…</div>
            )}
            {playing && !done && (
              <button onClick={stopPlay} className="pointer-events-auto mt-4 inline-flex items-center gap-2 text-[11px] tracking-widest uppercase text-white/50 hover:text-white">
                <Square size={9} fill="currentColor" /> stop
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ------------------------------------------------------------ hint + toast
export function Hints() {
  const pickMode = useStore((s) => s.pickMode);
  const toast = useStore((s) => s.toast);
  return (
    <>
      <AnimatePresence>
        {pickMode && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="fixed top-5 inset-x-0 z-30 flex justify-center pointer-events-none px-4"
          >
            <div className="glass rounded-full pl-5 pr-2 py-2 text-sm flex items-center gap-3 pointer-events-auto">
              <span className="w-2 h-2 rounded-full bg-[#ffb25b] animate-pulse" />
              Click anywhere on the globe to drop a pin
              <button onClick={() => useStore.getState().setPickMode(false)} className="w-7 h-7 grid place-items-center rounded-full hover:bg-white/10">
                <X size={14} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.msg}
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10 }}
            className="fixed bottom-24 sm:bottom-28 inset-x-0 z-40 flex justify-center pointer-events-none px-4"
          >
            <div className="glass rounded-full px-5 py-2.5 text-sm text-white/90 flex items-center gap-3 pointer-events-auto shadow-[0_10px_35px_rgba(0,0,0,0.5)]">
              <span>{toast.msg}</span>
              {toast.undoAction && (
                <button
                  type="button"
                  onClick={() => {
                    toast.undoAction?.();
                    useStore.setState({ toast: null });
                  }}
                  className="px-2.5 py-0.5 rounded-full bg-[#ffb25b] text-[#1a1000] text-xs font-semibold hover:brightness-110 active:scale-95 transition-all shadow-[0_0_12px_rgba(255,178,91,0.4)]"
                >
                  Undo
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

// ------------------------------------------------------------ lightbox
export function Lightbox() {
  const lb = useStore((s) => s.lightbox);
  const [i, setI] = useState(0);
  useEffect(() => setI(lb?.index ?? 0), [lb]);
  const id = lb?.photos[i];
  const url = usePhotoUrl(id);
  const n = lb?.photos.length ?? 0;
  const go = (d: number) => setI((v) => (v + d + n) % n);

  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    const deltaY = e.changedTouches[0].clientY - touchStartY.current;
    if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 40) {
      if (deltaX < 0) go(1);
      else go(-1);
    }
    touchStartX.current = null;
    touchStartY.current = null;
  };

  useEffect(() => {
    if (!lb) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  return (
    <AnimatePresence>
      {lb && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md grid place-items-center select-none"
          onClick={() => useStore.setState({ lightbox: null })}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {url && (
            <motion.img
              key={id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.2 }}
              src={url}
              alt=""
              className="max-w-[92vw] max-h-[84vh] rounded-2xl shadow-2xl object-contain select-none"
              onClick={(e) => e.stopPropagation()}
            />
          )}
          {n > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  go(-1);
                }}
                className="absolute left-3 sm:left-8 w-11 h-11 rounded-full glass grid place-items-center hover:bg-white/15 transition-colors"
                aria-label="Previous photo"
              >
                <ChevronLeft />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  go(1);
                }}
                className="absolute right-3 sm:right-8 w-11 h-11 rounded-full glass grid place-items-center hover:bg-white/15 transition-colors"
                aria-label="Next photo"
              >
                <ChevronRight />
              </button>
              <div className="absolute bottom-6 text-xs tracking-widest text-white/70 bg-black/50 px-3 py-1 rounded-full backdrop-blur-sm">
                {i + 1} / {n}
              </div>
            </>
          )}
          <button
            type="button"
            className="absolute top-5 right-5 w-10 h-10 rounded-full glass grid place-items-center hover:bg-white/15 transition-colors"
            onClick={() => useStore.setState({ lightbox: null })}
            aria-label="Close photo viewer"
          >
            <X size={18} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

