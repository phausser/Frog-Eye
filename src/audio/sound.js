let ctx = null;

function getCtx() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone({ freq, freq2 = freq, type = 'sine', dur = 0.15, vol = 0.22, delay = 0 }) {
  const c = getCtx();
  const t = c.currentTime + delay;
  const osc  = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (freq2 !== freq) osc.frequency.linearRampToValueAtTime(freq2, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

export function playJump() {
  tone({ freq: 300, freq2: 460, dur: 0.07, vol: 0.16 });
}

export function playDeath() {
  tone({ freq: 280, freq2: 70, type: 'sawtooth', dur: 0.45, vol: 0.22 });
}

export function playGoal() {
  tone({ freq: 523, freq2: 659, dur: 0.10, vol: 0.20 });
  tone({ freq: 659, freq2: 880, dur: 0.12, vol: 0.18, delay: 0.09 });
}

export function playLevelUp() {
  [440, 554, 659, 880].forEach((f, i) => {
    tone({ freq: f, type: 'triangle', dur: 0.14, vol: 0.20, delay: i * 0.10 });
  });
}

export function playSlurp() {
  tone({ freq: 900, freq2: 220, type: 'triangle', dur: 0.09, vol: 0.18 });
  tone({ freq: 160, freq2: 120, type: 'sine', dur: 0.12, vol: 0.2, delay: 0.08 });
}

export function playSplash() {
  const c = getCtx();
  const len = Math.floor(c.sampleRate * 0.5);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const src = c.createBufferSource();
  const lp  = c.createBiquadFilter();
  const g   = c.createGain();
  src.buffer = buf;
  lp.type = 'lowpass';
  lp.frequency.value = 900;
  g.gain.value = 0.35;
  src.connect(lp).connect(g).connect(c.destination);
  src.start();
}

// Continuous fly buzz; level 0..1 follows the nearest fly.
let buzz = null;

function createBuzz() {
  const c = getCtx();
  const osc = c.createOscillator();
  const lfo = c.createOscillator();
  const lfoGain = c.createGain();
  const gain = c.createGain();
  osc.type = 'sawtooth';
  osc.frequency.value = 210;
  lfo.frequency.value = 23;
  lfoGain.gain.value = 18;
  gain.gain.value = 0;
  lfo.connect(lfoGain).connect(osc.frequency);
  osc.connect(gain).connect(c.destination);
  osc.start();
  lfo.start();
  return gain;
}

export function setBuzz(level) {
  if (!ctx) return; // wait for first user gesture
  buzz ??= createBuzz();
  buzz.gain.setTargetAtTime(Math.min(1, level) * 0.035, ctx.currentTime, 0.08);
}
