import * as THREE from 'three';
import { CELL_SIZE } from '../utils/constants.js';
import { rowToZ } from './grid.js';
import { barkTexture, treeRingTexture, shellTexture, scaleTexture } from '../utils/textures.js';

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
const mossyBark = new THREE.MeshStandardMaterial({ map: barkTexture(4, 1), roughness: 0.95, vertexColors: true });
const endMat    = new THREE.MeshStandardMaterial({ map: treeRingTexture(), roughness: 0.85 });
const shellMat  = new THREE.MeshStandardMaterial({ map: shellTexture(), roughness: 0.6 });
const plastron  = new THREE.MeshStandardMaterial({ color: 0xb8a35a, roughness: 0.6 });
const skinMat   = new THREE.MeshStandardMaterial({ color: 0x55603a, roughness: 0.65 });
const crocMat   = new THREE.MeshStandardMaterial({ map: scaleTexture(), color: 0xb6c08a, roughness: 0.55 });
const toothMat  = new THREE.MeshStandardMaterial({ color: 0xeee8d0, roughness: 0.4 });
const eyeMat    = new THREE.MeshStandardMaterial({ color: 0xc9b23a, roughness: 0.1, emissive: 0x2a2000 });
const pupilMat  = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.2 });
const darkMat   = new THREE.MeshStandardMaterial({ color: 0x14170c, roughness: 0.8 });

function shadowed(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// ── Log ──────────────────────────────────────────────────────────────────────

function mossColours(geo) {
  const p = geo.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) {
    const top = p.getZ(i) / LOG_R; // before rotation, +Z of the cylinder ends up on top
    const moss = Math.max(0, top - 0.35) * (0.6 + 0.4 * Math.sin(p.getY(i) * 3.1 + p.getX(i) * 7));
    col.push(1 - moss * 0.55, 1 - moss * 0.1, 1 - moss * 0.65);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
}

function logMesh(def) {
  const group = new THREE.Group();
  const geo = new THREE.CylinderGeometry(LOG_R, LOG_R * 1.08, def.len, 18, 8);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const wob = 1 + Math.sin(p.getY(i) * 2.3) * 0.04 + (Math.random() - 0.5) * 0.03;
    p.setX(i, p.getX(i) * wob);
    p.setZ(i, p.getZ(i) * wob);
  }
  mossColours(geo);
  geo.computeVertexNormals();
  geo.rotateX(-Math.PI / 2); // cylinder +Z (mossy side) → up
  geo.rotateY(Math.PI / 2);  // length along X
  group.add(shadowed(new THREE.Mesh(geo, [mossyBark, endMat, endMat])));
  for (const [x, a] of [[def.len * 0.2, -0.9], [-def.len * 0.25, 0.8]]) {
    const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.07, 0.45, 6), barkMat);
    stub.position.set(x, LOG_R * 0.85, 0.1);
    stub.rotation.set(0.5, 0, a);
    group.add(shadowed(stub));
  }
  return group;
}

// ── Turtle ───────────────────────────────────────────────────────────────────

// Dome with the scute texture projected from above.
function shellGeometry() {
  const geo = new THREE.SphereGeometry(0.46, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.92 + 0.5, p.getZ(i) / 0.92 + 0.5);
  geo.scale(1.15, 0.42, 1);
  return geo;
}

function turtleLimb(x, z, len) {
  const limb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 6), skinMat);
  limb.scale.set(len, 0.28, 0.75);
  limb.position.set(x, 0, z);
  limb.rotation.y = Math.atan2(-z, x) * 0.5;
  return limb;
}

function oneTurtle(x) {
  const g = new THREE.Group();
  g.add(shadowed(new THREE.Mesh(shellGeometry(), shellMat)));
  const belly = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.46, 0.05, 24), plastron);
  belly.scale.set(1.1, 1, 0.95);
  g.add(belly);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), skinMat);
  head.scale.set(1.6, 0.85, 0.9);
  head.position.set(0.62, 0.05, 0);
  g.add(shadowed(head));
  for (const z of [0.06, -0.06]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), pupilMat);
    eye.position.set(0.7, 0.09, z);
    g.add(eye);
  }
  [[0.32, 0.44, 1.7], [0.32, -0.44, 1.7], [-0.36, 0.4, 1.3], [-0.36, -0.4, 1.3]]
    .forEach(([fx, fz, len]) => g.add(turtleLimb(fx, fz, len)));
  g.position.set(x, 0.02, 0);
  g.rotation.y = (Math.random() - 0.5) * 0.3;
  return g;
}

