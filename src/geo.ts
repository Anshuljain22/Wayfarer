import { geoContains, geoDistance } from "d3-geo";
import countriesJson from "./assets/countries.json";

export interface CountryFeature {
  type: "Feature";
  properties: { name: string; iso: string };
  geometry: { type: "Polygon" | "MultiPolygon"; coordinates: any };
}

export const countries = (countriesJson as any).features as CountryFeature[];

// ---------- country lookup ----------
const bboxes = countries.map((f) => {
  let minX = 180, minY = 90, maxX = -180, maxY = -90;
  const walk = (c: any) => {
    if (typeof c[0] === "number") {
      if (c[0] < minX) minX = c[0];
      if (c[0] > maxX) maxX = c[0];
      if (c[1] < minY) minY = c[1];
      if (c[1] > maxY) maxY = c[1];
    } else c.forEach(walk);
  };
  walk(f.geometry.coordinates);
  return [minX, minY, maxX, maxY];
});

const countryCache = new Map<string, string | null>();

export function countryAt(lat: number, lng: number): string | null {
  const key = `${lat.toFixed(3)},${lng.toFixed(3)}`;
  if (countryCache.has(key)) return countryCache.get(key)!;
  let found: string | null = null;
  for (let i = 0; i < countries.length; i++) {
    const b = bboxes[i];
    if (lng < b[0] || lng > b[2] || lat < b[1] || lat > b[3]) continue;
    if (geoContains(countries[i] as any, [lng, lat])) {
      found = countries[i].properties.name;
      break;
    }
  }
  if (!found) {
    // small islands are missing in the 110m dataset: take the nearest coast
    let best = Infinity;
    countries.forEach((f) => {
      const walk = (c: any) => {
        if (typeof c[0] === "number") {
          const d = geoDistance([lng, lat], [c[0], c[1]]);
          if (d < best) {
            best = d;
            found = f.properties.name;
          }
        } else c.forEach(walk);
      };
      walk(f.geometry.coordinates);
    });
    if (best > 0.07) found = null;
  }
  countryCache.set(key, found);
  return found;
}

// ---------- distance ----------
export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const s =
    Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

// ---------- sun ----------
export function sunPosition(date = new Date()) {
  const rad = Math.PI / 180;
  const d = date.getTime() / 86400000 + 2440587.5 - 2451545.0;
  const g = (357.529 + 0.98560028 * d) * rad;
  const q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  const e = (23.439 - 0.00000036 * d) * rad;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = ((18.697374558 + 24.06570982441908 * d) % 24 + 24) % 24;
  let lng = ra / rad - gmst * 15;
  lng = ((((lng + 180) % 360) + 360) % 360) - 180;
  return { lat: dec / rad, lng };
}

/** same convention as three-globe's polar2Cartesian */
export function latLngToVec(lat: number, lng: number): [number, number, number] {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((90 - lng) * Math.PI) / 180;
  return [Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta)];
}

// ---------- offline search ----------
export interface Place {
  name: string;
  sub: string;
  lat: number;
  lng: number;
}

const C = (name: string, country: string, lat: number, lng: number): Place => ({ name, sub: country, lat, lng });
export const CITIES: Place[] = [
  C("Tokyo", "Japan", 35.68, 139.69), C("Kyoto", "Japan", 35.01, 135.77), C("Osaka", "Japan", 34.69, 135.5),
  C("Seoul", "South Korea", 37.57, 126.98), C("Bangkok", "Thailand", 13.75, 100.5), C("Singapore", "Singapore", 1.35, 103.82),
  C("Hanoi", "Vietnam", 21.03, 105.85), C("Bali", "Indonesia", -8.41, 115.19), C("Delhi", "India", 28.61, 77.21),
  C("Mumbai", "India", 19.08, 72.88), C("Kathmandu", "Nepal", 27.72, 85.32), C("Dubai", "United Arab Emirates", 25.2, 55.27),
  C("Istanbul", "Türkiye", 41.01, 28.98), C("Cairo", "Egypt", 30.04, 31.24), C("Marrakech", "Morocco", 31.63, -8.0),
  C("Cape Town", "South Africa", -33.92, 18.42), C("Nairobi", "Kenya", -1.29, 36.82), C("Lisbon", "Portugal", 38.72, -9.14),
  C("Madrid", "Spain", 40.42, -3.7), C("Barcelona", "Spain", 41.39, 2.17), C("Paris", "France", 48.86, 2.35),
  C("London", "United Kingdom", 51.51, -0.13), C("Edinburgh", "United Kingdom", 55.95, -3.19), C("Dublin", "Ireland", 53.35, -6.26),
  C("Amsterdam", "Netherlands", 52.37, 4.9), C("Berlin", "Germany", 52.52, 13.4), C("Prague", "Czechia", 50.08, 14.44),
  C("Vienna", "Austria", 48.21, 16.37), C("Rome", "Italy", 41.9, 12.5), C("Florence", "Italy", 43.77, 11.26),
  C("Athens", "Greece", 37.98, 23.73), C("Santorini", "Greece", 36.39, 25.46), C("Reykjavik", "Iceland", 64.15, -21.94),
  C("Oslo", "Norway", 59.91, 10.75), C("Stockholm", "Sweden", 59.33, 18.07), C("New York", "United States", 40.71, -74.01),
  C("San Francisco", "United States", 37.77, -122.42), C("Los Angeles", "United States", 34.05, -118.24),
  C("Mexico City", "Mexico", 19.43, -99.13), C("Vancouver", "Canada", 49.28, -123.12), C("Havana", "Cuba", 23.11, -82.37),
  C("Cusco", "Peru", -13.53, -71.97), C("Rio de Janeiro", "Brazil", -22.91, -43.17), C("Buenos Aires", "Argentina", -34.6, -58.38),
  C("Santiago", "Chile", -33.45, -70.67), C("Sydney", "Australia", -33.87, 151.21), C("Auckland", "New Zealand", -36.85, 174.76),
  C("Queenstown", "New Zealand", -45.03, 168.66), C("Honolulu", "United States", 21.31, -157.86),
];

export async function searchPlaces(q: string, signal?: AbortSignal): Promise<Place[]> {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=en&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error("search failed");
  const json = (await res.json()) as any[];
  return json.map((r) => {
    const parts = String(r.display_name).split(",").map((s: string) => s.trim());
    return {
      name: r.name || parts[0],
      sub: parts.slice(1, 4).join(", "),
      lat: parseFloat(r.lat),
      lng: parseFloat(r.lon),
    };
  });
}

export async function reverseGeocode(lat: number, lng: number, signal?: AbortSignal) {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&accept-language=en&lat=${lat}&lon=${lng}`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error("reverse failed");
  const j = await res.json();
  const a = j.address ?? {};
  const name = a.city || a.town || a.village || a.municipality || a.county || a.state || j.name || "";
  return { name: name as string, country: (a.country as string) || "" };
}

export function formatKm(km: number) {
  return Math.round(km).toLocaleString("en-US");
}

export function formatDate(date: string, long = true) {
  const d = new Date(date + "T12:00:00");
  return d.toLocaleDateString("en-US", long ? { day: "numeric", month: "long", year: "numeric" } : { month: "short", day: "numeric" });
}
