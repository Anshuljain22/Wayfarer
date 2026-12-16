import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Memory, Trip, WishlistPlace } from "./types";
import { SAMPLE_MEMORIES, SAMPLE_TRIPS } from "./sample";
import { sortMemories } from "./derive";
import { blobToDataUrl, clearPhotos, dataUrlToBlob, forgetPhoto, getPhoto, putPhoto } from "./photos";
import {
  saveMemoryToCloud,
  deleteMemoryFromCloud,
  fetchMemoriesFromCloud,
  syncLocalMemoriesToCloud,
  saveWishlistToCloud,
  getAuthenticatedUser,
  onAuthStateChange,
  isSupabaseConfigured,
  type AuthUserSummary,
} from "./lib/supabase";

export type TripChoice = { kind: "none" } | { kind: "existing"; id: string } | { kind: "new"; name: string };
export interface Draft {
  lat: number;
  lng: number;
  open: boolean;
  title?: string;
  place?: string;
  date?: string;
  endDate?: string;
  note?: string;
  type?: Memory["type"];
  mood?: Memory["mood"];
  photos?: string[];
  isCore?: boolean;
  coverPhoto?: string;
  tripSel?: string;
  newTrip?: string;
}
export interface Prefs {
  daynight: boolean;
  scratch: boolean;
  stats: boolean;
  autorotate: boolean;
  clusterTrips: boolean;
}

export interface ToastInfo {
  msg: string;
  undoAction?: () => void;
}

const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);

let pendingUndo: { memory: Memory; trips: Trip[] } | null = null;
let finalizeDeleteTimer: ReturnType<typeof setTimeout> | undefined;

interface State {
  cloudLoaded: boolean;
  memories: Memory[];
  trips: Trip[];
  wishlist: WishlistPlace[];
  prefs: Prefs;

  selectedId: string | null;
  draft: Draft | null;
  editingId: string | null;
  pickMode: boolean;
  cutoff: number | null;
  playing: boolean;
  playIndex: number;
  fly: { lat: number; lng: number; alt: number; ms: number; k: number } | null;
  lightbox: { photos: string[]; index: number } | null;
  poster: boolean;
  toast: ToastInfo | null;
  popover: "search" | "mode" | null;
  authModal: boolean;
  wishlistOpen: boolean;
  user: AuthUserSummary | null;
  expandedTripId: string | null;
  activePlaceKey: string | null;
  scrollActiveId: string | null;

  flyTo: (lat: number, lng: number, alt?: number, ms?: number) => void;
  select: (id: string | null) => void;
  setExpandedTrip: (id: string | null) => void;
  setActivePlaceKey: (key: string | null) => void;
  setScrollActiveId: (id: string | null) => void;
  setDraft: (d: Draft | null) => void;
  setPickMode: (v: boolean) => void;
  setPopover: (p: State["popover"]) => void;
  setAuthModal: (open: boolean) => void;
  setWishlistOpen: (open: boolean) => void;
  addWishlistPlace: (p: Omit<WishlistPlace, "id" | "createdAt">) => void;
  removeWishlistPlace: (id: string) => void;
  setPref: <K extends keyof Prefs>(k: K, v: Prefs[K]) => void;
  startEdit: (id: string) => void;
  closeForm: () => void;
  addMemory: (m: Omit<Memory, "id">, trip: TripChoice) => Promise<string>;
  updateMemory: (id: string, m: Omit<Memory, "id">, trip: TripChoice) => Promise<void>;
  deleteMemory: (id: string) => Promise<void>;
  undoDelete: () => void;
  toggleCore: (id: string) => void;
  showToast: (msg: string, undoAction?: () => void) => void;
  resetSample: () => void;
  clearAll: () => void;
  importData: (json: string) => Promise<void>;
  exportData: () => Promise<void>;
  initCloudSync: () => Promise<void>;
}

function insertInTrip(trip: Trip, m: Memory, others: Memory[]): Trip {
  const byId = new Map(others.map((x) => [x.id, x]));
  const idx = trip.memoryIds.findIndex((id) => (byId.get(id)?.date ?? "") > m.date);
  const ids = [...trip.memoryIds];
  if (idx < 0) ids.push(m.id);
  else ids.splice(idx, 0, m.id);
  return { ...trip, memoryIds: ids };
}

