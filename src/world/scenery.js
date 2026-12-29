import * as THREE from 'three';
import { CELL_SIZE, ROWS } from '../utils/constants.js';
import { rowToZ } from './grid.js';
import { setLayer, LAYER_STATIC } from '../vision/motionMask.js';
import { barkTexture } from '../utils/textures.js';

// Trees, bushes and reeds outside the play columns. They frame the playfield
// and give the panorama depth cues — frogs judge distance mostly monocularly
// from motion parallax and known sizes.

const PLAY_EDGE = 14.5;
const rand = (a, b) => a + Math.random() * (b - a);

function lumpyBlob(radius, detail, jitter) {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const s = 1 + (Math.random() - 0.5) * jitter;
    p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s);
  }
  geo.computeVertexNormals();
  return geo;
}

const foliageMats = [0x3d5e22, 0x4a6b28, 0x2f5020, 0x5a7a30].map(
  (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true })
);
const trunkMat = new THREE.MeshStandardMaterial({ map: barkTexture(1, 3), roughness: 0.95 });

function tree(x, z, scale) {
  const g = new THREE.Group();
  const h = rand(2.5, 4) * scale;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.3 * scale, h, 8), trunkMat);
  trunk.position.y = h / 2;
  trunk.castShadow = true;
  g.add(trunk);
  for (let i = 0; i < 4; i++) {
    const r = rand(1.2, 1.9) * scale;
    const crown = new THREE.Mesh(lumpyBlob(r, 1, 0.35), foliageMats[i % foliageMats.length]);
    crown.position.set(rand(-0.8, 0.8) * scale, h + rand(-0.3, 1.2) * scale, rand(-0.8, 0.8) * scale);
    crown.castShadow = true;
    g.add(crown);
  }
  g.position.set(x, 0, z);
  return g;
}

function bush(x, z) {
  const m = new THREE.Mesh(lumpyBlob(rand(0.5, 0.9), 1, 0.4), foliageMats[Math.floor(rand(0, 4))]);
  m.scale.y = 0.75;
  m.position.set(x, 0.3, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function reedClump(x, z) {
  const g = new THREE.Group();
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x6f8a3a, roughness: 0.8 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0x4a2f1a, roughness: 0.9 });
  for (let i = 0; i < 9; i++) {
    const h = rand(0.7, 1.5);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, h, 4), stemMat);
    stem.position.set(rand(-0.4, 0.4), h / 2, rand(-0.3, 0.3));
    stem.rotation.z = rand(-0.12, 0.12);
    g.add(stem);
    if (i % 3 === 0) {
      const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.16, 2, 6), headMat);
      head.position.set(stem.position.x, h, stem.position.z);
      g.add(head);
    }
  }
  g.position.set(x, 0, z);
  return g;
}

function sides(fn, count, zMin, zMax, xMin, xMax) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const side = i % 2 ? 1 : -1;
    out.push(fn(side * rand(xMin, xMax), rand(zMin, zMax)));
  }
  return out;
}

export function buildScenery(scene) {
  const group = new THREE.Group();
  group.name = 'scenery';
  const goalBack  = rowToZ(ROWS.TOP_GRASS) - CELL_SIZE / 2;
  const riverNear = rowToZ(ROWS.RIVER_START) + CELL_SIZE / 2;
  const riverFar  = rowToZ(ROWS.GOAL) - CELL_SIZE / 2;

  sides((x, z) => tree(x, z, rand(0.9, 1.4)), 22, goalBack - 30, goalBack - 3, 0, 45).forEach((t) => group.add(t));
  sides((x, z) => tree(x, z, rand(0.9, 1.5)), 18, 6, 35, 4, 45).forEach((t) => group.add(t));
  sides((x, z) => tree(x, z, rand(1, 1.4)), 10, -1, 3, 18, 40).forEach((t) => group.add(t));
  sides(bush, 8, -1.6, -0.4, PLAY_EDGE, PLAY_EDGE + 3).forEach((b) => group.add(b));
  sides(bush, 8, -13.6, -12.4, PLAY_EDGE, PLAY_EDGE + 3).forEach((b) => group.add(b));
  sides(bush, 10, goalBack + 0.4, goalBack + 1.6, PLAY_EDGE, PLAY_EDGE + 6).forEach((b) => group.add(b));
  sides(reedClump, 14, riverNear - 0.6, riverNear + 0.2, PLAY_EDGE, 40).forEach((r) => group.add(r));
  sides(reedClump, 14, riverFar - 0.2, riverFar + 0.6, PLAY_EDGE, 40).forEach((r) => group.add(r));

  setLayer(group, LAYER_STATIC);
  scene.add(group);
}
