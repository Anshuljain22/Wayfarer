import { useEffect, useState } from "react";

// ---------- IndexedDB ----------
const DB = "wayfarer-photos";
const STORE = "photos";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const r = fn(t.objectStore(STORE));
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export const putPhoto = (id: string, blob: Blob) => tx("readwrite", (s) => s.put(blob, id));
export const getPhoto = (id: string) => tx<Blob | undefined>("readonly", (s) => s.get(id));
export const delPhoto = (id: string) => tx("readwrite", (s) => s.delete(id)).catch(() => undefined);
export const clearPhotos = () => tx("readwrite", (s) => s.clear()).catch(() => undefined);

// ---------- URL resolving ----------
const rawSupabaseUrl = (import.meta.env.VITE_SUPABASE_URL || "https://qyamdaqryvfsarakooku.supabase.co").trim().replace(/\/rest\/v1\/?$/, "").replace(/\/$/, "");
const memoryBlobCache = new Map<string, string>();
const pendingFetches = new Map<string, Promise<string>>();

export function getPhotoUrlSync(id: string | undefined): string {
  if (!id) return "";
  if (id.startsWith("sample:")) return postcard(id);
  if (id.startsWith("data:") || id.startsWith("http://") || id.startsWith("https://") || id.startsWith("blob:")) return id;
  if (memoryBlobCache.has(id)) return memoryBlobCache.get(id)!;
  const fn = id.endsWith(".jpg") ? id : `${id}.jpg`;
  if (typeof window !== "undefined" && window.location.hostname.includes("vercel.app")) {
    return `/supabase-photos/${fn}`;
  }
  return `${rawSupabaseUrl}/storage/v1/object/public/photos/${fn}`;
}

export async function photoUrl(id: string): Promise<string> {
  if (!id) return "";
  if (id.startsWith("sample:")) return postcard(id);
  if (id.startsWith("data:") || id.startsWith("http://") || id.startsWith("https://") || id.startsWith("blob:")) return id;

  if (memoryBlobCache.has(id)) {
    return memoryBlobCache.get(id)!;
  }

  if (pendingFetches.has(id)) {
    return pendingFetches.get(id)!;
  }

  const p = (async () => {
    try {
      // 1. Try local IndexedDB first (gives instant load on the user's phone where photos are stored)
      const blob = await getPhoto(id);
      if (blob) {
        const url = URL.createObjectURL(blob);
        memoryBlobCache.set(id, url);
        return url;
      }
    } catch {
      // ignore
    }

    // 2. Return cloud URL (proxied through Vercel same-origin or direct Supabase)
    const cloudUrl = getPhotoUrlSync(id);
    return cloudUrl;
  })();

  pendingFetches.set(id, p);
  return p;
}

export function usePhotoUrl(id: string | undefined) {
  const [url, setUrl] = useState(() => {
    if (!id) return "";
    if (memoryBlobCache.has(id)) return memoryBlobCache.get(id)!;
    return getPhotoUrlSync(id);
  });

  useEffect(() => {
    let alive = true;
    if (!id) {
      setUrl("");
      return;
    }

    if (memoryBlobCache.has(id)) {
      setUrl(memoryBlobCache.get(id)!);
      return;
    }

    photoUrl(id).then((resolvedUrl) => {
      if (alive && resolvedUrl) {
        setUrl(resolvedUrl);
      }
    });

    return () => {
      alive = false;
    };
  }, [id]);

  return url;
}

export function forgetPhoto(id: string) {
  const blobUrl = memoryBlobCache.get(id);
  if (blobUrl) {
    try {
      URL.revokeObjectURL(blobUrl);
    } catch {
      // ignore
    }
    memoryBlobCache.delete(id);
  }
  pendingFetches.delete(id);
  delPhoto(id);
}

// ---------- upload ----------
export async function savePhotoFile(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const max = 1600;
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  const blob: Blob = await new Promise((res, rej) =>
    c.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", 0.85),
  );
  const id = "p_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  await putPhoto(id, blob);
  try {
    const localUrl = URL.createObjectURL(blob);
    memoryBlobCache.set(id, localUrl);
  } catch {
    // ignore
  }
  return id;
}

export function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = rej;
    r.readAsDataURL(b);
  });
}

export async function dataUrlToBlob(u: string): Promise<Blob> {
  return (await fetch(u)).blob();
}

