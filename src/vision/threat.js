import { setDetector } from './motionMask.js';

// Looming estimate per moving object: how soon would it reach the frog?
// Frog retinas have "dimming" detectors that fire on large dark approaching
// objects and trigger escape jumps — we feed that into the detector G channel.

const WARN_TIME = 2.2; // seconds of time-to-contact at which the warning starts

export function looming(obj, frogX, frogRow) {
  const rowGap = Math.abs(obj.row - frogRow);
  if (rowGap > 1) return 0;
  const dx = frogX - obj.x;
  if (Math.sign(dx) !== obj.dir && Math.abs(dx) > obj.halfW) return 0;
  const gap = Math.max(0, Math.abs(dx) - obj.halfW);
  const ttc = gap / Math.max(obj.speed, 0.01);
  const near = Math.max(0, 1 - ttc / WARN_TIME);
  return rowGap === 0 ? near : near * 0.45;
}

export function updateThreats(vehicles, platforms, frogX, frogRow) {
  for (const v of vehicles) setDetector(v.mesh, 1, looming(v, frogX, frogRow), 0);
  for (const p of platforms) {
    const threat = p.lethal ? looming({ ...p, halfW: p.halfLen }, frogX, frogRow) : 0;
    setDetector(p.mesh, 1, threat, 0);
  }
}
