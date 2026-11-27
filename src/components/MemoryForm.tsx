import { useEffect, useRef, useState } from "react";
import { X, ImagePlus, Loader2, Star, MapPin, Search, PlusCircle, Check } from "lucide-react";
import { useStore, type TripChoice } from "../store";
import { MOODS, TYPES, type MemType, type Mood } from "../types";
import { forgetPhoto, savePhotoFile, usePhotoUrl, getPhoto } from "../photos";
import { uploadPhotoToCloud } from "../lib/supabase";
import { countryAt, reverseGeocode, matchLocalCities, searchPlaces, type Place, getDurationDays } from "../geo";
import { PanelShell } from "./PanelShell";

function Thumb({ id, isCover, onSetCover, onRemove }: { id: string; isCover: boolean; onSetCover: () => void; onRemove: () => void }) {
  const url = usePhotoUrl(id);
  return (
    <div
      onClick={onSetCover}
      className={`relative w-16 h-16 rounded-xl bg-white/8 overflow-hidden shrink-0 cursor-pointer border transition-all ${
        isCover ? "border-[#ffd700] shadow-[0_0_12px_rgba(255,215,0,0.35)]" : "border-white/10 hover:border-white/30"
      }`}
      title={isCover ? "Cover photo" : "Click to set as cover photo"}
    >
      {url && <img src={url} alt="" className="w-full h-full object-cover" />}
      {isCover && (
        <span className="absolute bottom-1 left-1 bg-black/80 rounded-full px-1.5 py-0.5 text-[8px] font-bold text-[#ffd700] flex items-center gap-0.5 pointer-events-none">
          <Star size={7} className="fill-[#ffd700]" /> Cover
        </span>
      )}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onRemove();
        }}
        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/80 border border-white/20 grid place-items-center hover:bg-rose-500/80 transition-colors"
      >
        <X size={10} />
      </button>
    </div>
  );
}

const label = "block text-[10px] tracking-[0.22em] uppercase text-white/45 mb-2";
const field = "w-full bg-white/6 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#ffb25b]/70 focus:bg-white/8 transition-colors placeholder:text-white/30";

