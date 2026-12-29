import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Vehicles are built along local +Z (front = +Z). Proportions relative to a
// 2-unit lane (≈ 3.5 m): 1 unit ≈ 1.75 m.

const DEF = {
  car:   { len: 2.4, w: 1.05, h: 0.42, clear: 0.14, wheelR: 0.19, axles: [0.78, -0.78] },
  truck: { len: 4.8, w: 1.3,  h: 0.6,  clear: 0.22, wheelR: 0.27, axles: [1.65, -0.9, -1.55] },
};

export const VEHICLE_LEN    = { car: DEF.car.len, truck: DEF.truck.len };
export const VEHICLE_HIT_HW = { car: DEF.car.len / 2 - 0.2, truck: DEF.truck.len / 2 - 0.2 };

const PAINTS = [0xb8bcc2, 0x1c1d20, 0xe9e9e6, 0x1f3a66, 0x8e1b1b, 0x2f4f3a, 0xd9a521, 0x5d6268, 0x7a2f12];
const CARGO  = [0xf2f2ef, 0xd8d4c8, 0x3a5d8c, 0xb13a2a];

const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0d1218, roughness: 0.05, metalness: 0.2, clearcoat: 1 });
const tyreMat  = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.85 });
const hubMat   = new THREE.MeshStandardMaterial({ color: 0xc8c8c8, roughness: 0.3, metalness: 0.9 });
const trimMat  = new THREE.MeshStandardMaterial({ color: 0x202224, roughness: 0.6 });
const headMat  = new THREE.MeshStandardMaterial({ color: 0xfff6dd, emissive: 0xfff1c8, emissiveIntensity: 2.5 });
const tailMat  = new THREE.MeshStandardMaterial({ color: 0x8a0000, emissive: 0xff1a0a, emissiveIntensity: 1.6 });

export function randomPaint(type) {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  return { body: pick(PAINTS), cargo: type === 'truck' ? pick(CARGO) : null };
}

function paintMat(color) {
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, metalness: 0.45, clearcoat: 0.9, clearcoatRoughness: 0.12 });
}

function part(geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function addWheels(group, d) {
  const tyre = new THREE.CylinderGeometry(d.wheelR, d.wheelR, 0.17, 18);
  const hub  = new THREE.CylinderGeometry(d.wheelR * 0.55, d.wheelR * 0.55, 0.18, 12);
  tyre.rotateZ(Math.PI / 2);
  hub.rotateZ(Math.PI / 2);
  const pivots = [];
  for (const z of d.axles) {
    for (const side of [1, -1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * (d.w / 2 - 0.06), d.wheelR, z);
      pivot.add(part(tyre, tyreMat, 0, 0, 0), part(hub, hubMat, side * 0.01, 0, 0));
      pivot.children[1].scale.set(1, 1, 0.6); // flattened spokes make rotation visible
      group.add(pivot);
      pivots.push(pivot);
    }
  }
  group.userData.spinWheels = (dist) => pivots.forEach((p) => { p.rotation.x += dist / d.wheelR; });
}

function addLights(group, d, frontZ, backZ, y) {
  const lamp = new THREE.BoxGeometry(0.2, 0.08, 0.03);
  for (const side of [1, -1]) {
    group.add(part(lamp, headMat, side * (d.w / 2 - 0.16), y, frontZ));
    group.add(part(lamp, tailMat, side * (d.w / 2 - 0.16), y, backZ));
  }
}

function buildCar(group, paint) {
  const d = DEF.car, body = paintMat(paint.body);
  const baseY = d.clear + d.h / 2;
  group.add(part(new RoundedBoxGeometry(d.w, d.h, d.len, 4, 0.13), body, 0, baseY, 0));
  const cabinY = d.clear + d.h + 0.15;
  group.add(part(new RoundedBoxGeometry(d.w * 0.86, 0.32, d.len * 0.5, 4, 0.11), glassMat, 0, cabinY, -0.12));
  group.add(part(new RoundedBoxGeometry(d.w * 0.84, 0.05, d.len * 0.4, 2, 0.02), body, 0, cabinY + 0.16, -0.15));
  group.add(part(new THREE.BoxGeometry(d.w + 0.02, 0.1, 0.08), trimMat, 0, d.clear + 0.06, d.len / 2 - 0.02));
  group.add(part(new THREE.BoxGeometry(d.w + 0.02, 0.1, 0.08), trimMat, 0, d.clear + 0.06, -d.len / 2 + 0.02));
  addLights(group, d, d.len / 2 + 0.005, -d.len / 2 - 0.005, baseY + 0.06);
  addWheels(group, d);
}

function buildTruck(group, paint) {
  const d = DEF.truck, body = paintMat(paint.body);
  const cargoMat = new THREE.MeshStandardMaterial({ color: paint.cargo, roughness: 0.7 });
  const cabLen = 1.25, cabZ = d.len / 2 - cabLen / 2;
  group.add(part(new THREE.BoxGeometry(d.w * 0.9, 0.12, d.len - 0.1), trimMat, 0, d.clear + 0.1, 0));
  group.add(part(new RoundedBoxGeometry(d.w, 1.05, cabLen, 4, 0.12), body, 0, d.clear + 0.68, cabZ));
  group.add(part(new THREE.BoxGeometry(d.w * 0.9, 0.42, 0.04), glassMat, 0, d.clear + 0.95, d.len / 2 + 0.005));
  group.add(part(new RoundedBoxGeometry(d.w * 1.02, 1.55, d.len - cabLen - 0.15, 2, 0.04), cargoMat, 0, d.clear + 0.95, -cabLen / 2 - 0.05));
  addLights(group, d, d.len / 2 + 0.01, -d.len / 2 + 0.05, d.clear + 0.3);
  addWheels(group, d);
}

export function createVehicleMesh(type, paint = randomPaint(type)) {
  const group = new THREE.Group();
  if (type === 'truck') buildTruck(group, paint);
  else buildCar(group, paint);
  return group;
}
