import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Vehicles are built along local +Z (front = +Z). Proportions relative to a
// 2-unit lane (≈ 3.5 m): 1 unit ≈ 1.75 m. Bodies are extruded side profiles
// with rounded bevels; wheel arches are cut into the profile.

const CARS = {
  sedan: { L: 2.4,  w: 1.05, r: 0.19, sill: 0.2,  belt: 0.62, cabin: [-0.7, 0.55],  roof: 0.9,  roofSpan: [-0.32, 0.2], axles: [0.78, -0.78] },
  hatch: { L: 2.05, w: 1.0,  r: 0.18, sill: 0.2,  belt: 0.6,  cabin: [-0.97, 0.45], roof: 0.92, roofSpan: [-0.9, 0.08], axles: [0.66, -0.66] },
  suv:   { L: 2.55, w: 1.15, r: 0.23, sill: 0.27, belt: 0.8,  cabin: [-1.18, 0.6],  roof: 1.17, roofSpan: [-1.12, 0.22], axles: [0.86, -0.86] },
};
const TRUCK = { L: 4.8, w: 1.3, r: 0.27, sill: 0.34, axles: [1.65, -0.9, -1.55] };

const HIT_MARGIN = 0.2; // a bumper graze is forgiven

const PAINTS = [0xb8bcc2, 0x1c1d20, 0xe9e9e6, 0x1f3a66, 0x8e1b1b, 0x2f4f3a, 0xd9a521, 0x5d6268, 0x7a2f12, 0x9aa7b4];
const CARGO  = [0xf2f2ef, 0xd8d4c8, 0x3a5d8c, 0xb13a2a];
const pick   = (arr) => arr[Math.floor(Math.random() * arr.length)];

const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0b1016, roughness: 0.04, metalness: 0.1, clearcoat: 1, envMapIntensity: 1.4 });
const tyreMat  = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.9 });
const rimMat   = new THREE.MeshStandardMaterial({ color: 0xbfc3c7, roughness: 0.25, metalness: 0.95 });
const trimMat  = new THREE.MeshStandardMaterial({ color: 0x161718, roughness: 0.55 });
const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.15, metalness: 1 });
const plateMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ea, roughness: 0.5 });
const headMat  = new THREE.MeshStandardMaterial({ color: 0xfff6dd, emissive: 0xfff1c8, emissiveIntensity: 2.5 });
const tailMat  = new THREE.MeshStandardMaterial({ color: 0x8a0000, emissive: 0xff1a0a, emissiveIntensity: 1.6 });
const wellMat  = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 1 });

export function randomPaint(type) {
  return { body: pick(PAINTS), cargo: type === 'truck' ? pick(CARGO) : null, model: pick(Object.keys(CARS)) };
}

function paintMat(color) {
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, metalness: 0.5, clearcoat: 1, clearcoatRoughness: 0.08 });
}

