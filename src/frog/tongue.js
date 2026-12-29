import * as THREE from 'three';

// Ballistic tongue strike: out in ~70 ms, back in ~110 ms (real frogs: 50–100 ms).
const OUT_TIME  = 0.07;
const BACK_TIME = 0.11;
const MOUTH_DROP = 0.09; // mouth sits below the eyes

export function createTongue(scene) {
  const geo = new THREE.CylinderGeometry(0.025, 0.04, 1, 10);
  geo.translate(0, 0.5, 0);
  geo.rotateX(Math.PI / 2); // length along +Z
  const mat  = new THREE.MeshStandardMaterial({ color: 0xd8707a, roughness: 0.25 });
  const mesh = new THREE.Mesh(geo, mat);
  const tip  = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), mat);
  scene.add(mesh, tip);
  mesh.visible = tip.visible = false;

  const from = new THREE.Vector3(), to = new THREE.Vector3(), cur = new THREE.Vector3();
  let t = -1, onHit = null;

  function strike(eyePos, target, hitCb) {
    if (t >= 0) return false;
    from.copy(eyePos).y -= MOUTH_DROP;
    to.copy(target);
    t = 0;
    onHit = hitCb;
    mesh.visible = tip.visible = true;
    return true;
  }

  function extension() {
    if (t < OUT_TIME) return t / OUT_TIME;
    return 1 - (t - OUT_TIME) / BACK_TIME;
  }

  function update(delta) {
    if (t < 0) return;
    const before = t;
    t += delta;
    if (before < OUT_TIME && t >= OUT_TIME && onHit) { onHit(); onHit = null; }
    if (t >= OUT_TIME + BACK_TIME) { t = -1; mesh.visible = tip.visible = false; return; }
    cur.lerpVectors(from, to, Math.max(0, extension()));
    mesh.position.copy(from);
    mesh.lookAt(cur);
    mesh.scale.set(1, 1, Math.max(0.01, from.distanceTo(cur)));
    tip.position.copy(cur);
  }

  return { strike, update, get busy() { return t >= 0; } };
}
