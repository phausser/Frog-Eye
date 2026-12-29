import * as THREE from 'three';
import { CELL_SIZE, ROWS, GOAL_COLS } from '../utils/constants.js';
import { rowToZ, colToX } from './grid.js';
import { setLayer, LAYER_STATIC } from '../vision/motionMask.js';

const GOAL_Z = rowToZ(ROWS.GOAL);

const sittingFrogs = [];                      // shown on filled slots
const filledSlots  = new Array(5).fill(false); // game state

const padMat    = new THREE.MeshStandardMaterial({ color: 0x2f5a1c, roughness: 0.7, side: THREE.DoubleSide });
const flowerMat = new THREE.MeshStandardMaterial({ color: 0xf4eef2, roughness: 0.6, emissive: 0x221a20 });
const frogMat   = new THREE.MeshStandardMaterial({ color: 0x5d8a2c, roughness: 0.4 });
const frogEye   = new THREE.MeshStandardMaterial({ color: 0xb8902a, roughness: 0.15 });

function lilyPad(x, z, r) {
  const geo = new THREE.CircleGeometry(r, 28, 0.25, Math.PI * 2 - 0.3);
  geo.rotateX(-Math.PI / 2);
  const pad = new THREE.Mesh(geo, padMat);
  pad.position.set(x, -0.05, z);
  pad.rotation.y = Math.random() * Math.PI * 2;
  pad.receiveShadow = true;
  return pad;
}

function waterLily(x, z) {
  const g = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const petal = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), flowerMat);
    petal.scale.set(0.5, 0.35, 1.4);
    const a = (i / 8) * Math.PI * 2;
    petal.position.set(Math.cos(a) * 0.1, 0.05, Math.sin(a) * 0.1);
    petal.rotation.set(0.5, -a + Math.PI / 2, 0);
    g.add(petal);
  }
  g.position.set(x, -0.04, z);
  return g;
}

function sittingFrog(x) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), frogMat);
  body.scale.set(1, 0.65, 1.3);
  body.position.y = 0.12;
  g.add(body);
  for (const side of [1, -1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), frogEye);
    eye.position.set(side * 0.11, 0.25, 0.14);
    g.add(eye);
  }
  g.position.set(x, -0.04, GOAL_Z);
  g.rotation.y = Math.PI; // facing back towards the player
  g.traverse((o) => { o.castShadow = true; });
  g.visible = false;
  return g;
}

function decorativePads(group) {
  for (let i = 0; i < 60; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (15 + Math.random() * 30);
    const z = GOAL_Z + (Math.random() - 0.5) * 1.6 + (i % 5 === 0 ? 3 * Math.random() : 0);
    group.add(lilyPad(x, z, 0.25 + Math.random() * 0.35));
    if (i % 7 === 0) group.add(waterLily(x, z));
  }
}

export function buildGoal(scene) {
  const group = new THREE.Group();
  group.name = 'goal';
  GOAL_COLS.forEach((col) => {
    const x = colToX(col);
    group.add(lilyPad(x, GOAL_Z, 0.85));
    group.add(waterLily(x + 0.55, GOAL_Z - 0.45));
    const frog = sittingFrog(x);
    sittingFrogs.push(frog);
    group.add(frog);
  });
  decorativePads(group);
  setLayer(group, LAYER_STATIC);
  scene.add(group);
}

// ── Slot logic ────────────────────────────────────────────────────────────────

// Returns slot index (0–4) if frog is on the goal row at a free pad, else -1.
// Landing on water or a filled slot both return -1 (→ die).
export function checkGoalReached(frog) {
  if (frog.row !== ROWS.GOAL) return -1;
  const idx = GOAL_COLS.findIndex(
    (col) => Math.abs(frog.worldX - colToX(col)) < CELL_SIZE * 0.7
  );
  if (idx < 0 || filledSlots[idx]) return -1;
  return idx;
}

export function markSlotFilled(index) {
  filledSlots[index] = true;
  if (sittingFrogs[index]) sittingFrogs[index].visible = true;
}

export function areAllSlotsFilled() {
  return filledSlots.every(Boolean);
}

export function resetGoalSlots() {
  filledSlots.fill(false);
  sittingFrogs.forEach((f) => { f.visible = false; });
}

export function getFilledSlots() { return filledSlots; }
