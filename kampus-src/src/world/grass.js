// Grass detail on the terrain (?grasstex=0 turns it off, ?tex=0 all textures).
// The painted ground is one canvas over the whole campus (~0.6 m per pixel), so it blurs up
// close. Surface "grass" (ambientCG Grass005, CC0) from surfaces.js is multiplied over it as
// brightness detail, only where the paint is green (not roads, paths or car parks), and fades
// out with distance before the tiling shows. High tier adds a second, larger and rotated
// sample to break the repeats; low tier uses one sample.
import * as THREE from "three/webgpu";
import { QUALITY } from "../config.js";
import { surface, sample, nearFade, rotate } from "./surfaces.js";
import { texture, uv, positionWorld, cameraPosition, smoothstep, max, float, mix } from "three/tsl";

const LOW = QUALITY === "low";
const ON = new URLSearchParams(location.search).get("grasstex") !== "0";
const CONTRAST = 0.45; // how strongly the blades show (matches the 14 Dec look)

// material for the terrain mesh, or null to keep the plain one
export function grassMaterial(groundTex) {
  const S = ON && surface("grass");
  if (!S) return null;
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
  const base = texture(groundTex, uv()).rgb;
  const green = smoothstep(1.2, 1.6, base.g.div(max(max(base.r, base.b), 0.01)));
  const p = positionWorld.xz;
  let d = sample(S, p.div(S.tile)).detail.sub(1).mul(nearFade(6, LOW ? 45 : 70));
  if (!LOW) {
    const far = float(1).sub(smoothstep(20, 160, positionWorld.distance(cameraPosition)));
    d = d.add(sample(S, rotate(p, 0.6435).div(S.tile * 5.3)).detail.sub(1).mul(far).mul(0.5));
  }
  m.colorNode = base.mul(mix(float(1), d.mul(CONTRAST).add(1), green));
  return m;
}
