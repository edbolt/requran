// Surface detail on the terrain (TEXTURE-PLAN.md, Phase 2). ?groundtex=0 turns it off,
// ?tex=0 all textures.
//
// The painted ground (painter.js) is one canvas over the whole map (~0.6 m per pixel), so it
// blurs up close. Its colour decides which CC0 texture shows through, per pixel:
//   green paint           → grass   (lawns, fields, forest floor)
//   grey paint            → asphalt (car parks, building aprons)
//   anything else, warm   → soil    (red laterite, worn verges, desire lines, shores)
// Only one texture is sampled per pixel: the layer index of the texture array is picked in
// the shader, with a fine dither so the border between two surfaces looks ragged, not ruled.
// Only the texture's brightness is multiplied over the paint, so the palette stays ours.
// One texture read per pixel on both tiers; a soft brightness noise breaks up the repeats.
import * as THREE from "three/webgpu";
import { QUALITY } from "../config.js";
import { surface, nearFade } from "./surfaces.js";
import { texture, uv, positionWorld, smoothstep, max, min, float, mix, int, floor, hash, luminance, select } from "three/tsl";

const LOW = QUALITY === "low";
const ON = new URLSearchParams(location.search).get("groundtex") !== "0";
const TILE = 2.6; // metres per repeat, the same for every layer (a jump would show as a seam)
// how strongly each surface shows (grass matches the 14 Dec look)
const K = { grass: 0.45, asphalt: 0.6, soil: 0.7 };

// smooth value noise in 0..1 (bilinear between hashed cell corners)
function valueNoise(q) {
  const i = floor(q), f = q.sub(i), u = f.mul(f).mul(f.mul(-2).add(3));
  const h = (x, z) => hash(i.x.add(x).add(i.y.add(z).mul(157)));
  return mix(mix(h(0, 0), h(1, 0), u.x), mix(h(0, 1), h(1, 1), u.x), u.y);
}

// material for the terrain mesh, or null to keep the plain one
export function groundMaterial(groundTex) {
  const G = ON && surface("grass"), A = surface("asphalt"), S = surface("soil");
  if (!G || !A || !S) return null;
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
  const base = texture(groundTex, uv()).rgb;
  const hi = max(max(base.r, base.g), base.b), lo = min(min(base.r, base.g), base.b);
  const green = smoothstep(1.2, 1.6, base.g.div(max(max(base.r, base.b), 0.01)));
  const grey = float(1).sub(smoothstep(0.06, 0.14, hi.sub(lo).div(max(hi, 0.01))));

  // pick one layer per pixel; the dither (16 cm cells) frays the borders
  const p = positionWorld.xz;
  const c = floor(p.mul(6));
  const n = hash(c.x.add(c.y.mul(313))).sub(0.5).mul(0.6);
  const isGrass = green.add(n).greaterThan(0.5);
  const isGrey = grey.add(n).greaterThan(0.5);
  const pick = (g, a, s) => select(isGrass, float(g), select(isGrey, float(a), float(s)));
  const layer = pick(G.layer, A.layer, S.layer);
  const lum = pick(G.lum, A.lum, S.lum);
  const k = pick(K.grass, K.asphalt, K.soil);

  const d = luminance(texture(G.color, p.div(TILE)).depth(int(layer)).rgb).div(lum).sub(1).mul(nearFade(6, LOW ? 45 : 70));
  // the repeats are broken up by a soft brightness noise (11 m cells), not a second texture
  // read: that one cost ~0.3 ms a frame on high at 1080p (4% at the open-field spot)
  m.colorNode = base.mul(d.mul(k).add(1)).mul(valueNoise(p.div(11)).sub(0.5).mul(0.14).add(1));
  return m;
}