function part(geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// Extrudes a side-profile shape across the vehicle width, front → +Z.
function extrudeAcross(shape, width, bevel) {
  const depth = width - 2 * bevel;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 3, curveSegments: 12,
  });
  geo.translate(0, 0, -depth / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function cutArches(s, axles, sill, r) {
  [...axles].sort((a, b) => b - a).forEach((z) => {
    s.lineTo(z + r, sill);
    s.absarc(z, sill, r, 0, Math.PI, false);
  });
}

function carBodyShape(p) {
  const h = p.L / 2, s = new THREE.Shape();
  s.moveTo(-h, p.sill);
  s.lineTo(-h, p.belt - 0.14);
  const cornerX = Math.min(-h + 0.12, p.cabin[0]);
  s.quadraticCurveTo(-h, p.belt - 0.02, cornerX, p.belt - 0.01);
  s.lineTo(p.cabin[0], p.belt);
  s.lineTo(p.cabin[1], p.belt);
  s.quadraticCurveTo(h - 0.12, p.belt - 0.03, h - 0.03, p.belt - 0.1);
  s.quadraticCurveTo(h + 0.02, p.belt - 0.16, h, p.sill + 0.12);
  s.lineTo(h, p.sill);
  cutArches(s, p.axles, p.sill, p.r + 0.05);
  s.lineTo(-h, p.sill);
  return s;
}

function cabinShape(p) {
  const [c0, c1] = p.cabin, [r0, r1] = p.roofSpan, s = new THREE.Shape();
  s.moveTo(c0, p.belt - 0.02);
  s.quadraticCurveTo(c0 + (r0 - c0) * 0.25, p.roof, r0, p.roof);
  s.lineTo(r1, p.roof);
  s.quadraticCurveTo(r1 + (c1 - r1) * 0.3, p.roof, c1, p.belt - 0.02);
  s.closePath();
  return s;
}

function spokedWheel(r, width) {
  const g = new THREE.Group();
  const tyre = new THREE.CylinderGeometry(r, r, width, 24);
  tyre.rotateZ(Math.PI / 2);
  g.add(part(tyre, tyreMat, 0, 0, 0));
  const rim = new THREE.CylinderGeometry(r * 0.62, r * 0.62, width + 0.01, 20);
  rim.rotateZ(Math.PI / 2);
  g.add(part(rim, rimMat, 0, 0, 0));
  for (let i = 0; i < 5; i++) {
    const spoke = part(new THREE.BoxGeometry(width + 0.03, r * 0.95, 0.035), trimMat, 0, 0, 0);
    spoke.rotation.x = (i / 5) * Math.PI;
    g.add(spoke);
  }
  return g;
}

function addWheels(group, axles, r, halfW) {
  const pivots = [];
  for (const z of axles) {
    for (const side of [1, -1]) {
      const pivot = spokedWheel(r, 0.18);
      pivot.position.set(side * (halfW - 0.1), r, z);
      group.add(pivot);
      pivots.push(pivot);
    }
  }
  group.userData.spinWheels = (dist) => pivots.forEach((p) => { p.rotation.x += dist / r; });
}

function addLamps(group, halfW, frontZ, backZ, y) {
  const lamp = new THREE.BoxGeometry(0.22, 0.07, 0.03);
  for (const side of [1, -1]) {
    group.add(part(lamp, headMat, side * (halfW - 0.17), y, frontZ));
    group.add(part(lamp, tailMat, side * (halfW - 0.17), y, backZ));
  }
}

function addPlates(group, frontZ, backZ, y) {
  const plate = new THREE.BoxGeometry(0.28, 0.07, 0.02);
  group.add(part(plate, plateMat, 0, y, frontZ), part(plate, plateMat, 0, y, backZ));
}

function addCarTrim(group, p) {
  const h = p.L / 2, hw = p.w / 2, glassHW = p.w * 0.41;
  const pillarX = (p.roofSpan[0] + p.roofSpan[1]) / 2;
  for (const side of [1, -1]) {
    group.add(part(new THREE.BoxGeometry(0.03, p.roof - p.belt, 0.07), trimMat, side * (glassHW + 0.005), (p.roof + p.belt) / 2, pillarX));
    group.add(part(new THREE.BoxGeometry(0.1, 0.07, 0.12), trimMat, side * (hw + 0.04), p.belt + 0.06, p.cabin[1] - 0.08));
    group.add(part(new THREE.BoxGeometry(0.02, 0.02, 0.1), chromeMat, side * (hw + 0.005), p.belt - 0.08, pillarX + 0.2));
    group.add(part(new THREE.BoxGeometry(0.02, 0.02, 0.1), chromeMat, side * (hw + 0.005), p.belt - 0.08, pillarX - 0.35));
  }
  group.add(part(new THREE.BoxGeometry(p.w * 0.5, 0.1, 0.03), trimMat, 0, p.sill + 0.17, h + 0.01));
  group.add(part(new THREE.BoxGeometry(p.w - 0.2, 0.3, p.L - 0.3), wellMat, 0, p.sill + 0.1, 0));
}

function buildCar(group, paint) {
  const p = CARS[paint.model], body = paintMat(paint.body), h = p.L / 2;
  group.add(part(extrudeAcross(carBodyShape(p), p.w, 0.06), body, 0, 0, 0));
  group.add(part(extrudeAcross(cabinShape(p), p.w * 0.82, 0.04), glassMat, 0, 0, 0));
  const roofLen = p.roofSpan[1] - p.roofSpan[0] + 0.12;
  group.add(part(new RoundedBoxGeometry(p.w * 0.8, 0.05, roofLen, 2, 0.02), body, 0, p.roof + 0.015, (p.roofSpan[0] + p.roofSpan[1]) / 2));
  addCarTrim(group, p);
  addLamps(group, p.w / 2, h + 0.005, -h - 0.005, p.belt - 0.11);
  addPlates(group, h + 0.015, -h - 0.015, p.sill + 0.08);
  addWheels(group, p.axles, p.r, p.w / 2);
}

function truckCabShape() {
  const h = TRUCK.L / 2, back = h - 1.3, s = new THREE.Shape();
  s.moveTo(back, TRUCK.sill);
  s.lineTo(back, 1.7);
  s.lineTo(h - 0.4, 1.72);
  s.quadraticCurveTo(h - 0.12, 1.7, h - 0.06, 1.2);
  s.lineTo(h, 0.95);
  s.lineTo(h, TRUCK.sill);
  cutArches(s, [TRUCK.axles[0]], TRUCK.sill, TRUCK.r + 0.06);
  s.lineTo(back, TRUCK.sill);
  return s;
}

function addCabGlass(group) {
  const h = TRUCK.L / 2, hw = TRUCK.w / 2;
  const wind = part(new THREE.BoxGeometry(TRUCK.w * 0.86, 0.48, 0.03), glassMat, 0, 1.43, h - 0.075);
  wind.rotation.x = -0.24;
  group.add(wind);
  for (const side of [1, -1]) {
    group.add(part(new THREE.BoxGeometry(0.02, 0.42, 0.62), glassMat, side * (hw + 0.002), 1.42, h - 0.55));
    group.add(part(new THREE.BoxGeometry(0.06, 0.32, 0.05), trimMat, side * (hw + 0.1), 1.35, h - 0.15));
  }
}

function addGrille(group) {
  const h = TRUCK.L / 2;
  group.add(part(new THREE.BoxGeometry(TRUCK.w * 0.6, 0.42, 0.03), trimMat, 0, 0.72, h + 0.01));
  for (let i = 0; i < 5; i++) {
    group.add(part(new THREE.BoxGeometry(TRUCK.w * 0.58, 0.025, 0.02), chromeMat, 0, 0.56 + i * 0.08, h + 0.03));
  }
  group.add(part(new THREE.BoxGeometry(TRUCK.w + 0.04, 0.14, 0.12), trimMat, 0, TRUCK.sill + 0.05, h + 0.02));
}

function addCargo(group, color) {
  const len = TRUCK.L - 1.45, z = -TRUCK.L / 2 + len / 2 + 0.02, hw = TRUCK.w * 0.51;
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.2 });
  group.add(part(new RoundedBoxGeometry(TRUCK.w * 1.02, 1.6, len, 2, 0.03), mat, 0, 1.12, z));
  const rib = new THREE.BoxGeometry(0.025, 1.56, 0.04);
  for (let k = -len / 2 + 0.2; k < len / 2; k += 0.34) {
    group.add(part(rib, mat, hw + 0.01, 1.12, z + k), part(rib, mat, -hw - 0.01, 1.12, z + k));
  }
  const back = -TRUCK.L / 2 + 0.01;
  group.add(part(new THREE.BoxGeometry(0.02, 1.5, 0.01), trimMat, 0, 1.12, back));
  group.add(part(new THREE.BoxGeometry(0.04, 0.5, 0.03), chromeMat, 0.12, 1.0, back), part(new THREE.BoxGeometry(0.04, 0.5, 0.03), chromeMat, -0.12, 1.0, back));
}

