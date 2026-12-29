import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

const SUN_ELEVATION = 38; // degrees — afternoon sun, long-ish shadows
const SUN_AZIMUTH   = 215;
const HAZE          = 0xb9c9d6;

export function createScene() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(HAZE, 0.0105);
  return scene;
}

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.toneMapping         = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.5;
  renderer.shadowMap.enabled    = true;
  renderer.shadowMap.type       = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // refreshed once per frame, not once per cube face
  return renderer;
}

export function setupResize(renderer, onResize) {
  window.addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    onResize();
  });
}

function sunDirection() {
  const phi   = THREE.MathUtils.degToRad(90 - SUN_ELEVATION);
  const theta = THREE.MathUtils.degToRad(SUN_AZIMUTH);
  return new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
}

function buildSky(scene, renderer, sun) {
  const sky = new Sky();
  sky.scale.setScalar(350);
  const u = sky.material.uniforms;
  u.rayleigh.value        = 1.6;
  u.mieCoefficient.value  = 0.004;
  u.mieDirectionalG.value = 0.8;
  u.cloudCoverage.value   = 0.45;
  u.cloudDensity.value    = 0.55;
  u.sunPosition.value.copy(sun);

  // Image-based lighting from the sky (without the sun disc)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env   = new THREE.Scene();
  u.showSunDisc.value = 0;
  env.add(sky);
  scene.environment = pmrem.fromScene(env).texture;
  scene.environmentIntensity = 0.55;
  u.showSunDisc.value = 1;
  scene.add(sky);
}

function buildSun(scene, sun) {
  const light = new THREE.DirectionalLight(0xfff1dc, 2.2);
  light.position.copy(sun).multiplyScalar(40);
  light.castShadow = true;
  light.shadow.mapSize.setScalar(2048);
  light.shadow.bias       = -0.0004;
  light.shadow.normalBias = 0.02;
  const cam = light.shadow.camera;
  cam.near = 1; cam.far = 120;
  cam.left = -26; cam.right = 26; cam.top = 26; cam.bottom = -26;
  light.target.position.set(0, 0, -15);
  scene.add(light, light.target);
}

export function addLights(scene, renderer) {
  const sun = sunDirection();
  buildSky(scene, renderer, sun);
  buildSun(scene, sun);
  scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x4a5a2a, 0.35));
}
