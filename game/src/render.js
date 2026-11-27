// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Everything is flat vector art drawn on the canvas — an original autumn
// turkey, a farmer in pursuit, oven trays, carving knives and hay bales — in the
// palette of the stage the turkey is running through. Canvas text for the HUD and
// the panels; text that holds a number is rebuilt only when the number changes, so
// a frame allocates nothing.

import { ESCAPE_DISTANCE, FIELD, FONT, LIVES, PALETTE, STAGES } from './config.js';
import {
  KIND_CORN, KIND_FALLING_KNIFE, KIND_HAY, KIND_STUCK_KNIFE, KIND_SWOOP_KNIFE, KIND_TRAY,
} from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** A deterministic wobble for scenery: the same index always gives the same bump. */
function bump(index) {
  const hashed = (index * 2654435761) % 1000;
  return hashed / 1000;
}

const PANEL = { width: 660, top: 150, line: 34, bottom: 72 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const distanceLabel = cachedLabel('');
  const finalLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.lineTo(x + width - radius, y);
    context.arcTo(x + width, y, x + width, y + radius, radius);
    context.lineTo(x + width, y + height - radius);
    context.arcTo(x + width, y + height, x + width - radius, y + height, radius);
    context.lineTo(x + radius, y + height);
    context.arcTo(x, y + height, x, y + height - radius, radius);
    context.lineTo(x, y + radius);
    context.arcTo(x, y, x + radius, y, radius);
    context.closePath();
  }

  /** The turkey, side-on and facing right: fan tail, plump body, head with wattle,
      legs mid-stride (or tucked while airborne, or folded while ducking).
      It blinks while invulnerable after a hit: hidden on every other tenth. */
  function drawTurkey(player) {
    if (player.invulnerable > 0 && Math.floor(player.invulnerable * 10) % 2 === 0) return;
    const cx = player.x + player.width / 2;
    const feet = player.y + player.height;
    const ducking = player.height < 50;
    const airborne = !player.onGround;
    const cycle = player.runCycle;
    const legSwing = airborne ? 0 : Math.sin(cycle * 6) * 10;
    const bodyY = feet - (ducking ? 16 : 26);
    const bodyRx = ducking ? 34 : 30;
    const bodyRy = ducking ? 13 : 19;

    // Legs: two thin strides, alternating while running.
    context.strokeStyle = '#e8a33c';
    context.lineWidth = 4;
    context.lineCap = 'round';
    if (airborne) {
      context.beginPath();
      context.moveTo(cx - 8, feet - 6);
      context.lineTo(cx - 14, feet + 8);
      context.moveTo(cx + 8, feet - 6);
      context.lineTo(cx + 14, feet + 8);
      context.stroke();
    } else {
      context.beginPath();
      context.moveTo(cx - 8, feet - 8);
      context.lineTo(cx - 8 + legSwing, feet);
      context.moveTo(cx + 8, feet - 8);
      context.lineTo(cx + 8 - legSwing, feet);
      context.stroke();
    }

    // Tail fan: four autumn feathers fanning up behind the body.
    for (let index = 0; index < 4; index += 1) {
      const angle = -Math.PI * (0.72 + index * 0.17);
      const length = 46 - Math.abs(index - 1.5) * 7;
      context.strokeStyle = PALETTE.turkeyTail[index];
      context.lineWidth = 9;
      context.beginPath();
      context.moveTo(cx - bodyRx + 8, bodyY + 4);
      context.lineTo(cx - bodyRx + 8 + Math.cos(angle) * length, bodyY + 4 + Math.sin(angle) * length);
      context.stroke();
    }

    // Body, wing and head.
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.ellipse(cx, bodyY, bodyRx, bodyRy, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#6e3f22';
    context.beginPath();
    context.ellipse(cx - 4, bodyY + 2, 16, 10, -0.4, 0, Math.PI * 2);
    context.fill();
    const headX = cx + bodyRx - 2;
    const headY = ducking ? bodyY - 8 : bodyY - 24;
    context.fillStyle = PALETTE.turkeyHead;
    context.beginPath();
    context.arc(headX, headY, 11, 0, Math.PI * 2);
    context.fill();
    // Beak, wattle and a watchful eye.
    context.fillStyle = PALETTE.turkeyBeak;
    context.beginPath();
    context.moveTo(headX + 8, headY - 2);
    context.lineTo(headX + 20, headY + 2);
    context.lineTo(headX + 8, headY + 5);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wattle;
    context.beginPath();
    context.ellipse(headX + 4, headY + 10, 4, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#1c130c';
    context.beginPath();
    context.arc(headX + 3, headY - 3, 2.2, 0, Math.PI * 2);
    context.fill();
  }

  /** The farmer, chasing in from the left: hat, coat, boots and a pitchfork. The
      closer the chase meter, the closer he looms behind the turkey. */
  function drawFarmer(state) {
    const player = state.player;
    const farmerX = player.x - 210 + state.chase * 1.7;
    if (farmerX < -90) return;
    const feet = FIELD.groundY;
    const swing = Math.sin(player.runCycle * 6) * 8;
    context.fillStyle = PALETTE.farmerCoat;
    context.beginPath();
    context.ellipse(farmerX + 30, feet - 58, 20, 34, 0, 0, Math.PI * 2);
    context.fill();
    // Legs mid-chase.
    context.strokeStyle = '#2e2118';
    context.lineWidth = 7;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(farmerX + 24, feet - 28);
    context.lineTo(farmerX + 24 + swing, feet);
    context.moveTo(farmerX + 38, feet - 28);
    context.lineTo(farmerX + 38 - swing, feet);
    context.stroke();
    // Head and wide-brimmed hat.
    context.fillStyle = PALETTE.farmerSkin;
    context.beginPath();
    context.arc(farmerX + 34, feet - 104, 13, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.farmerHat;
    context.fillRect(farmerX + 16, feet - 116, 36, 6);
    context.fillRect(farmerX + 24, feet - 132, 20, 18);
    // Pitchfork, held high.
    context.strokeStyle = '#7a5a34';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(farmerX + 48, feet - 20);
    context.lineTo(farmerX + 62, feet - 128);
    context.stroke();
    context.strokeStyle = '#c9ced6';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(farmerX + 58, feet - 128);
    context.lineTo(farmerX + 54, feet - 146);
    context.moveTo(farmerX + 62, feet - 128);
    context.lineTo(farmerX + 62, feet - 148);
    context.moveTo(farmerX + 66, feet - 128);
    context.lineTo(farmerX + 70, feet - 146);
    context.stroke();
  }

  function drawCorn(corn) {
    const cx = corn.x + corn.width / 2;
    const cy = corn.y + corn.height / 2;
    context.fillStyle = '#7fae4c';
    context.beginPath();
    context.ellipse(cx - 10, cy + 6, 5, 12, 0.5, 0, Math.PI * 2);
    context.ellipse(cx + 10, cy + 6, 5, 12, -0.5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.corn;
    context.beginPath();
    context.ellipse(cx, cy, 9, 13, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#d9a441';
    for (let row = -1; row <= 1; row += 1) {
      context.fillRect(cx - 6, cy + row * 7 - 1, 12, 2);
    }
  }

  function drawTray(obstacle) {
    context.fillStyle = PALETTE.trayEdge;
    roundRect(obstacle.x - 3, obstacle.y - 4, obstacle.width + 6, obstacle.height + 8, 8);
    context.fill();
    context.fillStyle = PALETTE.tray;
    roundRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height, 6);
    context.fill();
    // Two drumsticks waiting on the tray — the dinner the turkey is running from.
    for (const dx of [22, 58]) {
      context.fillStyle = '#8a5230';
      context.beginPath();
      context.arc(obstacle.x + dx, obstacle.y + 22, 10, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#e8e2d5';
      context.fillRect(obstacle.x + dx + 8, obstacle.y + 18, 10, 4);
    }
  }

  function drawKnifeBlade(x, y, width, height, horizontal) {
    if (horizontal) {
      context.fillStyle = PALETTE.knifeBlade;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + width - 18, y);
      context.lineTo(x + width, y + height / 2);
      context.lineTo(x + width - 18, y + height);
      context.lineTo(x, y + height);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.knifeHandle;
      context.fillRect(x - 22, y - 2, 24, height + 4);
    } else {
      context.fillStyle = PALETTE.knifeHandle;
      context.fillRect(x + width * 0.35, y, width * 0.3, height * 0.3);
      context.fillStyle = PALETTE.knifeBlade;
      context.beginPath();
      context.moveTo(x, y + height * 0.3);
      context.lineTo(x + width, y + height * 0.3);
      context.lineTo(x + width / 2, y + height);
      context.closePath();
      context.fill();
    }
  }

  function drawHay(obstacle) {
    context.fillStyle = PALETTE.hay;
    roundRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height, 14);
    context.fill();
    context.strokeStyle = PALETTE.hayDark;
    context.lineWidth = 3;
    for (let index = 1; index <= 3; index += 1) {
      const y = obstacle.y + (obstacle.height / 4) * index;
      context.beginPath();
      context.moveTo(obstacle.x + 8, y);
      context.lineTo(obstacle.x + obstacle.width - 8, y);
      context.stroke();
    }
    context.fillStyle = '#e8b95a';
    context.font = `bold 15px ${FONT}`;
    context.textAlign = 'center';
    context.fillText('HIDE!', obstacle.x + obstacle.width / 2, obstacle.y + 22);
  }

  /** The backdrop for the stage the turkey is in: sky, far silhouettes, ground. */
  function drawScenery(state) {
    const stage = PALETTE.stages[state.stage];
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    gradient.addColorStop(0, stage.skyTop);
    gradient.addColorStop(1, stage.skyBottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);

    const scroll = state.scrollX;
    if (state.stage === 0) {
      // Farmyard: low sun, rolling hills, a fence marching past.
      context.fillStyle = '#ffdf8a';
      context.beginPath();
      context.arc(1080, 110, 52, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = stage.far;
      for (let index = 0; index < 9; index += 1) {
        const baseX = ((index * 173 - scroll * 0.25) % (FIELD.width + 200) + FIELD.width + 200) % (FIELD.width + 200) - 100;
        context.beginPath();
        context.arc(baseX, FIELD.groundY - 30, 60 + bump(index) * 50, Math.PI, 0);
        context.fill();
      }
      context.strokeStyle = '#5d3a1e';
      context.lineWidth = 6;
      for (let index = 0; index < 14; index += 1) {
        const postX = ((index * 110 - scroll * 0.6) % (FIELD.width + 120) + FIELD.width + 120) % (FIELD.width + 120) - 60;
        context.beginPath();
        context.moveTo(postX, FIELD.groundY - 58);
        context.lineTo(postX, FIELD.groundY);
        context.stroke();
      }
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(0, FIELD.groundY - 46);
      context.lineTo(FIELD.width, FIELD.groundY - 46);
      context.moveTo(0, FIELD.groundY - 26);
      context.lineTo(FIELD.width, FIELD.groundY - 26);
      context.stroke();
    } else if (state.stage === 1) {
      // Barn: dark beams overhead, a big door ahead, lanterns swaying still.
      context.fillStyle = '#2e1a10';
      context.fillRect(0, 0, FIELD.width, 120);
      context.fillStyle = stage.far;
      for (let index = 0; index < 6; index += 1) {
        const beamX = ((index * 260 - scroll * 0.35) % (FIELD.width + 260) + FIELD.width + 260) % (FIELD.width + 260) - 130;
        context.fillRect(beamX, 0, 26, 120);
      }
      context.fillStyle = '#1c1008';
      roundRect(FIELD.width - 260, 220, 220, FIELD.groundY - 220, 8);
      context.fill();
      context.strokeStyle = '#4a2c1a';
      context.lineWidth = 8;
      context.beginPath();
      context.moveTo(FIELD.width - 150, 220);
      context.lineTo(FIELD.width - 150, FIELD.groundY);
      context.stroke();
      for (let index = 0; index < 4; index += 1) {
        const lampX = ((index * 340 - scroll * 0.5) % (FIELD.width + 340) + FIELD.width + 340) % (FIELD.width + 340) - 170;
        context.fillStyle = '#ffb347';
        context.beginPath();
        context.arc(lampX, 150, 14, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = '#3a2214';
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(lampX, 120);
        context.lineTo(lampX, 136);
        context.stroke();
      }
    } else {
      // Kitchen: checkered tiles, hanging pans, and the oven's hot glow ahead.
      context.fillStyle = '#f3e2c8';
      for (let row = 0; row < 5; row += 1) {
        for (let col = 0; col < 16; col += 1) {
          if ((row + col) % 2 === 0) context.fillRect(col * 80, row * 80, 80, 80);
        }
      }
      context.fillStyle = '#8a2f1d';
      context.fillRect(0, 400, FIELD.width, 10);
      context.fillStyle = '#3a3a42';
      for (let index = 0; index < 5; index += 1) {
        const panX = ((index * 300 - scroll * 0.4) % (FIELD.width + 300) + FIELD.width + 300) % (FIELD.width + 300) - 150;
        context.beginPath();
        context.arc(panX, 130, 34, 0, Math.PI * 2);
        context.fill();
        context.fillRect(panX - 3, 60, 6, 40);
      }
      const glow = context.createRadialGradient(1150, 500, 20, 1150, 500, 260);
      glow.addColorStop(0, 'rgba(255, 140, 40, 0.55)');
      glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
      context.fillStyle = glow;
      context.fillRect(880, 240, 400, 380);
      context.fillStyle = '#2e2e34';
      roundRect(1060, 380, 170, 240, 10);
      context.fill();
      context.fillStyle = '#ff8c28';
      context.fillRect(1085, 420, 120, 90);
    }

    // Ground and its scrolling marks.
    context.fillStyle = stage.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = stage.groundTop;
    context.fillRect(0, FIELD.groundY, FIELD.width, 8);
    context.fillStyle = stage.accent;
    for (let index = 0; index < 12; index += 1) {
      const markX = ((index * 137 - scroll) % (FIELD.width + 140) + FIELD.width + 140) % (FIELD.width + 140) - 70;
      context.fillRect(markX, FIELD.groundY + 34 + bump(index) * 44, 26, 5);
    }
  }

  function drawField(state) {
    drawScenery(state);
    for (const corn of state.corns) {
      if (corn.active) drawCorn(corn);
    }
    for (const obstacle of state.obstacles) {
      if (!obstacle.active || obstacle.kind === KIND_HAY) continue;
      if (obstacle.kind === KIND_TRAY) drawTray(obstacle);
      else if (obstacle.kind === KIND_FALLING_KNIFE || obstacle.kind === KIND_STUCK_KNIFE) {
        drawKnifeBlade(obstacle.x, obstacle.y, obstacle.width, obstacle.height, false);
        if (obstacle.kind === KIND_FALLING_KNIFE) {
          context.strokeStyle = 'rgba(255,243,220,0.5)';
          context.lineWidth = 2;
          context.beginPath();
          context.moveTo(obstacle.x + obstacle.width / 2, obstacle.y - 26);
          context.lineTo(obstacle.x + obstacle.width / 2, obstacle.y - 6);
          context.stroke();
        }
      } else if (obstacle.kind === KIND_SWOOP_KNIFE) {
        drawKnifeBlade(obstacle.x, obstacle.y, obstacle.width, obstacle.height, true);
        context.strokeStyle = 'rgba(255,243,220,0.5)';
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(obstacle.x + obstacle.width + 8, obstacle.y + 4);
        context.lineTo(obstacle.x + obstacle.width + 30, obstacle.y + 4);
        context.moveTo(obstacle.x + obstacle.width + 8, obstacle.y + 12);
        context.lineTo(obstacle.x + obstacle.width + 26, obstacle.y + 12);
        context.stroke();
      }
    }
    drawFarmer(state);
    drawTurkey(state.player);
    // Hay bales screen the turkey: they are drawn last, in front of it.
    for (const obstacle of state.obstacles) {
      if (obstacle.active && obstacle.kind === KIND_HAY) drawHay(obstacle);
    }
  }

  function drawHud(state) {
    // A dark band behind the HUD so score, stage and chase stay readable on
    // every stage's sky, from golden farmyard to bright kitchen tiles.
    context.fillStyle = 'rgba(28, 19, 12, 0.5)';
    context.fillRect(0, 0, FIELD.width, 88);
    context.textBaseline = 'alphabetic';
    text(scoreLabel(state.score), 24, 46, 30, PALETTE.text, 'left');
    text(`${STAGES[state.stage].name}  ·  ${Math.floor(state.distance)}m / ${ESCAPE_DISTANCE}m`, FIELD.width / 2, 46, 26, PALETTE.text, 'center');
    // Lives as little turkey heads.
    text('LIVES', FIELD.width - 172, 46, 22, PALETTE.muted, 'left');
    for (let life = 0; life < LIVES; life += 1) {
      const x = FIELD.width - 96 + life * 30;
      context.fillStyle = life < state.lives ? PALETTE.turkeyBody : '#4a3423';
      context.beginPath();
      context.arc(x, 38, 11, 0, Math.PI * 2);
      context.fill();
      if (life < state.lives) {
        context.fillStyle = PALETTE.wattle;
        context.beginPath();
        context.arc(x + 4, 46, 3, 0, Math.PI * 2);
        context.fill();
      }
    }
    // The chase meter: how close the farmer is. It fills red as he gains.
    const barX = 24;
    const barY = 62;
    const barWidth = 260;
    const barHeight = 14;
    text('FARMER', barX, barY + 12, 16, PALETTE.muted, 'left');
    context.fillStyle = PALETTE.chaseBarBack;
    roundRect(barX + 74, barY, barWidth, barHeight, 7);
    context.fill();
    context.fillStyle = PALETTE.chaseBar;
    const fillWidth = Math.max(0, Math.min(1, state.chase / 100)) * barWidth;
    if (fillWidth > 0) {
      roundRect(barX + 74, barY, fillWidth, barHeight, 7);
      context.fill();
    }
    context.fillStyle = PALETTE.text;
    context.font = `bold 13px ${FONT}`;
    context.textAlign = 'left';
    context.fillText(state.chase >= 75 ? 'HE IS RIGHT BEHIND YOU!' : state.chase >= 50 ? 'He is gaining…' : 'Keep running!', barX + 74 + barWidth + 12, barY + 12);
  }

  function drawPanel(title, lines, prompt, titleColor) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(20, 10, 4, 0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, PANEL.width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    roundRect(x, y, PANEL.width, height, 16);
    context.stroke();
    text(title, FIELD.width / 2, y + 82, 52, titleColor ?? PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 24, PALETTE.corn, 'center');
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, outcome) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      const lines = [
        'Thanksgiving is coming. You are the dinner.',
        'Run the farmyard, slip through the barn,',
        'and escape the kitchen before the farmer catches you.',
        'Jump the oven trays, duck the carving knives,',
        'grab the corn, hide behind the hay bales.',
        '',
        'Jump: Space / ↑ / click   Duck: ↓   Pause: P   Mute: M',
        bestLabel(best),
      ];
      drawPanel('TURKEY TROT', lines, 'Press Space or click to run for your life');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The farmer waits for no turkey — but he will wait for you.'], 'Press P to keep running');
    } else if (screen === SCREEN_OVER) {
      if (outcome === 'escaped') {
        const lines = [
          finalLabel(state.score),
          `You ran ${Math.floor(state.distance)}m and made it out of the kitchen!`,
          'The farmer is still looking in the barn.',
          bestLabel(best),
        ];
        drawPanel('ESCAPED!', lines, 'Press Space or click to run again', '#7fae4c');
      } else {
        const lines = [
          finalLabel(state.score),
          `Caught after ${Math.floor(state.distance)}m — so close to the door.`,
          'The oven was already warm. Try again, faster.',
          bestLabel(best),
        ];
        drawPanel('CAUGHT!', lines, 'Press Space or click to try again', '#e5534b');
      }
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
