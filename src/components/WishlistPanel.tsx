import { useEffect, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { Bookmark, MapPin, Plus, Search, Trash2, X, Check } from "lucide-react";
import { PanelShell } from "./PanelShell";
import { useStore } from "../store";
import { CITIES, searchPlaces, type Place } from "../geo";

export default function WishlistPanel() {
  const open = useStore((s) => s.wishlistOpen);
  const wishlist = useStore((s) => s.wishlist);
  const setWishlistOpen = useStore((s) => s.setWishlistOpen);
  const addWishlistPlace = useStore((s) => s.addWishlistPlace);
  const removeWishlistPlace = useStore((s) => s.removeWishlistPlace);

  const [q, setQ] = useState("");
  const [target, setTarget] = useState("");
  const [note, setNote] = useState("");
  const [extra, setExtra] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);

  const needle = q.trim().toLowerCase();
  const local = needle
    ? CITIES.filter((c) => (c.name + " " + c.sub).toLowerCase().includes(needle)).slice(0, 5)
    : [];

  useEffect(() => {
    if (q.trim().length < 2) {
      setExtra([]);
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      searchPlaces(q, ctrl.signal)
        .then((res) => setExtra(res.filter((r) => !local.some((l) => l.name === r.name))))
        .catch(() => {})
        .finally(() => setLoading(false));
    }, 300);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q]);

  const handleAdd = (p: Place) => {
    addWishlistPlace({
      name: p.name,
      country: p.sub || undefined,
      lat: p.lat,
      lng: p.lng,
      target: target.trim() || undefined,
      note: note.trim() || undefined,
    });
    setQ("");
    setTarget("");
    setNote("");
    setExtra([]);
  };

  const handleMarkVisited = (w: (typeof wishlist)[number]) => {
    setWishlistOpen(false);
    useStore.getState().setDraft({
      lat: w.lat,
      lng: w.lng,
      title: w.name,
      place: w.country ? `${w.name}, ${w.country}` : w.name,
      note: w.note || "",
      open: true,
    });
    useStore.getState().flyTo(w.lat, w.lng, 1.3, 1100);
  };

  const uniqueCountries = new Set(wishlist.map((w) => w.country).filter(Boolean)).size;

  return (
    <AnimatePresence>
      {open && (
        <PanelShell color="#a78bfa">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[#c4b5fd]">
              <Bookmark size={18} />
              <span className="text-[11px] tracking-[0.25em] uppercase font-semibold">Bucket List</span>
            </div>
            <button
              type="button"
              onClick={() => setWishlistOpen(false)}
              className="w-9 h-9 grid place-items-center rounded-full hover:bg-white/10 text-white/70"
              aria-label="Close bucket list"
            >
              <X size={18} />
            </button>
          </div>

          <h2 className="font-display italic text-3xl text-white mt-3">Places to Visit</h2>
          <p className="text-xs text-white/55 mt-1">
            Future trips & dream destinations — hidden from your main journal until you toggle this view.
          </p>

          {wishlist.length > 0 && (
            <div className="mt-4 flex items-center gap-2 text-[11px] text-white/65">
              <span className="px-2.5 py-1 rounded-full bg-[#a78bfa]/15 border border-[#a78bfa]/35 text-[#c4b5fd] font-medium">
                {wishlist.length} {wishlist.length === 1 ? "place" : "places"}
              </span>
              {uniqueCountries > 0 && (
                <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10">
                  {uniqueCountries} {uniqueCountries === 1 ? "country" : "countries"}
                </span>
              )}
            </div>
          )}

          {/* Add to Bucket List */}
          <div className="mt-5 p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-2.5">
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-black/25 border border-white/10">
              <Search size={14} className="text-white/45 shrink-0" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search a city or country to wishlist…"
                className="flex-1 bg-transparent outline-none text-xs text-white placeholder:text-white/35"
              />
              {loading && <span className="w-3 h-3 rounded-full border-2 border-white/30 border-t-[#c4b5fd] animate-spin" />}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                placeholder="When? (e.g. 2027, Spring)"
                className="px-3 py-1.5 rounded-xl bg-black/25 border border-white/10 outline-none text-[11px] text-white placeholder:text-white/35"
              />
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Short note (optional)"
                className="px-3 py-1.5 rounded-xl bg-black/25 border border-white/10 outline-none text-[11px] text-white placeholder:text-white/35"
              />
            </div>

            {needle && (
              <div className="max-h-44 overflow-y-auto no-scrollbar rounded-xl bg-black/35 border border-white/10 divide-y divide-white/5">
                {[...local, ...extra].map((p, i) => (
                  <button
                    key={p.name + i}
                    type="button"
                    onClick={() => handleAdd(p)}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-[#a78bfa]/15 transition-colors"
                  >
                    <span className="min-w-0">
                      <span className="block text-xs text-white truncate">{p.name}</span>
                      <span className="block text-[10px] text-white/45 truncate">{p.sub}</span>
                    </span>
                    <Plus size={14} className="text-[#c4b5fd] shrink-0" />
                  </button>
                ))}
                {!local.length && !extra.length && !loading && (
                  <p className="px-3 py-2.5 text-[11px] text-white/45">No matching places found…</p>
                )}
              </div>
            )}
          </div>

          {/* Saved Wishlist Items */}
          <div className="mt-6 space-y-2.5">
            {wishlist.length === 0 ? (
              <div className="text-center py-10 px-4 rounded-2xl border border-dashed border-white/10 text-white/45 text-xs">
                Your bucket list is empty. Search a city or country above to plan future journeys.
              </div>
            ) : (
              wishlist.map((w) => (
                <div
                  key={w.id}
                  className="group p-3.5 rounded-2xl bg-white/5 hover:bg-white/8 border border-white/10 transition-all"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => useStore.getState().flyTo(w.lat, w.lng, 0.9, 1200)}
                      className="text-left min-w-0 flex-1"
                    >
                      <div className="flex items-center gap-1.5 text-sm font-medium text-white">
                        <MapPin size={13} className="text-[#c4b5fd] shrink-0" />
                        <span className="truncate">{w.name}</span>
                      </div>
                      {w.country && <div className="text-[11px] text-white/50 ml-4.5 truncate">{w.country}</div>}
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleMarkVisited(w)}
                        title="Mark as visited (create memory)"
                        className="px-2 py-1 rounded-lg bg-[#a78bfa]/15 hover:bg-[#a78bfa]/30 text-[#c4b5fd] text-[10px] font-medium flex items-center gap-1 transition-colors"
                      >
                        <Check size={11} /> Visited
                      </button>
                      <button
                        type="button"
                        onClick={() => removeWishlistPlace(w.id)}
                        title="Remove from bucket list"
                        className="p-1.5 rounded-lg hover:bg-red-500/20 text-white/40 hover:text-red-300 transition-colors"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  {(w.target || w.note) && (
                    <div className="mt-2 ml-4.5 flex items-center gap-2 flex-wrap text-[11px]">
                      {w.target && (
                        <span className="px-2 py-0.5 rounded-full bg-[#a78bfa]/15 text-[#c4b5fd] border border-[#a78bfa]/30 font-medium">
                          {w.target}
                        </span>
                      )}
                      {w.note && <span className="text-white/65">{w.note}</span>}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </PanelShell>
      )}
    </AnimatePresence>
  );
}
