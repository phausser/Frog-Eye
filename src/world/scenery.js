import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CELL_SIZE, ROWS } from '../utils/constants.js';
import { rowToZ } from './grid.js';
import { setLayer, LAYER_STATIC } from '../vision/motionMask.js';
import { barkTexture, birchBarkTexture, leafTexture } from '../utils/textures.js';

// Trees, bushes and reeds outside the play columns. Trees are a few procedural
// prototypes (branching trunk + crown of alpha-tested leaf cards) drawn as
// InstancedMeshes. They give the panorama depth cues — frogs judge distance
// mostly monocularly, from motion parallax and known sizes.

const PLAY_EDGE = 14.5;
const rand = (a, b) => a + Math.random() * (b - a);

const SPECIES = {
  oak:    { trunkH: 2.4, rTop: 0.18, rBot: 0.34, branches: 6, crown: [2.0, 1.5, 2.0], crownY: 3.4, cards: 150, card: 1.1, bark: 'bark', hues: [95, 105, 85] },
  poplar: { trunkH: 1.6, rTop: 0.12, rBot: 0.22, branches: 4, crown: [0.9, 3.0, 0.9], crownY: 4.2, cards: 110, card: 0.9, bark: 'bark', hues: [100, 110, 90] },
  birch:  { trunkH: 3.4, rTop: 0.07, rBot: 0.16, branches: 5, crown: [1.3, 1.6, 1.3], crownY: 3.8, cards: 90,  card: 0.8, bark: 'birch', hues: [80, 90, 100] },
  bush:   { trunkH: 0,   rTop: 0,    rBot: 0,    branches: 0, crown: [0.8, 0.55, 0.8], crownY: 0.45, cards: 40, card: 0.7, bark: 'bark', hues: [95, 85, 110] },
};

// ── Geometry builders ────────────────────────────────────────────────────────

function trunkGeometry(sp) {
  const trunk = new THREE.CylinderGeometry(sp.rTop, sp.rBot, sp.trunkH, 10, 6);
  const p = trunk.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) + sp.trunkH / 2) / sp.trunkH;
    p.setX(i, p.getX(i) + Math.sin(t * 2.2) * 0.12);
  }
  trunk.translate(0, sp.trunkH / 2, 0);
  const parts = [trunk];
  for (let i = 0; i < sp.branches; i++) parts.push(branchGeometry(sp, i));
  const geo = mergeGeometries(parts.map((g) => g.toNonIndexed()));
  geo.computeVertexNormals();
  return geo;
}

function branchGeometry(sp, i) {
  const len = sp.crown[0] * rand(0.6, 0.9);
  const g = new THREE.CylinderGeometry(sp.rTop * 0.35, sp.rTop * 0.7, len, 6);
  g.translate(0, len / 2, 0);
  g.rotateZ(rand(0.5, 0.95));
  g.rotateY((i / sp.branches) * Math.PI * 2 + rand(-0.3, 0.3));
  g.translate(0, sp.trunkH * rand(0.7, 0.95), 0);
  return g;
}

// Leaf cards scattered in an ellipsoid; normals point away from the crown
// centre so the crown shades like a soft volume, not like flat paper.
function leafGeometry(sp) {
  const cards = [], centre = new THREE.Vector3(0, sp.crownY, 0);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < sp.cards; i++) {
    const dir = new THREE.Vector3().randomDirection().multiplyScalar(Math.cbrt(Math.random()));
    const pos = dir.clone().multiply(new THREE.Vector3(...sp.crown)).add(centre);
    const card = new THREE.PlaneGeometry(sp.card, sp.card);
    q.setFromEuler(e.set(rand(0, Math.PI), rand(0, Math.PI * 2), rand(0, Math.PI)));
    card.applyMatrix4(m.compose(pos, q, new THREE.Vector3(1, 1, 1).multiplyScalar(rand(0.7, 1.2))));
    const n = pos.clone().sub(centre).normalize();
    const normals = card.attributes.normal;
    for (let k = 0; k < normals.count; k++) normals.setXYZ(k, n.x, n.y + 0.3, n.z);
    cards.push(card);
  }
  return mergeGeometries(cards);
}

// ── Materials ────────────────────────────────────────────────────────────────

