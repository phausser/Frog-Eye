import * as THREE from 'three';
import '@fontsource/poppins/latin-400.css';
import '@fontsource/poppins/latin-600.css';
import '@fontsource/poppins/latin-800.css';
import { createScene, createRenderer, setupResize, addLights } from './scene.js';
import { buildRoad, spawnTraffic, updateTraffic } from './world/road.js';
import { buildRiver, updateRiver, spawnPlatforms, updatePlatforms } from './world/river.js';
import { buildGoal, checkGoalReached, markSlotFilled, areAllSlotsFilled, resetGoalSlots, getFilledSlots } from './world/goal.js';
import { buildGrass, updateEnvironment } from './world/environment.js';
import { buildScenery } from './world/scenery.js';
import { spawnFlies, updateFlies, findCatchableFly, nearestFlyDistance, eatFly } from './world/flies.js';
import { createFrog, updateFrog, tryJump, resetFrog, carryFrog, getFrogPos } from './frog/frog.js';
import { createFrogEye } from './frog/frogCamera.js';
import { createTongue } from './frog/tongue.js';
import { createHopTargets } from './frog/hopTargets.js';
import { setupInput } from './input.js';
import { checkFrogVehicle, findPlatformUnderFrog, checkFrogCroc, isFrogDrowning } from './utils/collision.js';
import { GRID_COLS, CELL_SIZE, ROWS } from './utils/constants.js';
import { createFrogEyePass } from './vision/frogEyePass.js';
import { updateThreats } from './vision/threat.js';
import { createHUD } from './ui/hud.js';
import { createMinimap } from './ui/minimap.js';
import { createScreens } from './ui/screens.js';
import { createDustSystem } from './fx/dust.js';
import { playJump, playDeath, playGoal, playLevelUp, playSlurp, playSplash, setBuzz } from './audio/sound.js';

const DROWN_X          = (GRID_COLS / 2 + 1) * CELL_SIZE;
const LEVEL_SPEED_MULT = 1.2;
const FLY_POINTS       = 25;
const FLY_TIME_BONUS   = 5;
const TONGUE_MISS_LEN  = 1.6;

// ── Scene ────────────────────────────────────────────────────────────────────

const canvas   = document.getElementById('game-canvas');
const scene    = createScene();
const renderer = createRenderer(canvas);
addLights(scene, renderer);

const eyePass = createFrogEyePass(renderer);
setupResize(renderer, () => eyePass.resize());

buildGrass(scene);
buildScenery(scene);
buildRoad(scene);
buildRiver(scene);
buildGoal(scene);

// ── Game objects ─────────────────────────────────────────────────────────────

const frog      = createFrog();
const vehicles  = spawnTraffic(scene);
const platforms = spawnPlatforms(scene);
const flies     = spawnFlies(scene);
const tongue    = createTongue(scene);
const hopTargets = createHopTargets(scene);
const frogEye   = createFrogEye();
const hud       = createHUD();
const minimap   = createMinimap();
const screens   = createScreens();
const dust      = createDustSystem(scene);

// ── Game state ───────────────────────────────────────────────────────────────

let gameState     = 'start';
let lives         = 3;
let score         = 0;
let level         = 1;
let deathCooldown = 0;
let maxRow        = 0;
let prevFrogState = 'idle';
let invulnerable  = false; // dev only
hud.setLives(lives);

function addScore(n) {
  score += n;
  hud.setScore(score);
}

function respawn(cooldown) {
  hud.resetTimer();
  resetFrog(frog);
  maxRow = 0;
  deathCooldown = cooldown;
}

function startGame() {
  screens.hideStart();
  screens.hideGameOver();
  gameState = 'playing';
  lives = 3;
  score = 0;
  level = 1;
  hud.setLives(lives);
  hud.setScore(score);
  hud.setLevel(level);
  resetGoalSlots();
  vehicles.forEach(v  => { v.speed = v.baseSpeed; });
  platforms.forEach(p => { p.speed = p.baseSpeed; });
  respawn(0);
}

function loseLife(cause) {
  if (cause === 'water') playSplash(); else playDeath();
  screens.flashDeath(cause);
  lives = Math.max(0, lives - 1);
  hud.setLives(lives);
  if (lives <= 0) {
    gameState = 'gameOver';
    setBuzz(0);
    screens.showGameOver(score, startGame);
    return;
  }
  respawn(0.9);
}