function addChassis(group) {
  group.add(part(new THREE.BoxGeometry(TRUCK.w * 0.8, 0.16, TRUCK.L - 0.3), trimMat, 0, TRUCK.sill + 0.02, 0));
  const tank = new THREE.CylinderGeometry(0.16, 0.16, 0.6, 16);
  tank.rotateX(Math.PI / 2);
  group.add(part(tank, chromeMat, TRUCK.w / 2 - 0.12, 0.32, 0.55));
  for (const side of [1, -1]) {
    group.add(part(new THREE.BoxGeometry(0.2, 0.28, 0.02), trimMat, side * (TRUCK.w / 2 - 0.1), 0.2, TRUCK.axles[2] - 0.38));
  }
}

function buildTruck(group, paint) {
  const h = TRUCK.L / 2;
  group.add(part(extrudeAcross(truckCabShape(), TRUCK.w, 0.07), paintMat(paint.body), 0, 0, 0));
  addCabGlass(group);
  addGrille(group);
  addCargo(group, paint.cargo);
  addChassis(group);
  addLamps(group, TRUCK.w / 2, h + 0.01, -h + 0.03, 0.55);
  addPlates(group, h + 0.09, -h - 0.01, 0.4);
  addWheels(group, TRUCK.axles, TRUCK.r, TRUCK.w / 2);
}

export function createVehicleMesh(type, paint = randomPaint(type)) {
  const group = new THREE.Group();
  if (type === 'truck') buildTruck(group, paint);
  else buildCar(group, paint);
  group.userData.len = type === 'truck' ? TRUCK.L : CARS[paint.model].L;
  group.userData.hitHalfW = group.userData.len / 2 - HIT_MARGIN;
  return group;
}
