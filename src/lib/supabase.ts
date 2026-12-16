import { createClient } from "@supabase/supabase-js";
import type { Memory, Trip, WishlistPlace } from "../types";
import { getPhoto } from "../photos";

const rawUrl = (import.meta.env.VITE_SUPABASE_URL || "https://qyamdaqryvfsarakooku.supabase.co").trim();
export const supabaseUrl = rawUrl.replace(/\/rest\/v1\/?$/, "").replace(/\/$/, "");
export const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || "sb_publishable_7juyVu4-oo5sJvrhwWqbeQ_tD9HD1ps").trim();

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

export interface AuthUserSummary {
  id: string;
  email?: string;
}

export async function getAuthenticatedUser(): Promise<AuthUserSummary | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  return user ? { id: user.id, email: user.email } : null;
}

export async function signInWithEmail(email: string, password: string): Promise<AuthUserSummary> {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  if (!data.user) throw new Error("Sign in did not return a user session.");
  return { id: data.user.id, email: data.user.email };
}

export async function signOutFromCloud(): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export function onAuthStateChange(callback: (user: AuthUserSummary | null) => void) {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    const user = session?.user;
    callback(user ? { id: user.id, email: user.email } : null);
  });
  return () => data.subscription.unsubscribe();
}

// ---------- Photo Cloud Public URL & Storage ----------
export function getCloudPhotoUrl(id: string): string | null {
  if (!isSupabaseConfigured || !supabaseUrl) return null;
  const filename = id.endsWith(".jpg") ? id : `${id}.jpg`;
  return `${supabaseUrl}/storage/v1/object/public/photos/${filename}`;
}

export async function uploadPhotoToCloud(id: string, blob: Blob): Promise<string | null> {
  if (!supabase) return null;
  const user = await getAuthenticatedUser();
  if (!user) return null;
  const filename = id.endsWith(".jpg") ? id : `${id}.jpg`;

  try {
    const { error } = await supabase.storage.from("photos").upload(filename, blob, {
      contentType: "image/jpeg",
      upsert: true,
    });

    if (error) {
      console.warn("Storage upload notice:", error.message);
      return null;
    }

    const { data } = supabase.storage.from("photos").getPublicUrl(filename);
    return data.publicUrl;
  } catch (err) {
    console.warn("Photo upload error:", err);
    return null;
  }
}

// ---------- Save / Delete Single Memory To Cloud Automatically ----------
export async function saveMemoryToCloud(m: Memory, trips?: Trip[]) {
  if (!supabase) return;
  try {
    const user = await getAuthenticatedUser();
    if (!user) return;

    // 1. Upload local photo blobs to Supabase Storage if not already uploaded
    for (const pid of m.photos) {
      if (!pid.startsWith("sample:") && !pid.startsWith("http") && !pid.startsWith("data:")) {
        const blob = await getPhoto(pid);
        if (blob) {
          await uploadPhotoToCloud(pid, blob);
        }
      }
    }

    // 2. Upsert into trips table
    const row = {
      id: m.id,
      owner_id: user.id,
      title: m.title,
      place_name: m.place || null,
      latitude: m.lat,
      longitude: m.lng,
      start_date: m.date,
      end_date: m.endDate || null,
      mood: m.mood,
      pin_type: m.type,
      note: m.note || "",
      is_core_memory: !!m.isCore,
      cover_photo_id: m.coverPhoto || m.photos[0] || null,
      photos: m.photos,
      deleted_at: m.deletedAt || null,
      created_at: m.createdAt || new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const { error: tripsError } = await supabase.from("trips").upsert(row, { onConflict: "id" });
    if (tripsError) {
      console.warn("Trips upsert notice:", tripsError.message);
    }

    // 3. Save trip groupings in profiles table (preserving existing settings like wishlist)
    if (trips) {
      try {
        const { data: existing } = await supabase
          .from("profiles")
          .select("settings")
          .eq("id", user.id)
          .maybeSingle();
        await supabase.from("profiles").upsert({
          id: user.id,
          display_name: "Wayfarer Explorer",
          settings: { ...(existing?.settings || {}), tripGroups: trips, updatedAt: new Date().toISOString() },
          updated_at: new Date().toISOString(),
        }, { onConflict: "id" });
      } catch (pErr) {
        console.warn("Profile save notice:", pErr);
      }
    }
  } catch (err) {
    console.warn("Cloud autosave notice:", err);
  }
}

export async function deleteMemoryFromCloud(id: string) {
  if (!supabase) return;
  try {
    const user = await getAuthenticatedUser();
    if (!user) return;
    await supabase
      .from("trips")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id)
      .eq("owner_id", user.id);
  } catch (err) {
    console.warn("Cloud delete notice:", err);
  }
}

