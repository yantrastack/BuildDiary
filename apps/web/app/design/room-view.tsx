"use client";
import { useEffect, useRef, useState } from "react";
import type * as T from "three";
import type { Scene } from "@/lib/design/layout";
import { TILE_SIZES, shade, type Spec, type Side } from "@/lib/design/spec";

type Assets = Record<number, string>; // asset id → image url
const ROUGH: Record<string, number> = { gloss: 0.12, polished: 0.08, satin: 0.35, matt: 0.75, "anti-skid": 0.9, flamed: 0.95 };
const SIDES: Side[] = ["N", "S", "E", "W"];

const images = new Map<string, Promise<HTMLImageElement | null>>();
function loadImage(url: string) {
  if (!images.has(url)) images.set(url, new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = url; }));
  return images.get(url)!;
}

/** One tile drawn on a canvas (photo or a generated look) with its grout line; three.js repeats it across the surface. */
function drawTile(pxW: number, pxH: number, color: string, pattern: string, grout: string, img: HTMLImageElement | null) {
  const c = document.createElement("canvas");
  c.width = pxW; c.height = pxH;
  const g = c.getContext("2d")!;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.fillStyle = color; g.fillRect(0, 0, pxW, pxH);
  if (img) {
    const s = Math.max(pxW / img.width, pxH / img.height);
    g.drawImage(img, (pxW - img.width * s) / 2, (pxH - img.height * s) / 2, img.width * s, img.height * s);
  } else if (pattern === "marble") {
    for (let i = 0; i < 7; i++) {
      g.strokeStyle = shade(color, i % 2 ? -0.22 : 0.3); g.globalAlpha = 0.25 + rnd() * 0.25; g.lineWidth = 0.6 + rnd() * 1.8;
      g.beginPath(); g.moveTo(rnd() * pxW, 0);
      g.bezierCurveTo(rnd() * pxW, pxH * 0.3, rnd() * pxW, pxH * 0.7, rnd() * pxW, pxH); g.stroke();
    }
  } else if (pattern === "wood") {
    const long = pxH > pxW;
    for (let i = 0; i < 40; i++) {
      g.fillStyle = shade(color, (rnd() - 0.5) * 0.25); g.globalAlpha = 0.35;
      const p = rnd() * (long ? pxW : pxH), t = 0.5 + rnd() * 2.5;
      if (long) g.fillRect(p, 0, t, pxH); else g.fillRect(0, p, pxW, t);
    }
  } else if (pattern === "stone" || pattern === "terrazzo") {
    const n = pattern === "stone" ? 900 : 260;
    for (let i = 0; i < n; i++) {
      g.fillStyle = pattern === "stone" ? shade(color, (rnd() - 0.5) * 0.35) : ["#F4F1EA", "#8C8780", "#B98A62"][i % 3];
      g.globalAlpha = pattern === "stone" ? 0.5 : 0.8;
      const r = pattern === "stone" ? 0.6 + rnd() * 1.4 : 1.5 + rnd() * 4;
      g.beginPath(); g.arc(rnd() * pxW, rnd() * pxH, r, 0, 7); g.fill();
    }
  }
  g.globalAlpha = 1; g.strokeStyle = grout; g.lineWidth = 3; g.strokeRect(0, 0, pxW, pxH);
  return c;
}

