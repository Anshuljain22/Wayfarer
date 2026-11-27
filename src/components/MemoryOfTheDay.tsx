import { useState, useMemo } from "react";
import { Sparkles, X, Compass } from "lucide-react";
import { useStore } from "../store";
import { formatDate, formatDateRange } from "../geo";
import { usePhotoUrl } from "../photos";

export default function MemoryOfTheDay() {
  const memories = useStore((s) => s.memories);
  const [dismissed, setDismissed] = useState(false);

  // Deterministically select memory based on current date
  const motd = useMemo(() => {
    if (!memories.length) return null;
    const now = new Date();
    const dayOfYear = Math.floor(
      (now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / (1000 * 60 * 60 * 24)
    );
    return memories[dayOfYear % memories.length];
  }, [memories]);

  const coverUrl = usePhotoUrl(motd?.coverPhoto || motd?.photos[0]);

  if (!motd || dismissed) return null;

  const handleClick = () => {
    useStore.getState().select(motd.id);
    const el = document.getElementById(`chapter-${motd.id}`);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <div className="fixed top-20 right-4 sm:top-6 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 z-20 pointer-events-auto">
      <div className="glass rounded-2xl p-2 sm:p-2.5 pl-3.5 pr-2 flex items-center gap-3 border border-[#ffb25b]/30 shadow-[0_10px_30px_rgba(0,0,0,0.6)] backdrop-blur-xl max-w-sm sm:max-w-md">
        {coverUrl && (
          <div className="w-9 h-9 rounded-xl overflow-hidden shrink-0 border border-white/20">
            <img src={coverUrl} alt="" className="w-full h-full object-cover" />
          </div>
        )}
        <div className="min-w-0 cursor-pointer" onClick={handleClick}>
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#ffb25b]">
            <Sparkles size={11} /> Memory of the day
          </div>
          <div className="text-xs font-display italic text-white truncate max-w-[200px] sm:max-w-[240px]">
            {motd.title}
          </div>
          <div className="text-[10px] text-white/40 truncate">
            {formatDateRange(motd.date, motd.endDate, false)} · {motd.place?.split(",")[0] || "World"}
          </div>
        </div>

        <button
          type="button"
          onClick={handleClick}
          className="p-1.5 rounded-full hover:bg-white/10 text-white/70 hover:text-white transition-colors shrink-0 ml-1"
          title="Fly to memory"
        >
          <Compass size={15} />
        </button>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="p-1.5 rounded-full hover:bg-white/10 text-white/40 hover:text-white transition-colors shrink-0"
          aria-label="Dismiss memory of the day"
        >
          <X size={13} />
        </button>
      </div>
    </div>
  );
}
