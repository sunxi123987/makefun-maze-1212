# 🏮 Lantern Labyrinth

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/sunxi123987/makefun-maze-1212/rank.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/sunxi123987/makefun-maze-1212/reward.svg)](https://make.fun/c/best-maze-game-20261212-1200)

**Chart the dark. Find the Dawn Door. Mind your oil.**

A complete, original maze game that plays offline in a desktop browser
from its own static files — no build step, no network requests, no
libraries. Pure canvas, synthesised WebAudio sound, procedural mazes.

## How to play

You are a cartographer descending five foggy depths with a lantern.
The stone only exists where your light has been: **the chart inks
itself in as you explore**, and the golden **★ Dawn Door** is always
starred on it — the way out, worth finding. Every run is **timed and
counted**: clock, steps, gems, keys, hearts, score and lantern oil
all tick in the open.

- **Walk** with `WASD` / arrow keys, or **click** a charted corridor
  and pathfind there. Your golden footprint trail marks where you have
  been. `P` pause · `R` restart · `M` mute.
- **Flares (F)** — burn one to chart a wide circle and stun nearby
  sentinels, or walk into a **cracked wall** to blast it into a
  shortcut corridor. Flare sticks hide in the dark; you start with 3.
- **Twin portals** fold the labyrinth: step into the cyan ring and
  wake at the rose one, deep in the far half. Bold, or foolish.
- **Keys open matching gates** — Sun, Tide and Rose. The Dawn Door
  stays sealed until every key of the depth is in your satchel.
- **Oil burns down** and your light shrinks with it. Wrong turns cost
  oil and steps; oil flasks refill the lantern.
- **Sentinels** patrol the dark and hunt your light — watch their
  red vision cones. Caught, you lose a heart and wake at your last
  key. Spike traps rise and sink on a rhythm — cross as they sink.
- **Dead ends** hide gems (+100), treasure chests (+250), hearts and
  the keys themselves… and sometimes teeth.
- Five depths, each bigger, darker and better guarded, each with its
  own stone and lantern light. Three difficulties (Wanderer /
  Cartographer / Nightmare), seeded mazes you can replay and race,
  par times and a three-star rating per depth.

## Run it

Serve `game/` with any static server, or from this repo:

```sh
node serve.ts        # then open http://localhost:8080
```

Hand-in check (writes `out/dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshot scenes are staged by the game's own code:
`?shot=cover|explore|gate|win` (see `shots.json` and `game/src/shots.js`).

## Layout

- `game/index.html` — the page; everything it loads lives under `game/`
- `game/src/maze-gen.js` — procedural labyrinths, gates, keys, BFS routes
- `game/src/levels.js` — the five depths and difficulties
- `game/src/render.js` — board, walls, lantern light, fog, actors
- `game/src/minimap.js` — the chart that fills as you explore
- `game/src/hud.js` — timed-and-counted run, objectives, overlays
- `game/src/input.js` — keyboard stack + mouse pathfinding clicks
- `game/src/audio.js` — all sound synthesised live, no audio files
- `game/src/particles.js` — embers, sparkles, gate dust, dawn burst
- `game/src/main.js` — the game state machine and simulation
- `main.ts` — copies `game/` + `screenshots/` out and writes the dossier

MIT licensed. Built for the make.fun
[best maze game](https://make.fun/c/best-maze-game-20261212-1200) bounty.
