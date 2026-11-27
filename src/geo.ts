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

// ---------- distance & home origin ----------
// Home coordinates: Raipur, Chhattisgarh, India (used purely for distance calculation, not shown in UI)
export const HOME_COORDINATES = {
  lat: 21.2514,
  lng: 81.6296,
};

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const s =
    Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

export function distanceFromHome(target: { lat: number; lng: number }): number {
  return haversineKm(HOME_COORDINATES, target);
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
  // India & South Asia
  C("Delhi", "India", 28.61, 77.21), C("New Delhi", "India", 28.61, 77.21), C("Mumbai", "India", 19.08, 72.88),
  C("Bengaluru", "India", 12.97, 77.59), C("Jaipur", "India", 26.91, 75.79), C("Agra", "India", 27.18, 78.01),
  C("Goa", "India", 15.30, 74.12), C("Varanasi", "India", 25.32, 82.97), C("Kolkata", "India", 22.57, 88.36),
  C("Chennai", "India", 13.08, 80.27), C("Hyderabad", "India", 17.38, 78.48), C("Udaipur", "India", 24.58, 73.71),
  C("Kochi", "India", 9.93, 76.27), C("Manali", "India", 32.24, 77.19), C("Leh", "India", 34.15, 77.58),
  C("Amritsar", "India", 31.63, 74.87), C("Shimla", "India", 31.10, 77.17), C("Kathmandu", "Nepal", 27.72, 85.32),
  C("Pokhara", "Nepal", 28.21, 83.99), C("Colombo", "Sri Lanka", 6.93, 79.85), C("Male", "Maldives", 4.18, 73.51),

  // East & Southeast Asia
  C("Tokyo", "Japan", 35.68, 139.69), C("Kyoto", "Japan", 35.01, 135.77), C("Osaka", "Japan", 34.69, 135.50),
  C("Hiroshima", "Japan", 34.39, 132.45), C("Sapporo", "Japan", 43.06, 141.35), C("Nara", "Japan", 34.69, 135.80),
  C("Seoul", "South Korea", 37.57, 126.98), C("Busan", "South Korea", 35.18, 129.08), C("Jeju", "South Korea", 33.50, 126.53),
  C("Bangkok", "Thailand", 13.75, 100.50), C("Chiang Mai", "Thailand", 18.79, 98.98), C("Phuket", "Thailand", 7.88, 98.39),
  C("Singapore", "Singapore", 1.35, 103.82), C("Kuala Lumpur", "Malaysia", 3.14, 101.69), C("Penang", "Malaysia", 5.41, 100.33),
  C("Bali", "Indonesia", -8.41, 115.19), C("Jakarta", "Indonesia", -6.21, 106.85), C("Yogyakarta", "Indonesia", -7.79, 110.36),
  C("Hanoi", "Vietnam", 21.03, 105.85), C("Da Nang", "Vietnam", 16.05, 108.20), C("Ho Chi Minh City", "Vietnam", 10.82, 106.63),
  C("Siem Reap", "Cambodia", 13.36, 103.86), C("Taipei", "Taiwan", 25.03, 121.57), C("Hong Kong", "Hong Kong", 22.32, 114.17),
  C("Beijing", "China", 39.90, 116.40), C("Shanghai", "China", 31.23, 121.47), C("Manila", "Philippines", 14.60, 120.98),

  // Middle East & Africa
  C("Dubai", "United Arab Emirates", 25.20, 55.27), C("Abu Dhabi", "United Arab Emirates", 24.45, 54.38),
  C("Doha", "Qatar", 25.29, 51.53), C("Muscat", "Oman", 23.59, 58.41), C("Riyadh", "Saudi Arabia", 24.71, 46.68),
  C("Istanbul", "Türkiye", 41.01, 28.98), C("Cappadocia", "Türkiye", 38.64, 34.83), C("Antalya", "Türkiye", 36.89, 30.71),
  C("Petra", "Jordan", 30.33, 35.44), C("Cairo", "Egypt", 30.04, 31.24), C("Luxor", "Egypt", 25.69, 32.64),
  C("Marrakech", "Morocco", 31.63, -8.00), C("Casablanca", "Morocco", 33.57, -7.59), C("Fes", "Morocco", 34.02, -5.00),
  C("Cape Town", "South Africa", -33.92, 18.42), C("Johannesburg", "South Africa", -26.20, 28.04),
  C("Nairobi", "Kenya", -1.29, 36.82), C("Zanzibar", "Tanzania", -6.16, 39.20),

  // Western & Southern Europe
  C("Paris", "France", 48.86, 2.35), C("Nice", "France", 43.71, 7.26), C("Lyon", "France", 45.76, 4.84),
  C("Rome", "Italy", 41.90, 12.50), C("Florence", "Italy", 43.77, 11.26), C("Venice", "Italy", 45.44, 12.32),
  C("Milan", "Italy", 45.46, 9.19), C("Naples", "Italy", 40.85, 14.27), C("Amalfi", "Italy", 40.63, 14.60),
  C("Madrid", "Spain", 40.42, -3.70), C("Barcelona", "Spain", 41.39, 2.17), C("Seville", "Spain", 37.39, -5.98),
  C("Valencia", "Spain", 39.47, -0.38), C("Granada", "Spain", 37.18, -3.60), C("Lisbon", "Portugal", 38.72, -9.14),
  C("Porto", "Portugal", 41.16, -8.63), C("London", "United Kingdom", 51.51, -0.13), C("Edinburgh", "United Kingdom", 55.95, -3.19),
  C("Dublin", "Ireland", 53.35, -6.26), C("Amsterdam", "Netherlands", 52.37, 4.90), C("Brussels", "Belgium", 50.85, 4.35),
  C("Bruges", "Belgium", 51.21, 3.22), C("Berlin", "Germany", 52.52, 13.40), C("Munich", "Germany", 48.14, 11.58),
  C("Frankfurt", "Germany", 50.11, 8.68), C("Vienna", "Austria", 48.21, 16.37), C("Salzburg", "Austria", 47.80, 13.06),
  C("Zurich", "Switzerland", 47.38, 8.54), C("Geneva", "Switzerland", 46.20, 6.14), C("Lucerne", "Switzerland", 47.05, 8.31),
  C("Interlaken", "Switzerland", 46.69, 7.86),

  // Northern, Central & Eastern Europe
  C("Prague", "Czechia", 50.08, 14.44), C("Budapest", "Hungary", 47.50, 19.04), C("Athens", "Greece", 37.98, 23.73),
  C("Santorini", "Greece", 36.39, 25.46), C("Mykonos", "Greece", 37.45, 25.33), C("Crete", "Greece", 35.24, 24.81),
  C("Dubrovnik", "Croatia", 42.65, 18.09), C("Split", "Croatia", 43.51, 16.44), C("Reykjavik", "Iceland", 64.15, -21.94),
  C("Oslo", "Norway", 59.91, 10.75), C("Bergen", "Norway", 60.39, 5.32), C("Stockholm", "Sweden", 59.33, 18.07),
  C("Copenhagen", "Denmark", 55.68, 12.57), C("Helsinki", "Finland", 60.17, 24.94), C("Warsaw", "Poland", 52.23, 21.01),
  C("Krakow", "Poland", 50.06, 19.94),

  // North America
  C("New York", "United States", 40.71, -74.01), C("San Francisco", "United States", 37.77, -122.42),
  C("Los Angeles", "United States", 34.05, -118.24), C("Chicago", "United States", 41.88, -87.63),
  C("Miami", "United States", 25.76, -80.19), C("Las Vegas", "United States", 36.17, -115.14),
  C("Seattle", "United States", 47.61, -122.33), C("Boston", "United States", 42.36, -71.06),
  C("Washington D.C.", "United States", 38.91, -77.04), C("New Orleans", "United States", 29.95, -90.07),
  C("Honolulu", "United States", 21.31, -157.86), C("Maui", "United States", 20.80, -156.33),
  C("Toronto", "Canada", 43.65, -79.38), C("Vancouver", "Canada", 49.28, -123.12),
  C("Montreal", "Canada", 45.50, -73.57), C("Banff", "Canada", 51.18, -115.57),
  C("Mexico City", "Mexico", 19.43, -99.13), C("Cancun", "Mexico", 21.16, -86.85),
  C("Oaxaca", "Mexico", 17.06, -96.72), C("Havana", "Cuba", 23.11, -82.37),

  // South America
  C("Rio de Janeiro", "Brazil", -22.91, -43.17), C("Sao Paulo", "Brazil", -23.55, -46.63),
  C("Buenos Aires", "Argentina", -34.60, -58.38), C("Santiago", "Chile", -33.45, -70.67),
  C("Lima", "Peru", -12.05, -77.04), C("Cusco", "Peru", -13.53, -71.97),
  C("Bogota", "Colombia", 4.71, -74.07), C("Medellin", "Colombia", 6.25, -75.56),
  C("Cartagena", "Colombia", 10.39, -75.48), C("Quito", "Ecuador", -0.18, -78.47),

  // Oceania
  C("Sydney", "Australia", -33.87, 151.21), C("Melbourne", "Australia", -37.81, 144.96),
  C("Brisbane", "Australia", -27.47, 153.03), C("Perth", "Australia", -31.95, 115.86),
  C("Cairns", "Australia", -16.92, 145.77), C("Auckland", "New Zealand", -36.85, 174.76),
  C("Queenstown", "New Zealand", -45.03, 168.66), C("Christchurch", "New Zealand", -43.53, 172.63),
  C("Fiji", "Fiji", -17.71, 178.07), C("Bora Bora", "French Polynesia", -16.50, -151.74),
];