function barkMaterial(kind) {
  const map = kind === 'birch' ? birchBarkTexture() : barkTexture(1, 3);
  return new THREE.MeshStandardMaterial({ map, roughness: 0.95 });
}

function leafMaterial(hues) {
  return new THREE.MeshStandardMaterial({
    map: leafTexture(hues), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8,
    emissive: 0x0c1a04, // a touch of light scattering through the leaves
  });
}

// ── Instanced placement ──────────────────────────────────────────────────────

function instanced(geo, mat, spots) {
  const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  spots.forEach((s, i) => {
    q.setFromAxisAngle(up, s.rot);
    mesh.setMatrixAt(i, m.compose(new THREE.Vector3(s.x, 0, s.z), q, new THREE.Vector3(s.scale, s.scale * s.stretch, s.scale)));
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function addSpecies(group, name, spots) {
  if (!spots.length) return;
  const sp = SPECIES[name];
  // Two prototypes per species so neighbouring trees are not identical.
  [0, 1].forEach((variant) => {
    const mine = spots.filter((_, i) => i % 2 === variant);
    if (!mine.length) return;
    if (sp.trunkH > 0) group.add(instanced(trunkGeometry(sp), barkMaterial(sp.bark), mine));
    group.add(instanced(leafGeometry(sp), leafMaterial(sp.hues), mine));
  });
}

function scatter(count, zMin, zMax, xMin, xMax, scale = [0.9, 1.4]) {
  return Array.from({ length: count }, (_, i) => ({
    x: (i % 2 ? 1 : -1) * rand(xMin, xMax), z: rand(zMin, zMax),
    rot: rand(0, Math.PI * 2), scale: rand(...scale), stretch: rand(0.9, 1.15),
  }));
}

function shuffleInto(names, spots) {
  const bySpecies = Object.fromEntries(names.map((n) => [n, []]));
  spots.forEach((s, i) => bySpecies[names[i % names.length]].push(s));
  return bySpecies;
}

// ── Reeds ────────────────────────────────────────────────────────────────────

const stemMat = new THREE.MeshStandardMaterial({ color: 0x6f8a3a, roughness: 0.8 });
const headMat = new THREE.MeshStandardMaterial({ color: 0x4a2f1a, roughness: 0.9 });

function reedClump(x, z) {
  const g = new THREE.Group();
  for (let i = 0; i < 11; i++) {
    const h = rand(0.7, 1.5);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.02, h, 4), stemMat);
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

export function buildScenery(scene) {
  const group = new THREE.Group();
  group.name = 'scenery';
  const goalBack  = rowToZ(ROWS.TOP_GRASS) - CELL_SIZE / 2;
  const riverNear = rowToZ(ROWS.RIVER_START) + CELL_SIZE / 2;
  const riverFar  = rowToZ(ROWS.GOAL) - CELL_SIZE / 2;

  const trees = [
    ...scatter(26, goalBack - 30, goalBack - 3, 0, 45),
    ...scatter(20, 6, 35, 4, 45),
    ...scatter(10, -1, 3, 18, 40),
  ];
  const bySpecies = shuffleInto(['oak', 'poplar', 'birch', 'oak'], trees);
  Object.entries(bySpecies).forEach(([name, spots]) => addSpecies(group, name, spots));
  addSpecies(group, 'bush', [
    ...scatter(8, -1.6, -0.4, PLAY_EDGE, PLAY_EDGE + 3, [0.8, 1.2]),
    ...scatter(8, -13.6, -12.4, PLAY_EDGE, PLAY_EDGE + 3, [0.8, 1.2]),
    ...scatter(10, goalBack + 0.4, goalBack + 1.6, PLAY_EDGE, PLAY_EDGE + 6, [0.8, 1.3]),
  ]);

  scatter(14, riverNear - 0.6, riverNear + 0.2, PLAY_EDGE, 40).forEach((s) => group.add(reedClump(s.x, s.z)));
  scatter(14, riverFar - 0.2, riverFar + 0.6, PLAY_EDGE, 40).forEach((s) => group.add(reedClump(s.x, s.z)));

  setLayer(group, LAYER_STATIC);
  scene.add(group);
}
