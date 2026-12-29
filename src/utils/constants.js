export const CELL_SIZE = 2; // world units per grid cell

export const GRID_COLS = 13;

export const ROWS = {
  START: 0,
  ROAD_START: 1,
  ROAD_END: 5,
  MID_GRASS: 6,
  RIVER_START: 7,
  RIVER_END: 12,
  GOAL: 13,
  TOP_GRASS: 14,
  TOTAL: 15, // rows 0–14
};

// X-column indices of the 5 goal lily-pad slots
export const GOAL_COLS = [1, 3, 6, 9, 11];

export const FROG_EYE_HEIGHT    = 0.15; // above the surface the frog sits on
export const VEHICLE_SPEED_BASE  = 3;   // world units/second base multiplier
export const PLATFORM_SPEED_BASE = 1.5; // platforms are slower than traffic

export const JUMP_DURATION  = 0.16; // seconds per hop
export const JUMP_HEIGHT    = 0.4;  // world units at arc peak

// Per-row configuration (type drives geometry + later spawning)
export const ROW_CONFIG = [
  { type: 'grass' },                       // 0  start
  { type: 'road', dir: 1, speed: 1 }, // 1
  { type: 'road', dir: -1, speed: 1.3 }, // 2
  { type: 'road', dir: 1, speed: 0.8 }, // 3
  { type: 'road', dir: -1, speed: 1.6 }, // 4
  { type: 'road', dir: 1, speed: 1.1 }, // 5
  { type: 'grass' },                       // 6  mid
  { type: 'river', dir: 1, speed: 0.7 }, // 7
  { type: 'river', dir: -1, speed: 0.9 }, // 8
  { type: 'river', dir: 1, speed: 0.6 }, // 9
  { type: 'river', dir: -1, speed: 1.2 }, // 10
  { type: 'river', dir: 1, speed: 0.8 }, // 11
  { type: 'river', dir: -1, speed: 0.7 }, // 12
  { type: 'goal' },                       // 13
  { type: 'grass' },                       // 14 top bank
];