// ---------- procedural "postcards" used by the sample journal ----------
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function postcard(id: string): string {
  const [, type = "city"] = id.split(":");
  const r = rng(hash(id));
  const W = 600, H = 450;
  let body = "";
  const hue = Math.floor(r() * 40);
  if (type === "mountain") {
    const sky = [`hsl(${230 + hue},50%,18%)`, `hsl(${15 + hue},85%,60%)`];
    body += `<rect width="${W}" height="${H}" fill="url(#g)"/><circle cx="${100 + r() * 400}" cy="${150 + r() * 60}" r="${28 + r() * 20}" fill="#ffe7b0" opacity=".9"/>`;
    for (let layer = 0; layer < 3; layer++) {
      let pts = `0,${H} `;
      const base = 240 + layer * 55;
      for (let x = 0; x <= W; x += 60) pts += `${x},${base - r() * (150 - layer * 35)} `;
      pts += `${W},${H}`;
      body += `<polygon points="${pts}" fill="hsl(${200 + layer * 12},${35 - layer * 6}%,${28 - layer * 8}%)"/>`;
    }
    return svg(W, H, sky, body);
  }
  if (type === "beach") {
    const sky = [`hsl(${190 + hue},70%,48%)`, `hsl(${330 + hue / 2},80%,72%)`];
    body += `<rect width="${W}" height="${H}" fill="url(#g)"/><circle cx="${150 + r() * 300}" cy="230" r="46" fill="#fff1c9"/>`;
    body += `<rect y="250" width="${W}" height="120" fill="hsl(${195 + hue},75%,38%)"/>`;
    for (let i = 0; i < 9; i++)
      body += `<path d="M${r() * 500} ${265 + i * 12} q 20 -8 40 0 t 40 0" stroke="#ffffff" stroke-opacity=".5" fill="none" stroke-width="2"/>`;
    body += `<path d="M0 ${360} Q 300 ${320} ${W} ${365} L${W} ${H} L0 ${H} Z" fill="#f2d7a6"/>`;
    const px = 60 + r() * 120;
    body += `<path d="M${px} ${H} Q ${px + 10} 300 ${px + 30} 240" stroke="#3b2a1a" stroke-width="8" fill="none"/>`;
    for (let i = 0; i < 5; i++)
      body += `<path d="M${px + 30} 240 q ${-60 + i * 30} ${-50 + (i % 2) * 20} ${-70 + i * 35} ${10 + (i % 2) * 20}" stroke="#1d6b4a" stroke-width="7" fill="none" stroke-linecap="round"/>`;
    return svg(W, H, sky, body);
  }
  if (type === "food") {
    const sky = [`hsl(${20 + hue},60%,22%)`, `hsl(${8 + hue},70%,12%)`];
    body += `<rect width="${W}" height="${H}" fill="url(#g)"/>`;
    body += `<ellipse cx="300" cy="260" rx="210" ry="150" fill="#f4ead8"/><ellipse cx="300" cy="260" rx="170" ry="115" fill="hsl(${28 + hue},85%,52%)"/>`;
    for (let i = 0; i < 14; i++)
      body += `<path d="M${150 + r() * 300} ${200 + r() * 120} q 30 -25 60 0 t 50 8" stroke="#fff3c4" stroke-width="5" fill="none" stroke-linecap="round" opacity=".8"/>`;
    for (let i = 0; i < 5; i++)
      body += `<circle cx="${200 + r() * 200}" cy="${220 + r() * 90}" r="${9 + r() * 8}" fill="hsl(${r() * 100},70%,45%)"/>`;
    for (let i = 0; i < 3; i++)
      body += `<path d="M${230 + i * 60} 120 q -20 -30 0 -55 t 0 -50" stroke="#fff" stroke-opacity=".25" stroke-width="6" fill="none" stroke-linecap="round"/>`;
    body += `<rect x="440" y="90" width="9" height="260" rx="4" fill="#8a5a2b" transform="rotate(14 440 90)"/><rect x="465" y="90" width="9" height="260" rx="4" fill="#a06a35" transform="rotate(16 465 90)"/>`;
    return svg(W, H, sky, body);
  }
  // city
  const sky = [`hsl(${255 + hue},55%,12%)`, `hsl(${300 + hue},55%,34%)`];
  body += `<rect width="${W}" height="${H}" fill="url(#g)"/><circle cx="${420 + r() * 120}" cy="${80 + r() * 40}" r="30" fill="#fdf6d8" opacity=".95"/>`;
  for (let i = 0; i < 70; i++)
    body += `<circle cx="${r() * W}" cy="${r() * 200}" r="${r() * 1.4 + 0.3}" fill="#fff" opacity="${0.3 + r() * 0.6}"/>`;
  let x = -10;
  while (x < W) {
    const w = 38 + r() * 60;
    const h = 120 + r() * 230;
    body += `<rect x="${x}" y="${H - h}" width="${w}" height="${h}" fill="hsl(${240 + hue},35%,${8 + r() * 8}%)"/>`;
    for (let wy = H - h + 12; wy < H - 10; wy += 16)
      for (let wx = x + 6; wx < x + w - 8; wx += 12)
        if (r() > 0.55) body += `<rect x="${wx}" y="${wy}" width="5" height="7" fill="#ffd98a" opacity="${0.5 + r() * 0.5}"/>`;
    x += w + 2;
  }
  return svg(W, H, sky, body);
}

function svg(W: number, H: number, sky: string[], body: string) {
  const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient></defs>${body}</svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);
}
