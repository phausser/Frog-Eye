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

function plainTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// Cluster of leaves on transparent background — used on foliage cards.
export function leafTexture(hues = [95, 110, 80]) {
  const [c, ctx] = makeCanvas(128);
  for (let i = 0; i < 70; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 50;
    ctx.save();
    ctx.translate(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
    ctx.rotate(Math.random() * Math.PI * 2);
    const h = hues[i % hues.length], l = 22 + Math.random() * 22;
    ctx.fillStyle = `hsl(${h}, ${40 + Math.random() * 25}%, ${l}%)`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 4 + Math.random() * 3, 9 + Math.random() * 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `hsla(${h}, 30%, ${l - 10}%, 0.8)`;
    ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, 8); ctx.stroke();
    ctx.restore();
  }
  return plainTexture(c);
}

export function birchBarkTexture() {
  const [c, ctx] = makeCanvas(128);
  ctx.fillStyle = '#e4e0d6';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = Math.random() < 0.7 ? '#2b2824' : '#8f8a80';
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 6 + Math.random() * 22, 1 + Math.random() * 3);
  }
  return toTexture(c, 1, 2);
}

// Wood end grain: concentric growth rings.
export function treeRingTexture() {
  const [c, ctx] = makeCanvas(128);
  ctx.fillStyle = '#b8925e';
  ctx.fillRect(0, 0, 128, 128);
  for (let r = 4; r < 62; r += 3 + Math.random() * 3) {
    ctx.strokeStyle = `rgba(110, 72, 36, ${0.35 + Math.random() * 0.4})`;
    ctx.lineWidth = 1 + Math.random() * 1.5;
    ctx.beginPath(); ctx.arc(64 + rand(1.5), 64 + rand(1.5), r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.strokeStyle = '#4a3420';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(64, 64, 61, 0, Math.PI * 2); ctx.stroke();
  return plainTexture(c);
}

// Crocodile hide: rows of rectangular scales, u = along body, v = around.
export function scaleTexture() {
  const [c, ctx] = makeCanvas(256);
  ctx.fillStyle = '#1f2614';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 10) {
    const off = (y / 10) % 2 ? 6 : 0;
    for (let x = -12; x < 256; x += 12) {
      const l = 18 + Math.random() * 12;
      ctx.fillStyle = `hsl(${70 + Math.random() * 15}, 28%, ${l}%)`;
      ctx.beginPath();
      ctx.roundRect(x + off + 1, y + 1, 10, 8, 3);
      ctx.fill();
    }
  }
  return toTexture(c, 6, 1);
}

function hexPath(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + i * Math.PI / 3;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
}

// Turtle carapace seen from above (planar-mapped onto the dome).
export function shellTexture() {
  const [c, ctx] = makeCanvas(256);
  ctx.fillStyle = '#3b3418';
  ctx.fillRect(0, 0, 256, 256);
  const cells = [[128, 128], [128, 70], [128, 186], [78, 98], [178, 98], [78, 158], [178, 158]];
  for (const [x, y] of cells) {
    hexPath(ctx, x, y, 34);
    ctx.fillStyle = `hsl(${40 + Math.random() * 10}, 40%, ${24 + Math.random() * 8}%)`;
    ctx.fill();
    ctx.strokeStyle = '#d8c06a';
    ctx.lineWidth = 3;
    ctx.stroke();
    hexPath(ctx, x, y, 16);
    ctx.strokeStyle = 'rgba(200,170,80,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.strokeStyle = '#c8a850';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.arc(128, 128, 122, 0, Math.PI * 2); ctx.stroke();
  return plainTexture(c);
}
