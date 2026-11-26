import type { Memory, Trip } from "./types";

const M = (
  id: string,
  title: string,
  place: string,
  lat: number,
  lng: number,
  date: string,
  type: Memory["type"],
  mood: Memory["mood"],
  note: string,
  n = 3,
  isCore = false,
): Memory => {
  const photos = Array.from({ length: n }, (_, i) => `sample:${type}:${id}${i}`);
  return {
    id,
    title,
    place,
    lat,
    lng,
    date,
    type,
    mood,
    note,
    photos,
    coverPhoto: photos[0],
    isCore,
    createdAt: `${date}T12:00:00Z`,
    updatedAt: `${date}T12:00:00Z`,
  };
};

export const SAMPLE_MEMORIES: Memory[] = [
  M("tokyo", "Neon rain in Shinjuku", "Tokyo, Japan", 35.68, 139.69, "2025-01-09", "city", "joyful",
    "Landed at midnight and walked until the vending machines started to feel like old friends. Everything glowed, even the puddles.", 3, true),
  M("kyoto", "Ramen at 1 a.m.", "Kyoto, Japan", 35.01, 135.77, "2025-01-14", "food", "cozy",
    "A six-seat counter, steam on the windows, and a chef who nodded once when I finished the broth. Best bowl of the year.", 2),
  M("fuji", "Fuji from the ryokan bath", "Hakone, Japan", 35.23, 139.02, "2025-01-19", "mountain", "peaceful",
    "Snow on the shoulders, hot water everywhere else. The mountain came out for exactly four minutes at sunrise.", 3, true),
  M("lisbon", "Yellow trams, blue tiles", "Lisbon, Portugal", 38.72, -9.14, "2025-04-03", "city", "nostalgic",
    "Got lost on purpose in Alfama. Every corner smelled of grilled sardines and somebody's grandmother's radio.", 3),
  M("barcelona", "Tapas until midnight", "Barcelona, Spain", 41.39, 2.17, "2025-04-08", "food", "joyful",
    "We ordered 'just a few things' and ended up with a table full of plates. Dinner starts at ten here, and I get it now.", 2),
  M("santorini", "Sunset at Oia", "Santorini, Greece", 36.39, 25.46, "2025-04-14", "beach", "awed",
    "Everyone claps when the sun goes down. I rolled my eyes, then clapped too.", 3, true),
  M("cusco", "Altitude and quinoa soup", "Cusco, Peru", -13.53, -71.97, "2025-08-02", "mountain", "awed",
    "3,400 metres up and every staircase felt like a negotiation. Rainbow Mountain at dawn paid off every breath.", 3),
  M("rio", "Ipanema, late afternoon", "Rio de Janeiro, Brazil", -22.91, -43.17, "2025-08-11", "beach", "joyful",
    "Footvolley, cold coconut water, and the whole beach singing at golden hour. Pure summer.", 3, true),
  M("capetown", "Table Mountain in the clouds", "Cape Town, South Africa", -33.92, 18.42, "2025-08-20", "mountain", "peaceful",
    "The tablecloth cloud rolled over right as we reached the top. We sat in white silence and ate oranges.", 2),
  M("newyork", "First snow in Brooklyn", "New York, United States", 40.71, -74.01, "2025-12-05", "city", "cozy",
    "Coffee, a stranger's dog, and flakes the size of coins over the bridge. The city went quiet.", 2),
  M("reykjavik", "Chasing the aurora", "Reykjavik, Iceland", 64.15, -21.94, "2025-12-12", "mountain", "awed",
    "Two hours in the cold, ten minutes of green fire. Nobody spoke. I still can't describe it properly.", 3, true),
];

export const SAMPLE_TRIPS: Trip[] = [
  { id: "t-japan", name: "Winter in Japan", memoryIds: ["tokyo", "kyoto", "fuji"] },
  { id: "t-med", name: "Mediterranean spring", memoryIds: ["lisbon", "barcelona", "santorini"] },
  { id: "t-south", name: "Southern summer", memoryIds: ["cusco", "rio", "capetown"] },
  { id: "t-north", name: "Northbound", memoryIds: ["newyork", "reykjavik"] },
];