// ---------- Cloud Database Bulk Sync ----------
export async function syncLocalMemoriesToCloud(memories: Memory[], trips: Trip[]) {
  if (!supabase) throw new Error("Supabase is not configured yet. Add your URL and Anon Key.");
  const user = await getAuthenticatedUser();
  if (!user) throw new Error("Please sign in as the journal owner to sync changes to the cloud.");

  // 1. Upload local photo blobs to Supabase Storage
  for (const m of memories) {
    for (const pid of m.photos) {
      if (pid.startsWith("sample:") || pid.startsWith("http") || pid.startsWith("data:")) continue;
      const blob = await getPhoto(pid);
      if (blob) {
        await uploadPhotoToCloud(pid, blob);
      }
    }
  }

  // 2. Upload memories to trips table
  const rows = memories.map((m) => ({
    id: m.id,
    owner_id: user.id,
    title: m.title,
    place_name: m.place || null,
    latitude: m.lat,
    longitude: m.lng,
    start_date: m.date,
    end_date: m.endDate || null,
    mood: m.mood,
    pin_type: m.type,
    note: m.note || "",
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

  // 3. Update profile settings with trip groups (preserving wishlist)
  try {
    const { data: existing } = await supabase
      .from("profiles")
      .select("settings")
      .eq("id", user.id)
      .maybeSingle();
    await supabase.from("profiles").upsert({
      id: user.id,
      display_name: "Wayfarer Explorer",
      settings: { ...(existing?.settings || {}), tripGroups: trips, syncedAt: new Date().toISOString() },
      updated_at: new Date().toISOString(),
    }, { onConflict: "id" });
  } catch (pErr) {
    console.warn("Profile sync notice:", pErr);
  }

  return { success: true, count: memories.length };
}

export async function saveWishlistToCloud(wishlist: WishlistPlace[]) {
  if (!supabase) return;
  try {
    const user = await getAuthenticatedUser();
    if (!user) return;
    const { data: existing } = await supabase
      .from("profiles")
      .select("settings")
      .eq("id", user.id)
      .maybeSingle();
    await supabase.from("profiles").upsert({
      id: user.id,
      display_name: "Wayfarer Explorer",
      settings: { ...(existing?.settings || {}), wishlist, updatedAt: new Date().toISOString() },
      updated_at: new Date().toISOString(),
    }, { onConflict: "id" });
  } catch (err) {
    console.warn("Wishlist cloud save notice:", err);
  }
}

// ---------- Fetch All Memories From Cloud ----------
export async function fetchMemoriesFromCloud(): Promise<{ memories: Memory[]; trips: Trip[]; wishlist: WishlistPlace[] } | null> {
  if (!supabase) return null;

  try {
    const { data: tripRows, error } = await supabase
      .from("trips")
      .select("*")
      .is("deleted_at", null)
      .order("start_date", { ascending: true });

    if (error) {
      console.warn("Fetch trips query notice:", error.message);
      return null;
    }

    if (!tripRows || tripRows.length === 0) {
      return null;
    }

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

    // Fetch profile for trip groupings & wishlist only when authenticated as owner
    const user = await getAuthenticatedUser();
    let trips: Trip[] = [];
    let wishlist: WishlistPlace[] = [];
    if (user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("settings")
        .eq("id", user.id)
        .maybeSingle();
      trips = profile?.settings?.tripGroups || [];
      wishlist = profile?.settings?.wishlist || [];
    }

    return { memories, trips, wishlist };
  } catch (err) {
    console.warn("Fetch cloud memories error:", err);
    return null;
  }
}

// ---------- Realtime Subscription for Live Cross-Device Sync ----------
export function subscribeToTripsRealtime(onUpdate: () => void) {
  if (!supabase) return () => {};

  try {
    const channel = supabase
      .channel("trips_realtime_stream")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "trips",
        },
        () => {
          onUpdate();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  } catch (err) {
    console.warn("Realtime subscription notice:", err);
    return () => {};
  }
}
