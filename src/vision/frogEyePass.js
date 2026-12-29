import * as THREE from 'three';
import { LAYER_MOVING, withDetectorMaterials } from './motionMask.js';

// Frog vision pipeline
//   1. Scene → HDR cube map at the frog's eye (one panoramic capture, both eyes)
//   2. Moving entities → low-res "detector" cube map (see motionMask.js)
//   3. Composite: panoramic projection, acuity blur, frog colour, detectors,
//      low flicker-fusion persistence → linear RT (ping-pong with last frame)
//   4. Output: tone mapping + sRGB to screen
// No EffectComposer: the panorama is a custom projection, not a screen-space chain.

const SCENE_CUBE_SIZE  = 512;
const DETECT_CUBE_SIZE = 256;
const PERSISTENCE      = 0.32; // share of last frame kept — frogs have a low flicker-fusion rate
const BLACK            = new THREE.Color(0x000000);

const VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position, 1.0); }
`;

const COMPOSITE_FRAG = /* glsl */`
uniform samplerCube uScene;
uniform samplerCube uDetect;
uniform sampler2D   uPrev;
uniform float uAspect;
uniform float uHeading;
uniform float uHuman;
uniform float uPersist;
uniform float uTime;
uniform float uDebug;
varying vec2 vUv;

const float AZ_MAX   = 2.62;  // ±150° azimuth on screen; the remaining ~60° behind is the blind sector
const float A_LIN    = 0.4;   // linear share of the azimuth mapping → centre magnified, periphery compressed
const float HORIZON  = 0.04;  // horizon sits slightly above screen centre: more ground, the frog's world
const float BINO     = 0.52;  // ±30° binocular field in front

// Deuteranope-like L/S cone simulation (Machado 2009, linear RGB) —
// frog daylight vision is dominated by long-wave ("red") and short-wave cones.
const mat3 LS_CONES = mat3(
  0.367322, 0.280085, -0.011820,
  0.860646, 0.672501,  0.042940,
 -0.227968, 0.047413,  0.968881);

vec3 rotateHeading(vec3 d) {
  vec3 fwd = vec3(sin(uHeading), 0.0, -cos(uHeading));
  vec3 rgt = vec3(cos(uHeading), 0.0,  sin(uHeading));
  return normalize(rgt * d.x + vec3(0.0, d.y, 0.0) + fwd * -d.z);
}

// Returns direction; writes azimuth/elevation (relative to heading) to ae.
vec3 viewDir(vec2 uv, out vec2 ae) {
  vec2 s = uv * 2.0 - 1.0;
  if (uHuman > 0.5) {
    float t = tan(radians(42.0));
    vec3 d = normalize(vec3(s.x * t, s.y * t / uAspect - 0.10, -1.0));
    ae = vec2(atan(d.x, -d.z), asin(d.y));
    return rotateHeading(d);
  }
  float az = AZ_MAX * (A_LIN * s.x + (1.0 - A_LIN) * s.x * s.x * s.x);
  float y  = s.y - HORIZON;
  float el = clamp(AZ_MAX * A_LIN / uAspect * (y + 0.45 * y * y * y), -1.52, 1.52);
  ae = vec2(az, el);
  vec3 d = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el));
  return rotateHeading(d);
}

// No fovea: a horizontal visual streak with best resolution along the horizon,
// a little better in the binocular field, coarse above, below and far behind.
float acuityLod(vec2 ae) {
  float streak = smoothstep(0.06, 0.9, abs(ae.y)) * 2.0;
  float rear   = smoothstep(1.6, 2.6, abs(ae.x)) * 1.0;
  float bino   = 1.0 - smoothstep(BINO - 0.1, BINO + 0.1, abs(ae.x));
  return 1.0 + streak + rear - 0.45 * bino;
}

vec3 frogColour(vec3 c) {
  c = mix(c, LS_CONES * c, 0.75);
  c.b *= 1.15; // strong short-wave sensitivity (blue phototaxis)
  return max(c, 0.0);
}

vec3 humanView(vec3 dir) {
  return textureLod(uScene, dir, 0.0).rgb;
}

vec3 frogView(vec3 dir, vec2 ae) {
  vec3 det   = textureLod(uDetect, dir, 0.0).rgb;
  vec3 halo  = textureLod(uDetect, dir, 3.2).rgb;
  float lod  = mix(acuityLod(ae), 0.35, det.r);

  vec3 c    = textureLod(uScene, dir, lod).rgb;
  vec3 blur = textureLod(uScene, dir, lod + 2.0).rgb;
  float l   = dot(c, vec3(0.2126, 0.7152, 0.0722));

  // Static world: still visible (sustained-contrast detectors) but flat and muted.
  vec3 stillC  = mix(vec3(l), c, 0.55) * 0.8;
  // Moving edges: sharpened and lifted.
  vec3 movingC = (c + (c - blur) * 1.2) * 1.02;
  c = frogColour(mix(stillC, movingC, det.r));
  float ref = max(l, 0.6); // glows scale with local brightness so they read on HDR sky too

  // Dimming detector: looming objects darken and get a pulsing warm rim.
  float pulse = 0.55 + 0.45 * sin(uTime * 16.0);
  float rim   = clamp(halo.g * 7.0 - det.g * 2.0, 0.0, 1.0);
  c = mix(c, vec3(1.0, 0.28, 0.03) * ref * 1.4, det.g * 0.22 * pulse);
  c = mix(c, vec3(1.0, 0.35, 0.04) * ref * 2.2, rim * pulse);

  // Bug detector: tiny moving objects pop out of the scene.
  float bug = clamp(halo.b * 22.0 + det.b, 0.0, 1.0);
  c = mix(c, vec3(0.6, 1.0, 0.75) * ref * 2.0, bug * 0.85);

  float blind = smoothstep(0.995, 0.93, abs(vUv.x * 2.0 - 1.0));
  return c * blind;
}

