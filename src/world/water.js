// Bodies of water: a shoreline disc carved into the terrain, an animated
// shader water surface, foam rim, and (for frozen kingdoms) an ice sheet.
// Each body carries a fish table + rarity roll for the fishing mini-game.
import * as THREE from 'three';
import { noise2D } from '../utils/math.js';
import { FISH_RARITY, fishTableFor, rollFish } from '../data/fishes.js';

const n01 = (v) => v + 0.5;

// ---- shared water shader ----
const WATER_VERT = /* glsl */`
  #include <fog_pars_vertex>
  uniform float uTime;
  uniform float uWaveAmp;
  varying vec2 vUv;
  varying float vWave;
  void main() {
    vUv = uv;
    vec3 p = position;
    float w = sin(uTime * 1.4 + p.x * 0.35 + p.z * 0.22) * 0.5
            + sin(uTime * 2.1 - p.z * 0.4 + p.x * 0.15) * 0.3;
    w *= uWaveAmp;
    p.y += w;
    vWave = w;
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const WATER_FRAG = /* glsl */`
  #include <fog_pars_fragment>
  uniform float uTime;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uFoamColor;
  uniform float uFrozen;   // 0 = liquid, 1 = ice sheet
  varying vec2 vUv;
  varying float vWave;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
               mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }

  void main() {
    vec2 c = vUv * 2.0 - 1.0;
    float d = length(c);
    if (d > 1.0) discard;
    // radial: deep at center, shallow at edge
    vec3 col = mix(uShallow, uDeep, smoothstep(0.05, 0.95, d));
    // moving glints
    float sp = vnoise(vUv * 26.0 + vec2(uTime * 0.5, -uTime * 0.35));
    col += vec3(0.10, 0.12, 0.13) * smoothstep(0.72, 0.95, sp);
    // wave crest lightening
    col += uShallow * max(0.0, vWave) * 1.6;
    // foam ring near the shore
    float foam = smoothstep(0.86, 0.97, d) * (0.55 + 0.45 * sin(uTime * 2.0 + d * 40.0));
    col = mix(col, uFoamColor, foam * 0.7 * (1.0 - uFrozen));
    // frozen: pale sheet with hairline cracks
    float crack = abs(vnoise(vUv * 9.0 + 3.7) - 0.5);
    vec3 ice = mix(vec3(0.75, 0.85, 0.94), vec3(0.9, 0.96, 1.0), vnoise(vUv * 5.0));
    ice = mix(ice, vec3(0.55, 0.68, 0.8), smoothstep(0.06, 0.0, crack) * 0.7);
    col = mix(col, ice, uFrozen);
    float alpha = mix(0.88, 1.0, uFrozen);
    gl_FragColor = vec4(col, alpha);
    #include <fog_fragment>
  }
