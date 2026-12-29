import * as THREE from 'three';
import { FROG_EYE_HEIGHT } from '../utils/constants.js';
import { lerpAngle } from '../utils/math.js';
import { getFrogPos } from './frog.js';

const ANGLE_SPEED = 12; // rad/s — smooth heading changes
const LAND_DIP    = 0.035;

// The frog's eye point. Both eyes share one panoramic capture (frogEyePass);
// the binocular overlap is modelled in the shader, not with two cameras.
export function createFrogEye() {
  const eye = { position: new THREE.Vector3(), heading: 0, jumping: false };
  let dip = 0;

  function update(frog, delta) {
    eye.heading = lerpAngle(eye.heading, frog.facingAngle, 1 - Math.exp(-ANGLE_SPEED * delta));
    const wasJumping = eye.jumping;
    eye.jumping = frog.state === 'jumping';
    if (wasJumping && !eye.jumping) dip = LAND_DIP;
    dip *= Math.exp(-14 * delta);
    const pos = getFrogPos(frog);
    eye.position.set(pos.x, pos.y + FROG_EYE_HEIGHT - dip, pos.z);
  }

  return { eye, update };
}
