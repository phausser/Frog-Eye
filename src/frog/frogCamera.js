import * as THREE from 'three';
import { FROG_EYE_HEIGHT } from '../utils/constants.js';
import { lerpAngle } from '../utils/math.js';
import { isRiver } from '../world/grid.js';
import { getFrogPos } from './frog.js';

const ANGLE_SPEED = 12; // rad/s — smooth heading changes
const LAND_DIP    = 0.035;

// Breathing. Frogs pump air with the floor of the mouth (fast, tiny throat
// pulses) and every few seconds push it into the lungs, which lifts the body
// briefly. Kept deliberately small — vertical only, no sway or tilt.
const THROAT_AMP   = 0.002;
const THROAT_HZ    = 2;
const LUNG_AMP     = 0.01;
const LUNG_PERIOD  = 4;    // seconds between lung breaths at rest
const LUNG_SHARE   = 0.15; // fraction of the period the lift lasts
const EXERT_PER_HOP = 0.35;
const EXERT_MAX    = 1.5;
const EXERT_DECAY  = 0.25; // per second

function createBreathing() {
  let throatPhase = 0, lungPhase = Math.random(), exertion = 0, weight = 1;

  function lift(delta, active) {
    exertion = Math.max(0, exertion - EXERT_DECAY * delta);
    weight += ((active ? 1 : 0) - weight) * Math.min(1, delta * 6);
    const pace = 1 + exertion;
    throatPhase = (throatPhase + delta * THROAT_HZ * pace) % 1;
    lungPhase   = (lungPhase + delta * pace / LUNG_PERIOD) % 1;
    const lung = lungPhase < LUNG_SHARE ? Math.sin(Math.PI * lungPhase / LUNG_SHARE) ** 2 : 0;
    return weight * (Math.sin(throatPhase * Math.PI * 2) * THROAT_AMP + lung * LUNG_AMP);
  }

  function hop() {
    exertion = Math.min(EXERT_MAX, exertion + EXERT_PER_HOP);
  }

  return { lift, hop };
}

// The frog's eye point. Both eyes share one panoramic capture (frogEyePass);
// the binocular overlap is modelled in the shader, not with two cameras.
export function createFrogEye() {
  const eye = { position: new THREE.Vector3(), heading: 0, jumping: false };
  const breathing = createBreathing();
  let dip = 0;

  function update(frog, delta) {
    eye.heading = lerpAngle(eye.heading, frog.facingAngle, 1 - Math.exp(-ANGLE_SPEED * delta));
    const wasJumping = eye.jumping;
    eye.jumping = frog.state === 'jumping';
    if (wasJumping && !eye.jumping) { dip = LAND_DIP; breathing.hop(); }
    dip *= Math.exp(-14 * delta);
    const breath = breathing.lift(delta, !eye.jumping && !isRiver(frog.row));
    const pos = getFrogPos(frog);
    eye.position.set(pos.x, pos.y + FROG_EYE_HEIGHT - dip + breath, pos.z);
  }

  return { eye, update };
}
