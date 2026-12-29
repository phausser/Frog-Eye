import * as THREE from 'three';
import { CELL_SIZE, ROWS } from '../utils/constants.js';
import { rowToZ } from './grid.js';
import { setLayer, registerDetector, setDetector, LAYER_MOVING } from '../vision/motionMask.js';

// Flies: small, dark, moving — exactly what the frog's "bug detectors" fire on.
// Catching one with the tongue gives points and time.

const FLY_COUNT    = 14;
const TONGUE_RANGE = 3.2;
const RESPAWN_TIME = 2.5;
const PLAY_HALF_X  = 12;

const bodyMat = new THREE.MeshStandardMaterial({ color: 0x15130f, roughness: 0.35, metalness: 0.3 });
const eyeMat  = new THREE.MeshStandardMaterial({ color: 0x5a1a10, roughness: 0.3 });
const wingMat = new THREE.MeshStandardMaterial({
  color: 0xdfe8f0, roughness: 0.1, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false,
});

function flyMesh() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.07, 3, 8), bodyMat);
  body.rotation.x = Math.PI / 2;
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), eyeMat);
  head.position.z = 0.07;
  g.add(head);
  const wingGeo = new THREE.PlaneGeometry(0.1, 0.05);
  wingGeo.translate(0.05, 0, 0);
  const wings = [1, -1].map((side) => {
    const w = new THREE.Mesh(wingGeo, wingMat);
    w.scale.x = side;
    w.position.y = 0.03;
    g.add(w);
    return w;
  });
  g.userData.wings = wings;
  return g;
}

function randomHome() {
  const row = Math.floor(Math.random() * (ROWS.GOAL + 1));
  return new THREE.Vector3(
    (Math.random() * 2 - 1) * PLAY_HALF_X,
    0.25 + Math.random() * 0.55,
    rowToZ(row) + (Math.random() - 0.5) * CELL_SIZE
  );
}

export function spawnFlies(scene) {
  return Array.from({ length: FLY_COUNT }, () => {
    const mesh = flyMesh();
    setLayer(mesh, LAYER_MOVING);
    registerDetector(mesh);
    setDetector(mesh, 0.4, 0, 1);
    scene.add(mesh);
    return { mesh, home: randomHome(), phase: Math.random() * 100, alive: true, respawn: 0 };
  });
}

function wander(fly, time) {
  const t = time + fly.phase;
  const p = fly.home;
  fly.mesh.position.set(
    p.x + Math.sin(t * 1.3) * 0.9 + Math.sin(t * 4.7) * 0.15,
    p.y + Math.sin(t * 2.1) * 0.12 + Math.sin(t * 7.3) * 0.04,
    p.z + Math.cos(t * 0.9) * 0.6 + Math.cos(t * 5.3) * 0.12
  );
  fly.mesh.rotation.y = Math.atan2(Math.cos(t * 1.3), -Math.sin(t * 0.9)) ;
  const flap = Math.sin(time * 90) * 0.9;
  fly.mesh.userData.wings.forEach((w, i) => { w.rotation.z = i ? -flap : flap; });
}

export function updateFlies(flies, delta, time) {
  for (const fly of flies) {
    if (!fly.alive) {
      fly.respawn -= delta;
      if (fly.respawn <= 0) { fly.alive = true; fly.home = randomHome(); fly.mesh.visible = true; }
      continue;
    }
    if (Math.random() < delta * 0.05) fly.home = randomHome();
    wander(fly, time);
  }
}

// Nearest live fly within tongue range of the given eye position, or null.
export function findCatchableFly(flies, eyePos) {
  let best = null, bestD = TONGUE_RANGE;
  for (const fly of flies) {
    if (!fly.alive) continue;
    const d = fly.mesh.position.distanceTo(eyePos);
    if (d < bestD) { best = fly; bestD = d; }
  }
  return best;
}

export function nearestFlyDistance(flies, eyePos) {
  return flies.reduce((min, f) => (f.alive ? Math.min(min, f.mesh.position.distanceTo(eyePos)) : min), Infinity);
}

export function eatFly(fly) {
  fly.alive = false;
  fly.respawn = RESPAWN_TIME;
  fly.mesh.visible = false;
}
