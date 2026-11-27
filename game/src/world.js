// The game's rules and state, with no drawing and no browser in it: the turkey's
// jump physics, the scrolling farm, the obstacles (oven trays, falling and swooping
// carving knives, hay bales to hide behind), the corn, the farmer's chase meter,
// the three stages and the escape. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react without the world knowing about
// screens or sound. Every roll comes from the seeded random passed in at creation;
// nothing here reads the clock or the built-in unseeded random function.

import {
  CHASE, CORN, ESCAPE_DISTANCE, FIELD, LIVES, OBSTACLE, PLAYER, PX_PER_METRE, STAGES, STEP,
} from './config.js';

export const KIND_TRAY = 'tray';
export const KIND_FALLING_KNIFE = 'falling';
export const KIND_STUCK_KNIFE = 'stuck';
export const KIND_SWOOP_KNIFE = 'swoop';
export const KIND_HAY = 'hay';
export const KIND_CORN = 'corn';

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_OVER = 4;
export const EVENT_WIN = 8;
export const EVENT_HIDE = 16;
export const EVENT_JUMP = 32;

const POOL_SIZE = 48;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function stageFor(distance) {
  for (let index = STAGES.length - 1; index >= 0; index -= 1) {
    if (distance >= STAGES[index].from) return index;
  }
  return 0;
}