function levelUp() {
  level++;
  hud.setLevel(level);
  vehicles.forEach(v  => { v.speed *= LEVEL_SPEED_MULT; });
  platforms.forEach(p => { p.speed *= LEVEL_SPEED_MULT; });
  resetGoalSlots();
  playLevelUp();
  screens.showLevelUp(level);
}

function reachGoal(slotIdx) {
  playGoal();
  markSlotFilled(slotIdx);
  addScore(50 + Math.ceil(hud.timeLeft()) * 2);
  respawn(0.6);
  if (areAllSlotsFilled()) levelUp();
}

// ── Input ────────────────────────────────────────────────────────────────────

function onHop(dir) {
  if (gameState !== 'playing' || deathCooldown > 0) return;
  if (!tryJump(frog, dir)) return;
  playJump();
  if (frog.toRow > maxRow) {
    maxRow = frog.toRow;
    addScore(10);
  }
}

function onTongue() {
  if (gameState !== 'playing' || tongue.busy) return;
  const eyePos = frogEye.eye.position;
  const fly = findCatchableFly(flies, eyePos);
  const target = fly
    ? fly.mesh.position.clone()
    : eyePos.clone().add(new THREE.Vector3(Math.sin(frogEye.eye.heading), -0.05, -Math.cos(frogEye.eye.heading)).multiplyScalar(TONGUE_MISS_LEN));
  tongue.strike(eyePos, target, () => {
    if (!fly?.alive) return;
    eatFly(fly);
    playSlurp();
    addScore(FLY_POINTS);
    hud.addTime(FLY_TIME_BONUS);
    screens.toast(`+${FLY_POINTS}  +${FLY_TIME_BONUS}s`);
  });
}

function onToggleVision() {
  screens.toast(eyePass.toggleHuman() ? 'MENSCHENAUGEN' : 'FROSCHAUGEN');
}

setupInput({ onHop, onTongue, onToggleVision, onDebug: () => eyePass.toggleDebug() });

// ── Game step ────────────────────────────────────────────────────────────────

function hazardCause() {
  if (checkFrogVehicle(frog, vehicles)) return 'car';
  if (checkFrogCroc(frog, platforms))   return 'croc';
  if (isFrogDrowning(frog, platforms) || Math.abs(frog.worldX) > DROWN_X) return 'water';
  return null;
}

function stepIdleFrog(delta) {
  if (frog.row === ROWS.GOAL) {
    const slotIdx = checkGoalReached(frog);
    slotIdx >= 0 ? reachGoal(slotIdx) : loseLife('water');
    return;
  }
  const raft = findPlatformUnderFrog(frog, platforms);
  if (raft) carryFrog(frog, raft.dir * raft.speed * delta);
  const cause = hazardCause();
  if (cause && !invulnerable) loseLife(cause);
}

function stepGame(delta) {
  if (prevFrogState === 'jumping' && frog.state === 'idle') {
    const p = getFrogPos(frog);
    dust.spawn(p.x, p.y, p.z);
  }
  prevFrogState = frog.state;
  updateFrog(frog, delta);
  minimap.update(frog, getFilledSlots(), vehicles, platforms);
  setBuzz(Math.max(0, 1 - nearestFlyDistance(flies, frogEye.eye.position) / 6));

  if (deathCooldown > 0) { deathCooldown -= delta; return; }
  if (hud.tickTimer(delta)) { loseLife('time'); return; }
  if (frog.state === 'idle') stepIdleFrog(delta);
}

// ── Loop ─────────────────────────────────────────────────────────────────────

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);
  const time  = clock.elapsedTime;

  updateTraffic(vehicles, delta);
  updatePlatforms(platforms, delta, time);
  updateRiver(time);
  updateEnvironment(time);
  updateFlies(flies, delta, time);
  tongue.update(delta);
  dust.update(delta);
  screens.tick(delta);

  if (gameState === 'playing') stepGame(delta);

  frogEye.update(frog, delta);
  hopTargets.update(frog, platforms, getFilledSlots(), time, gameState === 'playing' && deathCooldown <= 0);
  updateThreats(vehicles, platforms, getFrogPos(frog).x, frog.row);
  eyePass.render(scene, frogEye.eye, time);
}

screens.showStart(startGame);
animate();

// Dev-only handle for debugging in the browser console.
if (import.meta.env.DEV) window.__frogEye = { frog, eye: frogEye.eye, vehicles, platforms, flies, setInvulnerable: (v) => { invulnerable = v; } };
