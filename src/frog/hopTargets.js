import * as THREE from 'three';
import { CELL_SIZE, GRID_COLS, ROWS, GOAL_COLS } from '../utils/constants.js';
import { rowToZ, colToX, isRiver } from '../world/grid.js';
import { surfaceHeight } from './frog.js';

// Landing markers over the four neighbour cells. At a 15 cm eye height the
// ground is seen at a grazing angle, so cell borders are nearly invisible —
// frogs judge jump distance in the binocular field; the player gets markers.
// Colour reflects what is there *now*: ground, something to stand on, or water.

const DIRS = [
  { dRow: 1, dCol: 0, main: true },
  { dRow: 0, dCol: -1 }, { dRow: 0, dCol: 1 }, { dRow: -1, dCol: 0 },
];
const MAX_X   = (GRID_COLS / 2) * CELL_SIZE;
const COLOURS = { ground: 0xffffff, ride: 0x8dff9a, water: 0x5ab8ff };
const HOVER   = 0.22;

function ringTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.strokeStyle = '#fff';
  g.lineWidth = 6;
  g.beginPath(); g.arc(32, 32, 24, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(32, 32, 5, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
  return new THREE.CanvasTexture(c);
}

function makeSprite(tex) {
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false });
  const s = new THREE.Sprite(mat);
  s.scale.setScalar(0.32);
  return s;
}

function landingKind(row, x, platforms, filledSlots) {
  if (row === ROWS.GOAL) {
    const i = GOAL_COLS.findIndex((col) => Math.abs(x - colToX(col)) < CELL_SIZE * 0.7);
    return i >= 0 && !filledSlots[i] ? 'ride' : 'water';
  }
  if (!isRiver(row)) return 'ground';
  const p = platforms.find((q) => q.row === row && !q.lethal && q.sinkPhase !== 'underwater'
    && Math.abs(x - q.x) < q.halfLen - 0.25);
  return p ? 'ride' : 'water';
}

export function createHopTargets(scene) {
  const tex = ringTexture();
  const sprites = DIRS.map(() => makeSprite(tex));
  sprites.forEach((s) => scene.add(s));

  function place(sprite, dir, frog, platforms, filledSlots, time) {
    const row = frog.row + dir.dRow;
    const x   = frog.worldX + dir.dCol * CELL_SIZE;
    sprite.visible = row >= 0 && row < ROWS.TOTAL && Math.abs(x) <= MAX_X;
    if (!sprite.visible) return;
    const bob = Math.sin(time * 4) * 0.02;
    sprite.position.set(x, surfaceHeight(row) + HOVER + bob, rowToZ(row));
    sprite.material.color.setHex(COLOURS[landingKind(row, x, platforms, filledSlots)])
      .multiplyScalar(dir.main ? 2.5 : 1.2); // HDR: stay readable against a bright sky
    sprite.material.opacity = dir.main ? 0.95 : 0.4;
  }

  function update(frog, platforms, filledSlots, time, active) {
    const show = active && frog.state === 'idle';
    sprites.forEach((s, i) => {
      if (show) place(s, DIRS[i], frog, platforms, filledSlots, time);
      else s.visible = false;
    });
  }

  return { update };
}
