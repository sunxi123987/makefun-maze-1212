// Board rendering: stone floors, bevelled walls, lantern light, fog of
// the uncharted dark, and every actor drawn as a small painted figure.
// The board is the left 870px of the canvas; the chart panel lives right.

import { cellKey, clamp } from './rng.js';

export const VIEW = { w: 1280, h: 720 };
export const BOARD = { x: 16, y: 76, w: 854, h: 596 };
export const PANEL = { x: 886, y: 76, w: 378, h: 596 };

export function boardGeometry(lab) {
  const tile = Math.min(BOARD.w / lab.cols, BOARD.h / lab.rows);
  const w = tile * lab.cols;
  const h = tile * lab.rows;
  return { tile, ox: BOARD.x + (BOARD.w - w) / 2, oy: BOARD.y + (BOARD.h - h) / 2, w, h };
}
export const cellCenter = (geo, x, y) => ({ px: geo.ox + (x + 0.5) * geo.tile, py: geo.oy + (y + 0.5) * geo.tile });

function speckle(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFloors(ctx, state, geo) {
  const { lab, explored, visible } = state;
  const theme = state.level.theme;
  for (let y = 0; y < lab.rows; y++) {
    for (let x = 0; x < lab.cols; x++) {
      const px = geo.ox + x * geo.tile;
      const py = geo.oy + y * geo.tile;
      const k = cellKey(x, y);
      if (!explored.has(k)) {
        ctx.fillStyle = theme.fog;
        ctx.fillRect(px, py, geo.tile + 1, geo.tile + 1);
        continue;
      }
      ctx.fillStyle = (x + y) % 2 === 0 ? theme.floorA : theme.floorB;
      ctx.fillRect(px, py, geo.tile + 1, geo.tile + 1);
      // worn stone: two deterministic chips and a hairline crack
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(px + 3 + speckle(x, y, 1) * (geo.tile - 9), py + 3 + speckle(x, y, 2) * (geo.tile - 9), 3, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(px + 2 + speckle(x, y, 3) * (geo.tile - 8), py + 2 + speckle(x, y, 4) * (geo.tile - 8), 4, 2);
      if (!visible.has(k)) {
        ctx.fillStyle = 'rgba(10,16,38,0.20)';
        ctx.fillRect(px, py, geo.tile + 1, geo.tile + 1);
      }
    }
  }
}

function wallSegment(ctx, x1, y1, x2, y2, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawWalls(ctx, state, geo) {
  const { lab, explored } = state;
  const theme = state.level.theme;
  const t = geo.tile;
  const passes = [
    { width: Math.max(5, t * 0.24), dy: 2, alpha: 0.55, color: '#05070d' },
    { width: Math.max(4, t * 0.20), dy: 0, alpha: 1, color: theme.wall },
    { width: Math.max(1.6, t * 0.07), dy: -t * 0.055, alpha: 1, color: theme.wallTop },
  ];
  for (const pass of passes) {
    for (const cell of lab.maze.cells) {
      const px = geo.ox + cell.x * t;
      const py = geo.oy + cell.y * t + pass.dy;
      const known = explored.has(cellKey(cell.x, cell.y))
        || explored.has(cellKey(cell.x - 1, cell.y)) || explored.has(cellKey(cell.x, cell.y - 1));
      ctx.globalAlpha = known ? pass.alpha : pass.alpha * 0.24;
      if (cell.walls.n) wallSegment(ctx, px, py, px + t, py, pass.width, pass.color);
      if (cell.walls.w) wallSegment(ctx, px, py, px, py + t, pass.width, pass.color);
      if (cell.x === lab.cols - 1 && cell.walls.e) wallSegment(ctx, px + t, py, px + t, py + t, pass.width, pass.color);
      if (cell.y === lab.rows - 1 && cell.walls.s) wallSegment(ctx, px, py + t, px + t, py + t, pass.width, pass.color);
    }
  }
  ctx.globalAlpha = 1;
}

function drawGate(ctx, state, geo, gate) {
  const t = geo.tile;
  const cx = geo.ox + (gate.x + 0.5) * t;
  const cy = geo.oy + (gate.y + 0.5) * t;
  const horizontal = gate.dir === 'e' || gate.dir === 'w';
  const gx = cx + (gate.dir === 'e' ? t / 2 : gate.dir === 'w' ? -t / 2 : 0);
  const gy = cy + (gate.dir === 's' ? t / 2 : gate.dir === 'n' ? -t / 2 : 0);
  ctx.save();
  ctx.translate(gx, gy);
  if (!horizontal) ctx.rotate(Math.PI / 2);
  const w = t * 0.34;
  const h = t * 1.02;
  ctx.fillStyle = gate.locked ? gate.color.deep : 'rgba(40,44,54,0.85)';
  roundedRect(ctx, -w / 2, -h / 2, w, h, 3);
  ctx.fill();
  ctx.strokeStyle = gate.locked ? gate.color.ink : '#596274';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = gate.locked ? gate.color.ink : '#454c5c';
  ctx.lineWidth = 2.4;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 2, i * h * 0.3);
    ctx.lineTo(w / 2 - 2, i * h * 0.3);
    ctx.stroke();
  }
  if (gate.locked) {
    ctx.fillStyle = gate.color.ink;
    ctx.beginPath(); ctx.arc(0, 1, t * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#14100a';
    ctx.beginPath(); ctx.arc(0, 0, t * 0.055, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-1.4, 0, 2.8, t * 0.11);
  }
  ctx.restore();
}

function drawDawnDoor(ctx, state, geo) {
  const { lab } = state;
  const { px, py } = cellCenter(geo, lab.exit.x, lab.exit.y);
  const t = geo.tile;
  const pulse = 0.75 + Math.sin(state.clock * 2.4) * 0.25;
  const glow = ctx.createRadialGradient(px, py, 2, px, py, t * 2.6);
  glow.addColorStop(0, `rgba(255,224,140,${0.55 * pulse})`);
  glow.addColorStop(1, 'rgba(255,224,140,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - t * 2.6, py - t * 2.6, t * 5.2, t * 5.2);
  // stone arch with a sunrise inside
  ctx.fillStyle = '#2c2417';
  roundedRect(ctx, px - t * 0.42, py - t * 0.52, t * 0.84, t * 1.04, t * 0.4);
  ctx.fill();
  const dawn = ctx.createLinearGradient(px, py - t * 0.5, px, py + t * 0.5);
  dawn.addColorStop(0, '#fff3c4');
  dawn.addColorStop(0.55, '#ffc95e');
  dawn.addColorStop(1, '#ff8a3d');
  ctx.fillStyle = dawn;
  roundedRect(ctx, px - t * 0.32, py - t * 0.44, t * 0.64, t * 0.92, t * 0.32);
  ctx.fill();
  ctx.fillStyle = '#fff8dc';
  ctx.beginPath(); ctx.arc(px, py + t * 0.18, t * 0.17, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = '#ffe9a8';
  ctx.lineWidth = 2;
  roundedRect(ctx, px - t * 0.42, py - t * 0.52, t * 0.84, t * 1.04, t * 0.4);
  ctx.stroke();
  // name pennant so the way out reads at a glance, even shrunk
  ctx.font = `700 ${Math.max(11, t * 0.38)}px Georgia, serif`;
  const label = '★ DAWN DOOR — EXIT';
  const w = ctx.measureText(label).width + 16;
  const lx = clamp(px - w / 2, geo.ox + 2, geo.ox + geo.w - w - 2);
  const ly = py - t * 0.95 < geo.oy + 18 ? py + t * 0.98 : py - t * 0.95;
  ctx.fillStyle = 'rgba(24,17,6,0.88)';
  roundedRect(ctx, lx, ly - 13, w, 22, 7); ctx.fill();
  ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, lx + w / 2, ly - 1);
}

const GEM_COLORS = ['#57e6c9', '#ff7ab0', '#6db7ff', '#c99aff'];
function drawGem(ctx, px, py, t, hue, clock) {
  const bob = Math.sin(clock * 3 + px * 0.05) * 1.6;
  const s = t * 0.24;
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.fillStyle = GEM_COLORS[hue % GEM_COLORS.length];
  ctx.beginPath();
  ctx.moveTo(0, -s); ctx.lineTo(s * 0.75, 0); ctx.lineTo(0, s); ctx.lineTo(-s * 0.75, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.moveTo(0, -s); ctx.lineTo(s * 0.38, -s * 0.1); ctx.lineTo(0, s * 0.25); ctx.lineTo(-s * 0.38, -s * 0.1);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawKey(ctx, px, py, t, color, clock) {
  const bob = Math.sin(clock * 2.6 + py * 0.04) * 2;
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.rotate(-0.5);
  ctx.strokeStyle = color.ink;
  ctx.lineWidth = Math.max(2.6, t * 0.1);
  ctx.beginPath(); ctx.arc(-t * 0.16, 0, t * 0.15, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-t * 0.03, 0); ctx.lineTo(t * 0.34, 0);
  ctx.moveTo(t * 0.22, 0); ctx.lineTo(t * 0.22, t * 0.16);
  ctx.moveTo(t * 0.34, 0); ctx.lineTo(t * 0.34, t * 0.2);
  ctx.stroke();
  ctx.restore();
  ctx.font = `700 ${Math.max(10, t * 0.34)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = color.ink;
  ctx.fillText(color.name.toUpperCase(), px, py - t * 0.42);
}

function drawItems(ctx, state, geo) {
  const { lab, explored, visible } = state;
  const t = geo.tile;
  const shown = (x, y) => explored.has(cellKey(x, y));
  const lit = (x, y) => visible.has(cellKey(x, y));
  for (const torch of lab.torches) {
    if (!shown(torch.x, torch.y)) continue;
    const { px, py } = cellCenter(geo, torch.x, torch.y);
    const flame = 0.8 + Math.sin(state.clock * 9 + torch.phase) * 0.25;
    const g = ctx.createRadialGradient(px, py, 1, px, py, t * 1.15);
    g.addColorStop(0, 'rgba(255,170,70,0.16)');
    g.addColorStop(1, 'rgba(255,170,70,0)');
    ctx.fillStyle = g;
    ctx.fillRect(px - t * 1.15, py - t * 1.15, t * 2.3, t * 2.3);
    ctx.fillStyle = '#5a3d22';
    ctx.fillRect(px - 1.6, py, 3.2, t * 0.3);
    ctx.fillStyle = '#ffb35c';
    ctx.beginPath();
    ctx.ellipse(px, py - t * 0.08, t * 0.1 * flame, t * 0.17 * flame, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff0c0';
    ctx.beginPath();
    ctx.ellipse(px, py - t * 0.05, t * 0.05, t * 0.09 * flame, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const spike of lab.spikes) {
    if (!shown(spike.x, spike.y)) continue;
    const { px, py } = cellCenter(geo, spike.x, spike.y);
    const up = (Math.sin(state.clock * 2.2 + spike.phase) + 1) / 2;
    ctx.fillStyle = 'rgba(12,12,18,0.55)';
    roundedRect(ctx, px - t * 0.36, py - t * 0.3, t * 0.72, t * 0.6, 4); ctx.fill();
    ctx.fillStyle = up > 0.55 ? '#e8ecf4' : '#8b93a5';
    for (let i = -1; i <= 1; i++) {
      const h = t * (0.14 + up * 0.34);
      ctx.beginPath();
      ctx.moveTo(px + i * t * 0.22 - t * 0.09, py + t * 0.24);
      ctx.lineTo(px + i * t * 0.22, py + t * 0.24 - h);
      ctx.lineTo(px + i * t * 0.22 + t * 0.09, py + t * 0.24);
      ctx.closePath(); ctx.fill();
    }
  }
  for (const gem of lab.gems) {
    if (gem.taken || !shown(gem.x, gem.y)) continue;
    const { px, py } = cellCenter(geo, gem.x, gem.y);
    ctx.globalAlpha = lit(gem.x, gem.y) ? 1 : 0.55;
    drawGem(ctx, px, py, t, gem.hue, state.clock);
    ctx.globalAlpha = 1;
  }
  for (const oil of lab.oils) {
    if (oil.taken || !shown(oil.x, oil.y)) continue;
    const { px, py } = cellCenter(geo, oil.x, oil.y);
    ctx.fillStyle = '#7a4d16';
    roundedRect(ctx, px - t * 0.15, py - t * 0.1, t * 0.3, t * 0.4, 4); ctx.fill();
    ctx.fillStyle = '#ffb35c';
    roundedRect(ctx, px - t * 0.11, py - t * 0.02, t * 0.22, t * 0.26, 3); ctx.fill();
    ctx.fillStyle = '#3a2a12';
    ctx.fillRect(px - t * 0.06, py - t * 0.24, t * 0.12, t * 0.15);
    ctx.font = `700 ${Math.max(9, t * 0.3)}px Georgia, serif`;
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffcf8a';
    ctx.fillText('OIL', px, py - t * 0.36);
  }
  for (const heart of lab.hearts) {
    if (heart.taken || !shown(heart.x, heart.y)) continue;
    const { px, py } = cellCenter(geo, heart.x, heart.y);
    ctx.fillStyle = '#ff5d73';
    ctx.font = `${t * 0.62}px Georgia, serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('♥', px, py);
  }
  for (const chest of lab.chests) {
    if (!shown(chest.x, chest.y)) continue;
    const { px, py } = cellCenter(geo, chest.x, chest.y);
    ctx.fillStyle = chest.opened ? '#4a3826' : '#7a5327';
    roundedRect(ctx, px - t * 0.34, py - t * 0.2, t * 0.68, t * 0.44, 4); ctx.fill();
    ctx.fillStyle = chest.opened ? '#5d4730' : '#96682f';
    roundedRect(ctx, px - t * 0.34, py - t * 0.34, t * 0.68, t * 0.2, 5); ctx.fill();
    ctx.fillStyle = '#ffd34d';
    ctx.fillRect(px - 3, py - t * 0.18, 6, t * 0.2);
    if (!chest.opened) {
      ctx.font = `700 ${Math.max(9, t * 0.3)}px Georgia, serif`;
      ctx.textAlign = 'center'; ctx.fillStyle = '#ffe9a8';
      ctx.fillText('CHEST', px, py - t * 0.48);
    }
  }
  for (const key of lab.keys) {
    if (key.taken || !shown(key.x, key.y)) continue;
    const { px, py } = cellCenter(geo, key.x, key.y);
    const g = ctx.createRadialGradient(px, py, 1, px, py, t * 0.95);
    g.addColorStop(0, 'rgba(255,230,150,0.4)');
    g.addColorStop(1, 'rgba(255,230,150,0)');
    ctx.fillStyle = g;
    ctx.fillRect(px - t, py - t, t * 2, t * 2);
    drawKey(ctx, px, py, t, key.color, state.clock);
  }
}

function drawSentinel(ctx, state, geo, s) {
  const { px, py } = cellCenter(geo, s.px, s.py);
  const t = geo.tile;
  const hover = Math.sin(state.clock * 3.2 + s.px) * 2;
  ctx.save();
  ctx.translate(px, py + hover);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(0, t * 0.36, t * 0.3, t * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  const robe = ctx.createLinearGradient(0, -t * 0.45, 0, t * 0.4);
  robe.addColorStop(0, '#3b2d55');
  robe.addColorStop(1, '#171126');
  ctx.fillStyle = robe;
  ctx.beginPath();
  ctx.moveTo(0, -t * 0.5);
  ctx.quadraticCurveTo(t * 0.36, -t * 0.28, t * 0.3, t * 0.38);
  ctx.lineTo(t * 0.14, t * 0.26); ctx.lineTo(0, t * 0.4); ctx.lineTo(-t * 0.14, t * 0.26); ctx.lineTo(-t * 0.3, t * 0.38);
  ctx.quadraticCurveTo(-t * 0.36, -t * 0.28, 0, -t * 0.5);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(190,150,255,0.65)';
  ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#0b0716';
  ctx.beginPath(); ctx.ellipse(0, -t * 0.24, t * 0.17, t * 0.2, 0, 0, Math.PI * 2); ctx.fill();
  const eyeGlow = s.alert ? '#ff4757' : '#ff8a5c';
  ctx.fillStyle = eyeGlow;
  ctx.beginPath(); ctx.arc(-t * 0.07, -t * 0.25, Math.max(1.8, t * 0.045), 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(t * 0.07, -t * 0.25, Math.max(1.8, t * 0.045), 0, Math.PI * 2); ctx.fill();
  if (s.alert) {
    ctx.font = `900 ${t * 0.5}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff4757';
    ctx.fillText('!', 0, -t * 0.62);
  }
  ctx.restore();
}

function drawCartographer(ctx, state, geo) {
  const p = state.player;
  const { px, py } = cellCenter(geo, p.px, p.py);
  const t = geo.tile;
  const bob = p.moving ? Math.abs(Math.sin(state.clock * 11)) * 2.4 : Math.sin(state.clock * 2.2) * 0.8;
  if (p.invuln > 0 && Math.floor(state.clock * 14) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.save();
  ctx.translate(px, py - bob);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.ellipse(0, t * 0.38 + bob, t * 0.3, t * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  // teal travelling cloak
  const cloak = ctx.createLinearGradient(0, -t * 0.4, 0, t * 0.42);
  cloak.addColorStop(0, '#2a9d8f');
  cloak.addColorStop(1, '#14524c');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -t * 0.44);
  ctx.quadraticCurveTo(t * 0.34, -t * 0.2, t * 0.3, t * 0.4);
  ctx.lineTo(-t * 0.3, t * 0.4);
  ctx.quadraticCurveTo(-t * 0.34, -t * 0.2, 0, -t * 0.44);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(160,255,235,0.55)';
  ctx.lineWidth = 1.6; ctx.stroke();
  // map satchel with a rolled chart
  ctx.fillStyle = '#8a5a2b';
  roundedRect(ctx, -t * 0.3, t * 0.02, t * 0.2, t * 0.26, 3); ctx.fill();
  ctx.fillStyle = '#f2e3bb';
  ctx.save();
  ctx.translate(-t * 0.2, -t * 0.08);
  ctx.rotate(0.5);
  roundedRect(ctx, -2.4, -t * 0.2, 4.8, t * 0.34, 2.4); ctx.fill();
  ctx.restore();
  // hood and face
  ctx.fillStyle = '#1d6f64';
  ctx.beginPath(); ctx.arc(0, -t * 0.26, t * 0.21, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f4c99b';
  ctx.beginPath(); ctx.arc(p.facing * t * 0.03, -t * 0.23, t * 0.14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#20303a';
  ctx.beginPath(); ctx.arc(p.facing * t * 0.08 - t * 0.05, -t * 0.25, 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(p.facing * t * 0.08 + t * 0.05, -t * 0.25, 1.7, 0, Math.PI * 2); ctx.fill();
  // raised lantern on the facing side
  const lx = p.facing * t * 0.34;
  const ly = -t * 0.02 + Math.sin(state.clock * 5) * 1.2;
  ctx.strokeStyle = '#3a2c14';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(p.facing * t * 0.16, t * 0.02); ctx.lineTo(lx, ly - t * 0.14); ctx.stroke();
  ctx.fillStyle = '#2c2110';
  roundedRect(ctx, lx - t * 0.11, ly - t * 0.14, t * 0.22, t * 0.3, 3); ctx.fill();
  ctx.fillStyle = '#ffd97a';
  roundedRect(ctx, lx - t * 0.07, ly - t * 0.09, t * 0.14, t * 0.2, 2); ctx.fill();
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath(); ctx.arc(lx, ly, t * 0.045, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
  // golden compass tick pointing at the Dawn Door
  const exit = cellCenter(geo, state.lab.exit.x, state.lab.exit.y);
  const angle = Math.atan2(exit.py - py, exit.px - px);
  ctx.save();
  ctx.translate(px + Math.cos(angle) * t * 0.62, py + Math.sin(angle) * t * 0.62);
  ctx.rotate(angle);
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath();
  ctx.moveTo(7, 0); ctx.lineTo(-5, -4.6); ctx.lineTo(-2.4, 0); ctx.lineTo(-5, 4.6);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawBoard(ctx, state) {
  const geo = boardGeometry(state.lab);
  state.geo = geo;
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake * 10, (Math.random() - 0.5) * state.shake * 10);
  }
  // board frame and the dark beyond the charted stone
  ctx.fillStyle = '#0a0e1a';
  roundedRect(ctx, BOARD.x - 4, BOARD.y - 4, BOARD.w + 8, BOARD.h + 8, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,211,77,0.35)';
  ctx.lineWidth = 1.6; ctx.stroke();
  ctx.save();
  roundedRect(ctx, geo.ox - 3, geo.oy - 3, geo.w + 6, geo.h + 6, 8);
  ctx.clip();
  ctx.fillStyle = state.level.theme.fog;
  ctx.fillRect(geo.ox - 3, geo.oy - 3, geo.w + 6, geo.h + 6);
  drawFloors(ctx, state, geo);
  drawWalls(ctx, state, geo);
  for (const gate of state.lab.gates.values()) {
    if (state.explored.has(cellKey(gate.x, gate.y))) drawGate(ctx, state, geo, gate);
  }
  drawItems(ctx, state, geo);
  if (state.explored.has(cellKey(state.lab.exit.x, state.lab.exit.y))) drawDawnDoor(ctx, state, geo);
  // click-to-walk route dots
  if (state.pathQueue && state.pathQueue.length > 1) {
    ctx.fillStyle = 'rgba(255,233,168,0.85)';
    for (const step of state.pathQueue.slice(1, 26)) {
      const { px, py } = cellCenter(geo, step.x, step.y);
      ctx.beginPath(); ctx.arc(px, py, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (state.hoverCell && state.mode === 'playing') {
    const { px, py } = cellCenter(geo, state.hoverCell.x, state.hoverCell.y);
    ctx.strokeStyle = 'rgba(255,233,168,0.7)';
    ctx.lineWidth = 2;
    roundedRect(ctx, px - geo.tile / 2 + 2, py - geo.tile / 2 + 2, geo.tile - 4, geo.tile - 4, 5);
    ctx.stroke();
  }
  for (const s of state.lab.sentinels) {
    if (state.visible.has(cellKey(Math.round(s.px), Math.round(s.py))) || state.explored.has(cellKey(Math.round(s.px), Math.round(s.py)))) {
      drawSentinel(ctx, state, geo, s);
    }
  }
  drawCartographer(ctx, state, geo);
  state.particles.draw(ctx);
  // lantern light: a warm pool that shrinks as the oil runs thin
  const p = cellCenter(geo, state.player.px, state.player.py);
  const oilFrac = clamp(state.oil / state.oilMax, 0, 1);
  const radius = geo.tile * (3.1 + oilFrac * 3.4);
  const light = ctx.createRadialGradient(p.px, p.py, geo.tile * 0.4, p.px, p.py, radius);
  light.addColorStop(0, `rgba(${state.level.theme.glow},0.20)`);
  light.addColorStop(0.65, `rgba(${state.level.theme.glow},0.07)`);
  light.addColorStop(1, 'rgba(4,6,14,0.34)');
  ctx.fillStyle = light;
  ctx.fillRect(geo.ox - 3, geo.oy - 3, geo.w + 6, geo.h + 6);
  if (state.flashRed > 0) {
    ctx.fillStyle = `rgba(255,60,70,${state.flashRed * 0.22})`;
    ctx.fillRect(geo.ox - 3, geo.oy - 3, geo.w + 6, geo.h + 6);
  }
  ctx.restore();
  // toast message over the board
  if (state.message && state.clock < state.message.until) {
    ctx.font = '700 19px Georgia, serif';
    const w = ctx.measureText(state.message.text).width + 36;
    const x = BOARD.x + (BOARD.w - w) / 2;
    const y = BOARD.y + BOARD.h - 50;
    ctx.fillStyle = 'rgba(10,13,24,0.9)';
    roundedRect(ctx, x, y, w, 36, 10); ctx.fill();
    ctx.strokeStyle = state.message.color || '#ffd34d';
    ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#fff3d6';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(state.message.text, x + w / 2, y + 19);
  }
  ctx.restore();
}