void main() {
  vec2 ae;
  vec3 dir = viewDir(vUv, ae);
  vec3 c   = uHuman > 0.5 ? humanView(dir) : frogView(dir, ae);
  if (uDebug > 0.5) c = textureLod(uDetect, dir, 0.0).rgb + textureLod(uDetect, dir, 3.2).rgb;
  vec3 prev = texture2D(uPrev, vUv).rgb;
  gl_FragColor = vec4(mix(c, prev, uPersist), 1.0);
}
`;

const OUTPUT_FRAG = /* glsl */`
uniform sampler2D uImage;
varying vec2 vUv;
void main() {
  gl_FragColor = vec4(texture2D(uImage, vUv).rgb, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function makeCube(size, type) {
  return new THREE.WebGLCubeRenderTarget(size, {
    type,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
  });
}

function makeCubeCamera(target, layerSetup) {
  const cam = new THREE.CubeCamera(0.02, 400, target);
  cam.children.forEach(layerSetup);
  return cam;
}

function makeQuad(material) {
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
  return scene;
}

function makeScreenTargets(renderer) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const opts = { type: THREE.HalfFloatType, depthBuffer: false };
  return [0, 1].map(() => new THREE.WebGLRenderTarget(size.x, size.y, opts));
}

export function createFrogEyePass(renderer) {
  const sceneCube  = makeCube(SCENE_CUBE_SIZE, THREE.HalfFloatType);
  const detectCube = makeCube(DETECT_CUBE_SIZE, THREE.UnsignedByteType);
  const sceneCam   = makeCubeCamera(sceneCube, (c) => c.layers.enableAll());
  const detectCam  = makeCubeCamera(detectCube, (c) => c.layers.set(LAYER_MOVING));
  let targets      = makeScreenTargets(renderer);
  let human        = false;

  const composite = new THREE.ShaderMaterial({
    uniforms: {
      uScene:   { value: sceneCube.texture },
      uDetect:  { value: detectCube.texture },
      uPrev:    { value: targets[1].texture },
      uAspect:  { value: 1 },
      uHeading: { value: 0 },
      uHuman:   { value: 0 },
      uPersist: { value: 0 },
      uTime:    { value: 0 },
      uDebug:   { value: 0 },
    },
    vertexShader: VERT, fragmentShader: COMPOSITE_FRAG,
    depthTest: false, depthWrite: false, toneMapped: false,
  });
  const output = new THREE.ShaderMaterial({
    uniforms: { uImage: { value: targets[0].texture } },
    vertexShader: VERT, fragmentShader: OUTPUT_FRAG,
    depthTest: false, depthWrite: false,
  });
  const compositeScene = makeQuad(composite);
  const outputScene    = makeQuad(output);
  const quadCam        = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  function captureScene(scene, pos) {
    renderer.shadowMap.needsUpdate = true;
    sceneCam.position.copy(pos);
    sceneCam.update(renderer, scene);
  }

  function captureDetectors(scene, pos) {
    const saved = [scene.background, scene.fog, scene.environment];
    scene.background = BLACK;
    scene.fog = null;
    scene.environment = null;
    detectCam.position.copy(pos);
    withDetectorMaterials(() => detectCam.update(renderer, scene));
    [scene.background, scene.fog, scene.environment] = saved;
  }

  function setUniforms(eye, time) {
    const u = composite.uniforms;
    u.uAspect.value  = window.innerWidth / window.innerHeight;
    u.uHeading.value = eye.heading;
    u.uHuman.value   = human ? 1 : 0;
    u.uPersist.value = human || eye.jumping ? 0 : PERSISTENCE;
    u.uTime.value    = time;
    u.uPrev.value    = targets[1].texture;
    output.uniforms.uImage.value = targets[0].texture;
  }

  function render(scene, eye, time) {
    captureScene(scene, eye.position);
    if (!human) captureDetectors(scene, eye.position);
    setUniforms(eye, time);
    renderer.setRenderTarget(targets[0]);
    renderer.render(compositeScene, quadCam);
    renderer.setRenderTarget(null);
    renderer.render(outputScene, quadCam);
    targets = [targets[1], targets[0]];
  }

  function resize() {
    targets.forEach((t) => t.dispose());
    targets = makeScreenTargets(renderer);
  }

  function toggleHuman() {
    human = !human;
    return human;
  }

  // Shows the raw retinal detector channels (R motion, G looming, B bug).
  function toggleDebug() {
    composite.uniforms.uDebug.value = 1 - composite.uniforms.uDebug.value;
  }

  return { render, resize, toggleHuman, toggleDebug };
}
