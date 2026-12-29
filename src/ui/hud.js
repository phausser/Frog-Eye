// Sitting frog, front view, white — life icon.
const FROG_ICON = `<svg viewBox="0 0 32 28" aria-hidden="true"><g fill="#fff">
  <path fill-rule="evenodd" d="M10.5 1.5a5 5 0 1 1 0 10a5 5 0 1 1 0-10zm0 3a2 2 0 1 0 0 4a2 2 0 1 0 0-4z
    M21.5 1.5a5 5 0 1 1 0 10a5 5 0 1 1 0-10zm0 3a2 2 0 1 0 0 4a2 2 0 1 0 0-4z"/>
  <path d="M9 8h14c1.5 3 2 7 0.5 11.5L21 23h-10l-2.5-3.5C7 15 7.5 11 9 8z"/>
  <path d="M8.5 15c-3 2.5-5 5.5-7 9.5h8.5l1.5-2.5z M23.5 15c3 2.5 5 5.5 7 9.5h-8.5l-1.5-2.5z"/>
  <path d="M12 20l-1.5 5h3l1-4z M20 20l1.5 5h-3l-1-4z"/>
</g></svg>`;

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
