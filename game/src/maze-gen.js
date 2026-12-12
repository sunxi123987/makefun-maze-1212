// Procedural labyrinth generation: a recursive-backtracker maze, lightly
// braided with loop passages so a wrong turn can be escaped at a price,
// then dressed with locked gates, keys, gems, oil, traps and sentinels.
// Every placement is checked against the solution path so the Dawn Door
// is always reachable and every key sits on the near side of its gate.

import { cellKey } from './rng.js';
import { GATE_COLORS } from './levels.js';

export const DIRS = [
  { id: 'n', dx: 0, dy: -1, opposite: 's' },
  { id: 'e', dx: 1, dy: 0, opposite: 'w' },
  { id: 's', dx: 0, dy: 1, opposite: 'n' },
  { id: 'w', dx: -1, dy: 0, opposite: 'e' },
];
export const dirById = (id) => DIRS.find((d) => d.id === id);
export const edgeKey = (x, y, dirId) => {
  const d = dirById(dirId);
  const a = cellKey(x, y);
  const b = cellKey(x + d.dx, y + d.dy);
  return a < b ? `${a}|${b}` : `${b}|${a}`;
};

function carvePassages(cols, rows, rng) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? null : cells[y * cols + x]);
  const stack = [at(0, 0)];
  stack[0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, next: at(cur.x + d.dx, cur.y + d.dy) }))
      .filter((o) => o.next && !o.next.seen);
    if (!options.length) { stack.pop(); continue; }
    const { d, next } = rng.pick(options);
    cur.walls[d.id] = false;
    next.walls[d.opposite] = false;
    next.seen = true;
    stack.push(next);
  }
  return { cells, at };
}

function braidLoops(maze, cols, rows, rng, amount) {
  // Knock through a few extra walls: loops reward map-reading over luck.
  const tries = Math.floor(cols * rows * amount);
  for (let i = 0; i < tries; i++) {
    const x = rng.int(0, cols - 1);
    const y = rng.int(0, rows - 1);
    const d = rng.pick(DIRS);
    const next = maze.at(x + d.dx, y + d.dy);
    if (!next) continue;
    maze.at(x, y).walls[d.id] = false;
    next.walls[d.opposite] = false;
  }
}

export function openNeighbours(maze, x, y, gates, heldKeys) {
  const cell = maze.at(x, y);
  const out = [];
  for (const d of DIRS) {
    if (cell.walls[d.id]) continue;
    const gate = gates.get(edgeKey(x, y, d.id));
    if (gate && gate.locked && !(heldKeys && heldKeys.has(gate.color.id))) continue;
    out.push({ x: x + d.dx, y: y + d.dy, dir: d.id, gate: gate || null });
  }
  return out;
}

export function bfsDistances(maze, sx, sy, gates, heldKeys) {
  const dist = new Map([[cellKey(sx, sy), 0]]);
  const queue = [{ x: sx, y: sy }];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const n of openNeighbours(maze, cur.x, cur.y, gates, heldKeys)) {
      const k = cellKey(n.x, n.y);
      if (dist.has(k)) continue;
      dist.set(k, dist.get(cellKey(cur.x, cur.y)) + 1);
      queue.push(n);
    }
  }
  return dist;
}

export function bfsPath(maze, sx, sy, tx, ty, gates, heldKeys) {
  if (sx === tx && sy === ty) return [{ x: sx, y: sy }];
  const prev = new Map([[cellKey(sx, sy), null]]);
  const queue = [{ x: sx, y: sy }];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const n of openNeighbours(maze, cur.x, cur.y, gates, heldKeys)) {
      const k = cellKey(n.x, n.y);
      if (prev.has(k)) continue;
      prev.set(k, cur);
      if (n.x === tx && n.y === ty) {
        const path = [{ x: tx, y: ty }];
        let p = cur;
        while (p) { path.unshift({ x: p.x, y: p.y }); p = prev.get(cellKey(p.x, p.y)); }
        return path;
      }
      queue.push(n);
    }
  }
  return null;
}

function farthestCell(dist) {
  let best = null;
  let bestD = -1;
  for (const [k, d] of dist) {
    if (d > bestD) { bestD = d; const [x, y] = k.split(',').map(Number); best = { x, y, d }; }
  }
  return best;
}