`;

const KIND_STYLE = {
  lake: { deep: 0x1a4a66, shallow: 0x3f88a8, foam: 0xcfe8ee, wave: 0.08 },
  pond: { deep: 0x24506a, shallow: 0x4a92ae, foam: 0xd4ecf0, wave: 0.06 },
  fen:  { deep: 0x2e4a38, shallow: 0x5a8a52, foam: 0xa8c88a, wave: 0.05 },
  oasis:{ deep: 0x1d5a70, shallow: 0x4aaab8, foam: 0xeaf4e8, wave: 0.06 },
  lava: { deep: 0x5a0e06, shallow: 0xd84a1a, foam: 0xffa040, wave: 0.14 },
  frost:{ deep: 0x2a5272, shallow: 0x6aa8c8, foam: 0xe8f4ff, wave: 0.05, frozen: true },
};

// Pick a water kind for a kingdom from its dominant biome pair.
export function waterKindFor(kingdom, wA) {
  const n = (b) => (b?.name || '').toLowerCase();
  const a = kingdom.biomes?.[0], b = kingdom.biomes?.[1];
  const names = [];
  for (const id of kingdom.biomes || []) names.push(id);
  const has = (t) => names.some((s) => s.includes(t));
  if (has('volcanic')) return 'lava';
  if (has('tundra') || has('snowfield')) return 'frost';
  if (has('marsh') || has('fen')) return 'fen';
  if (has('desert')) return 'oasis';
  if (has('coast')) return 'lake';
  if (has('rainforest')) return 'pond';
  if (has('crystalField')) return 'pond';
  return 'lake';
}

// Build one water body mesh (+ its metadata). `carve` mutates terrain via the
// terrain height function returned by buildKingdom so lakes sit in basins.
export function buildWaterBody(kind, opts) {
  const { x, z, r, y } = opts;
  const style = KIND_STYLE[kind] || KIND_STYLE.lake;
  const depth = r * 0.16;

  // shoreline radius wobble so it is not a perfect circle
  const wob = (ang) => 1 + (n01(noise2D(Math.cos(ang) * 1.7 + x * 0.05, Math.sin(ang) * 1.7 + z * 0.05, 91)) - 0.5) * 0.34;

  // ---- terrain carve: basin under the water disc ----
  const carveAt = (px, pz) => {
    const d = Math.hypot(px - x, pz - z);
    const ang = Math.atan2(pz - z, px - x);
    const edge = r * wob(ang);
    if (d >= edge) return pz ? 0 : 0; // no-op outside
    const t = 1 - d / edge;
    // smooth bowl: quadratic falloff, rim stays at natural height
    return -(depth * t * t * 4 / 4 + depth * 0.25 * Math.min(1, t * 4));
  };

  // ---- water surface ----
  // grid keeps the shoreline inside the wobble envelope so the basin walls
  // never poke through the surface near the edges
  const geo = new THREE.CircleGeometry(r * 0.88, 42);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uDeep: { value: new THREE.Color(style.deep) },
        uShallow: { value: new THREE.Color(style.shallow) },
        uFoamColor: { value: new THREE.Color(style.foam) },
        uWaveAmp: { value: style.wave },
        uFrozen: { value: style.frozen ? 1 : 0 },
      },
    ]),
    vertexShader: WATER_VERT,
    fragmentShader: WATER_FRAG,
    transparent: true,
    fog: true,
  });
  // plain stylized water: no fog blending (scene fog still tints surroundings)
  mat.fog = false;
  const surf = new THREE.Mesh(geo, mat);
  // sit the surface just under the rim so the shoreline reads as water meeting land
  surf.position.set(x, y - Math.min(depth * 0.12, 0.35), z);
  surf.frustumCulled = false;   // vertex-shader displacement confuses bounding volumes

  const group = new THREE.Group();
  group.add(surf);

  // ---- reeds / rocks around the shore ----
  return {
    kind,
    name: opts.name || ' waters',
    x, z,
    r, y,
    surfaceY: y - Math.min(depth * 0.12, 0.35),
    depth,
    surf,
    group,
    edgeRadius(ang) { return r * wob(ang ?? 0); },
    // terrain carve offset at a world point (0 outside the body)
    carveAt,
    update(dt, time) { mat.uniforms.uTime.value = time; },
  };
}

// Fisher's shack: a tiny dock hut with a lantern, placed at a water edge.
export function buildFisherHut(heightAt, rng) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 1 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 1.8), wood);
  deck.position.y = 0.35; deck.castShadow = true;
  const post = new THREE.CylinderGeometry(0.09, 0.11, 0.7, 6);
  const p1 = new THREE.Mesh(post, wood); p1.position.set(-1.0, 0.0, 0.7);
  const p2 = new THREE.Mesh(post, wood); p2.position.set(1.0, 0.0, 0.7);
  const p3 = new THREE.Mesh(post, wood); p3.position.set(-1.0, 0.0, -0.7);
  const p4 = new THREE.Mesh(post, wood); p4.position.set(1.0, 0.0, -0.7);
  const rodMat = new THREE.MeshStandardMaterial({ color: 0x3a2f22 });
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 3.2, 5), rodMat);
  rod.position.set(0.9, 1.9, -0.4); rod.rotation.z = -0.7;
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xcfd8e0, transparent: true, opacity: 0.7 });
  const line = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 2.6, 3), lineMat);
  line.position.set(1.9, 0.9, -0.4);
  const lanternMat = new THREE.MeshBasicMaterial({ color: 0xffc46a });
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), lanternMat);
  lantern.position.set(-1.0, 1.35, 0.6);
  const lampLight = new THREE.PointLight(0xffb060, 6, 14, 2);
  lampLight.position.set(-1.0, 1.5, 0.6);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.24, 8), rodMat);
  bucket.position.set(-0.4, 0.56, 0.2);
  g.add(deck, p1, p2, p3, p4, rod, line, lantern, lampLight, bucket);
  g.userData.lamp = lampLight;
  return g;
}

// Rolling for a bite at a given body: species + timing window.
export function rollBite(body, rng = Math, luck = 0) {
  const sp = rollFish(body.fishTable, rng, luck);
  const rw = FISH_RARITY[sp.rarity];
  return {
    species: sp,
    windowSec: 0.85 * rw.window * Math.max(0.6, Math.min(1.4, body.r / 18)),
    difficulty: rw.biteMul,
  };
}