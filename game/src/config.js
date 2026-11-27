// Turkey Trot: Farmyard Breakout — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to fit the
// window, so no rule below depends on the screen size. The turkey runs rightward at a
// fixed screen position while the farm scrolls past it; distance is measured in metres.

export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** Pixels of scrolling that count as one metre of escape. */
export const PX_PER_METRE = 48;

/** Where the run ends: reach this distance and the turkey is out of the kitchen for good. */
export const ESCAPE_DISTANCE = 1600;

/** The three legs of the escape, by distance in metres, hardest last. */
export const STAGES = [
  { name: 'FARMYARD', from: 0, to: 500, speed: 340, spawnGap: 1.15 },
  { name: 'BARN', from: 500, to: 1100, speed: 420, spawnGap: 0.95 },
  { name: 'KITCHEN', from: 1100, to: ESCAPE_DISTANCE, speed: 500, spawnGap: 0.8 },
];

export const PLAYER = {
  x: 260,
  width: 64,
  height: 58,
  duckHeight: 34,
  jumpVelocity: 880,
  // Floaty on purpose: at farmyard speed a tray needs ~0.9 s to pass under the
  // turkey, so the jump's air time (2 * 880 / 1800 = 0.98 s) must outlast it.
  gravity: 1800,
  invulnerable: 1.6,
};

export const LIVES = 3;

/** The farmer's chase meter: 0 means he lost the trail, 100 means he has the turkey.
    Clean play holds it steady — each dodged hazard buys a little room — while
    corn and hay bales pull it back down and every hit shoves it up. */
export const CHASE = {
  start: 30,
  perSecond: 0.9,
  perSecondPerStage: 0.35,
  onHit: 12,
  onCorn: -5,
  onHayBale: -30,
  onDodge: -1,
};

export const OBSTACLE = {
  /** An oven tray on the ground: jump clean over it. */
  tray: { width: 76, height: 44 },
  /** A carving knife stuck in the ground after falling: jump over the blade. */
  stuckKnife: { width: 26, height: 78 },
  /** A carving knife swooping at head height: duck under it. Its blade sits 62 px
      above the ground, so it clips a standing turkey but passes over a ducking one. */
  swoopKnife: { width: 96, height: 16, heightAboveGround: 62 },
  /** A hay bale: run behind it and the farmer loses the trail. */
  hayBale: { width: 110, height: 96 },
};

export const CORN = { size: 26, points: 10, groundY: 0.62, airY: 0.32 };

export const PALETTE = {
  backdrop: '#1c130c',
  text: '#fff3dc',
  muted: '#d8b98a',
  panel: '#2a1c10',
  panelEdge: '#e8a33c',
  corn: '#f2c94c',
  // One sky/ground pair per stage: golden farmyard, dark barn, hot kitchen.
  stages: [
    { skyTop: '#f7b733', skyBottom: '#e2703a', ground: '#7a4a26', groundTop: '#a4713b', far: '#8a5a2e', accent: '#c96f2e' },
    { skyTop: '#4a2c1a', skyBottom: '#2e1a10', ground: '#5d3a1e', groundTop: '#7d5230', far: '#3a2214', accent: '#d98a3d' },
    { skyTop: '#8a2f1d', skyBottom: '#e07840', ground: '#6b3a28', groundTop: '#8a4f33', far: '#5c2418', accent: '#ffb347' },
  ],
  turkeyBody: '#8a5230',
  turkeyTail: ['#a0522d', '#d2691e', '#e8a33c', '#c96f2e'],
  turkeyHead: '#e8e2d5',
  turkeyBeak: '#e8a33c',
  wattle: '#e5534b',
  knifeBlade: '#d7dde6',
  knifeHandle: '#3a2a1a',
  tray: '#4a4a52',
  trayEdge: '#9a9aa5',
  hay: '#d9a441',
  hayDark: '#a97b28',
  farmerCoat: '#3d5a80',
  farmerHat: '#6b4423',
  farmerSkin: '#e8b98a',
  chaseBar: '#e5534b',
  chaseBarBack: '#3a2418',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'turkey-trot.best';

/** Default seed when the page is opened without ?seed= : the same run every time. */
export const DEFAULT_SEED = 20261127;
