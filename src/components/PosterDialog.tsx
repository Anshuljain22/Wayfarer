import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download, X } from "lucide-react";
import { useStore } from "../store";
import { renderPoster } from "../poster";

export default function PosterDialog() {
  const open = useStore((s) => s.poster);
  const memories = useStore((s) => s.memories);
  const trips = useStore((s) => s.trips);
  const [url, setUrl] = useState("");

  useEffect(() => {
    if (!open) return setUrl("");
    // let fonts settle, then draw
    const t = setTimeout(async () => {
      try {
        await (document as any).fonts?.ready;
      } catch {
        /* ignore */
      }
      setUrl(renderPoster(memories, trips));
    }, 60);
    return () => clearTimeout(t);
  }, [open, memories, trips]);

  const close = () => useStore.setState({ poster: false });

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex flex-col items-center justify-center gap-5 p-4"
          onClick={close}
        >
          <button className="absolute top-5 right-5 w-10 h-10 rounded-full glass grid place-items-center" onClick={close}>
            <X size={18} />
          </button>
          <motion.div
            initial={{ scale: 0.94, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[78vh] aspect-[3/4] rounded-xl overflow-hidden shadow-[0_30px_100px_rgba(0,0,0,0.7)] bg-[#070b1d]"
          >
            {url ? <img src={url} alt="Journey poster" className="h-full w-full object-contain" /> : <div className="h-full grid place-items-center text-white/40 text-sm">Drawing your poster…</div>}
          </motion.div>
          <a
            href={url || undefined}
            download="my-year-in-travel.png"
            onClick={(e) => e.stopPropagation()}
            className={`flex items-center gap-2 h-11 px-6 rounded-full font-semibold text-sm text-[#1a1000] bg-gradient-to-br from-[#ffd08a] to-[#ffb25b] ${url ? "" : "opacity-40 pointer-events-none"}`}
          >
            <Download size={16} /> Download poster
          </a>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
