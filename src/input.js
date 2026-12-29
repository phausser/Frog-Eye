// W / ↑  — hop forward        S / ↓  — hop back
// A / ←  — hop left           D / →  — hop right
// Space  — tongue             V      — toggle frog / human eyes
// Touch  — swipe to hop, tap to shoot the tongue

const DIRS = {
  up:    { dRow:  1, dCol:  0 },
  down:  { dRow: -1, dCol:  0 },
  left:  { dRow:  0, dCol: -1 },
  right: { dRow:  0, dCol:  1 },
};

const KEYS = {
  w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down',
  a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right',
};

export function setupInput({ onHop, onTongue, onToggleVision, onDebug }) {
  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (KEYS[key]) { e.preventDefault(); if (!e.repeat) onHop(DIRS[KEYS[key]]); return; }
    if (key === ' ') { e.preventDefault(); if (!e.repeat) onTongue(); return; }
    if (key === 'v') onToggleVision();
    if (key === 'b') onDebug?.();
  });
  setupTouch(onHop, onTongue);
}

function setupTouch(onHop, onTongue) {
  let touchX = 0, touchY = 0;
  window.addEventListener('touchstart', (e) => {
    touchX = e.touches[0].clientX;
    touchY = e.touches[0].clientY;
  }, { passive: true });

  window.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - touchX;
    const dy = e.changedTouches[0].clientY - touchY;
    e.preventDefault();
    if (Math.abs(dx) < 18 && Math.abs(dy) < 18) { onTongue(); return; }
    if (Math.abs(dy) > Math.abs(dx)) onHop(dy < 0 ? DIRS.up : DIRS.down);
    else onHop(dx < 0 ? DIRS.left : DIRS.right);
  }, { passive: false });
}
