import { useEffect, useRef } from "react";
import GlobeView from "./components/GlobeView";
import Timeline from "./components/Timeline";
import PillBar from "./components/PillBar";
import RightPanel from "./components/StoryPanel";
import PosterDialog from "./components/PosterDialog";
import { Brand, StatsOverlay, PlaybackCaption, Hints, Lightbox } from "./components/Overlays";
import { useStore, stopPlay } from "./store";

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

export default function App() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);

      if (e.key === "Escape") {
        const s = useStore.getState();
        if (s.lightbox) return useStore.setState({ lightbox: null });
        if (s.poster) return useStore.setState({ poster: false });
        if (s.playing) return stopPlay();
        if (s.popover) return s.setPopover(null);
        if (s.pickMode) return s.setPickMode(false);
        if (s.draft || s.editingId) return s.closeForm();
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
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="fixed inset-0 overflow-hidden">
      <Stars />
      <GlobeView />
      <Brand />
      <StatsOverlay />
      <Timeline />
      <RightPanel />
      <PlaybackCaption />
      <PillBar />
      <Hints />
      <Lightbox />
      <PosterDialog />
    </div>
  );
}
