import { createClient, type User, type Session } from "@supabase/supabase-js";
import type { Memory, Trip } from "../types";
import { getPhoto, putPhoto } from "../photos";

const rawUrl = (import.meta.env.VITE_SUPABASE_URL || "").trim();
const supabaseUrl = rawUrl.replace(/\/rest\/v1\/?$/, "").replace(/\/$/, "");
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || "").trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  supabaseUrl !== "https://your-project.supabase.co" &&
  !supabaseUrl.includes("your-project")
);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

// ---------- Photo Cloud Upload & Download ----------
export async function uploadPhotoToCloud(id: string, blob: Blob): Promise<string | null> {
  if (!supabase) return null;
  const user = (await supabase.auth.getUser()).data.user;
  if (!user) return null;

  const path = `${user.id}/${id}.jpg`;
  const { error } = await supabase.storage.from("photos").upload(path, blob, {
    contentType: "image/jpeg",
    upsert: true,
  });

  if (error) {
    console.error("Failed to upload photo to Supabase storage:", error);
    return null;
  }

  const { data } = supabase.storage.from("photos").getPublicUrl(path);
  return data.publicUrl;
}

export async function downloadPhotoFromCloud(path: string): Promise<Blob | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.storage.from("photos").download(path);
  if (error || !data) return null;
  return data;
}

// ---------- Cloud Database Sync ----------
export async function syncLocalMemoriesToCloud(memories: Memory[], trips: Trip[]) {
  if (!supabase) throw new Error("Supabase is not configured yet. Add your URL and Anon Key.");
  const user = (await supabase.auth.getUser()).data.user;
  if (!user) throw new Error("Please sign in first to sync with cloud.");

  // 1. Upload local photo blobs to Supabase Storage
  for (const m of memories) {
    for (const pid of m.photos) {
      if (pid.startsWith("sample:") || pid.startsWith("http")) continue;
      const blob = await getPhoto(pid);
      if (blob) {
        await uploadPhotoToCloud(pid, blob);
      }
    }
  }

  // 2. Upload memories to trips table
  const rows = memories.map((m) => ({
    id: m.id.startsWith("m") ? undefined : m.id, // Let UUID generate if local id
    owner_id: user.id,
    title: m.title,
    place_name: m.place || null,
    latitude: m.lat,
    longitude: m.lng,
    start_date: m.date,
    end_date: m.endDate || null,
    mood: m.mood,
    pin_type: m.type,
    note: m.note,
    is_core_memory: !!m.isCore,
    cover_photo_id: m.coverPhoto || m.photos[0] || null,
    photos: m.photos,
    created_at: m.createdAt || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }));

  const { error: tripsError } = await supabase.from("trips").upsert(rows, { onConflict: "id" });
  if (tripsError) {
    console.error("Cloud trips sync error:", tripsError);
    throw tripsError;
  }

  // 3. Update profile settings
  await supabase.from("profiles").upsert({
    id: user.id,
    settings: { syncedAt: new Date().toISOString(), tripGroups: trips },
    updated_at: new Date().toISOString(),
  });

  return { success: true, count: memories.length };
}

export async function fetchMemoriesFromCloud(): Promise<{ memories: Memory[]; trips: Trip[] } | null> {
  if (!supabase) return null;
  const user = (await supabase.auth.getUser()).data.user;
  if (!user) return null;

  const { data: tripRows, error } = await supabase
    .from("trips")
    .select("*")
    .eq("owner_id", user.id)
    .is("deleted_at", null)
    .order("start_date", { ascending: true });

  if (error || !tripRows) return null;

  const memories: Memory[] = tripRows.map((r: any) => ({
    id: r.id,
    title: r.title,
    place: r.place_name || undefined,
    lat: r.latitude,
    lng: r.longitude,
    date: r.start_date,
    endDate: r.end_date || undefined,
    mood: r.mood,
    type: r.pin_type,
    note: r.note || "",
    isCore: r.is_core_memory,
    coverPhoto: r.cover_photo_id || undefined,
    photos: r.photos || [],
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  // Fetch user profile for trip grouping
  const { data: profile } = await supabase
    .from("profiles")
    .select("settings")
    .eq("id", user.id)
    .single();

  const trips: Trip[] = profile?.settings?.tripGroups || [];

  return { memories, trips };
}
