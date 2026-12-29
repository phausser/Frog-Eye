import * as THREE from 'three';

export const LAYER_STATIC = 1;
export const LAYER_MOVING = 2;

// Recursively assigns a Three.js layer to an object and all its descendants.
export function setLayer(object, layer) {
  object.layers.set(layer);
  object.children.forEach(child => setLayer(child, layer));
}

// ── Retinal detector channels ────────────────────────────────────────────────
// Every moving entity writes into a low-res "detector" cube map:
//   R = moving edge   (Lettvin class 3 — moving-contrast detector)
//   G = looming / dimming threat (class 4 — large dark object approaching)
//   B = small moving convex object (class 2 — the famous "bug detector")
// The vision shader turns these channels into what the frog brain cares about.

const entries = [];

export function registerDetector(root) {
  const mat    = new THREE.MeshBasicMaterial({ color: 0x000000, fog: false });
  const meshes = [];
  root.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const entry = { root, mat, meshes, saved: [] };
  entries.push(entry);
  root.userData.detector = entry;
  setDetector(root, 1, 0, 0);
  return entry;
}

export function setDetector(root, motion, threat, bug) {
  root.userData.detector?.mat.color.setRGB(motion, threat, bug);
}

// Temporarily swaps every registered mesh to its flat detector colour.
export function withDetectorMaterials(fn) {
  for (const e of entries) e.meshes.forEach((m, i) => { e.saved[i] = m.material; m.material = e.mat; });
  fn();
  for (const e of entries) e.meshes.forEach((m, i) => { m.material = e.saved[i]; });
}
