import * as THREE from 'three';
import { CELL_SIZE } from '../utils/constants.js';
import { rowToZ } from './grid.js';
import { barkTexture } from '../utils/textures.js';

// Platforms are built along local X (their direction of travel).

const DEF = {
  log:    { len: 2.5 * CELL_SIZE, lethal: false },
  turtle: { len: 1.5 * CELL_SIZE, lethal: false },
  croc:   { len: 2.0 * CELL_SIZE, lethal: true  },
};

export const PLATFORM_HALF_LEN = Object.fromEntries(
  Object.entries(DEF).map(([k, v]) => [k, v.len / 2])
);

const SINK_PHASES    = ['surface', 'sinking', 'underwater', 'rising'];
const SINK_DURATIONS = [3.0, 1.5, 2.0, 1.5];
const SINK_DEPTH     = -0.45;
const LOG_R          = 0.32;

const barkMat   = new THREE.MeshStandardMaterial({ map: barkTexture(4, 1), roughness: 0.95 });
const woodMat   = new THREE.MeshStandardMaterial({ color: 0x6e5236, roughness: 0.9 });
const shellMat  = new THREE.MeshStandardMaterial({ color: 0x4a4a2a, roughness: 0.45 });
const scuteMat  = new THREE.MeshStandardMaterial({ color: 0x6b5f2e, roughness: 0.5, flatShading: true });
const skinMat   = new THREE.MeshStandardMaterial({ color: 0x5d6b3a, roughness: 0.7 });
const crocMat   = new THREE.MeshStandardMaterial({ color: 0x3e4a26, roughness: 0.6, flatShading: true });
const bellyMat  = new THREE.MeshStandardMaterial({ color: 0x8c8a5a, roughness: 0.7 });
const eyeMat    = new THREE.MeshStandardMaterial({ color: 0xc9b23a, roughness: 0.2, emissive: 0x2a2000 });

function shadowed(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function logMesh(def) {
  const group = new THREE.Group();
  const geo = new THREE.CylinderGeometry(LOG_R, LOG_R * 1.08, def.len, 14, 6);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const wob = 1 + Math.sin(p.getY(i) * 2.3) * 0.04 + (Math.random() - 0.5) * 0.03;
    p.setX(i, p.getX(i) * wob);
    p.setZ(i, p.getZ(i) * wob);
  }
  geo.computeVertexNormals();
  geo.rotateZ(Math.PI / 2);
  group.add(shadowed(new THREE.Mesh(geo, [barkMat, woodMat, woodMat])));
  const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 0.6, 6), barkMat);
  branch.position.set(def.len * 0.2, LOG_R * 0.9, 0.12);
  branch.rotation.set(0.6, 0, -0.9);
  group.add(shadowed(branch));
  return group;
}

function oneTurtle(x) {
  const g = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), shellMat);
  shell.scale.set(1, 0.42, 1.15);
  g.add(shadowed(shell));
  const scutes = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 1), scuteMat);
  scutes.scale.set(1, 0.42, 1.2);
  scutes.position.y = 0.06;
  g.add(scutes);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), skinMat);
  head.scale.set(1.5, 0.9, 0.9);
  head.position.set(0.55, 0.06, 0);
  g.add(shadowed(head));
  for (const [fx, fz] of [[0.3, 0.42], [0.3, -0.42], [-0.32, 0.38], [-0.32, -0.38]]) {
    const flip = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), skinMat);
    flip.scale.set(1.5, 0.3, 0.8);
    flip.position.set(fx, 0, fz);
    g.add(flip);
  }
  g.position.set(x, 0.02, 0);
  return g;
}

function turtleMesh(def) {
  const group = new THREE.Group();
  const n = 3, step = def.len / n;
  for (let i = 0; i < n; i++) group.add(oneTurtle(-def.len / 2 + step * (i + 0.5)));
  return group;
}

function crocMesh(def) {
  const group = new THREE.Group();
  const L = def.len;
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, L * 0.45, 4, 12), crocMat);
  body.rotation.z = Math.PI / 2;
  body.scale.set(0.75, 1, 1.25);
  body.position.set(-L * 0.05, 0.02, 0);
  group.add(shadowed(body));
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.24, L * 0.4, 8), crocMat);
  tail.rotation.z = Math.PI / 2;
  tail.position.set(-L * 0.46, 0.0, 0);
  tail.scale.set(1, 1, 0.5);
  group.add(shadowed(tail));
  const snout = new THREE.Mesh(new THREE.BoxGeometry(L * 0.24, 0.14, 0.34), crocMat);
  snout.position.set(L * 0.36, 0.02, 0);
  group.add(shadowed(snout));
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(L * 0.22, 0.06, 0.3), bellyMat);
  jaw.position.set(L * 0.36, -0.07, 0);
  group.add(jaw);
  for (const z of [0.13, -0.13]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), eyeMat);
    eye.position.set(L * 0.24, 0.16, z);
    group.add(eye);
  }
  return group;
}

export function createPlatformMesh(type) {
  const def = DEF[type];
  if (type === 'turtle') return turtleMesh(def);
  if (type === 'croc')   return crocMesh(def);
  return logMesh(def);
}

// ── Entity builder ────────────────────────────────────────────────────────────

export function buildPlatform(type, row, startX, dir, speed, scene) {
  const mesh = createPlatformMesh(type);
  mesh.position.set(startX, 0, rowToZ(row));
  if (type !== 'log') mesh.rotation.y = dir === 1 ? 0 : Math.PI;
  scene.add(mesh);

  const phaseIdx = type === 'turtle' ? Math.abs(Math.round(startX)) % 4 : 0;
  return {
    type,
    row,
    x:        startX,
    dir,
    speed,
    halfLen:  PLATFORM_HALF_LEN[type],
    lethal:   DEF[type].lethal,
    mesh,
    sinkPhaseIdx: phaseIdx,
    sinkPhase:    SINK_PHASES[phaseIdx],
    sinkTimer:    SINK_DURATIONS[phaseIdx],
  };
}

// ── Per-frame update ──────────────────────────────────────────────────────────

export function updatePlatform(platform, delta, time = 0) {
  if (platform.type === 'log') {
    platform.mesh.rotation.x = Math.sin(time * 1.3 + platform.x * 0.3) * 0.04;
    return;
  }
  if (platform.type !== 'turtle') return;
  platform.sinkTimer -= delta;
  if (platform.sinkTimer <= 0) {
    platform.sinkPhaseIdx = (platform.sinkPhaseIdx + 1) % 4;
    platform.sinkPhase    = SINK_PHASES[platform.sinkPhaseIdx];
    platform.sinkTimer    = SINK_DURATIONS[platform.sinkPhaseIdx];
  }
  const targetY = (platform.sinkPhase === 'sinking' || platform.sinkPhase === 'underwater')
    ? SINK_DEPTH : 0;
  platform.mesh.position.y += (targetY - platform.mesh.position.y) * Math.min(delta * 1.5, 1);
}
