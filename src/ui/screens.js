import { FROG_ICON } from './frogIcon.js';

export function createScreens() {
  const elStart   = document.getElementById('screen-start');
  const elOver    = document.getElementById('screen-gameover');
  const elGoScore = document.getElementById('go-score');
  const elLevelUp = document.getElementById('screen-levelup');
  const elLvNum   = document.getElementById('lu-level');

  const elFlash   = document.getElementById('flash');
  const elToast   = document.getElementById('toast');
  elStart.querySelector('.screen-title').insertAdjacentHTML('afterbegin', FROG_ICON);

  let lvUpTimer = 0;
  let toastTimer = 0;

  const DEATH_TEXT = { car: 'PLATT!', water: 'PLATSCH!', croc: 'SCHNAPP!', time: 'ZEIT UM!' };

  function toast(text, cls = '') {
    elToast.textContent = text;
    elToast.className = `show ${cls}`;
    toastTimer = 1.1;
  }

  function attachAnyKey(cb) {
    let fired = false;
    const fire = () => {
      if (fired) return;
      fired = true;
      window.removeEventListener('keydown', fire);
      elStart.removeEventListener('pointerup', fire);
      elOver.removeEventListener('pointerup', fire);
      cb();
    };
    window.addEventListener('keydown', fire);
    elStart.addEventListener('pointerup', fire);
    elOver.addEventListener('pointerup', fire);
  }

  return {
    showStart(onStart) {
      elStart.classList.remove('hidden');
      attachAnyKey(onStart);
    },
    hideStart() {
      elStart.classList.add('hidden');
    },
    showGameOver(score, onRestart) {
      elGoScore.textContent = String(score).padStart(5, '0');
      elOver.classList.remove('hidden');
      attachAnyKey(onRestart);
    },
    hideGameOver() {
      elOver.classList.add('hidden');
    },
    showLevelUp(n) {
      elLvNum.textContent = n;
      elLevelUp.classList.remove('hidden');
      lvUpTimer = 2.2;
    },
    toast,
    flashDeath(cause) {
      elFlash.className = '';
      void elFlash.offsetWidth; // restart the CSS animation
      elFlash.className = cause === 'water' ? 'water' : 'hit';
      toast(DEATH_TEXT[cause] ?? 'AUTSCH!', 'death');
    },
    tick(delta) {
      if (toastTimer > 0 && (toastTimer -= delta) <= 0) elToast.className = '';
      if (lvUpTimer <= 0) return;
      lvUpTimer -= delta;
      if (lvUpTimer <= 0) elLevelUp.classList.add('hidden');
    },
  };
}
