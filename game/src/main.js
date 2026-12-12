// Lantern Labyrinth — a cartographer, a lantern, five foggy depths.
// Walk with WASD/arrows or click a corridor to pathfind; your golden
// trail marks the way back. The chart fills as you explore; keys open
// matching gates; twin portals fold the stone; flares (F) chart wide,
// stun sentinels and blast cracked walls; oil burns down while
// sentinels hunt your light. Reach the Dawn Door with every key.

import { makeRng, clamp, cellKey } from './rng.js';
import { LEVELS, DIFFICULTIES } from './levels.js';
import { generateLabyrinth, bfsPath, openNeighbours, dirById, edgeKey } from './maze-gen.js';
import { SoundBank } from './audio.js';
import { ParticleField } from './particles.js';
import { drawBoard, boardGeometry, cellCenter } from './render.js';
import { drawTopBar, drawSidePanel, drawBottomStrip, drawTitleOverlay, drawPauseOverlay, drawEndOverlay } from './hud.js';
import { InputRig } from './input.js';
import { stageShot } from './shots.js';

const SEED_WORDS = ['ember', 'tide', 'violet', 'moss', 'crown', 'lantern', 'chart', 'dawn', 'sable', 'amber'];

class LanternLabyrinth {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.state = {
      mode: 'title', clock: 0, frozen: false,
      mouse: { x: -99, y: -99 }, buttons: [], hoverCell: null,
      particles: new ParticleField(), sound: new SoundBank(),
      difficulty: 'cartographer', levelIndex: 0,
      seedWord: `${SEED_WORDS[Math.floor(Math.random() * SEED_WORDS.length)]}-${Math.floor(Math.random() * 900 + 100)}`,
      message: null, shake: 0, flashRed: 0, pathQueue: [],
    };
    this.input = new InputRig(canvas, this.state, {
      onFlareKey: () => this.throwFlare(),
      onPauseKey: () => this.togglePause(),
      onRestartKey: () => { if (this.state.mode !== 'title') this.startRun(this.state.levelIndex, this.state.difficulty, this.state.seedWord); },
      onMuteKey: () => this.toggleMute(),
      onConfirmKey: () => this.confirm(),
      onHover: (pos) => this.updateHover(pos),
      onClick: (pos) => this.handleClick(pos),
    });
    const params = new URLSearchParams(window.location.search);
    if (params.get('seed')) this.state.seedWord = params.get('seed');
    this.startRun(0, this.state.difficulty, this.state.seedWord);
    this.state.mode = 'title';
    const shot = params.get('shot');
    if (shot && stageShot(this, shot)) {
      this.state.mode = shot === 'win' ? 'won' : 'playing';
    }
    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.frame(t));
  }

  // ---- run setup -------------------------------------------------------
  startRun(levelIndex, difficulty, seedWord) {
    const s = this.state;
    s.levelIndex = clamp(levelIndex, 0, LEVELS.length - 1);
    s.level = LEVELS[s.levelIndex];
    s.difficulty = difficulty;
    s.seedWord = seedWord;
    const rng = makeRng(`${seedWord}-depth-${s.levelIndex}`);
    s.lab = generateLabyrinth(s.level, rng);
    const diff = DIFFICULTIES[difficulty];
    s.player = {
      x: s.lab.start.x, y: s.lab.start.y,
      px: s.lab.start.x, py: s.lab.start.y,
      tx: null, ty: null, facing: 1, moving: false, invuln: 0,
    };
    s.checkpoint = { ...s.lab.start };
    s.explored = new Set();
    s.visible = new Set();
    s.heldKeys = new Set();
    s.keysCollected = 0;
    s.gemsCollected = 0;
    s.chestScore = 0;
    s.timeBonus = 0;
    s.steps = 0;
    s.elapsed = 0;
    s.oilMax = s.level.oil;
    s.oil = s.level.oil;
    s.maxHearts = diff.hearts;
    s.hearts = diff.hearts;
    s.score = 0;
    s.exploredPct = 0;
    s.pathQueue = [];
    s.trail = [{ x: s.lab.start.x, y: s.lab.start.y }];
    s.popups = [];
    s.flares = 3;
    s.flareFx = null;
    s.portalCooldown = false;
    s.message = null;
    s.shake = 0;
    s.flashRed = 0;
    s.lowOilWarned = false;
    s.bumpCooldown = 0;
    s.sentinelWarnCooldown = 0;
    s.mode = 'playing';
    this.revealAround(s.player.x, s.player.y, 3);
    this.refreshDerived();
  }

  revealAround(cx, cy, radius) {
    const s = this.state;
    for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y++) {
      for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x++) {
        if (x < 0 || y < 0 || x >= s.lab.cols || y >= s.lab.rows) continue;
        if (Math.hypot(x - cx, y - cy) <= radius + 0.35) s.explored.add(cellKey(x, y));
      }
    }
  }

  refreshDerived() {
    const s = this.state;
    s.visible = new Set();
    const radius = 2.6 + clamp(s.oil / s.oilMax, 0, 1) * 1.6;
    for (let y = Math.floor(s.player.py - radius); y <= Math.ceil(s.player.py + radius); y++) {
      for (let x = Math.floor(s.player.px - radius); x <= Math.ceil(s.player.px + radius); x++) {
        if (x < 0 || y < 0 || x >= s.lab.cols || y >= s.lab.rows) continue;
        if (Math.hypot(x - s.player.px, y - s.player.py) <= radius + 0.35) {
          s.visible.add(cellKey(x, y));
          s.explored.add(cellKey(x, y));
        }
      }
    }
    s.exploredPct = (s.explored.size / (s.lab.cols * s.lab.rows)) * 100;
    if (s.mode !== 'won') {
      s.score = s.gemsCollected * 100 + s.chestScore + Math.round(s.exploredPct) * 4;
    }
  }

  toast(text, color = '#ffd34d', seconds = 2.6) {
    this.state.message = { text, color, until: this.state.clock + seconds };
  }

  popup(x, y, text, color = '#ffe9a8') {
    this.state.popups.push({ x, y, text, color, age: 0 });
    if (this.state.popups.length > 14) this.state.popups.shift();
  }

  // F: burn a flare — chart a wide circle, stun nearby sentinels.
  // (Walking into a cracked wall spends the flare on blasting it.)
  throwFlare() {
    const s = this.state;
    if (s.mode !== 'playing') return;
    s.sound.wake();
    if (s.flares <= 0) {
      this.toast('✦ No flares left — dead ends hide more.', '#93a4c9', 2.2);
      return;
    }
    s.flares--;
    s.flareFx = { x: s.player.px, y: s.player.py, age: 0 };
    this.revealAround(s.player.x, s.player.y, 5.5);
    let stunned = 0;
    for (const sentinel of s.lab.sentinels) {
      if (Math.hypot(sentinel.px - s.player.px, sentinel.py - s.player.py) <= 4.5) {
        sentinel.stun = 2.4; sentinel.alert = false; stunned++;
      }
    }
    const geo = boardGeometry(s.lab);
    const here = cellCenter(geo, s.player.px, s.player.py);
    s.particles.ring(here.px, here.py, '#fff3c4');
    s.particles.burst(here.px, here.py, { count: 40, color: '#ffd97a', speed: 170, life: 0.9 });
    s.sound.flare();
    this.toast(stunned ? `✦ Flare! The chart blooms — ${stunned} sentinel(s) stunned.` : '✦ Flare! The chart blooms wide.', '#fff3c4', 2.4);
    this.refreshDerived();
  }

  // ---- staging helpers (also handy for debugging) ----------------------
  claimKeys(count) {
    const s = this.state;
    s.lab.keys.slice(0, count).forEach((key) => {
      key.taken = true;
      s.heldKeys.add(key.color.id);
    });
    s.keysCollected = count;
    let opened = 0;
    for (const gate of s.lab.gates.values()) {
      if (opened < count && s.heldKeys.has(gate.color.id)) { gate.locked = false; opened++; }
    }
  }

  markGemsTaken(count) {
    const s = this.state;
    s.lab.gems.slice(0, count).forEach((gem) => { gem.taken = true; });
    s.gemsCollected = count;
    s.chestScore = count >= 7 ? 250 : 0;
    const chest = s.lab.chests[0];
    if (chest && count >= 7) chest.opened = true;
  }

  revealAlongSolution(fraction, radius) {
    const s = this.state;
    const upto = Math.floor(s.lab.solution.length * fraction);
    s.lab.solution.forEach((cell, i) => {
      if (i <= upto) this.revealAround(cell.x, cell.y, radius);
      else s.explored.add(cellKey(cell.x, cell.y)); // the charted route to the door
    });
    this.revealAround(s.lab.exit.x, s.lab.exit.y, 1);
  }

  placePlayerOnSolution(fraction) {
    const s = this.state;
    const cell = s.lab.solution[Math.min(s.lab.solution.length - 1, Math.floor(s.lab.solution.length * fraction))];
    Object.assign(s.player, { x: cell.x, y: cell.y, px: cell.x, py: cell.y, tx: null, ty: null });
    this.revealAround(cell.x, cell.y, 3);
  }

  placePlayerNearCenter(loFrac, hiFrac) {
    const s = this.state;
    const sol = s.lab.solution;
    let best = sol[Math.floor(sol.length * loFrac)];
    let bestScore = Infinity;
    sol.forEach((cell, i) => {
      const frac = i / sol.length;
      if (frac < loFrac || frac > hiFrac) return;
      const score = Math.hypot(cell.x - s.lab.cols / 2, cell.y - s.lab.rows / 2);
      if (score < bestScore) { bestScore = score; best = cell; }
    });
    Object.assign(s.player, { x: best.x, y: best.y, px: best.x, py: best.y, tx: null, ty: null });
    this.revealAround(best.x, best.y, 3);
  }

  placePlayerAtExit() {
    const s = this.state;
    Object.assign(s.player, { x: s.lab.exit.x, y: s.lab.exit.y, px: s.lab.exit.x, py: s.lab.exit.y, tx: null, ty: null });
  }

  revealAroundKey(index) {
    const key = this.state.lab.keys[index];
    if (key) this.revealAround(key.x, key.y, 1);
  }

  revealEverything() {
    const s = this.state;
    for (const cell of s.lab.maze.cells) s.explored.add(cellKey(cell.x, cell.y));
  }

  moveSentinelNearPlayer(index, cellsAway) {
    const s = this.state;
    const sentinel = s.lab.sentinels[index];
    if (!sentinel) return;
    const idx = s.lab.solution.findIndex((c) => c.x === s.player.x && c.y === s.player.y);
    const spot = s.lab.solution[clamp(idx + cellsAway, 0, s.lab.solution.length - 1)] || s.player;
    Object.assign(sentinel, { x: spot.x, y: spot.y, px: spot.x, py: spot.y, tx: spot.x, ty: spot.y, alert: cellsAway <= 3 });
    this.revealAround(spot.x, spot.y, 1);
  }

  seedTrailAlongSolution(fraction) {
    const s = this.state;
    let upto = Math.floor(s.lab.solution.length * fraction);
    const atPlayer = s.lab.solution.findIndex((c) => c.x === s.player.x && c.y === s.player.y);
    if (atPlayer >= 0) upto = atPlayer;
    s.trail = s.lab.solution.slice(0, upto + 1).map((c) => ({ x: c.x, y: c.y }));
  }

  stageFlareFx() {
    const s = this.state;
    s.flareFx = { x: s.player.px, y: s.player.py, age: 0.32 };
    s.flares = 2;
  }

  setRunStats({ elapsed, steps, oil, hearts }) {
    Object.assign(this.state, { elapsed, steps, oil, hearts });
  }

  // ---- interaction -----------------------------------------------------
  toggleMute() {
    const s = this.state;
    s.sound.wake();
    s.sound.setMuted(!s.sound.muted);
  }

  togglePause() {
    const s = this.state;
    if (s.mode === 'playing') s.mode = 'paused';
    else if (s.mode === 'paused') s.mode = 'playing';
  }

  confirm() {
    const s = this.state;
    s.sound.wake();
    if (s.mode === 'title') this.beginDescent();
    else if (s.mode === 'won' && s.levelIndex < LEVELS.length - 1) this.startRun(s.levelIndex + 1, s.difficulty, s.seedWord);
    else if (s.mode === 'won' || s.mode === 'lost') this.startRun(s.levelIndex, s.difficulty, s.seedWord);
    else if (s.mode === 'paused') s.mode = 'playing';
  }

  beginDescent() {
    const s = this.state;
    s.sound.wake();
    s.sound.startDrone();
    s.sound.click();
    this.startRun(s.levelIndex, s.difficulty, s.seedWord);
    this.toast(`🏮 ${s.level.name} — find the ${s.lab.keys.map((k) => k.color.name).join(' and ')}!`, '#ffd34d', 3.4);
  }

  updateHover(pos) {
    const s = this.state;
    if (!s.geo) { s.hoverCell = null; return; }
    const x = Math.floor((pos.x - s.geo.ox) / s.geo.tile);
    const y = Math.floor((pos.y - s.geo.oy) / s.geo.tile);
    s.hoverCell = (x >= 0 && y >= 0 && x < s.lab.cols && y < s.lab.rows) ? { x, y } : null;
  }

  handleClick(pos) {
    const s = this.state;
    s.sound.wake();
    const button = [...s.buttons].reverse().find((b) => pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h);
    if (button) { this.pressButton(button.id); return; }
    if (s.mode !== 'playing' || !s.hoverCell) return;
    const target = s.hoverCell;
    if (!s.explored.has(cellKey(target.x, target.y))) {
      this.toast('🌑 Uncharted dark — walk your lantern closer first.', '#93a4c9');
      return;
    }
    const fromX = s.player.tx ?? s.player.x;
    const fromY = s.player.ty ?? s.player.y;
    const path = bfsPath(s.lab.maze, fromX, fromY, target.x, target.y, s.lab.gates, s.heldKeys);
    if (path && path.length > 1) {
      s.pathQueue = path.slice(1);
      s.sound.click();
    } else if (target.x !== s.player.x || target.y !== s.player.y) {
      this.toast('🧱 No charted route there — a gate may bar the way.', '#ffb35c');
    }
  }

  pressButton(id) {
    const s = this.state;
    s.sound.wake();
    s.sound.click();
    if (id === 'mute') this.toggleMute();
    else if (id === 'pause') this.togglePause();
    else if (id === 'restart') this.startRun(s.levelIndex, s.difficulty, s.seedWord);
    else if (id === 'menu') { s.mode = 'title'; }
    else if (id === 'start') this.beginDescent();
    else if (id === 'next') this.startRun(s.levelIndex + 1, s.difficulty, s.seedWord);
    else if (id.startsWith('difficulty:')) {
      s.difficulty = id.split(':')[1];
      this.startRun(s.levelIndex, s.difficulty, s.seedWord);
      s.mode = 'title';
    } else if (id.startsWith('level:')) {
      this.startRun(Number(id.split(':')[1]), s.difficulty, s.seedWord);
      s.mode = 'title';
    }
  }

  // ---- simulation ------------------------------------------------------
  tryStep(dirId) {
    const s = this.state;
    const p = s.player;
    const cell = s.lab.maze.at(p.x, p.y);
    const d = dirById(dirId);
    if (d.dx !== 0) p.facing = d.dx;
    if (cell.walls[dirId]) {
      const crack = s.lab.cracked.get(edgeKey(p.x, p.y, dirId));
      if (crack && !crack.open) {
        if (s.flares > 0) {
          s.flares--;
          crack.open = true;
          cell.walls[dirId] = false;
          const other = s.lab.maze.at(p.x + d.dx, p.y + d.dy);
          if (other) other.walls[d.opposite] = false;
          s.shake = 0.8;
          s.sound.blast();
          const geo = boardGeometry(s.lab);
          const mid = cellCenter(geo, p.x + d.dx / 2, p.y + d.dy / 2);
          s.particles.burst(mid.px, mid.py, { count: 46, color: '#c9a876', speed: 160, life: 0.9 });
          this.revealAround(p.x + d.dx, p.y + d.dy, 2.5);
          this.toast('💥 Flare blast — the cracked wall crumbles into a shortcut!', '#ffcf8a', 3);
          this.refreshDerived();
        } else if (s.bumpCooldown <= 0) {
          s.sound.bump(); s.bumpCooldown = 0.4;
          this.toast('🧱 A cracked wall — a flare (F) would blast it open.', '#ffcf8a', 2.6);
        }
        return false;
      }
      if (s.bumpCooldown <= 0) { s.sound.bump(); s.bumpCooldown = 0.28; }
      return false;
    }
    const gate = s.lab.gates.get(edgeKey(p.x, p.y, dirId));
    if (gate && gate.locked) {
      if (!s.heldKeys.has(gate.color.id)) {
        if (s.bumpCooldown <= 0) {
          s.sound.bump();
          s.bumpCooldown = 0.4;
          this.toast(`🔒 Locked gate — it wants the ${gate.color.name}.`, gate.color.ink);
        }
        return false;
      }
      gate.locked = false;
      s.sound.gate();
      s.checkpoint = { x: p.x, y: p.y };
      const geo = boardGeometry(s.lab);
      const mid = cellCenter(geo, p.x + d.dx / 2, p.y + d.dy / 2);
      s.particles.burst(mid.px, mid.py, { count: 26, color: gate.color.ink, speed: 110 });
      this.toast(`🗝 The ${gate.color.name} turns — gate open!`, gate.color.ink, 3);
    }
    p.tx = p.x + d.dx;
    p.ty = p.y + d.dy;
    return true;
  }

  arriveAtCell() {
    const s = this.state;
    const p = s.player;
    p.x = p.tx; p.y = p.ty; p.tx = null; p.ty = null;
    s.steps++;
    const lastTrail = s.trail[s.trail.length - 1];
    if (!lastTrail || lastTrail.x !== p.x || lastTrail.y !== p.y) {
      s.trail.push({ x: p.x, y: p.y });
      if (s.trail.length > 260) s.trail.shift();
    }
    s.sound.step();
    this.revealAround(p.x, p.y, 3);
    const geo = boardGeometry(s.lab);
    const here = cellCenter(geo, p.x, p.y);

    for (const gem of s.lab.gems) {
      if (!gem.taken && gem.x === p.x && gem.y === p.y) {
        gem.taken = true;
        s.gemsCollected++;
        s.sound.gem(s.gemsCollected % 6);
        s.particles.burst(here.px, here.py, { count: 14, color: '#57e6c9', speed: 80 });
        this.popup(p.x, p.y, '+100', '#57e6c9');
        this.toast(`◆ Gem gathered (${s.gemsCollected}/${s.lab.gems.length}) +100`, '#57e6c9', 1.6);
      }
    }
    for (const key of s.lab.keys) {
      if (!key.taken && key.x === p.x && key.y === p.y) {
        key.taken = true;
        s.heldKeys.add(key.color.id);
        s.keysCollected++;
        s.checkpoint = { x: p.x, y: p.y };
        s.sound.key();
        s.particles.ring(here.px, here.py, key.color.ink);
        this.toast(`🗝 ${key.color.name} claimed! (${s.keysCollected}/${s.lab.keys.length})`, key.color.ink, 3);
      }
    }
    for (const oil of s.lab.oils) {
      if (!oil.taken && oil.x === p.x && oil.y === p.y) {
        oil.taken = true;
        s.oil = Math.min(s.oilMax, s.oil + 45);
        s.lowOilWarned = false;
        s.sound.oil();
        s.particles.burst(here.px, here.py, { count: 16, color: '#ffb35c', speed: 70 });
        this.toast('🪔 Oil flask — lantern refilled +45s', '#ffb35c', 2);
      }
    }
    for (const heart of s.lab.hearts) {
      if (!heart.taken && heart.x === p.x && heart.y === p.y) {
        heart.taken = true;
        s.hearts = Math.min(s.maxHearts, s.hearts + 1);
        s.sound.heart();
        this.toast('♥ A warm heart — +1', '#ff8a9a', 2);
      }
    }
    for (const chest of s.lab.chests) {
      if (!chest.opened && chest.x === p.x && chest.y === p.y) {
        chest.opened = true;
        s.chestScore += 250;
        s.sound.chest();
        s.particles.burst(here.px, here.py, { count: 34, color: '#ffd34d', speed: 130 });
        this.popup(p.x, p.y, '+250', '#ffd34d');
        this.toast('🎁 Treasure chest! +250', '#ffd34d', 2.6);
      }
    }
    for (const spike of s.lab.spikes) {
      const up = (Math.sin(s.clock * 2.2 + spike.phase) + 1) / 2;
      if (spike.x === p.x && spike.y === p.y && up > 0.55 && p.invuln <= 0) {
        s.sound.spike();
        this.takeDamage('⚠ Spikes! Watch their rhythm and cross as they sink.');
      }
    }
    for (const flare of s.lab.flarePickups) {
      if (!flare.taken && flare.x === p.x && flare.y === p.y) {
        flare.taken = true;
        s.flares++;
        s.sound.oil();
        s.particles.burst(here.px, here.py, { count: 18, color: '#fff3c4', speed: 90 });
        this.popup(p.x, p.y, '✦ +1 FLARE', '#fff3c4');
        this.toast(`✦ Flare stick pocketed (${s.flares}) — press F to burn one.`, '#fff3c4', 2.4);
      }
    }
    const portal = s.lab.portals.find((pt) => pt.x === p.x && pt.y === p.y);
    if (portal && !s.portalCooldown) {
      const mate = s.lab.portals[portal.mate];
      s.portalCooldown = true;
      s.pathQueue = [];
      s.particles.ring(here.px, here.py, portal.hue);
      Object.assign(p, { x: mate.x, y: mate.y, px: mate.x, py: mate.y, tx: null, ty: null });
      s.trail.push({ x: mate.x, y: mate.y });
      const there = cellCenter(geo, mate.x, mate.y);
      s.particles.ring(there.px, there.py, mate.hue);
      s.particles.burst(there.px, there.py, { count: 30, color: mate.hue, speed: 120 });
      s.sound.portal();
      this.revealAround(mate.x, mate.y, 3.5);
      this.toast('🌀 The twin portal folds the labyrinth — where are you now?', mate.hue, 2.8);
    } else if (!portal) {
      s.portalCooldown = false;
    }
    if (p.x === s.lab.exit.x && p.y === s.lab.exit.y) {
      if (s.keysCollected >= s.lab.keys.length) this.finishWin();
      else this.toast(`🌅 The Dawn Door is sealed — ${s.lab.keys.length - s.keysCollected} key(s) still missing.`, '#ffd34d', 3);
    }
    this.refreshDerived();
  }

  takeDamage(reason) {
    const s = this.state;
    s.hearts--;
    s.flashRed = 1;
    s.shake = 1;
    s.sound.hurt();
    s.player.invuln = 2.5;
    s.pathQueue = [];
    if (s.hearts <= 0) {
      this.finishLose('The sentinels snuffed your lantern.');
      return;
    }
    this.toast(`${reason} (${s.hearts} ♥ left)`, '#ff8a9a', 2.8);
  }

  finishWin() {
    const s = this.state;
    if (s.mode === 'won') return;
    s.mode = 'won';
    s.timeBonus = Math.max(0, Math.round((s.level.parSeconds - s.elapsed) * 5));
    s.score = s.gemsCollected * 100 + s.chestScore + Math.round(s.exploredPct) * 4 + s.timeBonus + s.hearts * 150;
    s.sound.win();
    const geo = boardGeometry(s.lab);
    const door = cellCenter(geo, s.lab.exit.x, s.lab.exit.y);
    s.particles.ring(door.px, door.py, '#ffd34d');
    s.particles.burst(door.px, door.py, { count: 60, color: '#ffe9a8', speed: 190, life: 1.1 });
  }

  finishLose(reason) {
    const s = this.state;
    s.mode = 'lost';
    s.loseReason = reason;
    s.sound.lose();
  }

  updatePlayer(dt) {
    const s = this.state;
    const p = s.player;
    if (p.tx === null) {
      const dir = this.input.direction;
      if (dir) {
        s.pathQueue = [];
        this.tryStep(dir);
      } else if (s.pathQueue.length) {
        const next = s.pathQueue[0];
        const dirId = next.x > p.x ? 'e' : next.x < p.x ? 'w' : next.y > p.y ? 's' : 'n';
        if (this.tryStep(dirId)) s.pathQueue.shift();
        else s.pathQueue = [];
      }
    }
    p.moving = p.tx !== null;
    if (p.tx !== null) {
      const speed = 5.4 * dt;
      const dx = p.tx - p.px;
      const dy = p.ty - p.py;
      const dist = Math.hypot(dx, dy);
      if (dist <= speed) {
        p.px = p.tx; p.py = p.ty;
        this.arriveAtCell();
      } else {
        p.px += (dx / dist) * speed;
        p.py += (dy / dist) * speed;
      }
    }
    if (p.invuln > 0) p.invuln -= dt;
  }

  updateSentinels(dt) {
    const s = this.state;
    const diff = DIFFICULTIES[s.difficulty];
    const allKeys = new Set(s.lab.keys.map((k) => k.color.id));
    for (const sentinel of s.lab.sentinels) {
      if (sentinel.stun > 0) { sentinel.stun -= dt; continue; }
      const dx = sentinel.tx - sentinel.px;
      const dy = sentinel.ty - sentinel.py;
      const dist = Math.hypot(dx, dy);
      const speed = diff.sentinelSpeed * dt * (sentinel.alert ? 1.18 : 0.8);
      if (dist <= Math.max(speed, 0.001)) {
        sentinel.px = sentinel.tx; sentinel.py = sentinel.ty;
        sentinel.x = sentinel.tx; sentinel.y = sentinel.ty;
        const toPlayer = Math.hypot(s.player.x - sentinel.x, s.player.y - sentinel.y);
        sentinel.alert = toPlayer <= 5.5;
        let next = null;
        if (sentinel.alert) {
          const path = bfsPath(s.lab.maze, sentinel.x, sentinel.y, s.player.x, s.player.y, s.lab.gates, allKeys);
          if (path && path.length > 1) next = path[1];
        }
        if (!next) {
          const options = openNeighbours(s.lab.maze, sentinel.x, sentinel.y, s.lab.gates, allKeys);
          if (options.length) next = options[Math.floor(Math.random() * options.length)];
        }
        if (next) { sentinel.tx = next.x; sentinel.ty = next.y; }
      } else {
        sentinel.px += (dx / dist) * speed;
        sentinel.py += (dy / dist) * speed;
      }
      const touch = Math.hypot(s.player.px - sentinel.px, s.player.py - sentinel.py);
      if (touch < 0.45 && s.player.invuln <= 0 && s.mode === 'playing') {
        this.takeDamage('👁 A sentinel caught you! Back to your last key.');
        if (s.mode === 'playing') {
          Object.assign(s.player, {
            x: s.checkpoint.x, y: s.checkpoint.y,
            px: s.checkpoint.x, py: s.checkpoint.y, tx: null, ty: null,
          });
          this.revealAround(s.player.x, s.player.y, 3);
        }
      }
      if (sentinel.alert && s.sentinelWarnCooldown <= 0) {
        s.sound.sentinelNear();
        s.sentinelWarnCooldown = 2.4;
      }
    }
  }

  update(dt) {
    const s = this.state;
    if (s.frozen) return;
    s.clock += dt;
    s.shake = Math.max(0, s.shake - dt * 3);
    s.flashRed = Math.max(0, s.flashRed - dt * 2.2);
    s.bumpCooldown = Math.max(0, s.bumpCooldown - dt);
    s.sentinelWarnCooldown = Math.max(0, s.sentinelWarnCooldown - dt);
    s.particles.update(dt);
    for (const pop of s.popups) pop.age += dt;
    s.popups = s.popups.filter((pop) => pop.age < 1.15);
    if (s.flareFx) { s.flareFx.age += dt; if (s.flareFx.age > 0.9) s.flareFx = null; }
    if (s.mode === 'playing') {
      s.elapsed += dt;
      s.oil -= dt * DIFFICULTIES[s.difficulty].oilDrain;
      if (s.oil <= s.oilMax * 0.25 && !s.lowOilWarned) {
        s.lowOilWarned = true;
        this.toast('🪔 Oil running dry — find a flask or the door!', '#ff8a5c', 3.2);
      }
      if (s.oil <= 0) {
        s.oil = 0;
        this.finishLose('Your oil ran out and the dark closed in.');
      }
      this.updatePlayer(dt);
      this.updateSentinels(dt);
      if (Math.random() < 0.35) {
        const geo = boardGeometry(s.lab);
        const here = cellCenter(geo, s.player.px, s.player.py);
        s.particles.ember(here.px + s.player.facing * geo.tile * 0.34, here.py - 4);
      }
      this.refreshDerived();
    }
  }

  frame(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.update(dt);
    const s = this.state;
    const ctx = this.ctx;
    s.buttons = [];
    const bg = ctx.createLinearGradient(0, 0, 0, 720);
    bg.addColorStop(0, '#0b1020');
    bg.addColorStop(1, '#070a14');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1280, 720);
    // faint starfield of dust motes over the whole scene
    ctx.fillStyle = 'rgba(255,240,200,0.16)';
    for (let i = 0; i < 46; i++) {
      const x = ((i * 173.3 + s.clock * (4 + (i % 5))) % 1300) - 10;
      const y = (i * 97.7) % 720;
      ctx.fillRect(x, y, 1.6, 1.6);
    }
    drawBoard(ctx, s);
    drawTopBar(ctx, s);
    drawSidePanel(ctx, s);
    drawBottomStrip(ctx, s);
    if (s.mode === 'title') drawTitleOverlay(ctx, s);
    else if (s.mode === 'paused') drawPauseOverlay(ctx, s);
    else if (s.mode === 'won' || s.mode === 'lost') drawEndOverlay(ctx, s);
    const status = document.getElementById('status');
    if (status) {
      status.textContent = `${s.level.name}. Time ${Math.floor(s.elapsed)} seconds, ${s.steps} steps, ${s.gemsCollected} gems, ${s.keysCollected} keys, ${Math.round(s.exploredPct)} percent charted.`;
    }
    window.__shotReady = true;
    requestAnimationFrame((t) => this.frame(t));
  }
}

new LanternLabyrinth(document.getElementById('game'));