export function matchLocalCities(query: string, limit = 8): Place[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return CITIES.filter(
    (c) => c.name.toLowerCase().includes(q) || c.sub.toLowerCase().includes(q)
  ).slice(0, limit);
}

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
  if (!date) return "";
  const d = new Date(date + "T12:00:00");
  if (isNaN(d.getTime())) return date;
  return d.toLocaleDateString("en-US", long ? { day: "numeric", month: "long", year: "numeric" } : { month: "short", day: "numeric" });
}

export function getDurationDays(startDate: string, endDate?: string): number {
  if (!endDate || endDate === startDate) return 1;
  const d1 = new Date(startDate + "T12:00:00");
  const d2 = new Date(endDate + "T12:00:00");
  if (isNaN(d1.getTime()) || isNaN(d2.getTime())) return 1;
  const diffTime = d2.getTime() - d1.getTime();
  if (diffTime < 0) return 1;
  return Math.max(1, Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1);
}

export function formatDateRange(startDate: string, endDate?: string, long = true): string {
  if (!startDate) return "";
  if (!endDate || endDate === startDate) {
    return formatDate(startDate, long);
  }

  const d1 = new Date(startDate + "T12:00:00");
  const d2 = new Date(endDate + "T12:00:00");

  if (isNaN(d1.getTime()) || isNaN(d2.getTime()) || d2 < d1) {
    return formatDate(startDate, long);
  }

  const y1 = d1.getFullYear();
  const y2 = d2.getFullYear();
  const m1 = d1.toLocaleDateString("en-US", { month: long ? "long" : "short" });
  const m2 = d2.toLocaleDateString("en-US", { month: long ? "long" : "short" });
  const day1 = d1.getDate();
  const day2 = d2.getDate();

  // Same year and same month: "May 12 – 18, 2024" or "May 12–18"
  if (y1 === y2 && m1 === m2) {
    return long ? `${m1} ${day1} – ${day2}, ${y1}` : `${m1} ${day1}–${day2}`;
  }

  // Same year, different months: "May 28 – Jun 4, 2024"
  if (y1 === y2) {
    return long ? `${m1} ${day1} – ${m2} ${day2}, ${y1}` : `${m1} ${day1} – ${m2} ${day2}`;
  }

  // Different years: "Dec 28, 2023 – Jan 4, 2024"
  return `${m1} ${day1}, ${y1} – ${m2} ${day2}, ${y2}`;
}
