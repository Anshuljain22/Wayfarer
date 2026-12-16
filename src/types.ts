export type MemType = "city" | "food" | "mountain" | "beach";
export type Mood = "joyful" | "peaceful" | "awed" | "cozy" | "nostalgic";

export interface Memory {
  id: string;
  title: string;
  place?: string;
  lat: number;
  lng: number;
  date: string; // yyyy-mm-dd
  endDate?: string;
  note: string;
  type: MemType;
  mood: Mood;
  photos: string[]; // photo ids (IndexedDB) or sample:* ids
  isCore?: boolean; // ⭐ Core memory flag
  coverPhoto?: string; // photo id for cover
  createdAt?: string;
  updatedAt?: string;
  deletedAt?: string | null; // For soft delete / undo
}

export interface Trip {
  id: string;
  name: string;
  memoryIds: string[]; // ordered; routes connect consecutive ids
}

export interface WishlistPlace {
  id: string;
  name: string;
  country?: string;
  lat: number;
  lng: number;
  note?: string;
  target?: string;
  createdAt: string;
}

export const TYPES: Record<MemType, { label: string; color: string; glyph: string }> = {
  city: { label: "City", color: "#8ab4ff", glyph: "🏙️" },
  food: { label: "Food", color: "#ffb25b", glyph: "🍜" },
  mountain: { label: "Mountains", color: "#6fe3b4", glyph: "⛰️" },
  beach: { label: "Beach", color: "#ff7eb6", glyph: "🏖️" },
};

export const MOODS: Record<Mood, { label: string; emoji: string }> = {
  joyful: { label: "Joyful", emoji: "✨" },
  peaceful: { label: "Peaceful", emoji: "🌿" },
  awed: { label: "Awed", emoji: "🌌" },
  cozy: { label: "Cozy", emoji: "☕" },
  nostalgic: { label: "Nostalgic", emoji: "📼" },
};
