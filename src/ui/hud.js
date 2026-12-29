// Top-down frog silhouette used as life icon.
const FROG_ICON = `<svg viewBox="0 0 26 22" aria-hidden="true">
  <g fill="#7fd14a" stroke="#2c5a14" stroke-width="1.2" stroke-linejoin="round">
    <path d="M6 15 L1.5 20 M20 15 L24.5 20 M6.5 8 L2 4 M19.5 8 L24 4" stroke-width="2.4" stroke-linecap="round"/>
    <ellipse cx="13" cy="13" rx="7.5" ry="7"/>
    <circle cx="9" cy="6.5" r="3.2"/><circle cx="17" cy="6.5" r="3.2"/>
  </g>
  <circle cx="9" cy="6.2" r="1.4" fill="#111"/><circle cx="17" cy="6.2" r="1.4" fill="#111"/>
</svg>`;

export function createHUD() {
  const elLives = document.getElementById('hud-lives');
  const elScore = document.getElementById('hud-score');
  const elTimer = document.getElementById('hud-timer');
  const elLevel = document.getElementById('hud-level');

  let timeLeft = 60;
  let expired  = false;

  return {
    setLives(n) {
      elLives.innerHTML = FROG_ICON.repeat(Math.max(0, n));
    },
    setScore(n) {
      elScore.textContent = String(n).padStart(5, '0');
    },
    setLevel(n) {
      elLevel.textContent = `L${n}`;
    },
    timeLeft() { return timeLeft; },
    addTime(sec) { timeLeft = Math.min(99, timeLeft + sec); },
    resetTimer() {
      timeLeft = 60;
      expired  = false;
      elTimer.textContent = '60';
      elTimer.classList.remove('hud-timer-low');
    },
    // Returns true when time expires (caller must call loseLife).
    tickTimer(delta) {
      if (expired) return false;
      timeLeft = Math.max(0, timeLeft - delta);
      const secs = Math.ceil(timeLeft);
      elTimer.textContent = secs < 10 ? `0${secs}` : String(secs);
      elTimer.classList.toggle('hud-timer-low', secs <= 10);
      if (timeLeft <= 0) { expired = true; return true; }
      return false;
    },
  };
}
