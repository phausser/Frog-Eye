import * as THREE from 'three';

// Procedural canvas textures — no image assets needed.

function makeCanvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')];
}

function toTexture(canvas, repeatX, repeatY) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function speckle(ctx, size, count, colors, maxR) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[i % colors.length];
    const r = Math.random() * maxR + 0.4;
    ctx.fillRect(Math.random() * size, Math.random() * size, r, r);
  }
}

export function asphaltTexture(repeatX, repeatY) {
  const size = 256;
  const [c, ctx] = makeCanvas(size);
  ctx.fillStyle = '#3c3d3f';
  ctx.fillRect(0, 0, size, size);
  speckle(ctx, size, 9000, ['#2a2b2d', '#4a4b4e', '#565656', '#303133', '#5d5b57'], 1.6);
  // Faint tyre-polished lanes
  ctx.fillStyle = 'rgba(20,20,22,0.18)';
  ctx.fillRect(0, size * 0.2, size, size * 0.18);
  ctx.fillRect(0, size * 0.62, size, size * 0.18);
  return toTexture(c, repeatX, repeatY);
}

export function soilTexture(repeatX, repeatY) {
  const size = 256;
  const [c, ctx] = makeCanvas(size);
  ctx.fillStyle = '#4d6b2c';
  ctx.fillRect(0, 0, size, size);
  speckle(ctx, size, 7000, ['#3c5a22', '#5f7d36', '#6b6a3a', '#435f27', '#7a8a45'], 2.2);
  return toTexture(c, repeatX, repeatY);
}

export function barkTexture(repeatX, repeatY) {
  const size = 256;
  const [c, ctx] = makeCanvas(size);
  ctx.fillStyle = '#5b3f26';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 260; i++) {
    const y = Math.random() * size;
    ctx.strokeStyle = Math.random() < 0.5 ? 'rgba(40,26,14,0.7)' : 'rgba(120,90,60,0.45)';
    ctx.lineWidth = 0.6 + Math.random() * 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(size * 0.3, y + rand(4), size * 0.6, y + rand(4), size, y + rand(3));
    ctx.stroke();
  }
  return toTexture(c, repeatX, repeatY);
}

export function concreteTexture(repeatX, repeatY) {
  const size = 128;
  const [c, ctx] = makeCanvas(size);
  ctx.fillStyle = '#8a877f';
  ctx.fillRect(0, 0, size, size);
  speckle(ctx, size, 2500, ['#9a978e', '#b6b3aa', '#8d8a82'], 1.4);
  return toTexture(c, repeatX, repeatY);
}

function rand(amp) {
  return (Math.random() - 0.5) * 2 * amp;
}
