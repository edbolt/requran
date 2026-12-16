# Texture plan: CC0 textures for a more photoreal, GTA-like look

Proposed 2026-12-16. Status: **Phase 1 built 2026-12-17, awaiting review** (not committed). Phase 0 was done and committed 2026-12-16. Decisions are at the end of this file.

Starting point: the DTC concrete and grass experiment from 14 Dec (`src/world/concrete.js`, `grass.js`, `detailtex.js`). It is not committed yet.

**Why lighting comes early:** textures alone won't make it look like GTA. PBR textures (roughness and bump detail) look flat without reflections, ambient occlusion and colour grading. So lighting is Phase 1, and post-processing has its own phase.

**Rules for every phase**
- Texture sources are CC0 only: ambientCG, Poly Haven, ShareTextures. Every texture goes in `public/textures/CREDITS.md`.
- Each phase may cost at most about 5% FPS on the high tier and about 3% on the low tier, measured at fixed camera spots. Anything over that gets trimmed.
- Each new effect has a URL switch so it can be turned off for comparison.
- I give a token estimate before starting each phase.

---

## Phase 0 — Pipeline and budget · size: small · ✅ done 2026-12-16
- [x] `npm run data:tex` (`tools/build-textures.mjs`, list in `tools/textures/sources.mjs`): downloads ambientCG / Poly Haven by ID, packs and resizes to 1024 px (high) and 512 px (low), and encodes KTX2. No WebP fallback was needed: KTX2 works on both WebGPU and WebGL2.
- [x] One shared shader helper, `src/world/surfaces.js`:
  - all surfaces of a group in one texture array (color: albedo × AO + roughness; normal: XY)
  - world-based mapping (`sample()`, `perturb()` for normal maps)
  - distance fade (`nearFade()`) and repeat-breaking (`rotate()` for a second sample)
  - `?tex=0` turns it off
- [x] The DTC concrete and the grass were moved onto it and calibrated to look as before. The old WebP files and `detailtex.js` were removed.
- [x] `npm run bench` (`tools/bench.mjs` + `?bench` mode): six fixed spots, both tiers, textures on and off.
- [x] `public/textures/CREDITS.md` (generated)

**Baseline (desktop, 1920×1080, WebGPU, average of six spots):**

| | textures off | textures on (DTC + grass) | cost |
|---|---|---|---|
| High | 75.3 FPS | 69.9 FPS | −7.2% |
| Low | 92.7 FPS | 87.8 FPS | −5.2% |

The 14 Dec experiment is already over the per-phase budget (5% / 3%). Most of the cost is the grass, which shades the whole ground; the open-grass spot costs −11.5% on high. Fix it in Phase 2 when the ground is rebuilt, for example by skipping the sample past the fade distance.
Download: 1.5 MB on high and 0.4 MB on low for the two surfaces, plus a one-time 0.6 MB for the Basis transcoder.

## Phase 1 — Lighting base · size: small · ✅ built 2026-12-17, awaiting review
- [x] Sky reflections, `src/world/skyenv.js` (`?env=0` off): the sky gradient is computed along the reflected ray from the sky's own uniforms, so it follows the day/night cycle with no cube map to re-render and no hitch. Specular only, because diffuse sky light already comes from the hemisphere light. Water keeps its own Fresnel sky.
- [x] Ambient occlusion, baked for both tiers (`?ao=0` off):
  - a soft dark halo round every building, painted into the ground
  - darker wall feet on buildings and landmarks (DTC concrete included)
  - **Screen-space GTAO was tried and dropped:** it cost −45% FPS on high at 1080p (35.5 vs 64.9 FPS), against a 5% budget.
- [x] Tone mapping and exposure: brightness is unchanged with the new lighting, so ACES stays. The GTA IV colour grade belongs to Phase 6.

**Cost** (desktop, 1920×1080, WebGPU, average of six spots, lighting on vs `?env=0&ao=0`):

| | off | on | cost |
|---|---|---|---|
| High | 68.3 FPS | 67.0 FPS | −2.0% |
| Low | 84.7 FPS | 83.0 FPS | −2.0% |

Both are within budget (5% high, 3% low). The visible gain is modest: sky sheen on glass and cars, and darker grass and wall bases where buildings meet the ground. The reflections show properly once windows get smooth glass in Phase 3, and wet roads come in Phase 6.

## Phase 2 — Ground and roads · size: medium
- [ ] Asphalt with real colour, bump and roughness.
- [ ] Darker tyre lanes, patches and cracks.
- [ ] Worn paint on the road markings.
- [ ] Concrete kerbs and monsoon drains.
- [ ] Use the painted ground map to decide where each texture goes: grass, red laterite soil, worn footpaths, car-park concrete with oil stains.
- [ ] Upgrade the existing grass and pavers to the full texture set.

## Phase 3 — Buildings · size: large
- [ ] Wall materials (plaster, concrete, brick, tile) tinted with each faculty's colours, so the identity stays.
- [ ] Tropical weathering: black mould streaks under ledges and sun-shades, dirt along the wall base.
- [ ] Roofs: clay tile, metal deck, moss-stained concrete.
- [ ] Windows that reflect the sky, with fake interiors (rooms behind the glass) on high only.
- [ ] Landmarks: DTC (done in the experiment), Perpustakaan Utama, Masjid Ar-Rahman.

## Phase 4 — Vehicles and street props · size: small
- [ ] Car paint with a clear-coat shine and some dirt, real tyre and rim materials.
- [ ] UM bus livery with grime.
- [ ] Lamp posts, bus shelters, guardhouses and signboards with metal, paint and rust.

## Phase 5 — Vegetation · size: large (heaviest)
- [ ] Bark textures.
- [ ] Alpha leaf cards (flat, cut-out leaf images) for the rain trees.
- [ ] The low tier probably keeps the current trees.

## Phase 6 — Post-processing and weather · size: medium
- [ ] Bloom, a warm GTA-like colour grade (a colour lookup table), light haze.
- [ ] An afternoon-storm mode with wet roads and puddle reflections.
- [ ] Better night lighting on textured surfaces.

## Phase 7 — Mobile polish · size: medium
- [ ] Trim texture sizes by tier.
- [ ] Stream textures so loading doesn't freeze the game.
- [ ] Test on a real phone.
- [ ] Commit, and build into `kampus/`.

---

## Decisions (2026-12-16)
1. **Realism:** GTA IV level first (textured, still low-poly geometry). GTA V can come later.
2. **Download budget:** OK, about 6–8 MB of textures on high and 2–3 MB on low.
3. **Low tier (phones):** whatever performs well. Rule: every feature is built for high, and goes on low only if the benchmark cost on low stays within 3%. Expected result:
   - low gets ground and building textures at 512 px, a single sample each, no normal maps (relief)
   - low skips the fake interiors, the leaf cards (Phase 5), the wet-road reflections and the heavier post effects
4. **The DTC/grass experiment:** committed as the starting point, together with Phase 0.

## Log
| Date | Phase | Note |
|---|---|---|
| 2026-12-16 | — | Plan proposed |
| 2026-12-16 | 0 | Pipeline, surfaces.js, benchmark built; baseline above. Committed with the DTC/grass experiment (not built into kampus/) |
| 2026-12-17 | 1 | Sky reflections + baked AO (−2.0% high, −2.0% low); GTAO dropped (−45%). Not committed |
