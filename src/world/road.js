import * as THREE from 'three';
import { CELL_SIZE, ROWS, VEHICLE_SPEED_BASE, ROW_CONFIG } from '../utils/constants.js';
import { rowToZ } from './grid.js';
import { createVehicleMesh, VEHICLE_HIT_HW, VEHICLE_LEN, randomPaint } from './vehicle.js';
import { setLayer, registerDetector, LAYER_STATIC, LAYER_MOVING } from '../vision/motionMask.js';
import { asphaltTexture, concreteTexture } from '../utils/textures.js';
import { WORLD_HALF_W } from './environment.js';

const ROAD_ROWS     = ROWS.ROAD_END - ROWS.ROAD_START + 1;
const ROAD_DEPTH    = ROAD_ROWS * CELL_SIZE;
const ROAD_CENTER_Z = rowToZ(ROWS.ROAD_START) - (ROAD_DEPTH / 2 - CELL_SIZE / 2);
const ROAD_W        = WORLD_HALF_W * 2;

// Vehicles wrap far outside the playfield — the frog sees ~300°, so popping
// in and out at the field edge would be visible.
export const WRAP_X = 42;

function buildSurface(group) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(ROAD_W, ROAD_DEPTH),
    new THREE.MeshStandardMaterial({ map: asphaltTexture(ROAD_W / 4, ROAD_DEPTH / 4), roughness: 0.92 })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, 0.002, ROAD_CENTER_Z);
  mesh.receiveShadow = true;
  group.add(mesh);
}

function buildCurbs(group) {
  const mat = new THREE.MeshStandardMaterial({ map: concreteTexture(ROAD_W / 2, 1), roughness: 0.85 });
  const geo = new THREE.BoxGeometry(ROAD_W, 0.07, 0.22);
  const top = rowToZ(ROWS.ROAD_START) + CELL_SIZE / 2;
  const bot = rowToZ(ROWS.ROAD_END) - CELL_SIZE / 2;
  [top, bot].forEach((z) => {
    const curb = new THREE.Mesh(geo, mat);
    curb.position.set(0, 0.035, z);
    curb.receiveShadow = true;
    group.add(curb);
  });
}

function buildMarkings(group) {
  const mat  = new THREE.MeshStandardMaterial({ color: 0xe8e6dc, roughness: 0.6 });
  const step = 3, count = Math.ceil(ROAD_W / step);
  const geo  = new THREE.PlaneGeometry(1.5, 0.1);
  geo.rotateX(-Math.PI / 2);
  const dashes = new THREE.InstancedMesh(geo, mat, count * (ROAD_ROWS - 1));
  const m = new THREE.Matrix4();
  let i = 0;
  for (let row = ROWS.ROAD_START; row < ROWS.ROAD_END; row++) {
    const z = rowToZ(row) - CELL_SIZE / 2;
    for (let k = 0; k < count; k++) dashes.setMatrixAt(i++, m.makeTranslation(-ROAD_W / 2 + k * step, 0.006, z));
  }
  dashes.receiveShadow = true;
  group.add(dashes);
}

export function buildRoad(scene) {
  const group = new THREE.Group();
  group.name = 'road';
  buildSurface(group);
  buildCurbs(group);
  buildMarkings(group);
  setLayer(group, LAYER_STATIC);
  scene.add(group);
}

// ── Traffic ──────────────────────────────────────────────────────────────────

// Vehicle sequence per lane, repeated around the wrap loop.
const LANES = {
  1: { pattern: ['car', 'car', 'car'],          count: 7 },
  2: { pattern: ['truck', 'car'],               count: 6 },
  3: { pattern: ['car', 'car', 'car', 'car'],   count: 8 },
  4: { pattern: ['car', 'truck'],               count: 5 },
  5: { pattern: ['truck', 'car', 'car'],        count: 6 },
};

function laneSlots(count) {
  const span = WRAP_X * 2, gap = span / count;
  return Array.from({ length: count }, (_, i) => -WRAP_X + i * gap + Math.random() * gap * 0.35);
}

function spawnVehicle(scene, type, row, x, conf) {
  const mesh  = createVehicleMesh(type, randomPaint(type));
  const speed = conf.speed * VEHICLE_SPEED_BASE;
  const z     = rowToZ(row);
  mesh.position.set(x, 0, z);
  mesh.rotation.y = conf.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
  setLayer(mesh, LAYER_MOVING);
  registerDetector(mesh);
  scene.add(mesh);
  return { type, row, x, z, dir: conf.dir, speed, baseSpeed: speed, halfW: VEHICLE_HIT_HW[type], len: VEHICLE_LEN[type], mesh };
}

export function spawnTraffic(scene) {
  const vehicles = [];
  for (const [rowStr, lane] of Object.entries(LANES)) {
    const row = Number(rowStr);
    laneSlots(lane.count).forEach((x, i) => {
      vehicles.push(spawnVehicle(scene, lane.pattern[i % lane.pattern.length], row, x, ROW_CONFIG[row]));
    });
  }
  return vehicles;
}

export function updateTraffic(vehicles, delta) {
  for (const v of vehicles) {
    v.x += v.dir * v.speed * delta;
    if (v.x >  WRAP_X) v.x -= WRAP_X * 2;
    if (v.x < -WRAP_X) v.x += WRAP_X * 2;
    v.mesh.position.x = v.x;
    v.mesh.userData.spinWheels?.(v.speed * delta);
  }
}
