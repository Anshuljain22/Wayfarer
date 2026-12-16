import { useEffect, useMemo, useRef } from "react";
import Globe from "globe.gl";
import * as THREE from "three";
import { geoEquirectangular, geoPath } from "d3-geo";
import dayUrl from "../assets/earth-day.jpg";
import nightUrl from "../assets/earth-night.jpg";
import topoUrl from "../assets/topo.png";
import { useStore } from "../store";
import { buildArcs, groupMemoriesByPlace, sortMemories, visitedCountries, type PlaceGroup } from "../derive";
import { countries, formatDateRange, latLngToVec, sunPosition } from "../geo";
import { photoUrl } from "../photos";
import { TYPES, type Memory, type WishlistPlace } from "../types";

const VERT = /* glsl */ `
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){
  vUv = uv;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vV = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const FRAG = /* glsl */ `
uniform sampler2D dayTex; uniform sampler2D nightTex; uniform sampler2D maskTex; uniform sampler2D topoTex;
uniform vec3 uSun; uniform float uDayNight; uniform float uScratch;
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){
  vec3 day = texture2D(dayTex, vUv).rgb;
  vec3 night = texture2D(nightTex, vUv).rgb;
  vec3 m = texture2D(maskTex, vUv).rgb;
  float h = texture2D(topoTex, vUv).r;
  float luma = dot(day, vec3(.299,.587,.114));

  // scratch map: unvisited countries stay dark, visited ones glow in colour
  float vis = clamp(max(m.r, m.g), 0.0, 1.0);
  vec3 dim = vec3(0.028,0.04,0.08) + vec3(luma) * 0.075;
  vec3 sc = mix(dim, day * 1.08 + vec3(0.09,0.04,0.0), vis);
  sc += vec3(1.0,0.72,0.38) * m.g * 0.55;
  day = mix(day, sc, uScratch);

  // Subtle terrain relief shading from topo heightmap
  vec2 texel = vec2(1.0 / 2048.0, 1.0 / 1024.0);
  float hx = texture2D(topoTex, vUv + vec2(texel.x, 0.0)).r - h;
  float hy = texture2D(topoTex, vUv + vec2(0.0, texel.y)).r - h;
  vec3 N = normalize(vN);
  vec3 up = abs(N.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 T = normalize(cross(up, N));
  vec3 B = cross(N, T);
  vec3 reliefN = normalize(N - (T * hx + B * hy) * 5.5);

  vec3 S = normalize(uSun);
  vec3 V = normalize(vV);
  float d = dot(N, S);
  float dRelief = dot(reliefN, S);
  float lit = mix(1.0, smoothstep(-0.10, 0.22, d), uDayNight);
  float reliefShade = mix(1.0, 0.88 + 0.24 * clamp(dRelief * 0.5 + 0.5, 0.0, 1.0), smoothstep(0.02, 0.12, h));

  // Ocean specular sheen (water has near-zero topo height and higher blue channel)
  float isWater = (1.0 - smoothstep(0.01, 0.06, h)) * smoothstep(0.02, 0.15, day.b - day.r * 0.6);
  vec3 H = normalize(S + V);
  float spec = pow(max(dot(N, H), 0.0), 42.0) * isWater * lit * 0.28 * (1.0 - uScratch * 0.8);

  vec3 dayCol = day * vec3(0.97, 0.98, 1.02) * reliefShade + vec3(0.85, 0.92, 1.0) * spec;
  vec3 nightBase = day * vec3(0.05, 0.08, 0.16);
  vec3 lights = night * vec3(1.65, 1.18, 0.74) * (1.0 - 0.35 * uScratch);
  float lightsAmt = mix(0.22, 1.0 - lit, uDayNight);
  vec3 nightCol = nightBase + lights * lightsAmt;
  vec3 col = mix(nightCol, dayCol, lit);
  if (uDayNight < 0.5) col += lights * 0.12;

  // warm twilight band + crisp atmosphere rim
  float tw = exp(-pow(d / 0.13, 2.0));
  col += vec3(0.95, 0.38, 0.16) * tw * 0.12 * uDayNight * (1.0 - uScratch * 0.6);
  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.4);
  col += vec3(0.22, 0.44, 0.98) * rim * 0.36;
  gl_FragColor = vec4(col, 1.0);
}`;

function stopGlobePointerPropagation(el: HTMLElement) {
  const stop = (e: Event) => e.stopPropagation();
  el.addEventListener("pointerdown", stop);
  el.addEventListener("mousedown", stop);
  el.addEventListener("touchstart", stop, { passive: true });
}

function buildPin(
  m: Memory,
  opts: { active: boolean; dim: boolean; labelText?: string; alwaysShowLabel?: boolean; onClick: () => void; onOrb: (i: number) => void },
) {
  const t = TYPES[m.type];
  const root = document.createElement("div");
  root.className = "pin-root" + (opts.alwaysShowLabel ? " pin-root-show-label" : "");
  root.style.setProperty("--c", t.color);

  const isCore = !!m.isCore;
  const btn = document.createElement("button");
  btn.className = "pin" + (opts.active ? " pin-active" : "") + (opts.dim ? " pin-dim" : "") + (isCore ? " pin-core-memory" : "");
  btn.setAttribute("aria-label", m.title);
  btn.innerHTML = `<span class="pin-ring${isCore ? " pin-ring-gold" : ""}"></span><span class="pin-core${isCore ? " pin-core-gold" : ""}">${t.glyph}</span>${isCore ? `<span class="pin-star-badge" title="Core Memory">✦</span>` : ""}`;
  stopGlobePointerPropagation(btn);
  btn.onclick = (e) => {
    e.stopPropagation();
    opts.onClick();
  };
  root.appendChild(btn);

  const label = document.createElement("span");
  label.className = "pin-label";
  label.textContent = opts.labelText ?? m.title;
  root.appendChild(label);

  if (opts.active && m.photos.length) {
    const orbs = document.createElement("div");
    orbs.className = "orbs";
    const layout = [
      [-96, -62, 66],
      [92, -74, 52],
      [-108, 46, 50],
      [100, 56, 72],
      [-6, -128, 44],
    ];
    m.photos.slice(0, 5).forEach((pid, i) => {
      const [x, y, s] = layout[i];
      const o = document.createElement("button");
      o.className = "orb";
      o.style.cssText = `--x:${x}px;--y:${y}px;--s:${s}px;--d:${i * 0.12}s;--fx:${i % 2 ? 6 : -6}px;--fy:${i % 2 ? -8 : 7}px;--fd:${5 + i * 0.7}s`;
      o.onclick = (e) => {
        e.stopPropagation();
        opts.onOrb(i);
      };
      photoUrl(pid).then((u) => {
        if (u) o.style.backgroundImage = `url("${u}")`;
      });
      orbs.appendChild(o);
    });
    root.appendChild(orbs);
  }
  return root;
}

function buildTripClusterPin(trip: any, count: number, onExpand: () => void) {
  const root = document.createElement("div");
  root.className = "pin-root";
  root.style.setProperty("--c", "#ffb25b");

  const btn = document.createElement("button");
  btn.className = "pin pin-cluster";
  btn.setAttribute("aria-label", `${trip.name} (${count} stops)`);
  btn.innerHTML = `
    <span class="pin-ring pin-ring-cluster"></span>
    <span class="pin-core pin-core-cluster">✈️</span>
    <span class="pin-badge-count">${count}</span>
  `;
  btn.onclick = (e) => {
    e.stopPropagation();
    onExpand();
  };
  root.appendChild(btn);

  const label = document.createElement("div");
  label.className = "pin-label pin-cluster-label";
  label.innerHTML = `<span class="trip-title">${trip.name}</span><span class="trip-count">${count} stops · click to expand</span>`;
  root.appendChild(label);

  return root;
}

function buildPlaceClusterPin(
  group: PlaceGroup,
  opts: {
    dim: boolean;
    alwaysShowLabel?: boolean;
    onExpand: () => void;
  },
) {
  const latest = group.visits[group.visits.length - 1];
  const t = TYPES[latest.type];
  const root = document.createElement("div");
  root.className = "pin-root" + (opts.alwaysShowLabel ? " pin-root-show-label" : "");
  root.style.setProperty("--c", t.color);

  const hasCore = group.visits.some((v) => v.isCore);
  const btn = document.createElement("button");
  btn.className = "pin" + (opts.dim ? " pin-dim" : "") + (hasCore ? " pin-core-memory" : "");
  btn.setAttribute("aria-label", group.label);

  const ring = document.createElement("span");
  ring.className = `pin-ring${hasCore ? " pin-ring-gold" : ""}`;
  const core = document.createElement("span");
  core.className = `pin-core${hasCore ? " pin-core-gold" : ""}`;
  core.textContent = t.glyph;

  btn.append(ring, core);
  stopGlobePointerPropagation(btn);
  btn.onclick = (e) => {
    e.stopPropagation();
    opts.onExpand();
  };
  root.appendChild(btn);

  const label = document.createElement("span");
  label.className = "pin-label";
  label.textContent = group.label;
  root.appendChild(label);

  return root;
}

function buildDraft(open: boolean, onConfirm: () => void) {
  const root = document.createElement("div");
  root.className = "pin-root";
  root.style.setProperty("--c", "#ffffff");
  const btn = document.createElement("div");
  btn.className = "pin pin-ghost";
  btn.innerHTML = `<span class="pin-ring"></span><span class="pin-core">＋</span>`;
  root.appendChild(btn);
  if (!open) {
    const b = document.createElement("button");
    b.className = "drop-btn";
    b.textContent = "Drop a pin here";
    b.onclick = (e) => {
      e.stopPropagation();
      onConfirm();
    };
    root.appendChild(b);
  }
  return root;
}

export default function GlobeView() {
  const hostRef = useRef<HTMLDivElement>(null);
  const gRef = useRef<any>(null);
  const matRef = useRef<THREE.ShaderMaterial | null>(null);
  const maskRef = useRef<{ canvas: HTMLCanvasElement; tex: THREE.CanvasTexture } | null>(null);
  const target = useRef({ daynight: 1, scratch: 0, x: 0, y: 0 });

  const memories = useStore((s) => s.memories);
  const trips = useStore((s) => s.trips);
  const prefs = useStore((s) => s.prefs);
  const selectedId = useStore((s) => s.selectedId);
  const draft = useStore((s) => s.draft);
  const editingId = useStore((s) => s.editingId);
  const pickMode = useStore((s) => s.pickMode);
  const cutoff = useStore((s) => s.cutoff);
  const playing = useStore((s) => s.playing);
  const playIndex = useStore((s) => s.playIndex);
  const fly = useStore((s) => s.fly);
  const expandedTripId = useStore((s) => s.expandedTripId);
  const activePlaceKey = useStore((s) => s.activePlaceKey);
  const wishlist = useStore((s) => s.wishlist);
  const wishlistOpen = useStore((s) => s.wishlistOpen);

  const sorted = useMemo(() => sortMemories(memories), [memories]);

  // ---------- init ----------
  useEffect(() => {
    const host = hostRef.current!;
    const mobile = window.innerWidth < 760;
    const g = (Globe as any)({ animateIn: false })(host) as any;
    gRef.current = g;

    const loader = new THREE.TextureLoader();
    const maxAniso = Math.min(g.renderer()?.capabilities?.getMaxAnisotropy?.() || 8, 16);
    g.renderer()?.setPixelRatio?.(Math.min(window.devicePixelRatio || 1, 2));

    const dayTex = loader.load(dayUrl);
    const nightTex = loader.load(nightUrl);
    const topoTex = loader.load(topoUrl);
    dayTex.anisotropy = nightTex.anisotropy = topoTex.anisotropy = maxAniso;

    const canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 1024;
    const maskTex = new THREE.CanvasTexture(canvas);
    maskRef.current = { canvas, tex: maskTex };

    const sun = latLngToVec(sunPosition().lat, sunPosition().lng);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        dayTex: { value: dayTex },
        nightTex: { value: nightTex },
        maskTex: { value: maskTex },
        topoTex: { value: topoTex },
        uSun: { value: new THREE.Vector3(...sun) },
        uDayNight: { value: 1 },
        uScratch: { value: 0 },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
    });
    matRef.current = mat;

    g.globeMaterial(mat)
      .backgroundColor("rgba(0,0,0,0)")
      .atmosphereColor("#4f8bff")
      .atmosphereAltitude(0.24)
      .width(host.clientWidth)
      .height(host.clientHeight)
      // arcs
      .arcStartLat("startLat")
      .arcStartLng("startLng")
      .arcEndLat("endLat")
      .arcEndLng("endLng")
      .arcColor("colors")
      .arcStroke(0.5)
      .arcAltitudeAutoScale(0.42)
      .arcDashLength(0.5)
      .arcDashGap(0.22)
      .arcDashInitialGap("gap")
      .arcDashAnimateTime(3600)
      .arcsTransitionDuration(600)
      // html pins
      .htmlLat("lat")
      .htmlLng("lng")
      .htmlAltitude(0.004)
      .htmlTransitionDuration(0)
      .htmlElementVisibilityModifier((el: HTMLElement, vis: boolean) => {
        el.style.opacity = vis ? "1" : "0";
        el.style.pointerEvents = vis ? "auto" : "none";
      })
      .htmlElement((d: any) => {
        const s = useStore.getState();
        if (d.kind === "draft")
          return buildDraft(d.open, () => useStore.setState((st) => ({ draft: st.draft ? { ...st.draft, open: true } : null })));
        if (d.kind === "trip-cluster") {
          return buildTripClusterPin(d.trip, d.count, () => {
            s.setExpandedTrip(d.trip.id);
            s.flyTo(d.lat, d.lng, 1.35, 1200);
            if (d.trip.memoryIds.length > 0) {
              s.select(d.trip.memoryIds[0]);
            }
            s.showToast(`Opened “${d.trip.name}” · ${d.count} stops ✈️`);
          });
        }
        if (d.kind === "place-cluster") {
          const group: PlaceGroup = d.group;
          if (d.kind === "wishlist") {
          const w: WishlistPlace = d.w;
          const root = document.createElement("div");
          root.className = "pin-root pin-root-show-label";
          root.style.setProperty("--c", "#a78bfa");
          const btn = document.createElement("button");
          btn.className = "pin";
          btn.setAttribute("aria-label", w.name);
          btn.innerHTML = `<span class="pin-ring"></span><span class="pin-core">✦</span>`;
          stopGlobePointerPropagation(btn);
          btn.onclick = (e) => {
            e.stopPropagation();
            s.flyTo(w.lat, w.lng, 0.9, 1200);
          };
          const label = document.createElement("span");
          label.className = "pin-label";
          label.textContent = w.target ? `${w.name} · ${w.target}` : w.name;
          root.append(btn, label);
          return root;
        }
        const list = sortMemories(s.memories);
          const allFuture =
            s.cutoff !== null &&
            group.visits.every((v) => list.findIndex((x) => x.id === v.id) > s.cutoff!);
          return buildPlaceClusterPin(group, {
            dim: allFuture,
            alwaysShowLabel: d.alwaysShowLabel,
            onExpand: () => {
              if (s.activePlaceKey === group.key) {
                s.setActivePlaceKey(null);
              } else {
                s.setActivePlaceKey(group.key);
                s.flyTo(group.lat, group.lng, 0.32, 1100);
              }
            },
          });
        }
        if (d.kind === "wishlist") {
          const w: WishlistPlace = d.w;
          const root = document.createElement("div");
          root.className = "pin-root pin-root-show-label";
          root.style.setProperty("--c", "#a78bfa");
          const btn = document.createElement("button");
          btn.className = "pin";
          btn.setAttribute("aria-label", w.name);
          btn.innerHTML = `<span class="pin-ring"></span><span class="pin-core">✦</span>`;
          stopGlobePointerPropagation(btn);
          btn.onclick = (e) => {
            e.stopPropagation();
            s.flyTo(w.lat, w.lng, 0.9, 1200);
          };
          const label = document.createElement("span");
          label.className = "pin-label";
          label.textContent = w.target ? `${w.name} · ${w.target}` : w.name;
          root.append(btn, label);
          return root;
        }
        const list = sortMemories(s.memories);
        const idx = list.findIndex((x) => x.id === d.m.id);
        const hl = s.playing && s.playIndex >= 0 ? list[s.playIndex]?.id : s.selectedId ?? s.editingId;
        return buildPin(d.m, {
          active: hl === d.m.id,
          dim: s.cutoff !== null && idx > s.cutoff,
          labelText: d.labelText,
          alwaysShowLabel: d.alwaysShowLabel,
          onClick: () => s.select(d.m.id),
          onOrb: (i) => useStore.setState({ lightbox: { photos: d.m.photos, index: i } }),
        });
      })
      .onGlobeClick(({ lat, lng }: { lat: number; lng: number }) => {
        const s = useStore.getState();
        if (s.playing) return;
        if (s.pickMode) {
          s.setDraft({ lat, lng, open: true });
          s.setPickMode(false);
          useStore.setState({ draft: { lat, lng, open: true } });
          s.flyTo(lat, lng, 1.4, 1100);
        } else if (s.draft?.open || s.editingId) {
          return;
        } else if (s.selectedId) {
          s.select(null);
        } else if (s.activePlaceKey) {
          s.setActivePlaceKey(null);
          return;
        } else {
          if (s.expandedTripId) s.setExpandedTrip(null);
          s.setDraft({ lat, lng, open: false });
        }
      })
      .onZoom((pov: { altitude: number }) => {
        host.dataset.zoom = pov.altitude < 1.5 ? "in" : "out";
      });

    const controls = g.controls();
    controls.autoRotateSpeed = 0.45;
    controls.minDistance = 118;
    controls.maxDistance = 520;
    controls.zoomSpeed = 0.7;
    controls.enablePan = false;

    g.pointOfView({ lat: 22, lng: 40, altitude: 4.5 }, 0);
    setTimeout(() => g.pointOfView({ lat: 24, lng: 20, altitude: mobile ? 3.0 : 1.75 }, 3200), 200);
    host.dataset.zoom = "out";

    const ro = new ResizeObserver(() => g.width(host.clientWidth).height(host.clientHeight));
    ro.observe(host);

    const sunTimer = setInterval(() => {
      const p = sunPosition();
      mat.uniforms.uSun.value.set(...latLngToVec(p.lat, p.lng));
    }, 30000);

    let raf = 0;
    const cur = { x: 0, y: 0 };
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const u = mat.uniforms;
      const t = target.current;
      u.uDayNight.value += (t.daynight - u.uDayNight.value) * 0.07;
      u.uScratch.value += (t.scratch - u.uScratch.value) * 0.07;
      cur.x += (t.x - cur.x) * 0.09;
      cur.y += (t.y - cur.y) * 0.09;
      const cam = g.camera() as THREE.PerspectiveCamera;
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (Math.abs(cur.x) > 0.5 || Math.abs(cur.y) > 0.5) cam.setViewOffset(w, h, cur.x, cur.y, w, h);
      else if (cam.view?.enabled) cam.clearViewOffset();
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      clearInterval(sunTimer);
      ro.disconnect();
      g._destructor?.();
      host.innerHTML = "";
    };
  }, []);

  // ---------- scratch mask ----------
  useEffect(() => {
    const m = maskRef.current;
    if (!m) return;
    const ctx = m.canvas.getContext("2d")!;
    ctx.clearRect(0, 0, m.canvas.width, m.canvas.height);
    const proj = geoEquirectangular().fitSize([m.canvas.width, m.canvas.height], { type: "Sphere" } as any);
    const path = geoPath(proj, ctx);
    const visited = visitedCountries(memories);
    ctx.fillStyle = "rgb(255,0,0)";
    ctx.strokeStyle = "rgb(0,255,0)";
    ctx.lineWidth = 3;
    countries.forEach((f) => {
      if (!visited.has(f.properties.name)) return;
      ctx.beginPath();
      path(f as any);
      ctx.fill();
      ctx.stroke();
    });
    m.tex.needsUpdate = true;
  }, [memories]);

  // ---------- prefs / panel & scroll offset ----------
  const panelOpen = !!selectedId || !!draft?.open || !!editingId || wishlistOpen;
  useEffect(() => {
    target.current.daynight = prefs.daynight ? 1 : 0;
    target.current.scratch = prefs.scratch ? 1 : 0;
  }, [prefs.daynight, prefs.scratch]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const updateOffset = () => {
      const mobile = window.innerWidth < 1024;
      const scrolled = window.scrollY > 220;
      const shouldOffset = panelOpen || scrolled;

      target.current.x = shouldOffset && !mobile ? Math.min(280, host.clientWidth * 0.24) : 0;
      target.current.y = shouldOffset && mobile ? host.clientHeight * 0.28 : 0;
    };

    updateOffset();
    window.addEventListener("scroll", updateOffset, { passive: true });
    window.addEventListener("resize", updateOffset, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateOffset);
      window.removeEventListener("resize", updateOffset);
    };
  }, [panelOpen]);

  // ---------- rotation ----------
  useEffect(() => {
    const g = gRef.current;
    if (!g) return;
    g.controls().autoRotate = prefs.autorotate && !selectedId && !draft && !editingId && !playing && !pickMode;
  }, [prefs.autorotate, selectedId, draft, editingId, playing, pickMode]);

  useEffect(() => {
    if (hostRef.current) hostRef.current.style.cursor = pickMode ? "crosshair" : "";
  }, [pickMode]);

  // ---------- fly-to ----------
  useEffect(() => {
    if (fly && gRef.current) gRef.current.pointOfView({ lat: fly.lat, lng: fly.lng, altitude: fly.alt }, fly.ms);
  }, [fly]);

  // ---------- arcs ----------
  useEffect(() => {
    const g = gRef.current;
    if (!g) return;
    if (activePlaceKey) {
      const placeGroups = groupMemoriesByPlace(memories);
      const expanded = placeGroups.find((pg) => pg.key === activePlaceKey && pg.visitCount > 1);
      if (expanded) {
        const n = expanded.visits.length;
        const radiusDeg = 2.2;
        const linkArcs = expanded.visits.map((v, i) => {
          const angle = n === 2 ? (i === 0 ? Math.PI * 0.92 : -Math.PI * 0.08) : (2 * Math.PI * i) / n;
          const offsetLat = expanded.lat + Math.sin(angle) * radiusDeg * 0.55;
          const offsetLng = expanded.lng + Math.cos(angle) * radiusDeg;
          return {
            startLat: expanded.lat,
            startLng: expanded.lng,
            endLat: offsetLat,
            endLng: offsetLng,
            colors: ["#ffb25b", TYPES[v.type].color],
            gap: 0,
          };
        });
        g.arcStroke(0.1)
          .arcAltitude(0.004)
          .arcDashLength(1)
          .arcDashGap(0)
          .arcsData(linkArcs);
        return;
      }
    }
    const visible = new Set(sorted.filter((_, i) => cutoff === null || i <= cutoff).map((m) => m.id));
    g.arcStroke(0.5)
      .arcAltitude(null)
      .arcAltitudeAutoScale(0.42)
      .arcDashLength(0.5)
      .arcDashGap(0.22)
      .arcsData(buildArcs(memories, trips, visible));
  }, [memories, trips, sorted, cutoff, activePlaceKey]);

  // ---------- pins ----------
  useEffect(() => {
    const g = gRef.current;
    if (!g) return;

    const clusterTrips = prefs.clusterTrips ?? true;
    const data: any[] = [];
    const clusteredMemIds = new Set<string>();

    if (clusterTrips) {
      for (const trip of trips) {
        if (trip.memoryIds.length < 2) continue;

        const isExpanded =
          expandedTripId === trip.id ||
          trip.memoryIds.includes(selectedId ?? "") ||
          trip.memoryIds.includes(editingId ?? "");

        if (!isExpanded) {
          const tripMems = trip.memoryIds
            .map((id) => memories.find((m) => m.id === id))
            .filter(Boolean) as Memory[];

          if (tripMems.length >= 2) {
            tripMems.forEach((m) => clusteredMemIds.add(m.id));
            const avgLat = tripMems.reduce((sum, m) => sum + m.lat, 0) / tripMems.length;
            const avgLng = tripMems.reduce((sum, m) => sum + m.lng, 0) / tripMems.length;

            data.push({
              kind: "trip-cluster",
              trip,
              count: tripMems.length,
              lat: avgLat,
              lng: avgLng,
            });
          }
        }
      }
    }

    // Group unclustered memories by place so repeat visits render a single globe tag
    const unclustered = memories.filter((m) => !clusteredMemIds.has(m.id));
    const placeGroups = groupMemoriesByPlace(unclustered);
    const activeTargetId =
      playing && playIndex >= 0 ? sorted[playIndex]?.id : selectedId ?? editingId;

    const expandedPlace = activePlaceKey
      ? placeGroups.find((g) => g.key === activePlaceKey && g.visitCount > 1)
      : undefined;

    if (wishlistOpen) {
      // When Bucket List is toggled open, show only wishlisted future places on the globe
      data.length = 0;
      for (const w of wishlist) {
        data.push({ kind: "wishlist", w, lat: w.lat, lng: w.lng });
      }
    } else if (expandedPlace) {
      // Hide all other pins, keep one center place pin, and link its date-separated visits around it
      data.length = 0;
      data.push({
        kind: "place-cluster",
        group: expandedPlace,
        alwaysShowLabel: true,
        lat: expandedPlace.lat,
        lng: expandedPlace.lng,
      });

      const n = expandedPlace.visits.length;
      const radiusDeg = 2.2;
      expandedPlace.visits.forEach((v, i) => {
        const angle = n === 2 ? (i === 0 ? Math.PI * 0.92 : -Math.PI * 0.08) : (2 * Math.PI * i) / n;
        const offsetLat = expandedPlace.lat + Math.sin(angle) * radiusDeg * 0.55;
        const offsetLng = expandedPlace.lng + Math.cos(angle) * radiusDeg;
        data.push({
          kind: "memory",
          m: v,
          labelText: formatDateRange(v.date, v.endDate, false),
          alwaysShowLabel: true,
          lat: offsetLat,
          lng: offsetLng,
        });
      });
    } else if (activeTargetId && !playing) {
      // When viewing or editing a specific trip, hide all other pins on the globe
      data.length = 0;
      const targetMem = memories.find((m) => m.id === activeTargetId);
      if (targetMem) {
        data.push({ kind: "memory", m: targetMem, lat: targetMem.lat, lng: targetMem.lng });
      }
    } else {
      for (const group of placeGroups) {
        if (group.visitCount === 1) {
          const m = group.visits[0];
          data.push({ kind: "memory", m, lat: m.lat, lng: m.lng });
        } else {
          const activeVisit = activeTargetId
            ? group.visits.find((v) => v.id === activeTargetId)
            : undefined;
          if (activeVisit) {
            data.push({ kind: "memory", m: activeVisit, lat: group.lat, lng: group.lng });
          } else {
            data.push({ kind: "place-cluster", group, lat: group.lat, lng: group.lng });
          }
        }
      }
    }

    if (draft) {
      data.push({ kind: "draft", open: draft.open, lat: draft.lat, lng: draft.lng });
    }

    g.htmlElementsData(data);
  }, [memories, trips, selectedId, editingId, draft, cutoff, playIndex, playing, expandedTripId, activePlaceKey, wishlist, wishlistOpen, prefs.clusterTrips, sorted]);

  return <div ref={hostRef} className="fixed inset-0 z-0 globe-host pointer-events-auto cursor-grab active:cursor-grabbing" />;
}
