import * as THREE from 'three';
import { CELL_SIZE, ROWS } from '../utils/constants.js';
import { rowToZ } from './grid.js';
import { setLayer, LAYER_STATIC } from '../vision/motionMask.js';
import { soilTexture } from '../utils/textures.js';

// Terrain + instanced grass blades. At 4 cm eye height grass is the dominant
// texture of the frog's world, so it is geometry, not a flat colour.

export const WORLD_HALF_W = 80;
const PLAY_HALF_W   = 13;
const BLADE_SEGS    = 4;
const windUniform   = { value: 0 };

const rowEdge = (row, side) => rowToZ(row) + side * CELL_SIZE / 2;
const ROAD_Z  = [rowEdge(ROWS.ROAD_END, -1), rowEdge(ROWS.ROAD_START, 1)];
const WATER_Z = [rowEdge(ROWS.GOAL, -1), rowEdge(ROWS.RIVER_START, 1)];

function isOnStrip(z) {
  const inside = ([a, b]) => z > a - 0.25 && z < b + 0.25;
  return inside(ROAD_Z) || inside(WATER_Z);
}

function bladeGeometry() {
  const pos = [], col = [];
  const base = new THREE.Color(0x2f4a17), tip = new THREE.Color(0x9cbf4a);
  for (let i = 0; i <= BLADE_SEGS; i++) {
    const t = i / BLADE_SEGS, w = 0.022 * (1 - t);
    pos.push(-w, t, t * t * 0.18, w, t, t * t * 0.18);
    const c = base.clone().lerp(tip, t);
    col.push(c.r, c.g, c.b, c.r, c.g, c.b);
  }
  const idx = [];
  for (let i = 0; i < BLADE_SEGS; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  // Normals tilted up: blades shade like the lawn they form, without black backsides.
  const n = [];
  for (let i = 0; i < pos.length / 3; i++) n.push(0, 0.8, 0.6);
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  return geo;
}

function bladeMaterial() {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: 0.85, envMapIntensity: 0.4,
    emissive: 0x050b02, // light shining through thin blades
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = windUniform;
    shader.vertexShader = 'uniform float uWind;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float ph = instanceMatrix[3].x * 0.9 + instanceMatrix[3].z * 0.6;
      float sway = sin(uWind * 1.6 + ph) * 0.6 + sin(uWind * 3.1 + ph * 1.7) * 0.25;
      transformed.x += sway * 0.12 * position.y * position.y;`
    );
  };
  return mat;
}

// Near the frog's grid cells, keep blades short so the road stays readable.
function bladeHeight(x, z) {
  const inPlay = Math.abs(x) < PLAY_HALF_W + 1 && z > rowToZ(ROWS.TOP_GRASS) - CELL_SIZE;
  if (!inPlay) return 0.18 + Math.random() * 0.4;
  const dx = Math.abs(((x + CELL_SIZE / 2) % CELL_SIZE + CELL_SIZE) % CELL_SIZE - CELL_SIZE / 2);
  const dz = Math.abs(((z % CELL_SIZE) + CELL_SIZE) % CELL_SIZE - CELL_SIZE / 2);
  if (Math.hypot(dx, dz) < 0.32) return 0;
  return 0.05 + Math.random() * 0.1;
}

function scatterBlades(regions) {
  const out = [];
  for (const r of regions) {
    const n = Math.floor((r.x1 - r.x0) * (r.z1 - r.z0) * r.density);
    for (let i = 0; i < n; i++) {
      const x = THREE.MathUtils.lerp(r.x0, r.x1, Math.random());
      const z = THREE.MathUtils.lerp(r.z0, r.z1, Math.random());
      if (isOnStrip(z)) continue;
      const h = bladeHeight(x, z);
      if (h > 0) out.push({ x, z, h });
    }
  }
  return out;
}

function buildGrassBlades(group) {
  const playTop = rowEdge(ROWS.TOP_GRASS, -1);
  const blades = scatterBlades([
    { x0: -PLAY_HALF_W - 1, x1: PLAY_HALF_W + 1, z0: playTop, z1: 1, density: 70 },
    { x0: -40, x1: 40, z0: 1, z1: 14, density: 10 },
    { x0: -40, x1: 40, z0: playTop - 14, z1: playTop, density: 10 },
    { x0: -40, x1: -PLAY_HALF_W - 1, z0: playTop, z1: 1, density: 14 },
    { x0: PLAY_HALF_W + 1, x1: 40, z0: playTop, z1: 1, density: 14 },
  ]);
  const mesh = new THREE.InstancedMesh(bladeGeometry(), bladeMaterial(), blades.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  const e = new THREE.Euler();
  blades.forEach((b, i) => {
    q.setFromEuler(e.set(rnd(-0.25, 0.25), Math.random() * Math.PI * 2, rnd(-0.25, 0.25)));
    m.compose(new THREE.Vector3(b.x, 0, b.z), q, new THREE.Vector3(rnd(0.7, 1.6), b.h, 1));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, bladeColour(c));
  });
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  group.add(mesh);
  return blades;
}

const rnd = (a, b) => a + Math.random() * (b - a);

// Mostly fresh green, some yellowish, a few dry straw blades.
function bladeColour(c) {
  const r = Math.random();
  if (r < 0.08) return c.setHSL(rnd(0.1, 0.14), 0.4, rnd(0.32, 0.45));
  if (r < 0.3)  return c.setHSL(rnd(0.17, 0.21), 0.5, rnd(0.28, 0.4));
  return c.setHSL(rnd(0.22, 0.29), rnd(0.45, 0.65), rnd(0.22, 0.38));
}

// Daisies and dandelions: a stem plus a flat flower head, both instanced.
function buildFlowers(group, blades) {
  const spots = blades.filter(() => Math.random() < 0.025);
  const stemGeo = new THREE.CylinderGeometry(0.004, 0.006, 1, 4);
  stemGeo.translate(0, 0.5, 0);
  const headGeo = new THREE.SphereGeometry(0.032, 10, 6);
  headGeo.scale(1, 0.45, 1); // flat dome: reads as a flower from frog height too
  const stems = new THREE.InstancedMesh(stemGeo, new THREE.MeshStandardMaterial({ color: 0x4f7a26 }), spots.length);
  const heads = new THREE.InstancedMesh(headGeo, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6 }), spots.length);
  const m = new THREE.Matrix4(), c = new THREE.Color();
  spots.forEach((s, i) => {
    const h = s.h * rnd(1.0, 1.6) + 0.04;
    stems.setMatrixAt(i, m.makeScale(1, h, 1).setPosition(s.x, 0, s.z));
    heads.setMatrixAt(i, m.makeTranslation(s.x, h, s.z));
    heads.setColorAt(i, Math.random() < 0.55 ? c.set(0xf6f3ea) : c.set(0xf2c21b));
  });
  heads.receiveShadow = stems.receiveShadow = true;
  group.add(stems, heads);
}

function terrainStrip(group, mat, zNear, zFar) {
  const w = WORLD_HALF_W * 2.5, d = zNear - zFar;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, -0.005, (zNear + zFar) / 2);
  mesh.receiveShadow = true;
  group.add(mesh);
}

// Two strips with a gap where the river runs, so the water surface is not covered.
function buildTerrain(group) {
  const mat = new THREE.MeshStandardMaterial({ map: soilTexture(60, 30), roughness: 0.95 });
  terrainStrip(group, mat, 90, WATER_Z[1] - 0.2);
  terrainStrip(group, mat, WATER_Z[0] + 0.2, -140);
  const bed = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD_HALF_W * 2.5, WATER_Z[1] - WATER_Z[0] + 1),
    new THREE.MeshStandardMaterial({ color: 0x1a1c12, roughness: 1 })
  );
  bed.rotation.x = -Math.PI / 2;
  bed.position.set(0, -0.6, (WATER_Z[0] + WATER_Z[1]) / 2);
  group.add(bed);
}

export function buildGrass(scene) {
  const group = new THREE.Group();
  group.name = 'terrain';
  buildTerrain(group);
  buildFlowers(group, buildGrassBlades(group));
  setLayer(group, LAYER_STATIC);
  scene.add(group);
}

export function updateEnvironment(time) {
  windUniform.value = time;
}