function turtleMesh(def) {
  const group = new THREE.Group();
  const n = 3, step = def.len / n;
  for (let i = 0; i < n; i++) group.add(oneTurtle(-def.len / 2 + step * (i + 0.5)));
  return group;
}

// ── Crocodile ────────────────────────────────────────────────────────────────

// Half-width / half-height along the spine (t = 0 tail tip … 1 snout tip).
const CROC_W = [[0, 0.02], [0.15, 0.11], [0.35, 0.28], [0.5, 0.38], [0.62, 0.31], [0.7, 0.22], [0.78, 0.24], [0.9, 0.13], [1, 0.06]];
const CROC_H = [[0, 0.02], [0.3, 0.1], [0.5, 0.15], [0.68, 0.11], [0.8, 0.1], [1, 0.04]];

function profile(keys, t) {
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    const [t0, v0] = keys[i - 1];
    if (t <= t1) return THREE.MathUtils.lerp(v0, v1, THREE.MathUtils.smoothstep(t, t0, t1));
  }
  return keys[keys.length - 1][1];
}

// Dorsal armour: bony scutes along the back and a double crest on the tail.
function scuteBump(t, theta) {
  const up = Math.max(0, Math.sin(theta));
  const rows = Math.abs(Math.sin(t * Math.PI * 34));
  const crest = t < 0.4 ? Math.pow(Math.max(0, Math.cos((theta - Math.PI / 2) * 3)), 8) * 0.05 : 0;
  return (t < 0.72 ? Math.pow(up, 5) * rows * 0.035 : 0) + crest * rows;
}

function crocBodyGeometry(L) {
  const SEG = 72, RAD = 18, pos = [], uv = [], idx = [];
  for (let i = 0; i <= SEG; i++) {
    const t = i / SEG, w = profile(CROC_W, t), h = profile(CROC_H, t);
    for (let j = 0; j <= RAD; j++) {
      const th = (j / RAD) * Math.PI * 2, bump = scuteBump(t, th);
      const flat = Math.sin(th) < 0 ? 0.6 : 1; // flatter belly
      pos.push(-L / 2 + t * L, Math.sin(th) * (h * flat + bump), Math.cos(th) * (w + bump * 0.3));
      uv.push(t, j / RAD);
    }
  }
  for (let i = 0; i < SEG; i++) {
    for (let j = 0; j < RAD; j++) {
      const a = i * (RAD + 1) + j, b = a + RAD + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function crocEyes(group, L) {
  const x = -L / 2 + 0.76 * L;
  for (const z of [0.1, -0.1]) {
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), crocMat);
    lid.scale.set(1.2, 0.8, 1);
    lid.position.set(x, 0.11, z);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), eyeMat);
    eye.position.set(x + 0.02, 0.135, z * 1.05);
    const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.06, 0.012), pupilMat);
    pupil.position.set(x + 0.068, 0.135, z * 1.05);
    group.add(shadowed(lid), eye, pupil);
  }
}

function crocMouth(group, L) {
  const x0 = -L / 2 + 0.8 * L, x1 = L / 2 - 0.04;
  for (const side of [1, -1]) {
    for (let x = x0; x < x1; x += 0.07) {
      const t = (x + L / 2) / L, w = profile(CROC_W, t);
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.045, 5), toothMat);
      tooth.position.set(x, -0.005, side * (w - 0.005));
      tooth.rotation.x = Math.PI;
      group.add(tooth);
    }
  }
  for (const z of [0.025, -0.025]) {
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 4), darkMat);
    nostril.position.set(L / 2 - 0.06, 0.04, z);
    group.add(nostril);
  }
}

function crocLegs(group, L) {
  for (const [t, side] of [[0.62, 1], [0.62, -1], [0.36, 1], [0.36, -1]]) {
    const x = -L / 2 + t * L, w = profile(CROC_W, t);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.22, 3, 8), crocMat);
    leg.position.set(x, -0.17, side * (w + 0.06));
    leg.rotation.set(side * 1.1, 0, t > 0.5 ? 0.4 : -0.4);
    group.add(shadowed(leg));
  }
}

function crocMesh(def) {
  const group = new THREE.Group();
  group.add(shadowed(new THREE.Mesh(crocBodyGeometry(def.len), crocMat)));
  crocEyes(group, def.len);
  crocMouth(group, def.len);
  crocLegs(group, def.len);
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
