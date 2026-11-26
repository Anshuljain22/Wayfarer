import { geoOrthographic, geoPath, geoGraticule10, geoDistance } from "d3-geo";
import type { Memory, Trip } from "./types";
import { TYPES } from "./types";
import { countries, formatKm } from "./geo";
import { computeStats, sortMemories } from "./derive";

/** Renders a 1200×1600 poster of the journal on an orthographic globe. */
export function renderPoster(memories: Memory[], trips: Trip[]): string {
  const W = 1200, H = 1600;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const sorted = sortMemories(memories);
  const stats = computeStats(memories, trips);

  // background
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#050816");
  bg.addColorStop(1, "#0a0f26");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 380; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.15 + rnd() * 0.6})`;
    ctx.beginPath();
    ctx.arc(rnd() * W, rnd() * H, rnd() * 1.4 + 0.2, 0, 7);
    ctx.fill();
  }

  // center the globe on the mean position of all memories
  let cx = 0, cy = 0, cz = 0;
  memories.forEach((m) => {
    const la = (m.lat * Math.PI) / 180, lo = (m.lng * Math.PI) / 180;
    cx += Math.cos(la) * Math.cos(lo);
    cy += Math.cos(la) * Math.sin(lo);
    cz += Math.sin(la);
  });
  const centerLng = memories.length ? (Math.atan2(cy, cx) * 180) / Math.PI : 10;
  const centerLat = memories.length ? (Math.atan2(cz, Math.hypot(cx, cy)) * 180) / Math.PI : 20;

  const R = 470;
  const GX = W / 2, GY = 760;
  const proj = geoOrthographic().translate([GX, GY]).scale(R).rotate([-centerLng, -centerLat * 0.8]).clipAngle(90);
  const path = geoPath(proj, ctx);

  // halo
  const halo = ctx.createRadialGradient(GX, GY, R * 0.95, GX, GY, R * 1.28);
  halo.addColorStop(0, "rgba(90,140,255,0.45)");
  halo.addColorStop(1, "rgba(90,140,255,0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(GX, GY, R * 1.28, 0, 7);
  ctx.fill();

  // ocean
  const ocean = ctx.createRadialGradient(GX - R * 0.3, GY - R * 0.35, R * 0.1, GX, GY, R);
  ocean.addColorStop(0, "#14224f");
  ocean.addColorStop(1, "#070c22");
  ctx.fillStyle = ocean;
  ctx.beginPath();
  path({ type: "Sphere" } as any);
  ctx.fill();

  ctx.strokeStyle = "rgba(140,170,255,0.08)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  path(geoGraticule10());
  ctx.stroke();

  const visited = new Set(stats.countries);
  countries.forEach((f) => {
    const v = visited.has(f.properties.name);
    ctx.beginPath();
    path(f as any);
    ctx.fillStyle = v ? "rgba(255,178,91,0.55)" : "rgba(60,80,150,0.28)";
    ctx.fill();
    ctx.strokeStyle = v ? "rgba(255,210,150,0.9)" : "rgba(150,175,255,0.18)";
    ctx.lineWidth = v ? 1.4 : 0.7;
    ctx.stroke();
  });

  // routes (great circles, clipped correctly by the projection)
  const byId = new Map(memories.map((m) => [m.id, m]));
  ctx.lineCap = "round";
  trips.forEach((t) => {
    for (let i = 0; i < t.memoryIds.length - 1; i++) {
      const a = byId.get(t.memoryIds[i]);
      const b = byId.get(t.memoryIds[i + 1]);
      if (!a || !b) continue;
      const line = { type: "LineString", coordinates: [[a.lng, a.lat], [b.lng, b.lat]] } as any;
      const col = TYPES[a.type].color;
      ctx.beginPath();
      path(line);
      ctx.strokeStyle = col + "33";
      ctx.lineWidth = 9;
      ctx.stroke();
      ctx.beginPath();
      path(line);
      ctx.strokeStyle = "#fff6e6";
      ctx.lineWidth = 2;
      ctx.shadowColor = col;
      ctx.shadowBlur = 14;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
  });

  // pins
  memories.forEach((m) => {
    if (geoDistance([m.lng, m.lat], [centerLng, centerLat * 0.8]) > Math.PI / 2 - 0.05) return;
    const p = proj([m.lng, m.lat]);
    if (!p) return;
    const col = TYPES[m.type].color;
    ctx.beginPath();
    ctx.arc(p[0], p[1], 16, 0, 7);
    ctx.fillStyle = col + "40";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(p[0], p[1], 6.5, 0, 7);
    ctx.fillStyle = col;
    ctx.shadowColor = col;
    ctx.shadowBlur = 18;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1.6;
    ctx.stroke();
  });

  // typography
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.font = "500 20px Inter, system-ui, sans-serif";
  (ctx as any).letterSpacing = "8px";
  ctx.fillText("WAYFARER · TRAVEL JOURNAL", W / 2, 96);
  (ctx as any).letterSpacing = "0px";
  ctx.fillStyle = "#fff";
  ctx.font = "italic 400 92px Fraunces, 'Iowan Old Style', Georgia, serif";
  const year = sorted.length ? sorted[0].date.slice(0, 4) : new Date().getFullYear();
  const lastYear = sorted.length ? sorted[sorted.length - 1].date.slice(0, 4) : year;
  ctx.fillText(`My ${year === lastYear ? year : year + "–" + lastYear} in Travel`, W / 2, 205);

  // stats
  const cols: [string, string][] = [
    [String(stats.countries.length), stats.countries.length === 1 ? "COUNTRY" : "COUNTRIES"],
    [formatKm(stats.km), "KILOMETRES"],
    [String(memories.length), memories.length === 1 ? "MEMORY" : "MEMORIES"],
  ];
  cols.forEach(([n, l], i) => {
    const x = W / 2 + (i - 1) * 340;
    ctx.fillStyle = "#fff";
    ctx.font = "400 76px Fraunces, Georgia, serif";
    ctx.fillText(n, x, 1370);
    ctx.fillStyle = "#ffb25b";
    ctx.font = "500 18px Inter, system-ui, sans-serif";
    (ctx as any).letterSpacing = "5px";
    ctx.fillText(l, x, 1410);
    (ctx as any).letterSpacing = "0px";
  });

  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.font = "italic 400 24px Fraunces, Georgia, serif";
  const names = trips.map((t) => t.name).slice(0, 4).join("  ·  ");
  ctx.fillText(names, W / 2, 1490);
  if (stats.longest) {
    ctx.fillStyle = "rgba(255,255,255,0.32)";
    ctx.font = "400 18px Inter, system-ui, sans-serif";
    ctx.fillText(`Longest trip: ${stats.longest.name} — ${formatKm(stats.longest.km)} km`, W / 2, 1535);
  }

  return c.toDataURL("image/png");
}