export default function MemoryForm() {
  const trips = useStore((s) => s.trips);
  // snapshot at mount so the form survives its own exit animation
  const [init] = useState(() => {
    const st = useStore.getState();
    const editing = st.editingId ? st.memories.find((m) => m.id === st.editingId) : undefined;
    const d = st.draft;
    return { editing, draft: d, lat: editing?.lat ?? d?.lat ?? 0, lng: editing?.lng ?? d?.lng ?? 0 };
  });
  const { editing, draft } = init;

  const [coords, setCoords] = useState<{ lat: number; lng: number }>({ lat: init.lat, lng: init.lng });
  const { lat, lng } = coords;

  const [title, setTitle] = useState(editing?.title ?? draft?.title ?? "");
  const [place, setPlace] = useState(editing?.place ?? draft?.place ?? "");
  const [date, setDate] = useState(editing?.date ?? draft?.date ?? new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(editing?.endDate ?? draft?.endDate ?? "");
  const [isRange, setIsRange] = useState(Boolean((editing?.endDate && editing.endDate !== editing.date) || (draft?.endDate && draft.endDate !== draft.date)));
  const [type, setType] = useState<MemType>(editing?.type ?? draft?.type ?? "city");
  const [mood, setMood] = useState<Mood>(editing?.mood ?? draft?.mood ?? "joyful");
  const [note, setNote] = useState(editing?.note ?? draft?.note ?? "");
  const [photos, setPhotos] = useState<string[]>(editing?.photos ?? draft?.photos ?? []);
  const [isCore, setIsCore] = useState<boolean>(editing?.isCore ?? draft?.isCore ?? false);
  const [coverPhoto, setCoverPhoto] = useState<string>(editing?.coverPhoto ?? draft?.coverPhoto ?? "");
  const [busy, setBusy] = useState(false);
  const [tripSel, setTripSel] = useState<string>(
    editing ? (trips.find((t) => t.memoryIds.includes(editing.id))?.id ?? "none") : (draft?.tripSel ?? "none"),
  );
  const [newTrip, setNewTrip] = useState(draft?.newTrip ?? "");
  const [autoMarkedCity, setAutoMarkedCity] = useState<string | null>(null);

  // Autocomplete state
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [remotePlaces, setRemotePlaces] = useState<Place[]>([]);
  const [searchingRemote, setSearchingRemote] = useState(false);
  const searchWrapperRef = useRef<HTMLDivElement>(null);

  const added = useRef<string[]>([]);
  const saved = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const titleTouched = useRef(!!title);

  // Close suggestions when clicking outside
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchWrapperRef.current && !searchWrapperRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  // Autosave draft to store if creating a new memory
  useEffect(() => {
    if (editing) return;
    useStore.setState({
      draft: {
        lat,
        lng,
        open: true,
        title,
        place,
        date,
        endDate: isRange && endDate && endDate >= date ? endDate : undefined,
        type,
        mood,
        note,
        photos,
        isCore,
        coverPhoto,
        tripSel,
        newTrip,
      },
    });
  }, [editing, lat, lng, title, place, date, endDate, isRange, type, mood, note, photos, isCore, coverPhoto, tripSel, newTrip]);

  // Reverse-geocode an initial clicked point if place is empty
  useEffect(() => {
    if (editing || place || (lat === 0 && lng === 0)) return;
    const c = countryAt(lat, lng);
    const ctrl = new AbortController();
    reverseGeocode(lat, lng, ctrl.signal)
      .then((r) => {
        const p = [r.name, r.country].filter(Boolean).join(", ");
        if (p) {
          setPlace(p);
          setAutoMarkedCity(p);
        }
        if (r.name && !titleTouched.current) setTitle(r.name);
      })
      .catch(() => {
        if (c) {
          setPlace(c);
          setAutoMarkedCity(c);
        }
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced online geocoding when typing in Place field
  useEffect(() => {
    if (place.trim().length < 3) {
      setRemotePlaces([]);
      setSearchingRemote(false);
      return;
    }
    setSearchingRemote(true);
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      searchPlaces(place, ctrl.signal)
        .then((res) => setRemotePlaces(res))
        .catch(() => undefined)
        .finally(() => setSearchingRemote(false));
    }, 380);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [place]);

  const selectSuggestedCity = (p: Place) => {
    const formatted = [p.name, p.sub.split(",").pop()?.trim()].filter(Boolean).join(", ");
    setCoords({ lat: p.lat, lng: p.lng });
    setPlace(formatted);
    setAutoMarkedCity(p.name);
    setShowSuggestions(false);

    if (!titleTouched.current || !title.trim()) {
      setTitle(p.name);
      titleTouched.current = true;
    }

    // Automatically fly 3D globe to this exact city!
    useStore.getState().flyTo(p.lat, p.lng, 1.25, 1300);

    // Update draft coordinates so ghost pin moves to this city immediately
    useStore.setState((st) => ({
      draft: st.draft ? { ...st.draft, lat: p.lat, lng: p.lng } : null,
    }));
  };

  // remove orphaned uploads if the user cancels
  useEffect(
    () => () => {
      if (!saved.current) added.current.forEach(forgetPhoto);
    },
    [],
  );

  const addFiles = async (files: FileList | File[]) => {
    setBusy(true);
    const ids: string[] = [];
    for (const f of Array.from(files)) {
      if (!f.type.startsWith("image/")) continue;
      try {
        const id = await savePhotoFile(f);
        ids.push(id);
        // Pre-upload to Supabase Storage in the background immediately
        getPhoto(id).then((blob) => {
          if (blob) uploadPhotoToCloud(id, blob);
        });
      } catch {
        useStore.getState().showToast("Couldn't read " + f.name);
      }
    }
    added.current.push(...ids);
    setPhotos((p) => [...p, ...ids]);
    setBusy(false);
  };

  const submit = async (e?: React.FormEvent, addAnotherCity = false) => {
    if (e) e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    const s = useStore.getState();
    const choice: TripChoice =
      tripSel === "none" ? { kind: "none" } : tripSel === "new" ? { kind: "new", name: newTrip || title } : { kind: "existing", id: tripSel };
    const finalEndDate = isRange && endDate && endDate >= date ? endDate : undefined;
    const data = {
      title: title.trim(),
      place: place.trim() || undefined,
      lat,
      lng,
      date,
      endDate: finalEndDate,
      note: note.trim(),
      type,
      mood,
      photos,
      isCore,
      coverPhoto: coverPhoto || photos[0],
    };
    saved.current = true;

    try {
      if (editing) {
        editing.photos.filter((p) => !photos.includes(p) && !p.startsWith("sample:")).forEach(forgetPhoto);
        await s.updateMemory(editing.id, data, choice);
        s.closeForm();
        s.select(editing.id);
        s.showToast(`Updated “${data.title}” ✦`);
      } else {
        const id = await s.addMemory(data, choice);
        if (addAnotherCity) {
          // Keep form open for next stop in this trip
          const updatedTrips = useStore.getState().trips;
          const targetTrip = choice.kind === "new" ? updatedTrips[updatedTrips.length - 1] : updatedTrips.find((t) => t.id === choice.id);
          if (targetTrip) {
            setTripSel(targetTrip.id);
            setNewTrip("");
          }
          setTitle("");
          setPlace("");
          setEndDate("");
          setIsRange(false);
          setNote("");
          setPhotos([]);
          setCoverPhoto("");
          setAutoMarkedCity(null);
          titleTouched.current = false;
          saved.current = false;
          s.showToast(`Saved “${data.title}”! Enter next city ✈️`);
        } else {
          s.closeForm();
          s.select(id);
          s.showToast(`Saved “${data.title}” ✦`);
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const close = () => useStore.getState().closeForm();
  const color = TYPES[type].color;

  // Local city matches
  const localMatches = matchLocalCities(place, 6);
  const seenLocal = new Set(localMatches.map((c) => c.name.toLowerCase()));
  const extraMatches = remotePlaces.filter((r) => !seenLocal.has(r.name.toLowerCase())).slice(0, 5);
  const allSuggestions = [...localMatches, ...extraMatches];

  return (
    <PanelShell color={color}>
      <form onSubmit={(e) => submit(e, false)} className="space-y-5">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-[11px] tracking-[0.28em] uppercase text-white/45">{editing ? "Edit memory" : "New memory"}</div>
            <h2 className="font-display italic text-3xl mt-1">{editing ? "Rewrite the story" : "Drop a pin"}</h2>
            <div className="text-xs text-white/50 mt-1 tabular-nums flex items-center gap-1.5 flex-wrap">
              <span>{lat.toFixed(2)}°, {lng.toFixed(2)}°</span>
              {countryAt(lat, lng) && <span>· {countryAt(lat, lng)}</span>}
              {autoMarkedCity && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-medium flex items-center gap-1 border border-emerald-500/30">
                  <Check size={10} /> Auto-marked on globe
                </span>
              )}
            </div>
          </div>
          <button type="button" onClick={close} className="w-9 h-9 grid place-items-center rounded-full hover:bg-white/10 text-white/70" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {/* City Autocomplete Field */}
        <div ref={searchWrapperRef} className="relative">
          <label className={label}>
            City / Location <span className="text-[#ffb25b] lowercase tracking-normal">(type name to auto-mark globe)</span>
          </label>
          <div className="relative">
            <input
              className={field + " pr-9"}
              placeholder="e.g. Kyoto, Paris, Jaipur, Bali…"
              value={place}
              onFocus={() => setShowSuggestions(true)}
              onChange={(e) => {
                setPlace(e.target.value);
                setShowSuggestions(true);
              }}
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none">
              {searchingRemote ? (
                <span className="w-3.5 h-3.5 block rounded-full border-2 border-white/20 border-t-[#ffb25b] animate-spin" />
              ) : (
                <Search size={14} />
              )}
            </div>
          </div>

          {/* Autocomplete Dropdown */}
          {showSuggestions && place.trim().length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 z-50 max-h-52 overflow-y-auto no-scrollbar rounded-2xl glass-panel bg-[#0d1326]/95 border border-white/20 shadow-2xl p-1.5 backdrop-blur-xl">
              {allSuggestions.length > 0 ? (
                allSuggestions.map((p, idx) => (
                  <button
                    key={p.name + idx}
                    type="button"
                    onClick={() => selectSuggestedCity(p)}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left rounded-xl hover:bg-white/10 active:bg-white/15 transition-colors group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 h-6 rounded-lg bg-[#ffb25b]/15 text-[#ffb25b] grid place-items-center shrink-0">
                        <MapPin size={13} />
                      </span>
                      <div className="truncate">
                        <span className="text-xs font-semibold text-white group-hover:text-[#ffb25b] transition-colors">
                          {p.name}
                        </span>
                        <span className="text-[11px] text-white/45 ml-1.5 truncate">
                          {p.sub}
                        </span>
                      </div>
                    </div>
                    <span className="text-[9.5px] tabular-nums text-white/30 shrink-0 font-mono">
                      {p.lat.toFixed(1)}°, {p.lng.toFixed(1)}°
                    </span>
                  </button>
                ))
              ) : !searchingRemote ? (
                <div className="p-3 text-center text-xs text-white/40">
                  No matching cities found. Keep typing to search global map…
                </div>
              ) : null}
            </div>
          )}
        </div>

        <div>
          <label className={label}>Title</label>
          <input
            className={field}
            placeholder="Moment title (e.g. Lost in the bamboo groves)"
            value={title}
            onChange={(e) => {
              titleTouched.current = true;
              setTitle(e.target.value);
            }}
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-[10px] tracking-[0.22em] uppercase text-white/45">
              {isRange ? "Trip Dates (Start – End)" : "Date"}
            </label>
            <button
              type="button"
              onClick={() => {
                const next = !isRange;
                setIsRange(next);
                if (next && !endDate) setEndDate(date);
              }}
              className="text-[11px] text-[#ffb25b] hover:text-[#ffd08a] transition-colors flex items-center gap-1 font-medium cursor-pointer"
            >
              {isRange ? "Switch to single day" : "+ Add date range (multi-day trip)"}
            </button>
          </div>

          {!isRange ? (
            <input
              type="date"
              className={field}
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                if (endDate && endDate < e.target.value) setEndDate(e.target.value);
              }}
            />
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="text-[10px] text-white/50 block mb-1">Start Date</span>
                <input
                  type="date"
                  className={field}
                  value={date}
                  onChange={(e) => {
                    const newStart = e.target.value;
                    setDate(newStart);
                    if (endDate && endDate < newStart) {
                      setEndDate(newStart);
                    }
                  }}
                />
              </div>
              <div>
                <span className="text-[10px] text-white/50 block mb-1">
                  End Date {endDate && endDate >= date && (
                    <span className="text-[#ffb25b] font-medium ml-1">
                      ({getDurationDays(date, endDate)} {getDurationDays(date, endDate) === 1 ? "day" : "days"})
                    </span>
                  )}
                </span>
                <input
                  type="date"
                  min={date}
                  className={field}
                  value={endDate || date}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>
          )}
        </div>

        <div>
          <label className={label}>Pin type</label>
          <div className="grid grid-cols-4 gap-2">
            {(Object.keys(TYPES) as MemType[]).map((k) => (
              <button
                type="button"
                key={k}
                onClick={() => setType(k)}
                className="rounded-2xl py-2.5 text-[11px] border transition-all"
                style={{
                  borderColor: type === k ? TYPES[k].color : "rgba(255,255,255,0.1)",
                  background: type === k ? TYPES[k].color + "22" : "rgba(255,255,255,0.04)",
                  boxShadow: type === k ? `0 0 18px ${TYPES[k].color}44` : "none",
                }}
              >
                <span className="block text-lg leading-none mb-1">{TYPES[k].glyph}</span>
                {TYPES[k].label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className={label}>Mood</label>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(MOODS) as Mood[]).map((k) => (
              <button
                type="button"
                key={k}
                onClick={() => setMood(k)}
                className={`px-3 py-1.5 rounded-full text-xs border transition-colors ${mood === k ? "bg-white/90 text-[#0b1020] border-white" : "border-white/15 text-white/70 hover:bg-white/8"}`}
              >
                {MOODS[k].emoji} {MOODS[k].label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className={label}>Note</label>
          <textarea className={field + " resize-none font-display text-[15px]"} rows={3} placeholder="A few lines you'll want to remember…" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>

        <div>
          <label className={label}>Photos</label>
          <div
            className="flex gap-2 items-center overflow-x-auto no-scrollbar"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              addFiles(e.dataTransfer.files);
            }}
          >
            {photos.map((p) => (
              <Thumb
                key={p}
                id={p}
                isCover={p === (coverPhoto || photos[0])}
                onSetCover={() => setCoverPhoto(p)}
                onRemove={() => {
                  setPhotos((x) => x.filter((y) => y !== p));
                  if (coverPhoto === p) setCoverPhoto("");
                }}
              />
            ))}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-16 h-16 shrink-0 rounded-xl border border-dashed border-white/25 grid place-items-center text-white/50 hover:text-white hover:border-white/50 transition-colors"
            >
              {busy ? <Loader2 size={18} className="animate-spin" /> : <ImagePlus size={18} />}
            </button>
          </div>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => e.target.files && addFiles(e.target.files)} />
          <p className="text-[11px] text-white/35 mt-2">Saved automatically to Supabase. Click a photo to set as cover.</p>
        </div>

        <div className="flex items-center justify-between p-3.5 rounded-2xl border border-white/10 bg-white/4">
          <div className="flex items-center gap-3">
            <span className={`w-8 h-8 rounded-full grid place-items-center transition-colors ${isCore ? "bg-[#ffd700]/20 text-[#ffd700] border border-[#ffd700]/40" : "bg-white/8 text-white/50 border border-white/10"}`}>
              <Star size={16} className={isCore ? "fill-[#ffd700]" : ""} />
            </span>
            <div>
              <div className="text-sm font-medium text-white flex items-center gap-1.5">
                Core Memory
                {isCore && <span className="text-[10px] px-1.5 py-0.2 rounded bg-[#ffd700]/20 text-[#ffd700] font-semibold">STARRED</span>}
              </div>
              <div className="text-[11px] text-white/40">Gives this pin a glowing gold ring on the globe</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsCore(!isCore)}
            className={`w-10 h-6 rounded-full p-0.5 transition-colors ${isCore ? "bg-[#ffd700]" : "bg-white/15"}`}
            aria-label="Toggle Core Memory"
          >
            <span className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${isCore ? "translate-x-4" : ""}`} />
          </button>
        </div>

        <div>
          <label className={label}>Trip & route</label>
          <select className={field} value={tripSel} onChange={(e) => setTripSel(e.target.value)}>
            <option value="none">No route — standalone pin</option>
            {trips.map((t) => (
              <option key={t.id} value={t.id}>
                Add to “{t.name}” ({t.memoryIds.length} stops)
              </option>
            ))}
            <option value="new">＋ Start a new multi-city trip…</option>
          </select>
          {tripSel === "new" && (
            <input
              className={field + " mt-2"}
              placeholder="Trip name (e.g. Japan Spring Tour, Summer Eurotrip)"
              value={newTrip}
              onChange={(e) => setNewTrip(e.target.value)}
            />
          )}
          <p className="text-[11px] text-white/35 mt-2">
            Multi-city trips show as one center pin that expands into all stops when clicked!
          </p>
        </div>

        <div className="space-y-2 pt-2">
          <div className="flex gap-2.5">
            <button
              type="submit"
              disabled={busy || !title.trim()}
              className="flex-1 h-11 rounded-full font-semibold text-sm text-[#1a1000] bg-gradient-to-br from-[#ffd08a] to-[#ffb25b] shadow-[0_0_28px_rgba(255,178,91,0.35)] disabled:opacity-40 disabled:shadow-none active:scale-[0.98] transition-all flex items-center justify-center gap-2"
            >
              {busy ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Saving...
                </>
              ) : editing ? (
                "Save changes"
              ) : (
                "Save memory"
              )}
            </button>
            <button type="button" onClick={close} className="h-11 px-5 rounded-full text-sm text-white/70 hover:bg-white/10">
              Cancel
            </button>
          </div>

          {!editing && (
            <button
              type="button"
              disabled={!title.trim()}
              onClick={() => submit(undefined, true)}
              className="w-full flex items-center justify-center gap-2 h-10 rounded-full text-xs font-medium glass hover:bg-white/15 text-white/90 border border-white/15 active:scale-[0.98] transition-all disabled:opacity-40"
            >
              <PlusCircle size={14} className="text-[#ffb25b]" />
              Save & add another city to this trip
            </button>
          )}
        </div>
      </form>
    </PanelShell>
  );
}
