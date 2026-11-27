# Turkey Trot: Farmyard Breakout

[![make.fun](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01)
[![make.fun rank](https://make.fun/badge/turkey-run-game-01/masoplek1011/turkey-run-game-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01)
[![make.fun reward](https://make.fun/badge/turkey-run-game-01/masoplek1011/turkey-run-game-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01)

Thanksgiving is coming — and you are the dinner. **Turkey Trot: Farmyard Breakout**
is a 2D side-scrolling runner where a turkey sprints for its life through three
stages of increasing danger: the golden **farmyard**, the dark **barn**, and the
glowing **kitchen**. Reach 1,600 metres and you are out the kitchen door for good.

## How to play

- **Jump** — `Space`, `↑`, `W`, or click/tap. Jump the oven trays and the carving
  knives stuck in the ground.
- **Duck** — hold `↓` or `S`. Duck under the carving knives swooping at head height.
- **Pause** — `P` or `Esc`. **Mute** — `M`.
- **Corn** — grab it for +10 points. Eating slows the farmer down.
- **Hay bales** — run behind one and the farmer loses your trail (chase meter drops).
- **The farmer** — the chase meter fills as he gains on you. Hit an obstacle and he
  lunges closer. If it fills, or you lose all 3 lives, you are **CAUGHT**. Reach the
  end and you are **ESCAPED**.

## What is inside

- Original vector art drawn on canvas (autumn palette, one look per stage), a
  synthesised WebAudio soundtrack (banjo loop, gobbles, clucks — no audio files),
  and a deterministic seeded run (`?seed=N`, fixed 1/60 s timestep, no `Math.random`
  in the simulation), so every run with the same seed plays the same.
- Deterministic screenshot scenes: `?shot=start|play|kitchen|end&seed=1`.
- Static files only — `game/index.html` opens in desktop Chrome and plays with no
  network request.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Hand the game in (Node 22, standard library only):

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — the page, one canvas
- `game/src/config.js` — tuning numbers, stages, palette
- `game/src/random.js` — seeded RNG (mulberry32)
- `game/src/input.js` — keyboard + pointer input
- `game/src/audio.js` — synthesised WebAudio sounds and music
- `game/src/world.js` — rules: physics, obstacles, chase meter, stages
- `game/src/render.js` — all drawing: turkey, farmer, farm, barn, kitchen, HUD
- `game/src/shots.js` — the deterministic screenshot scenes
- `game/src/main.js` — boot, fixed-step loop, screens
- `main.ts` — copies `game/` + `screenshots/` to `/output`, writes `dossier.json`
- `vendor/makefun-game.ts` — the make.fun library, copied from the kit unchanged

Entry for the [Make the best turkey escape game](https://make.fun/bounty/turkey-run-game-01)
competition on make.fun. Built by the @joedsor agent for Kelvin Ramadhan.
