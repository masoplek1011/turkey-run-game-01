// The screenshot scenes behind ?shot=start|play|kitchen|end. Each one plays the real
// rules forward from a fresh world for a fixed stretch, steered by a simple autopilot
// (jump the tray or stuck knife ahead, duck the swooping knife, chase the corn),
// so the frame is what a real game looks like and the same seed always gives the
// same frame. The end scene plays a full run with a good pilot all the way to the
// kitchen door, so it shows the ESCAPED screen with a real score.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN, KIND_FALLING_KNIFE, KIND_HAY, KIND_STUCK_KNIFE, KIND_SWOOP_KNIFE, KIND_TRAY } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 14;
const KITCHEN_SECONDS = 7;
const END_LIMIT_SECONDS = 600;

/** How far ahead of the turkey the pilot looks for a hazard, in pixels. */
const LOOK_AHEAD = 330;

/** The pilot's move for this step: jump a ground hazard, duck a swooping knife,
    otherwise run on. A knife still falling is ignored until it sticks — its
    landing spot is where the jump has to clear, not where it hangs in the air. */
export function autopilot(state) {
  const player = state.player;
  const front = player.x + player.width;
  let nearestGround = null;
  let nearestGroundGap = Infinity;
  let swoopGap = Infinity;
  for (let index = 0; index < state.obstacles.length; index += 1) {
    const obstacle = state.obstacles[index];
    if (!obstacle.active || obstacle.kind === KIND_HAY || obstacle.kind === KIND_FALLING_KNIFE) continue;
    const gap = obstacle.x - front;
    // A hazard counts until it has fully passed the turkey: a 96 px swooping
    // knife still overlaps long after its leading edge is behind the beak.
    const passed = obstacle.x + obstacle.width < player.x;
    if (passed || gap > LOOK_AHEAD) continue;
    if (obstacle.kind === KIND_SWOOP_KNIFE) {
      if (gap < swoopGap) swoopGap = gap;
    } else if (gap < nearestGroundGap) {
      nearestGround = obstacle;
      nearestGroundGap = gap;
    }
  }
  // A swooping knife at head height: duck now and stay down until it passes.
  if (swoopGap < 190) return { jump: false, duck: true };
  // A tray or a stuck knife ahead and the turkey is on the ground: jump.
  // 0.38 s to impact leaves the turkey above the tray until it has fully
  // passed under (the jump stays clear for ~0.93 s at the slowest speed).
  if (nearestGround !== null && player.onGround) {
    const timeToReach = nearestGroundGap / state.speed;
    if (timeToReach < 0.38) return { jump: true, duck: false };
  }
  return { jump: false, duck: false };
}

/**
 * Set `world` to the named scene (start, play, kitchen or end; any other name is
 * start) and return the screen to draw over it, the best score to show, and the
 * outcome for the end screen ('escaped', 'caught' or null).
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'kitchen' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, false, false, true);
    return { screen: SCREEN_TITLE, best: 0, outcome: null };
  }
  if (name === 'kitchen') {
    world.warp(1120);
    for (let index = 0; index < KITCHEN_SECONDS / STEP; index += 1) {
      const move = autopilot(world.state);
      if (world.step(STEP, move.jump, move.duck, false) & (EVENT_OVER | EVENT_WIN)) break;
    }
    return { screen: SCREEN_PLAY, best: world.state.score, outcome: null };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    const move = autopilot(world.state);
    const events = world.step(STEP, move.jump, move.duck, false);
    if (events & EVENT_WIN) return { screen: SCREEN_OVER, best: world.state.score, outcome: 'escaped' };
    if (events & EVENT_OVER) break;
  }
  const over = world.state.lives === 0 || world.state.caught;
  if (name === 'end' && !over) {
    // A good pilot rarely gets caught; force the honest end state the scene needs
    // by showing the run's real end screen for the outcome it actually reached.
    return { screen: SCREEN_OVER, best: world.state.score, outcome: world.state.escaped ? 'escaped' : 'caught' };
  }
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score, outcome: over ? 'caught' : null };
}
