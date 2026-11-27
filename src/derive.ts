import type { Memory, Trip } from "./types";
import { TYPES } from "./types";
import { countryAt, haversineKm } from "./geo";

export function sortMemories(memories: Memory[]) {
  return [...memories].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

export interface Arc {
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  colors: [string, string];
  gap: number;
}

export function buildArcs(memories: Memory[], trips: Trip[], visible: Set<string>): Arc[] {
  const byId = new Map(memories.map((m) => [m.id, m]));
  const arcs: Arc[] = [];
  for (const t of trips) {
    for (let i = 0; i < t.memoryIds.length - 1; i++) {
      const a = byId.get(t.memoryIds[i]);
      const b = byId.get(t.memoryIds[i + 1]);
      if (!a || !b || !visible.has(a.id) || !visible.has(b.id)) continue;
      arcs.push({
        startLat: a.lat,
        startLng: a.lng,
        endLat: b.lat,
        endLng: b.lng,
        colors: [TYPES[a.type].color, TYPES[b.type].color],
        gap: ((i * 0.37 + arcs.length * 0.23) % 1) * 1.2,
      });
    }
  }
  return arcs;
}

export function tripOf(trips: Trip[], memoryId: string) {
  return trips.find((t) => t.memoryIds.includes(memoryId));
}

export function tripDateRange(trip: Trip, memories: Memory[]): { start: string; end?: string } | null {
  const byId = new Map(memories.map((m) => [m.id, m]));
  const tripMems = trip.memoryIds.map((id) => byId.get(id)).filter(Boolean) as Memory[];
  if (!tripMems.length) return null;
  const startDates = tripMems.map((m) => m.date).filter(Boolean).sort();
  const endDates = tripMems.map((m) => m.endDate || m.date).filter(Boolean).sort();
  const start = startDates[0];
  const end = endDates[endDates.length - 1];
  return { start, end: end !== start ? end : undefined };
}

export function visitedCountries(memories: Memory[]) {
  const set = new Set<string>();
  memories.forEach((m) => {
    const c = countryAt(m.lat, m.lng);
    if (c) set.add(c);
  });
  return set;
}

export function computeStats(memories: Memory[], trips: Trip[]) {
  const byId = new Map(memories.map((m) => [m.id, m]));
  let total = 0;
  let longest: { name: string; km: number } | null = null;
  for (const t of trips) {
    let km = 0;
    for (let i = 0; i < t.memoryIds.length - 1; i++) {
      const a = byId.get(t.memoryIds[i]);
      const b = byId.get(t.memoryIds[i + 1]);
      if (a && b) km += haversineKm(a, b);
    }
    total += km;
    if (km > 0 && (!longest || km > longest.km)) longest = { name: t.name, km };
  }
  const countries = [...visitedCountries(memories)];
  return { countries, km: total, longest, places: memories.length };
}