export function RoomView({ scene, spec, assets, height = 440 }: { scene: Scene; spec: Spec; assets: Assets; height?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const api = useRef<{ apply: (s: Spec) => void } | null>(null);
  const latest = useRef(spec);
  const [tip, setTip] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  latest.current = spec;

  useEffect(() => {
    let stop = () => {};
    let alive = true;
    (async () => {
      const THREE = await import("three");
      const { OrbitControls } = await import("three/addons/controls/OrbitControls.js");
      const el = box.current;
      if (!alive || !el) return;
      let renderer: T.WebGLRenderer;
      try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch { setFailed(true); return; }
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
      renderer.shadowMap.enabled = true;
      el.appendChild(renderer.domElement);

      const { w, d, h } = scene;
      // plan x (north→south) → three z, plan y (east→west) → three −x, so looking north from the south, east is on the right
      const P = (x: number, y: number, z: number) => new THREE.Vector3(d / 2 - y, z, x - w / 2);
      const s3 = new THREE.Scene();
      s3.background = new THREE.Color("#E9EDF2");
      s3.add(new THREE.HemisphereLight(0xffffff, 0xb9b2a6, 1.6));
      const sun = new THREE.DirectionalLight(0xffffff, 1.6);
      sun.position.set(-d, h * 3, w * 1.5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
      Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30 });
      s3.add(sun);
      const cam = new THREE.PerspectiveCamera(45, 1, 0.3, 400);
      const span = Math.max(w, d);
      cam.position.set(-span * 0.55, span * 1.05 + 6, span * 1.0 + 4);
      const ctl = new OrbitControls(cam, renderer.domElement);
      ctl.target.set(0, 2.5, 0); ctl.enableDamping = true; ctl.maxPolarAngle = Math.PI * 0.49; ctl.minDistance = 4; ctl.maxDistance = 90;

      const std = (c = "#ffffff", op = 1) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, transparent: op < 1, opacity: op });
      const floorMat = std();
      const sideMats = Object.fromEntries(SIDES.map((s) => [s, { paint: std() }])) as Record<Side, { paint: T.MeshStandardMaterial }>;
      const sideGroups = Object.fromEntries(SIDES.map((s) => [s, new THREE.Group()])) as Record<Side, T.Group>;
      Object.values(sideGroups).forEach((g) => s3.add(g));
      const disposables: { dispose(): void }[] = [floorMat, ...Object.values(sideMats).map((m) => m.paint)];

      const addBox = (parent: T.Object3D, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: T.Material, label?: string) => {
        if (x1 - x0 < 0.01 || y1 - y0 < 0.01 || z1 - z0 < 0.01) return null;
        const geo = new THREE.BoxGeometry(y1 - y0, z1 - z0, x1 - x0);
        disposables.push(geo);
        const m = new THREE.Mesh(geo, mat);
        m.position.copy(P((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
        m.castShadow = m.receiveShadow = true;
        if (label) m.userData.label = label;
        parent.add(m);
        return m;
      };

      const floorGeo = new THREE.PlaneGeometry(d, w);
      disposables.push(floorGeo);
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
      s3.add(floor);

      // Walls: the room edge is the wall's centre line, so draw the inner half (t/2) and cut doors and windows out of it.
      const dadoRuns: { side: Side; a: number; b: number; z0: number; z1: number; t: number }[] = [];
      for (const wl of scene.walls) {
        const side = wl.side as Side, g = sideGroups[side], half = wl.t / 2;
        const piece = (a: number, b: number, z0: number, z1: number) => {
          const [x0, x1, y0, y1] = side === "N" ? [0, half, a, b] : side === "S" ? [w - half, w, a, b] : side === "E" ? [a, b, 0, half] : [a, b, d - half, d];
          addBox(g, x0, x1, y0, y1, z0, z1, sideMats[side].paint);
          dadoRuns.push({ side, a, b, z0, z1, t: half });
        };
        let cur = wl.from;
        for (const o of [...wl.openings].sort((p, q) => p.at - q.at)) {
          const a = o.at - o.w / 2, b = o.at + o.w / 2, top = o.sill + o.h;
          piece(cur, a, 0, h);
          if (o.sill > 0) piece(a, b, 0, o.sill);
          piece(a, b, top, h);
          if (o.t !== "O") {
            const fill = o.t === "D" ? std(o.color ?? "#C8A27A") : o.t === "G" ? std("#333333", 0.5) : std("#9CC0D6", 0.35);
            disposables.push(fill);
            const q = 0.06;
            const [x0, x1, y0, y1] = side === "N" ? [half - q, half, a, b] : side === "S" ? [w - half, w - half + q, a, b] : side === "E" ? [a, b, half - q, half] : [a, b, d - half, d - half + q];
            addBox(g, x0, x1, y0, y1, o.sill, top, fill, o.label);
          }
          cur = b;
        }
        piece(cur, wl.to, 0, h);
      }
      // Wall tiles are a thin skin on the inside face, up to the dado height, each with its own texture repeat.
      const dadoGroup = new THREE.Group();
      s3.add(dadoGroup);
      let dadoTrash: { dispose(): void }[] = [];
      const buildDado = (dado: Spec["dado"], canvas: HTMLCanvasElement | null) => {
        dadoGroup.clear(); dadoTrash.forEach((x) => x.dispose()); dadoTrash = [];
        if (!dado || !canvas) return;
        const [da, db] = TILE_SIZES[dado.size], tw = Math.max(da, db), th = Math.min(da, db);
        for (const r of dadoRuns) {
          if (r.z0 >= dado.height) continue;
          const z1 = Math.min(r.z1, dado.height), q = 0.03, t = r.t;
          const map = new THREE.CanvasTexture(canvas);
          map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.repeat.set((r.b - r.a) / tw, (z1 - r.z0) / th);
          const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.2 });
          dadoTrash.push(map, mat);
          const [x0, x1, y0, y1] = r.side === "N" ? [t, t + q, r.a, r.b] : r.side === "S" ? [w - t - q, w - t, r.a, r.b] : r.side === "E" ? [r.a, r.b, t, t + q] : [r.a, r.b, d - t - q, d - t];
          const m = addBox(dadoGroup, x0, x1, y0, y1, r.z0, z1, mat);
          if (m) m.userData.side = r.side;
        }
      };

      const items = new THREE.Group();
      s3.add(items);
      const innerMat = std();
      const otherMat = std("#9AA0A8");
      disposables.push(innerMat, otherMat);
      for (const c of scene.carved) addBox(items, c.x0, c.x1, c.y0, c.y1, 0, 0.04, otherMat, c.label);
      for (const iw of scene.inner) addBox(items, iw.x0, iw.x1, iw.y0, iw.y1, 0, h, innerMat, "Wall");
      for (const it of scene.items) {
        const m = std(it.color);
        disposables.push(m);
        addBox(items, it.x0, it.x1, it.y0, it.y1, it.z0, it.z1, m, it.label);
      }

      const textures: T.Texture[] = [];
      const tex = (canvas: HTMLCanvasElement, rx: number, ry: number) => {
        const t = new THREE.CanvasTexture(canvas);
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
        textures.push(t);
        return t;
      };
      let version = 0;
      const apply = async (s: Spec) => {
        const mine = ++version;
        const [a, b] = TILE_SIZES[s.floor.size];
        const long = Math.max(a, b), short = Math.min(a, b);
        const [tu, tv] = d >= w ? [long, short] : [short, long]; // planks run along the longer side
        const ppf = Math.min(256 / short, 1024 / long);
        const floorImg = s.floor.assetId && assets[s.floor.assetId] ? await loadImage(assets[s.floor.assetId]) : null;
        const dadoImg = s.dado?.assetId && assets[s.dado.assetId] ? await loadImage(assets[s.dado.assetId]) : null;
        const featImg = s.feature?.assetId && assets[s.feature.assetId] ? await loadImage(assets[s.feature.assetId]) : null;
        if (mine !== version) return; // a newer change arrived while images loaded
        textures.splice(0).forEach((t) => t.dispose());
        floorMat.map = tex(drawTile(Math.round(tu * ppf), Math.round(tv * ppf), s.floor.color, s.floor.pattern, s.floor.grout, floorImg), d / tu, w / tv);
        floorMat.color.set("#ffffff"); floorMat.roughness = ROUGH[s.floor.finish] ?? 0.7; floorMat.metalness = 0; floorMat.needsUpdate = true;
        for (const side of SIDES) {
          const feat = s.feature?.side === side ? s.feature : null;
          const pm = sideMats[side].paint;
          pm.map = feat && featImg ? tex(drawTile(512, 512, feat.color, "plain", feat.color, featImg), 1, 1) : null;
          pm.color.set(feat ? (featImg ? "#ffffff" : feat.color) : s.walls.color); pm.needsUpdate = true;
        }
        innerMat.color.set(s.walls.color);
        buildDado(s.dado, s.dado ? drawTile(Math.round(Math.max(...TILE_SIZES[s.dado.size]) * 128), Math.round(Math.min(...TILE_SIZES[s.dado.size]) * 128), s.dado.color, "plain", shade(s.dado.color, -0.12), dadoImg) : null);
      };
      api.current = { apply: (s) => void apply(s) };
      void apply(latest.current);

      // Fade the walls between the camera and the room so you can always see in.
      const fade = () => {
        const p = cam.position, x = p.z + w / 2, y = d / 2 - p.x;
        const out: Record<Side, boolean> = { N: x < 0, S: x > w, E: y < 0, W: y > d };
        for (const side of SIDES) sideGroups[side].visible = !out[side];
        dadoGroup.children.forEach((m) => { m.visible = !out[m.userData.side as Side]; });
      };

      const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
      let down = [0, 0];
      // The wheel scrolls the page until you click into the view; then it zooms (pinch always zooms).
      ctl.enableZoom = false;
      const onDown = (e: PointerEvent) => { down = [e.clientX, e.clientY]; ctl.enableZoom = true; };
      const onLeave = () => { ctl.enableZoom = false; };
      renderer.domElement.addEventListener("pointerleave", onLeave);
      const onUp = (e: PointerEvent) => {
        if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
        const r = renderer.domElement.getBoundingClientRect();
        ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(ptr, cam);
        const hit = ray.intersectObjects([items, ...Object.values(sideGroups)], true).find((i) => i.object.userData.label && i.object.visible);
        setTip(hit ? String(hit.object.userData.label) : null);
      };
      renderer.domElement.addEventListener("pointerdown", onDown);
      renderer.domElement.addEventListener("pointerup", onUp);

      let framed = false;
      const resize = () => {
        const cw = el.clientWidth, ch = el.clientHeight;
        renderer.setSize(cw, ch); cam.aspect = cw / ch; cam.updateProjectionMatrix();
        if (!framed && cw) { framed = true; cam.position.multiplyScalar(Math.max(1, 1.2 / cam.aspect)); } // tall phone screens need the camera further back
      };
      const ro = new ResizeObserver(resize);
      ro.observe(el); resize();
      let raf = 0;
      const loop = () => { raf = requestAnimationFrame(loop); ctl.update(); fade(); renderer.render(s3, cam); };
      loop();

      stop = () => {
        cancelAnimationFrame(raf); ro.disconnect(); ctl.dispose();
        renderer.domElement.removeEventListener("pointerdown", onDown);
        renderer.domElement.removeEventListener("pointerup", onUp);
        renderer.domElement.removeEventListener("pointerleave", onLeave);
        textures.forEach((t) => t.dispose()); disposables.forEach((x) => x.dispose()); dadoTrash.forEach((x) => x.dispose());
        renderer.dispose(); renderer.domElement.remove();
        api.current = null;
      };
    })();
    return () => { alive = false; stop(); };
  }, [scene, assets]);

  useEffect(() => { api.current?.apply(spec); }, [spec]);

  if (failed) return <div className="card note">3D needs WebGL, which this browser has switched off. The colours and lists below still work.</div>;
  return (
    <div className="d3" style={{ height }}>
      <div ref={box} className="d3-canvas" role="img" aria-label="3D view of the room. Drag to turn, scroll or pinch to zoom, tap an item to see its name." />
      <div className="d3-help">Drag to turn · click, then scroll to zoom · tap furniture</div>
      {tip && <button type="button" className="d3-tip" onClick={() => setTip(null)}>{tip} ✕</button>}
    </div>
  );
}
