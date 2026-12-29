import * as THREE from 'three';
import { CELL_SIZE, ROWS, PLATFORM_SPEED_BASE, ROW_CONFIG } from '../utils/constants.js';
import { rowToZ } from './grid.js';
import { buildPlatform, updatePlatform } from './platform.js';
import { setLayer, registerDetector, LAYER_STATIC, LAYER_MOVING } from '../vision/motionMask.js';
import { WORLD_HALF_W } from './environment.js';
import { WRAP_X } from './road.js';

export const WATER_Y = -0.08;

// Water spans the river rows and the goal row (lily pads float on it).
const WATER_ROWS  = ROWS.GOAL - ROWS.RIVER_START + 1;
const WATER_DEPTH = WATER_ROWS * CELL_SIZE;
const WATER_CZ    = rowToZ(ROWS.RIVER_START) - (WATER_DEPTH / 2 - CELL_SIZE / 2);
const WATER_W     = WORLD_HALF_W * 2;

let waterPositions = null;
let waterMesh      = null;

function buildSurface(group) {
  const geo = new THREE.PlaneGeometry(WATER_W, WATER_DEPTH, 160, 28);
  geo.rotateX(-Math.PI / 2);
  waterPositions = geo.attributes.position;
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0x1f3530, roughness: 0.1, metalness: 0, envMapIntensity: 0.85,
    clearcoat: 1, clearcoatRoughness: 0.05,
  });
  mat.onBeforeCompile = keepReflectionsAboveHorizon;
  waterMesh = new THREE.Mesh(geo, mat);
  waterMesh.position.set(0, WATER_Y, WATER_CZ);
  waterMesh.receiveShadow = true;
  group.add(waterMesh);
}

// Grazing-angle reflections sample the sky's dark below-horizon half (there is
// no real ground in the environment map) — clamp them to just above the horizon.
function keepReflectionsAboveHorizon(shader) {
  const line = 'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );';
  const chunk = THREE.ShaderChunk.envmap_physical_pars_fragment
    .replace(line, `${line}\n\t\t\treflectVec = normalize( vec3( reflectVec.x, max( reflectVec.y, 0.12 ), reflectVec.z ) );`);
  shader.fragmentShader = shader.fragmentShader.replace('#include <envmap_physical_pars_fragment>', chunk);
}

// Wet, muddy shore sloping from the meadow into the water.
function buildBanks(group) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x3a3120, roughness: 0.55 });
  const near = rowToZ(ROWS.RIVER_START) + CELL_SIZE / 2;
  const far  = rowToZ(ROWS.GOAL) - CELL_SIZE / 2;
  [[near, -1], [far, 1]].forEach(([z, dir]) => {
    const bank = new THREE.Mesh(new THREE.PlaneGeometry(WATER_W, 0.7), mat);
    bank.rotation.x = -Math.PI / 2 + dir * 0.35;
    bank.position.set(0, -0.12, z + dir * 0.32);
    bank.receiveShadow = true;
    group.add(bank);
  });
}

export function buildRiver(scene) {
  const group = new THREE.Group();
  group.name = 'river';
  buildSurface(group);
  buildBanks(group);
  setLayer(group, LAYER_STATIC);
  scene.add(group);
}

// ── Platforms ─────────────────────────────────────────────────────────────────

const RIVER_LANES = {
  7:  { pattern: ['log'],                    count: 7 },
  8:  { pattern: ['turtle', 'turtle', 'log'], count: 8 },
  9:  { pattern: ['log', 'croc', 'log'],      count: 6 },
  10: { pattern: ['log'],                    count: 6 },
  11: { pattern: ['turtle', 'log'],          count: 8 },
  12: { pattern: ['log', 'log', 'turtle'],   count: 7 },
};

export function spawnPlatforms(scene) {
  const platforms = [];
  for (const [rowStr, lane] of Object.entries(RIVER_LANES)) {
    const row = Number(rowStr), conf = ROW_CONFIG[row];
    const speed = conf.speed * PLATFORM_SPEED_BASE;
    const gap = (WRAP_X * 2) / lane.count;
    for (let i = 0; i < lane.count; i++) {
      const type = lane.pattern[i % lane.pattern.length];
      const p = buildPlatform(type, row, -WRAP_X + i * gap, conf.dir, speed, scene);
      p.baseSpeed = speed;
      setLayer(p.mesh, LAYER_MOVING);
      registerDetector(p.mesh);
      platforms.push(p);
    }
  }
  return platforms;
}

export function updatePlatforms(platforms, delta, time) {
  for (const p of platforms) {
    p.x += p.dir * p.speed * delta;
    if (p.x >  WRAP_X) p.x -= WRAP_X * 2;
    if (p.x < -WRAP_X) p.x += WRAP_X * 2;
    p.mesh.position.x = p.x;
    if (p.type !== 'turtle') p.mesh.position.y = WATER_Y + (p.type === 'croc' ? 0.1 : 0.05);
    updatePlatform(p, delta, time);
  }
}

// ── Water animation ───────────────────────────────────────────────────────────

export function updateRiver(time) {
  if (!waterPositions) return;
  const count = waterPositions.count;
  for (let i = 0; i < count; i++) {
    const x = waterPositions.getX(i);
    const z = waterPositions.getZ(i);
    const y = Math.sin(x * 1.1 + time * 1.7) * 0.012
            + Math.cos(z * 1.6 - x * 0.4 + time * 1.2) * 0.01
            + Math.sin(x * 0.25 - z * 0.3 + time * 0.6) * 0.015;
    waterPositions.setY(i, y);
  }
  waterPositions.needsUpdate = true;
  waterMesh.geometry.computeVertexNormals();
}
