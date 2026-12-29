// Frog seen from above, splayed legs with toe pads; left half mirrored.
const HALF = `
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M44 43L29 42L24 32" stroke-width="6"/>
    <path d="M24 32L14 30M24 32L16 23M24 32L23 20M24 32L30 23" stroke-width="2.2"/>
    <path d="M42 60L28 59L39 72L27 76" stroke-width="7.5"/>
    <path d="M27 76L17 72M27 76L18 81M27 76L23 86M27 76L31 85" stroke-width="2.2"/>
  </g>
  <circle cx="14" cy="30" r="3"/><circle cx="16" cy="23" r="3"/>
  <circle cx="23" cy="20" r="3"/><circle cx="30" cy="23" r="3"/>
  <circle cx="17" cy="72" r="3"/><circle cx="18" cy="81" r="3"/>
  <circle cx="23" cy="86" r="3"/><circle cx="31" cy="85" r="3"/>
  <circle cx="42" cy="28" r="6.5"/>
  <path d="M28 59Q24 66 31 66Q36 65 39 72" fill="none" stroke-width="6"/>`;

export const FROG_ICON = `<svg class="frog-icon" viewBox="8 8 84 84" aria-hidden="true">
  <g fill="currentColor" stroke="currentColor">
    ${HALF}
    <g transform="matrix(-1 0 0 1 100 0)">${HALF}</g>
    <ellipse cx="50" cy="27" rx="10" ry="13" stroke="none"/>
    <path d="M50 34C39 34 36 44 36 56C36 66 42 71 50 71C58 71 64 66 64 56C64 44 61 34 50 34Z" stroke="none"/>
  </g>
</svg>`;
