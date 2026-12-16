import { useMemo, useRef } from "react";
import { useStore, stopPlay } from "../store";
import { sortMemories, getPlaceVisitsMap } from "../derive";
import { TYPES } from "../types";
import { formatDateRange } from "../geo";

export default function Timeline() {
  const memories = useStore((s) => s.memories);
  const selectedId = useStore((s) => s.selectedId);
  const cutoff = useStore((s) => s.cutoff);
  const playIndex = useStore((s) => s.playIndex);
  const sorted = useMemo(() => sortMemories(memories), [memories]);
  const placeVisits = useMemo(() => getPlaceVisitsMap(memories), [memories]);
  const drag = useRef<{ y: number; scrubbing: boolean; last: string | null } | null>(null);

  const groups = useMemo(() => {
    const g: { year: string; items: { m: (typeof sorted)[number]; i: number }[] }[] = [];
    sorted.forEach((m, i) => {
      const y = m.date.slice(0, 4);
      let last = g[g.length - 1];
      if (!last || last.year !== y) g.push((last = { year: y, items: [] }));
      last.items.push({ m, i });
    });
    return g;
  }, [sorted]);

  if (!sorted.length) return null;

  const idAt = (x: number, y: number) =>
    (document.elementFromPoint(x, y)?.closest("[data-mid]") as HTMLElement | null)?.dataset.mid ?? null;

  const activeIdx = cutoff !== null && cutoff >= 0 ? cutoff : playIndex >= 0 ? playIndex : sorted.findIndex((m) => m.id === selectedId);

  return (
    <nav
      aria-label="Trip timeline"
      className="fixed left-2 sm:left-5 top-1/2 -translate-y-1/2 z-20 max-h-[62vh] overflow-y-auto no-scrollbar select-none touch-none py-3"
      onPointerDown={(e) => {
        drag.current = { y: e.clientY, scrubbing: false, last: idAt(e.clientX, e.clientY) };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        if (!d.scrubbing && Math.abs(e.clientY - d.y) > 5) d.scrubbing = true;
        if (!d.scrubbing) return;
        const id = idAt(e.clientX, e.clientY);
        if (id && id !== d.last) {
          d.last = id;
          const s = useStore.getState();
          const idx = sorted.findIndex((m) => m.id === id);
          const m = sorted[idx];
          if (s.playing) stopPlay();
          useStore.setState({ cutoff: idx, selectedId: null });
          s.flyTo(m.lat, m.lng, 1.7, 900);
        }
      }}
      onPointerUp={() => {
        const d = drag.current;
        drag.current = null;
        if (!d) return;
        if (d.scrubbing) {
          useStore.setState({ cutoff: null });
          if (d.last) useStore.getState().select(d.last);
        } else if (d.last) useStore.getState().select(d.last);
      }}
    >
      <div className="relative pl-4">
        <div className="absolute left-[5px] top-2 bottom-2 w-px bg-gradient-to-b from-transparent via-white/25 to-transparent" />
        {groups.map((g) => (
          <div key={g.year} className="mb-1">
            <div className="text-[10px] tracking-[0.25em] text-white/40 font-medium pl-3 py-1.5">{g.year}</div>
            {g.items.map(({ m, i }) => {
              const active = i === activeIdx;
              const future = cutoff !== null && i > cutoff;
              const color = TYPES[m.type].color;
              const pv = placeVisits.get(m.id);
              const isRepeat = pv && pv.total > 1;
              return (
                <div
                  key={m.id}
                  data-mid={m.id}
                  className="group relative flex items-center h-[22px] cursor-pointer"
                  style={{ opacity: future ? 0.25 : 1 }}
                >
                  <span
                    className="absolute -left-[14px] rounded-full transition-all duration-300"
                    style={{
                      width: active ? 12 : 7,
                      height: active ? 12 : 7,
                      marginLeft: active ? -2.5 : 0,
                      background: active ? color : "#0a0f24",
                      border: `1.5px solid ${color}`,
                      boxShadow: active ? `0 0 14px ${color}, 0 0 28px ${color}` : `0 0 6px ${color}66`,
                    }}
                  />
                  <span
                    className={`pl-3 text-[11px] whitespace-nowrap transition-all duration-200 pointer-events-none ${
                      active ? "opacity-100 text-white" : "opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 text-white/80"
                    } hidden sm:block`}
                  >
                    {m.title.length > 26 ? m.title.slice(0, 25) + "…" : m.title}
                    {isRepeat && (
                      <span className="ml-1.5 px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-[#ffb25b]/20 text-[#ffb25b] border border-[#ffb25b]/30">
                        {pv.index + 1}/{pv.total}
                      </span>
                    )}
                    <span className="text-white/40 ml-2">{formatDateRange(m.date, m.endDate, false)}</span>
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </nav>
  );
}