function place(trips: Trip[], m: Memory, others: Memory[], choice: TripChoice): Trip[] {
  if (choice.kind === "none") return trips;
  if (choice.kind === "new") return [...trips, { id: "t" + uid(), name: choice.name.trim() || "Untitled trip", memoryIds: [m.id] }];
  return trips.map((t) => (t.id === choice.id ? insertInTrip(t, m, others) : t));
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      cloudLoaded: false,
      memories: [],
      trips: [],
      wishlist: [],
      prefs: { daynight: true, scratch: false, stats: true, autorotate: true, clusterTrips: true },

      selectedId: null,
      draft: null,
      editingId: null,
      pickMode: false,
      cutoff: null,
      playing: false,
      playIndex: -1,
      fly: null,
      lightbox: null,
      poster: false,
      toast: null,
      popover: null,
      authModal: false,
      wishlistOpen: false,
      user: null,
      expandedTripId: null,
      activePlaceKey: null,
      scrollActiveId: null,

      flyTo: (lat, lng, alt = 1.15, ms = 1600) =>
        set((s) => ({ fly: { lat, lng, alt, ms, k: (s.fly?.k ?? 0) + 1 } })),

      select: (id) => {
        stopPlay();
        if (!id) return set({ selectedId: null });
        const m = get().memories.find((x) => x.id === id);
        if (!m) return;
        const trip = get().trips.find((t) => t.memoryIds.includes(id));
        set({
          selectedId: id,
          draft: null,
          editingId: null,
          pickMode: false,
          popover: null,
          activePlaceKey: null,
          wishlistOpen: false,
          expandedTripId: trip ? trip.id : get().expandedTripId,
        });
        get().flyTo(m.lat, m.lng, 1.1, 1500);
      },

      setExpandedTrip: (id) => set({ expandedTripId: id }),
      setActivePlaceKey: (key) => set({ activePlaceKey: key }),
      setScrollActiveId: (id) => set({ scrollActiveId: id }),

      setDraft: (d) => set({ draft: d, selectedId: d ? null : get().selectedId, editingId: null, popover: null, activePlaceKey: null }),
      setPickMode: (v) => set({ pickMode: v, popover: null, activePlaceKey: null, ...(v ? { selectedId: null, draft: null, editingId: null } : {}) }),
      setPopover: (p) => set({ popover: p, ...(p ? { pickMode: false } : {}) }),
      setAuthModal: (open) => set({ authModal: open }),
      setWishlistOpen: (open) =>
        set((s) => ({
          wishlistOpen: open,
          ...(open ? { selectedId: null, draft: null, editingId: null, popover: null, pickMode: false, activePlaceKey: null } : {}),
        })),
      addWishlistPlace: (p) => {
        const next: WishlistPlace = { ...p, id: "w" + uid(), createdAt: new Date().toISOString() };
        const updated = [next, ...get().wishlist];
        set({ wishlist: updated });
        saveWishlistToCloud(updated);
        get().flyTo(next.lat, next.lng, 1.1, 1300);
        get().showToast(`Added ${next.name} to Bucket List`);
      },
      removeWishlistPlace: (id) => {
        const updated = get().wishlist.filter((w) => w.id !== id);
        set({ wishlist: updated });
        saveWishlistToCloud(updated);
      },
      setPref: (k, v) => set((s) => ({ prefs: { ...s.prefs, [k]: v } })),

      startEdit: (id) => set({ editingId: id, draft: null }),
      closeForm: () => set({ draft: null, editingId: null }),

      addMemory: async (m, choice) => {
        const now = new Date().toISOString();
        const mem: Memory = {
          ...m,
          id: "m" + uid(),
          isCore: m.isCore ?? false,
          coverPhoto: m.coverPhoto ?? m.photos[0],
          createdAt: now,
          updatedAt: now,
        };
        const { memories, trips } = get();
        const nextTrips = place(trips, mem, memories, choice);
        set({ memories: [...memories, mem], trips: nextTrips });
        // Automatically save to Supabase cloud in background
        saveMemoryToCloud(mem, nextTrips).catch((err) => console.warn("Autosave notice:", err));
        return mem.id;
      },

      updateMemory: async (id, m, choice) => {
        const { memories, trips } = get();
        const existing = memories.find((x) => x.id === id);
        const now = new Date().toISOString();
        const mem: Memory = {
          ...m,
          id,
          isCore: m.isCore ?? existing?.isCore ?? false,
          coverPhoto: m.coverPhoto ?? m.photos[0] ?? existing?.coverPhoto,
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
        };
        const others = memories.filter((x) => x.id !== id);
        const stripped = trips
          .map((t) => ({ ...t, memoryIds: t.memoryIds.filter((x) => x !== id) }))
          .filter((t) => t.memoryIds.length > 0);
        // keep an existing trip alive even if it only contained this memory
        const keep = choice.kind === "existing" && !stripped.find((t) => t.id === choice.id)
          ? [...stripped, { ...(trips.find((t) => t.id === choice.id) as Trip), memoryIds: [] }]
          : stripped;
        const nextTrips = place(keep, mem, others, choice);
        set({ memories: [...others, mem], trips: nextTrips });
        // Automatically update Supabase cloud in background
        saveMemoryToCloud(mem, nextTrips).catch((err) => console.warn("Autoupdate notice:", err));
      },

      deleteMemory: async (id) => {
        const { memories, trips } = get();
        const mem = memories.find((m) => m.id === id);
        if (!mem) return;

        // Save state for undo buffer
        pendingUndo = {
          memory: { ...mem },
          trips: trips.map((t) => ({ ...t, memoryIds: [...t.memoryIds] })),
        };

        if (finalizeDeleteTimer) clearTimeout(finalizeDeleteTimer);
        finalizeDeleteTimer = setTimeout(() => {
          if (pendingUndo?.memory.id === id) {
            pendingUndo.memory.photos.forEach((p) => !p.startsWith("sample:") && forgetPhoto(p));
            pendingUndo = null;
          }
        }, 7000);

        set({
          memories: memories.filter((m) => m.id !== id),
          trips: trips
            .map((t) => ({ ...t, memoryIds: t.memoryIds.filter((x) => x !== id) }))
            .filter((t) => t.memoryIds.length > 0),
          selectedId: null,
          editingId: null,
        });

        deleteMemoryFromCloud(id).catch((err) => console.warn("Autodelete notice:", err));
        get().showToast(`Deleted “${mem.title}”`, () => get().undoDelete());
      },

      undoDelete: () => {
        if (!pendingUndo) return;
        const { memory, trips: prevTrips } = pendingUndo;
        if (finalizeDeleteTimer) clearTimeout(finalizeDeleteTimer);
        pendingUndo = null;

        const { memories } = get();
        set({
          memories: [...memories, memory],
          trips: prevTrips,
          selectedId: memory.id,
        });
        saveMemoryToCloud(memory, prevTrips);
        get().showToast(`Restored “${memory.title}”`);
      },

      toggleCore: (id) => {
        const { memories } = get();
        const m = memories.find((x) => x.id === id);
        if (!m) return;
        const nextIsCore = !m.isCore;
        const now = new Date().toISOString();
        const updatedMem = { ...m, isCore: nextIsCore, updatedAt: now };
        set({
          memories: memories.map((x) => (x.id === id ? updatedMem : x)),
        });
        saveMemoryToCloud(updatedMem);
        get().showToast(nextIsCore ? "Marked as core memory ⭐" : "Removed from core memories");
      },

      initCloudSync: async () => {
        // Purge any lingering sample data so user starts with a clean slate
        const currentMems = get().memories;
        if (currentMems.some((m) => m.id.startsWith("m-") || m.photos.some((p) => p.startsWith("sample:")))) {
          set({ memories: [], trips: [] });
        }

        if (!isSupabaseConfigured) {
          set({ cloudLoaded: true });
          return;
        }

        try {
          const authUser = await getAuthenticatedUser();
          set({ user: authUser });

          const cloud = await fetchMemoriesFromCloud();
          const localMems = get().memories;
          const localTrips = get().trips;

          if (cloud && cloud.memories.length > 0) {
            if (authUser) {
              // Authenticated owner: merge any unsynced local memories to cloud
              const cloudIds = new Set(cloud.memories.map((m) => m.id));
              const unsynced = localMems.filter((m) => !cloudIds.has(m.id));

              if (unsynced.length > 0) {
                for (const mem of unsynced) {
                  await saveMemoryToCloud(mem);
                }
                const merged = [...cloud.memories, ...unsynced];
                set({
                  memories: merged,
                  trips: cloud.trips.length > 0 ? cloud.trips : localTrips,
                  wishlist: cloud.wishlist.length > 0 ? cloud.wishlist : get().wishlist,
                });
              } else {
                set({
                  memories: cloud.memories,
                  trips: cloud.trips.length > 0 ? cloud.trips : localTrips,
                  wishlist: cloud.wishlist.length > 0 ? cloud.wishlist : get().wishlist,
                });
              }
            } else {
              // Public visitor: hydrate public showcase memories (read-only)
              set({ memories: cloud.memories, trips: cloud.trips.length > 0 ? cloud.trips : localTrips });
            }
          } else if (authUser && localMems.length > 0) {
            // Cloud is currently empty and owner is signed in -> push local memories to cloud
            await syncLocalMemoriesToCloud(localMems, localTrips);
          }
        } catch (err) {
          console.warn("Cloud sync init notice:", err);
        } finally {
          set({ cloudLoaded: true });
        }
      },

      showToast: (msg, undoAction) => {
        set({ toast: { msg, undoAction } });
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => set({ toast: null }), undoAction ? 6000 : 2800);
      },

      resetSample: () => {
        stopPlay();
        clearPhotos();
        set({ memories: SAMPLE_MEMORIES, trips: SAMPLE_TRIPS, selectedId: null, draft: null, editingId: null, popover: null });
        get().showToast("Sample journey restored");
      },

      clearAll: () => {
        stopPlay();
        clearPhotos();
        set({ memories: [], trips: [], selectedId: null, draft: null, editingId: null, popover: null });
        get().showToast("Journal cleared — drop your first pin");
      },

      exportData: async () => {
        const { memories, trips } = get();
        const photos: Record<string, string> = {};
        for (const m of memories)
          for (const p of m.photos) {
            if (p.startsWith("sample:") || photos[p]) continue;
            const b = await getPhoto(p);
            if (b) photos[p] = await blobToDataUrl(b);
          }
        const blob = new Blob([JSON.stringify({ app: "wayfarer", version: 1, memories, trips, photos }, null, 2)], {
          type: "application/json",
        });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `wayfarer-journal-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        get().showToast("Journal exported");
      },

      importData: async (json) => {
        try {
          const d = JSON.parse(json);
          if (!Array.isArray(d.memories) || !Array.isArray(d.trips)) throw new Error("bad file");
          for (const [id, url] of Object.entries(d.photos ?? {})) await putPhoto(id, await dataUrlToBlob(url as string));
          stopPlay();
          set({ memories: d.memories, trips: d.trips, selectedId: null, draft: null, editingId: null, popover: null });
          get().showToast(`Imported ${d.memories.length} memories`);
        } catch {
          get().showToast("That file doesn't look like a journal export");
        }
      },
    }),
    {
      name: "wayfarer-journal-v2",
      partialize: (s) => ({ memories: s.memories, trips: s.trips, wishlist: s.wishlist, prefs: s.prefs, draft: s.draft }),
    },
  ),
);

// ---------------- "Play my year" ----------------
let playToken = 0;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function stopPlay() {
  playToken++;
  const s = useStore.getState();
  if (s.playing || s.cutoff !== null) useStore.setState({ playing: false, playIndex: -1, cutoff: null });
}

export async function playYear() {
  const s = useStore.getState();
  const list = sortMemories(s.memories);
  if (!list.length) return s.showToast("Add a memory first");
  const token = ++playToken;
  useStore.setState({ playing: true, playIndex: -1, cutoff: -1, selectedId: null, draft: null, editingId: null, popover: null, pickMode: false });
  s.flyTo(list[0].lat, list[0].lng, 2.3, 1200);
  await sleep(1300);
  for (let i = 0; i < list.length; i++) {
    if (token !== playToken) return;
    const m = list[i];
    useStore.setState({ playIndex: i, cutoff: i });
    useStore.getState().flyTo(m.lat, m.lng, 1.05, i === 0 ? 2200 : 2600);
    await sleep(i === 0 ? 6200 : 6600);
  }
  if (token !== playToken) return;
  useStore.setState({ playIndex: list.length, cutoff: null });
  useStore.getState().flyTo(20, 10, 2.4, 3000);
  await sleep(4200);
  if (token === playToken) useStore.setState({ playing: false, playIndex: -1 });
}

// Automatically trigger cloud hydration and auth listener upon module load
if (typeof window !== "undefined") {
  onAuthStateChange((user) => {
    useStore.setState({ user });
  });
  useStore.getState().initCloudSync().catch(() => undefined);
}