export function generateLabyrinth(level, rng) {
  const { cols, rows } = level;
  const maze = carvePassages(cols, rows, rng);
  braidLoops(maze, cols, rows, rng, level.braid);
  const noGates = new Map();

  const start = { x: 0, y: rows - 1 };
  const fromStart = bfsDistances(maze, start.x, start.y, noGates, null);
  const exit = farthestCell(fromStart);
  const solution = bfsPath(maze, start.x, start.y, exit.x, exit.y, noGates, null);
  const onSolution = new Set(solution.map((c) => cellKey(c.x, c.y)));

  // Locked gates straddle the solution path. ALL gates are placed first,
  // then each key hides in a dead end reachable holding only the earlier
  // keys — so the route is always solvable in order, loops included.
  const gates = new Map();
  const keys = [];
  const usedCells = new Set([cellKey(start.x, start.y), cellKey(exit.x, exit.y)]);
  const gateColors = [];
  for (let g = 0; g < level.gates; g++) {
    const at = Math.floor(solution.length * (0.35 + 0.55 * (level.gates === 1 ? 0.5 : g / (level.gates - 1 || 1))));
    const a = solution[Math.min(at, solution.length - 2)];
    const b = solution[Math.min(at + 1, solution.length - 1)];
    const dir = DIRS.find((d) => a.x + d.dx === b.x && a.y + d.dy === b.y);
    const color = GATE_COLORS[g % GATE_COLORS.length];
    gateColors.push(color);
    gates.set(edgeKey(a.x, a.y, dir.id), { x: a.x, y: a.y, dir: dir.id, color, locked: true });
  }
  for (const color of gateColors) {
    const heldSoFar = new Set(keys.map((k) => k.color.id));
    const reachable = bfsDistances(maze, start.x, start.y, gates, heldSoFar);
    const deadEnds = maze.cells.filter((c) => {
      const open = DIRS.filter((d) => !c.walls[d.id]).length;
      return open === 1 && reachable.has(cellKey(c.x, c.y)) && !usedCells.has(cellKey(c.x, c.y));
    });
    deadEnds.sort((p, q) => (reachable.get(cellKey(q.x, q.y)) || 0) - (reachable.get(cellKey(p.x, p.y)) || 0));
    const spot = deadEnds[Math.min(1, deadEnds.length - 1)] || maze.cells.find((c) => reachable.has(cellKey(c.x, c.y)) && !usedCells.has(cellKey(c.x, c.y)));
    keys.push({ x: spot.x, y: spot.y, color, taken: false });
    usedCells.add(cellKey(spot.x, spot.y));
  }

  const distAll = bfsDistances(maze, start.x, start.y, noGates, null);
  const shuffled = rng.shuffle(maze.cells);
  const takeSpot = (predicate) => {
    const spot = shuffled.find((c) => !usedCells.has(cellKey(c.x, c.y)) && predicate(c));
    if (spot) usedCells.add(cellKey(spot.x, spot.y));
    return spot || null;
  };
  const isDeadEnd = (c) => DIRS.filter((d) => !c.walls[d.id]).length === 1;

  const gems = [];
  for (let i = 0; i < level.gems; i++) {
    const spot = takeSpot((c) => (distAll.get(cellKey(c.x, c.y)) || 0) > 6 && (isDeadEnd(c) || !onSolution.has(cellKey(c.x, c.y))));
    if (spot) gems.push({ x: spot.x, y: spot.y, taken: false, hue: rng.int(0, 3) });
  }
  const chests = [];
  for (let i = 0; i < 2; i++) {
    const spot = takeSpot((c) => isDeadEnd(c) && (distAll.get(cellKey(c.x, c.y)) || 0) > 10);
    if (spot) chests.push({ x: spot.x, y: spot.y, opened: false });
  }
  const oils = [];
  for (let i = 0; i < 3; i++) {
    const spot = takeSpot((c) => (distAll.get(cellKey(c.x, c.y)) || 0) > 8);
    if (spot) oils.push({ x: spot.x, y: spot.y, taken: false });
  }
  const hearts = [];
  const heartSpot = takeSpot((c) => isDeadEnd(c) && (distAll.get(cellKey(c.x, c.y)) || 0) > 12);
  if (heartSpot) hearts.push({ x: heartSpot.x, y: heartSpot.y, taken: false });

  const spikes = [];
  for (let i = 0; i < level.spikes; i++) {
    const spot = takeSpot((c) => onSolution.has(cellKey(c.x, c.y)) && (distAll.get(cellKey(c.x, c.y)) || 0) > 8);
    if (spot) spikes.push({ x: spot.x, y: spot.y, phase: rng.range(0, Math.PI * 2) });
  }
  const torches = [];
  for (let i = 0; i < 10; i++) {
    const spot = takeSpot(() => true);
    if (spot) torches.push({ x: spot.x, y: spot.y, phase: rng.range(0, Math.PI * 2) });
    if (spot) usedCells.delete(cellKey(spot.x, spot.y)); // torches may share a cell
  }
  const sentinels = [];
  for (let i = 0; i < level.sentinels; i++) {
    const spot = takeSpot((c) => (distAll.get(cellKey(c.x, c.y)) || 0) > solution.length * 0.45);
    if (spot) sentinels.push({ x: spot.x, y: spot.y, px: spot.x, py: spot.y, tx: spot.x, ty: spot.y, wait: rng.range(0, 0.6), facing: 1, stun: 0, alert: false });
  }

  // Twin portals: one ring near the start's half, its mate deep in the
  // far half — a shortcut for the bold, a trap for the careless.
  const portals = [];
  if (level.portals) {
    const near = takeSpot((c) => {
      const d = distAll.get(cellKey(c.x, c.y)) || 0;
      return d > 5 && d < solution.length * 0.4;
    });
    const far = takeSpot((c) => (distAll.get(cellKey(c.x, c.y)) || 0) > solution.length * 0.62);
    if (near && far) {
      portals.push({ x: near.x, y: near.y, hue: '#4dd8ff', mate: 1 });
      portals.push({ x: far.x, y: far.y, hue: '#ff7ab0', mate: 0 });
    }
  }

  // Flare pickups: bright sticks that chart a wide circle, stun
  // sentinels, or blast a cracked wall into a new corridor.
  const flarePickups = [];
  for (let i = 0; i < (level.flares || 0); i++) {
    const spot = takeSpot((c) => (distAll.get(cellKey(c.x, c.y)) || 0) > 7);
    if (spot) flarePickups.push({ x: spot.x, y: spot.y, taken: false });
  }

  // Cracked walls: interior walls a flare can blast open. Opening one
  // only ever adds a passage, so the labyrinth stays solvable; the
  // best cracks join two far-apart corridors into a real shortcut.
  const cracked = new Map();
  const crackCandidates = [];
  for (const cell of maze.cells) {
    for (const d of DIRS) {
      if (!cell.walls[d.id]) continue;
      const next = maze.at(cell.x + d.dx, cell.y + d.dy);
      if (!next) continue;
      const key = edgeKey(cell.x, cell.y, d.id);
      if (gates.has(key)) continue;
      const da = distAll.get(cellKey(cell.x, cell.y)) || 0;
      const db = distAll.get(cellKey(next.x, next.y)) || 0;
      crackCandidates.push({ key, x: cell.x, y: cell.y, dir: d.id, gain: Math.abs(da - db) });
    }
  }
  crackCandidates.sort((a, b) => b.gain - a.gain);
  for (const cand of crackCandidates) {
    if (cracked.size >= (level.cracks || 0)) break;
    if (cand.gain < 6) break;
    // keep cracks spread out, not clustered on one wall run
    let crowded = false;
    for (const placed of cracked.values()) {
      if (Math.abs(placed.x - cand.x) + Math.abs(placed.y - cand.y) < 5) { crowded = true; break; }
    }
    if (!crowded) cracked.set(cand.key, { x: cand.x, y: cand.y, dir: cand.dir, open: false });
  }

  return { cols, rows, maze, start, exit, solution, gates, keys, gems, chests, oils, hearts, spikes, torches, sentinels, portals, flarePickups, cracked };
}