export function createWorld(random) {
  const player = {
    x: PLAYER.x, y: FIELD.groundY - PLAYER.height, width: PLAYER.width, height: PLAYER.height,
    vy: 0, onGround: true, invulnerable: 0, runCycle: 0,
  };
  const obstacles = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    obstacles.push({
      active: false, kind: KIND_TRAY, x: 0, y: 0, width: 0, height: 0,
      fallSpeed: 0, stuckTime: 0, counted: false, hideUsed: false,
    });
  }
  const corns = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    corns.push({ active: false, x: 0, y: 0, width: CORN.size, height: CORN.size });
  }
  const state = {
    player, obstacles, corns,
    score: 0, lives: LIVES, chase: CHASE.start, distance: 0, scrollX: 0,
    stage: 0, elapsed: 0, spawnTimer: 1.2, cornTimer: 2.0, speed: STAGES[0].speed,
    escaped: false, caught: false, best: 0,
  };

  function reset() {
    player.y = FIELD.groundY - PLAYER.height;
    player.height = PLAYER.height;
    player.vy = 0;
    player.onGround = true;
    player.invulnerable = 0;
    player.runCycle = 0;
    for (const obstacle of obstacles) obstacle.active = false;
    for (const corn of corns) corn.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.chase = CHASE.start;
    state.distance = 0;
    state.scrollX = 0;
    state.stage = 0;
    state.elapsed = 0;
    state.spawnTimer = 1.2;
    state.cornTimer = 2.0;
    state.speed = STAGES[0].speed;
    state.escaped = false;
    state.caught = false;
  }

  /** Jump the run straight to a distance (used to stage the kitchen screenshot). */
  function warp(distance) {
    reset();
    state.distance = distance;
    state.scrollX = distance * PX_PER_METRE;
    state.stage = stageFor(distance);
    state.speed = STAGES[state.stage].speed;
    state.spawnTimer = 0.4;
  }

  function freeObstacle() {
    for (let index = 0; index < obstacles.length; index += 1) {
      if (!obstacles[index].active) return obstacles[index];
    }
    return null;
  }

  function freeCorn() {
    for (let index = 0; index < corns.length; index += 1) {
      if (!corns[index].active) return corns[index];
    }
    return null;
  }

  function spawnObstacle() {
    // Keep hazards fairly spaced: if the last one spawned is still near the
    // right edge, wait — a tray landing on a swooping knife is not a fair test.
    let newestX = -Infinity;
    for (let index = 0; index < obstacles.length; index += 1) {
      if (obstacles[index].active && obstacles[index].x > newestX) newestX = obstacles[index].x;
    }
    if (newestX > FIELD.width - 500) return false;
    const obstacle = freeObstacle();
    if (obstacle === null) return false;
    const roll = random();
    const x = FIELD.width + 40 + random() * 120;
    obstacle.active = true;
    obstacle.counted = false;
    obstacle.hideUsed = false;
    obstacle.stuckTime = 0;
    obstacle.x = x;
    if (roll < 0.30) {
      obstacle.kind = KIND_TRAY;
      obstacle.width = OBSTACLE.tray.width;
      obstacle.height = OBSTACLE.tray.height;
      obstacle.y = FIELD.groundY - obstacle.height;
    } else if (roll < 0.55) {
      // A carving knife dropped from above: it falls at this spot, sticks in the
      // ground, and must be jumped like a spike. It never falls on the turkey's
      // head — it always lands ahead, where the player can see it coming.
      obstacle.kind = KIND_FALLING_KNIFE;
      obstacle.width = OBSTACLE.stuckKnife.width;
      obstacle.height = 90;
      obstacle.x = Math.max(PLAYER.x + 320, x);
      obstacle.y = -obstacle.height;
      obstacle.fallSpeed = 620 + random() * 260;
    } else if (roll < 0.75) {
      // A knife swooping across at head height: duck under it, do not jump into it.
      obstacle.kind = KIND_SWOOP_KNIFE;
      obstacle.width = OBSTACLE.swoopKnife.width;
      obstacle.height = OBSTACLE.swoopKnife.height;
      obstacle.y = FIELD.groundY - OBSTACLE.swoopKnife.heightAboveGround;
    } else if (roll < 0.88) {
      // A hay bale to run behind: the farmer loses the trail while it screens you.
      obstacle.kind = KIND_HAY;
      obstacle.width = OBSTACLE.hayBale.width;
      obstacle.height = OBSTACLE.hayBale.height;
      obstacle.y = FIELD.groundY - obstacle.height;
    } else {
      // A tray with corn arcing over it: a jump that pays for itself.
      obstacle.kind = KIND_TRAY;
      obstacle.width = OBSTACLE.tray.width;
      obstacle.height = OBSTACLE.tray.height;
      obstacle.y = FIELD.groundY - obstacle.height;
      spawnCornArc(obstacle.x + obstacle.width / 2);
    }
    return true;
  }

  function spawnCornArc(centreX) {
    for (let index = -1; index <= 1; index += 1) {
      const corn = freeCorn();
      if (corn === null) return;
      corn.active = true;
      corn.x = centreX + index * 44 - CORN.size / 2;
      corn.y = FIELD.groundY - PLAYER.height - 92 + Math.abs(index) * 26;
    }
  }

  function spawnCornLine() {
    const air = random() < 0.45;
    const baseY = air
      ? FIELD.groundY - PLAYER.height - 110
      : FIELD.groundY - CORN.size - 6;
    const startX = FIELD.width + 40;
    for (let index = 0; index < 3; index += 1) {
      const corn = freeCorn();
      if (corn === null) return;
      corn.active = true;
      corn.x = startX + index * 48;
      corn.y = baseY;
    }
  }

  function stageSpeed() {
    return STAGES[state.stage].speed;
  }

  /**
   * One fixed step. `jump` is true only on the step the jump key was pressed;
   * `ducking` is true while a duck key is held. With `harmless` set (the title
   * screen's backdrop) the farm scrolls but nothing can hurt the turkey and
   * nothing scores.
   */
  function step(dt, jump, ducking, harmless) {
    let events = 0;
    if (state.escaped || state.caught) return events;
    state.elapsed += dt;
    state.stage = stageFor(state.distance);
    state.speed = stageSpeed();
    const speed = state.speed;

    // The farmer gains on a slow, tired turkey and loses ground when it eats or hides.
    if (!harmless) {
      state.chase += (CHASE.perSecond + CHASE.perSecondPerStage * state.stage) * dt;
      if (state.chase >= 100) {
        state.chase = 100;
        state.caught = true;
        return EVENT_OVER;
      }
    }

    // Jump physics: a press on the ground launches the turkey; gravity brings it back.
    if (jump && player.onGround) {
      player.vy = -PLAYER.jumpVelocity;
      player.onGround = false;
      events |= EVENT_JUMP;
    }
    if (!player.onGround) {
      player.vy += PLAYER.gravity * dt;
      player.y += player.vy * dt;
      if (player.y >= FIELD.groundY - player.height) {
        player.y = FIELD.groundY - player.height;
        player.vy = 0;
        player.onGround = true;
      }
    }
    player.height = ducking && player.onGround ? PLAYER.duckHeight : PLAYER.height;
    if (player.onGround) player.y = FIELD.groundY - player.height;
    if (player.onGround) player.runCycle += dt * (speed / 60);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    state.distance += (speed * dt) / PX_PER_METRE;
    state.scrollX += speed * dt;

    if (state.distance >= ESCAPE_DISTANCE) {
      state.distance = ESCAPE_DISTANCE;
      state.escaped = true;
      return EVENT_WIN;
    }

    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      if (spawnObstacle()) {
        const gap = STAGES[state.stage].spawnGap;
        state.spawnTimer = gap * (0.85 + random() * 0.4);
      } else {
        // Too crowded to spawn fairly: try again shortly.
        state.spawnTimer = 0.25;
      }
    }
    state.cornTimer -= dt;
    if (state.cornTimer <= 0) {
      spawnCornLine();
      state.cornTimer = 2.0 + random() * 1.2;
    }

    const box = { x: player.x, y: player.y, width: player.width, height: player.height };
    for (let index = 0; index < obstacles.length; index += 1) {
      const obstacle = obstacles[index];
      if (!obstacle.active) continue;
      if (obstacle.kind === KIND_FALLING_KNIFE) {
        obstacle.y += obstacle.fallSpeed * dt;
        if (obstacle.y >= FIELD.groundY - OBSTACLE.stuckKnife.height) {
          obstacle.kind = KIND_STUCK_KNIFE;
          obstacle.height = OBSTACLE.stuckKnife.height;
          obstacle.y = FIELD.groundY - obstacle.height;
          obstacle.stuckTime = 1.4;
        }
      } else if (obstacle.kind === KIND_STUCK_KNIFE) {
        obstacle.stuckTime -= dt;
        if (obstacle.stuckTime <= 0) obstacle.active = false;
      } else {
        // A swooping knife travels at exactly the world's speed, so the gap the
        // spawner leaves between hazards is the gap the player gets: a swoop
        // must never catch up with the tray ahead of it and arrive mid-jump.
        obstacle.x -= speed * dt * (obstacle.kind === KIND_SWOOP_KNIFE ? 1.0 : 1);
      }
      if (obstacle.kind === KIND_FALLING_KNIFE) obstacle.x -= speed * dt * 0.25;
      if (!obstacle.active) continue;
      if (obstacle.x + obstacle.width < -80) {
        obstacle.active = false;
        if (!harmless && !obstacle.counted && obstacle.kind !== KIND_HAY) {
          state.scoreBonus += 2;
          state.chase = Math.max(0, state.chase + CHASE.onDodge);
        }
        continue;
      }
      if (harmless) continue;
      if (obstacle.kind === KIND_HAY) {
        if (!obstacle.hideUsed && overlaps(box, obstacle)) {
          obstacle.hideUsed = true;
          state.chase = Math.max(0, state.chase + CHASE.onHayBale);
          events |= EVENT_HIDE;
        }
        continue;
      }
      if (overlaps(box, obstacle)) {
        if (player.invulnerable === 0) {
          obstacle.active = false;
          state.lives -= 1;
          state.chase = Math.min(100, state.chase + CHASE.onHit);
          player.invulnerable = PLAYER.invulnerable;
          events |= EVENT_HIT;
          if (state.lives <= 0 || state.chase >= 100) {
            state.caught = true;
            events |= EVENT_OVER;
            return events;
          }
        } else {
          obstacle.active = false;
        }
      }
    }

    for (let index = 0; index < corns.length; index += 1) {
      const corn = corns[index];
      if (!corn.active) continue;
      corn.x -= speed * dt;
      if (corn.x + corn.width < -40) {
        corn.active = false;
        continue;
      }
      if (!harmless && overlaps(box, corn)) {
        corn.active = false;
        state.scoreBonus += CORN.points;
        state.chase = Math.max(0, state.chase + CHASE.onCorn);
        events |= EVENT_CORN;
      }
    }
    return events;
  }

  // Score is distance plus bonuses; kept as a getter so the HUD never goes stale.
  state.scoreBonus = 0;
  Object.defineProperty(state, 'score', {
    get() {
      return Math.floor(state.distance) + state.scoreBonus;
    },
    set(value) {
      state.scoreBonus = value - Math.floor(state.distance);
    },
    configurable: true,
  });

  reset();
  return { state, reset, step, warp };
}
