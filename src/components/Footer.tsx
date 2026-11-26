import { useEffect, useState, useRef } from "react";
import { Download, Upload, Image as ImageIcon, HardDrive, RefreshCcw, ShieldCheck, Heart } from "lucide-react";
import { useStore } from "../store";
import { computeStats, sortMemories } from "../derive";
import { formatKm } from "../geo";

export default function Footer() {
  const memories = useStore((s) => s.memories);
  const trips = useStore((s) => s.trips);
  const fileRef = useRef<HTMLInputElement>(null);
  const [storageInfo, setStorageInfo] = useState<{ usedMb: string; quotaMb: string; percent: number }>({
    usedMb: "0",
    quotaMb: "1000",
    percent: 0,
  });

  // Calculate browser storage usage
  useEffect(() => {
    if (navigator.storage && navigator.storage.estimate) {
      navigator.storage.estimate().then((est) => {
        const used = est.usage ? est.usage / (1024 * 1024) : 0;
        const quota = est.quota ? est.quota / (1024 * 1024) : 1000;
        const pct = Math.min(100, Math.round((used / quota) * 100));
        setStorageInfo({
          usedMb: used.toFixed(1),
          quotaMb: Math.round(quota).toLocaleString(),
          percent: Math.max(1, pct),
        });
      });
    }
  }, [memories]);

  const stats = computeStats(memories, trips);
  const sorted = sortMemories(memories);
  const firstYear = sorted.length ? sorted[0].date.slice(0, 4) : new Date().getFullYear();
  const lastYear = sorted.length ? sorted[sorted.length - 1].date.slice(0, 4) : firstYear;

  const totalPhotos = memories.reduce((acc, m) => acc + m.photos.length, 0);

  return (
    <footer className="relative z-10 border-t border-white/10 bg-[#02040b] text-white/70 py-16 px-4 sm:px-8">
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 sm:gap-14 pb-12 border-b border-white/10">
          {/* Brand & Recap */}
          <div>
            <div className="font-display italic text-2xl text-white">Wayfarer</div>
            <div className="text-[11px] tracking-[0.25em] uppercase text-white/40 mt-1">
              Travel Journal Globe
            </div>
            <p className="mt-4 text-xs sm:text-sm text-white/60 leading-relaxed">
              Your journeys, mapped across the Earth. An offline-first personal archive designed to keep your memories vivid for a lifetime.
            </p>

            <div className="mt-5 flex items-center gap-2 text-xs text-[#ffb25b] font-medium">
              <span>{firstYear === lastYear ? firstYear : `${firstYear}–${lastYear}`} Recap:</span>
              <span>{stats.countries.length} countries</span> ·
              <span>{formatKm(stats.km)} km</span>
            </div>
          </div>

          {/* Offline Storage Meter */}
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white">
              <HardDrive size={14} className="text-[#ffb25b]" /> Offline Storage Meter
            </div>
            <p className="mt-2 text-xs text-white/50">
              All photos are compressed and encrypted locally inside your browser's IndexedDB.
            </p>

            <div className="mt-4 p-4 rounded-2xl glass border border-white/10">
              <div className="flex justify-between text-xs mb-2">
                <span className="text-white/80">{totalPhotos} photos preserved</span>
                <span className="text-[#ffb25b] font-medium">{storageInfo.usedMb} MB used</span>
              </div>
              <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#ffd08a] to-[#ffb25b] transition-all duration-500"
                  style={{ width: `${Math.max(5, Math.min(100, Number(storageInfo.usedMb) * 2))}%` }}
                />
              </div>
              <div className="mt-2 text-[10px] text-white/40 flex justify-between">
                <span>0 MB</span>
                <span>Cap: 1 GB (approx. 2,000 photos)</span>
              </div>
            </div>
          </div>

          {/* Backup & Actions */}
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white">
              <ShieldCheck size={14} className="text-emerald-400" /> Backup & Export
            </div>
            <p className="mt-2 text-xs text-white/50">
              Your data belongs to you. Export your complete journal anytime with photos included.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => useStore.getState().exportData()}
                className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl glass hover:bg-white/10 text-xs text-white font-medium transition-colors"
              >
                <Download size={13} /> Export JSON
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl glass hover:bg-white/10 text-xs text-white font-medium transition-colors"
              >
                <Upload size={13} /> Import JSON
              </button>
              <button
                type="button"
                onClick={() => useStore.setState({ poster: true })}
                className="col-span-2 flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-gradient-to-br from-[#ffd08a] to-[#ffb25b] text-[#1a1000] text-xs font-semibold hover:brightness-105 transition-all shadow-[0_0_20px_rgba(255,178,91,0.25)]"
              >
                <ImageIcon size={14} /> Generate Printable Poster
              </button>
            </div>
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
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-white/40 gap-4">
          <div className="flex items-center gap-1.5">
            Crafted for explorers with <Heart size={12} className="text-rose-400 fill-rose-400" /> · Offline-first
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => useStore.getState().resetSample()}
              className="hover:text-white transition-colors flex items-center gap-1.5"
            >
              <RefreshCcw size={11} /> Restore sample trips
            </button>
            <a
              href="#root"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="hover:text-white transition-colors"
            >
              Back to top ↑
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
