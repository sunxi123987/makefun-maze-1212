// Board rendering: worn stone floors, bevelled walls with junction
// pillars, mist instead of black fog, a golden footprint trail, twin
// portals, cracked walls, sentinel vision cones and a Dawn Door with
// a pillar of light. The board is the left ~890px; the chart lives right.

import { cellKey, clamp } from './rng.js';

export const VIEW = { w: 1280, h: 720 };
export const BOARD = { x: 16, y: 76, w: 886, h: 596 };
export const PANEL = { x: 918, y: 76, w: 346, h: 596 };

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
  const t = geo.tile;
  for (let y = 0; y < lab.rows; y++) {
    for (let x = 0; x < lab.cols; x++) {
      const px = geo.ox + x * t;
      const py = geo.oy + y * t;
      const k = cellKey(x, y);
      if (!explored.has(k)) {
        // uncharted mist: deep stone silhouettes, never a black hole
        ctx.fillStyle = theme.fog;
        ctx.fillRect(px, py, t + 1, t + 1);
        const shimmer = speckle(x, y, 7);
        ctx.fillStyle = `rgba(${theme.mist},${0.08 + shimmer * 0.09})`;
        ctx.beginPath();
        ctx.ellipse(px + t * (0.3 + shimmer * 0.4), py + t * (0.35 + speckle(x, y, 8) * 0.3), t * 0.42, t * 0.2, shimmer, 0, Math.PI * 2);
        ctx.fill();
        if (speckle(x, y, 9) > 0.86) {
          ctx.fillStyle = `rgba(${theme.mist},0.35)`;
          ctx.fillRect(px + speckle(x, y, 10) * t, py + speckle(x, y, 11) * t, 1.8, 1.8);
        }
        continue;
      }
      ctx.fillStyle = (x + y) % 2 === 0 ? theme.floorA : theme.floorB;
      ctx.fillRect(px, py, t + 1, t + 1);
      // stone slab inset + worn chips
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 1.5, py + 1.5, t - 3, t - 3);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(px + 3 + speckle(x, y, 1) * (t - 9), py + 3 + speckle(x, y, 2) * (t - 9), 3.4, 2.2);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(px + 2 + speckle(x, y, 3) * (t - 8), py + 2 + speckle(x, y, 4) * (t - 8), 4.4, 2.2);
      // occasional puddle sheen / moss / rune medallion at junctions
      const deco = speckle(x, y, 5);
      if (deco > 0.9) {
        ctx.fillStyle = `rgba(${theme.mist},0.20)`;
        ctx.beginPath();
        ctx.ellipse(px + t / 2, py + t / 2, t * 0.3, t * 0.17, deco * 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.20)';
        ctx.beginPath();
        ctx.ellipse(px + t * 0.42, py + t * 0.44, t * 0.12, t * 0.05, deco * 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (deco < 0.07) {
        ctx.strokeStyle = `rgba(${theme.glow},0.30)`;
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(px + t / 2, py + t / 2, t * 0.26, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(px + t / 2, py + t / 2, t * 0.13, 0, Math.PI * 2); ctx.stroke();
      }
      if (!visible.has(k)) {
        ctx.fillStyle = 'rgba(12,18,44,0.34)';
        ctx.fillRect(px, py, t + 1, t + 1);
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
    { width: Math.max(6, t * 0.27), dy: 2.4, alpha: 0.6, color: '#05070d' },
    { width: Math.max(5, t * 0.23), dy: 0, alpha: 1, color: theme.wall },
    { width: Math.max(2, t * 0.085), dy: -t * 0.06, alpha: 1, color: theme.wallTop },
  ];
  for (const pass of passes) {
    for (const cell of lab.maze.cells) {
      const px = geo.ox + cell.x * t;
      const py = geo.oy + cell.y * t + pass.dy;
      const known = explored.has(cellKey(cell.x, cell.y))
        || explored.has(cellKey(cell.x - 1, cell.y)) || explored.has(cellKey(cell.x, cell.y - 1));
      ctx.globalAlpha = known ? pass.alpha : pass.alpha * 0.38;
      if (cell.walls.n) wallSegment(ctx, px, py, px + t, py, pass.width, pass.color);
      if (cell.walls.w) wallSegment(ctx, px, py, px, py + t, pass.width, pass.color);
      if (cell.x === lab.cols - 1 && cell.walls.e) wallSegment(ctx, px + t, py, px + t, py + t, pass.width, pass.color);
      if (cell.y === lab.rows - 1 && cell.walls.s) wallSegment(ctx, px, py + t, px + t, py + t, pass.width, pass.color);
    }
  }
  ctx.globalAlpha = 1;
  // junction pillars: carved knobs where walls meet
  for (let gy = 0; gy <= lab.rows; gy++) {
    for (let gx = 0; gx <= lab.cols; gx++) {
      const near = [[gx - 1, gy - 1], [gx, gy - 1], [gx - 1, gy], [gx, gy]]
        .some(([cx, cy]) => explored.has(cellKey(cx, cy)));
      if (!near) continue;
      const px = geo.ox + gx * t;
      const py = geo.oy + gy * t;
      ctx.fillStyle = theme.wall;
      ctx.beginPath(); ctx.arc(px, py, Math.max(2.6, t * 0.11), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = theme.wallTop;
      ctx.beginPath(); ctx.arc(px - t * 0.03, py - t * 0.04, Math.max(1.4, t * 0.055), 0, Math.PI * 2); ctx.fill();
    }
  }
  // cracked walls: fissures glowing faintly, begging for a flare
  for (const crack of lab.cracked.values()) {
    if (crack.open) continue;
    if (!explored.has(cellKey(crack.x, crack.y))) continue;
    const horizontal = crack.dir === 'n' || crack.dir === 's';
    const cx = geo.ox + (crack.x + 0.5) * t + (crack.dir === 'e' ? t / 2 : crack.dir === 'w' ? -t / 2 : 0);
    const cy = geo.oy + (crack.y + 0.5) * t + (crack.dir === 's' ? t / 2 : crack.dir === 'n' ? -t / 2 : 0);
    ctx.save();
    ctx.translate(cx, cy);
    if (!horizontal) ctx.rotate(Math.PI / 2);
    ctx.strokeStyle = 'rgba(20,12,6,0.9)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-t * 0.42, 0);
    ctx.lineTo(-t * 0.2, -t * 0.1); ctx.lineTo(-t * 0.02, t * 0.08);
    ctx.lineTo(t * 0.18, -t * 0.09); ctx.lineTo(t * 0.42, t * 0.03);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,190,90,0.75)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-t * 0.2, -t * 0.1); ctx.lineTo(-t * 0.02, t * 0.08); ctx.lineTo(t * 0.18, -t * 0.09);
    ctx.stroke();
    ctx.restore();
  }
}

function drawTrail(ctx, state, geo) {
  const trail = state.trail || [];
  if (trail.length < 2) return;
  const t = geo.tile;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const from = Math.max(0, trail.length - 90);
  for (let i = from + 1; i < trail.length; i++) {
    const a = trail[i - 1];
    const b = trail[i];
    if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 1) continue; // portal hop
    const age = (trail.length - i) / 90;
    const pa = cellCenter(geo, a.x, a.y);
    const pb = cellCenter(geo, b.x, b.y);
    ctx.strokeStyle = `rgba(255,211,77,${0.62 * (1 - age) + 0.10})`;
    ctx.lineWidth = Math.max(2.6, t * 0.19);
    ctx.setLineDash([0.1, t * 0.30]);
    ctx.beginPath(); ctx.moveTo(pa.px, pa.py); ctx.lineTo(pb.px, pb.py); ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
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
  const w = t * 0.36;
  const h = t * 1.04;
  if (gate.locked) {
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, t * 0.9);
    g.addColorStop(0, 'rgba(255,230,150,0.28)');
    g.addColorStop(1, 'rgba(255,230,150,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-t, -t, t * 2, t * 2);
  }
  ctx.fillStyle = gate.locked ? gate.color.deep : 'rgba(40,44,54,0.85)';
  roundedRect(ctx, -w / 2, -h / 2, w, h, 3);
  ctx.fill();
  ctx.strokeStyle = gate.locked ? gate.color.ink : '#596274';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = gate.locked ? gate.color.ink : '#454c5c';
  ctx.lineWidth = 2.6;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 2, i * h * 0.3);
    ctx.lineTo(w / 2 - 2, i * h * 0.3);
    ctx.stroke();
  }
  if (gate.locked) {
    ctx.fillStyle = gate.color.ink;
    ctx.beginPath(); ctx.arc(0, 1, t * 0.14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#14100a';
    ctx.beginPath(); ctx.arc(0, 0, t * 0.06, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-1.5, 0, 3, t * 0.12);
  }
  ctx.restore();
}

function drawDawnDoor(ctx, state, geo) {
  const { lab } = state;
  const { px, py } = cellCenter(geo, lab.exit.x, lab.exit.y);
  const t = geo.tile;
  const pulse = 0.75 + Math.sin(state.clock * 2.4) * 0.25;
  // pillar of dawn light + slow rays, visible across the board
  const pillar = ctx.createLinearGradient(px, py - t * 3.4, px, py);
  pillar.addColorStop(0, 'rgba(255,224,140,0)');
  pillar.addColorStop(1, `rgba(255,224,140,${0.20 * pulse})`);
  ctx.fillStyle = pillar;
  ctx.beginPath();
  ctx.moveTo(px - t * 0.34, py);
  ctx.lineTo(px - t * 0.85, py - t * 3.4);
  ctx.lineTo(px + t * 0.85, py - t * 3.4);
  ctx.lineTo(px + t * 0.34, py);
  ctx.closePath(); ctx.fill();
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(state.clock * 0.25);
  ctx.fillStyle = `rgba(255,233,168,${0.10 * pulse})`;
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(t * 2.3, -t * 0.16);
    ctx.lineTo(t * 2.3, t * 0.16);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  const glow = ctx.createRadialGradient(px, py, 2, px, py, t * 2.8);
  glow.addColorStop(0, `rgba(255,224,140,${0.6 * pulse})`);
  glow.addColorStop(1, 'rgba(255,224,140,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - t * 2.8, py - t * 2.8, t * 5.6, t * 5.6);
  // stone arch with a sunrise inside
  ctx.fillStyle = '#2c2417';
  roundedRect(ctx, px - t * 0.46, py - t * 0.56, t * 0.92, t * 1.12, t * 0.44);
  ctx.fill();
  const dawn = ctx.createLinearGradient(px, py - t * 0.54, px, py + t * 0.54);
  dawn.addColorStop(0, '#fff3c4');
  dawn.addColorStop(0.55, '#ffc95e');
  dawn.addColorStop(1, '#ff8a3d');
  ctx.fillStyle = dawn;
  roundedRect(ctx, px - t * 0.35, py - t * 0.47, t * 0.7, t * 0.99, t * 0.35);
  ctx.fill();
  ctx.fillStyle = '#fff8dc';
  ctx.beginPath(); ctx.arc(px, py + t * 0.2, t * 0.19, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = '#ffe9a8';
  ctx.lineWidth = 2.2;
  roundedRect(ctx, px - t * 0.46, py - t * 0.56, t * 0.92, t * 1.12, t * 0.44);
  ctx.stroke();
  // name pennant so the way out reads at a glance, even shrunk
  ctx.font = `700 ${Math.max(11.5, t * 0.4)}px Georgia, serif`;
  const label = '★ DAWN DOOR — EXIT';
  const w = ctx.measureText(label).width + 16;
  const lx = clamp(px - w / 2, geo.ox + 2, geo.ox + geo.w - w - 2);
  const ly = py - t * 1.02 < geo.oy + 18 ? py + t * 1.06 : py - t * 1.02;
  ctx.fillStyle = 'rgba(24,17,6,0.9)';
  roundedRect(ctx, lx, ly - 13, w, 23, 7); ctx.fill();
  ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, lx + w / 2, ly - 1);
}

function labelText(ctx, text, px, py, ink) {
  ctx.strokeStyle = 'rgba(8,10,18,0.88)';
  ctx.lineWidth = 3.2;
  ctx.strokeText(text, px, py);
  ctx.fillStyle = ink;
  ctx.fillText(text, px, py);
}

const GEM_COLORS = ['#57e6c9', '#ff7ab0', '#6db7ff', '#c99aff'];
function drawGem(ctx, px, py, t, hue, clock) {
  const bob = Math.sin(clock * 3 + px * 0.05) * 1.8;
  const s = t * 0.27;
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, s * 1.15, s * 0.7, s * 0.24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = GEM_COLORS[hue % GEM_COLORS.length];
  ctx.beginPath();
  ctx.moveTo(0, -s); ctx.lineTo(s * 0.78, 0); ctx.lineTo(0, s); ctx.lineTo(-s * 0.78, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.moveTo(0, -s); ctx.lineTo(s * 0.4, -s * 0.1); ctx.lineTo(0, s * 0.28); ctx.lineTo(-s * 0.4, -s * 0.1);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawKey(ctx, px, py, t, color, clock) {
  const bob = Math.sin(clock * 2.6 + py * 0.04) * 2.2;
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.rotate(-0.5);
  ctx.strokeStyle = color.ink;
  ctx.lineWidth = Math.max(3, t * 0.11);
  ctx.beginPath(); ctx.arc(-t * 0.17, 0, t * 0.16, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-t * 0.03, 0); ctx.lineTo(t * 0.37, 0);
  ctx.moveTo(t * 0.24, 0); ctx.lineTo(t * 0.24, t * 0.17);
  ctx.moveTo(t * 0.37, 0); ctx.lineTo(t * 0.37, t * 0.22);
  ctx.stroke();
  ctx.restore();
  ctx.font = `700 ${Math.max(10.5, t * 0.36)}px Georgia, serif`;
  ctx.textAlign = 'center';
  labelText(ctx, color.name.toUpperCase(), px, py - t * 0.46, color.ink);
}

function drawPortal(ctx, state, geo, portal) {
  const { px, py } = cellCenter(geo, portal.x, portal.y);
  const t = geo.tile;
  const spin = state.clock * 1.6;
  const g = ctx.createRadialGradient(px, py, 1, px, py, t * 1.05);
  g.addColorStop(0, 'rgba(255,255,255,0.30)');
  g.addColorStop(0.45, `${portal.hue}55`);
  g.addColorStop(1, `${portal.hue}00`);
  ctx.fillStyle = g;
  ctx.fillRect(px - t * 1.05, py - t * 1.05, t * 2.1, t * 2.1);
  ctx.save();
  ctx.translate(px, py);
  for (let ring = 0; ring < 3; ring++) {
    ctx.strokeStyle = portal.hue;
    ctx.globalAlpha = 0.95 - ring * 0.28;
    ctx.lineWidth = 3 - ring * 0.7;
    ctx.setLineDash([t * 0.22, t * 0.13]);
    ctx.lineDashOffset = spin * (ring % 2 ? -14 : 14) + ring * 6;
    ctx.beginPath();
    ctx.ellipse(0, 0, t * (0.4 - ring * 0.09), t * (0.47 - ring * 0.1), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, 0, t * 0.07, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.font = `700 ${Math.max(9.5, t * 0.32)}px Georgia, serif`;
  ctx.textAlign = 'center';
  labelText(ctx, 'PORTAL', px, py - t * 0.62, portal.hue);
}

function drawItems(ctx, state, geo) {
  const { lab, explored, visible } = state;
  const t = geo.tile;
  const shown = (x, y) => explored.has(cellKey(x, y));
  const lit = (x, y) => visible.has(cellKey(x, y));
  for (const portal of lab.portals) {
    if (shown(portal.x, portal.y)) drawPortal(ctx, state, geo, portal);
  }
  for (const torch of lab.torches) {
    if (!shown(torch.x, torch.y)) continue;
    const { px, py } = cellCenter(geo, torch.x, torch.y);
    const flame = 0.8 + Math.sin(state.clock * 9 + torch.phase) * 0.25;
    const g = ctx.createRadialGradient(px, py, 1, px, py, t * 1.3);
    g.addColorStop(0, 'rgba(255,170,70,0.20)');
    g.addColorStop(1, 'rgba(255,170,70,0)');
    ctx.fillStyle = g;
    ctx.fillRect(px - t * 1.3, py - t * 1.3, t * 2.6, t * 2.6);
    ctx.fillStyle = '#5a3d22';
    ctx.fillRect(px - 1.8, py, 3.6, t * 0.32);
    ctx.fillStyle = '#ffb35c';
    ctx.beginPath();
    ctx.ellipse(px, py - t * 0.09, t * 0.11 * flame, t * 0.19 * flame, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff0c0';
    ctx.beginPath();
    ctx.ellipse(px, py - t * 0.06, t * 0.055, t * 0.1 * flame, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const spike of lab.spikes) {
    if (!shown(spike.x, spike.y)) continue;
    const { px, py } = cellCenter(geo, spike.x, spike.y);
    const up = (Math.sin(state.clock * 2.2 + spike.phase) + 1) / 2;
    ctx.fillStyle = 'rgba(12,12,18,0.55)';
    roundedRect(ctx, px - t * 0.38, py - t * 0.32, t * 0.76, t * 0.64, 4); ctx.fill();
    ctx.fillStyle = up > 0.55 ? '#eef2fa' : '#8b93a5';
    for (let i = -1; i <= 1; i++) {
      const h = t * (0.15 + up * 0.38);
      ctx.beginPath();
      ctx.moveTo(px + i * t * 0.23 - t * 0.1, py + t * 0.26);
      ctx.lineTo(px + i * t * 0.23, py + t * 0.26 - h);
      ctx.lineTo(px + i * t * 0.23 + t * 0.1, py + t * 0.26);
      ctx.closePath(); ctx.fill();
    }
  }
  for (const gem of lab.gems) {
    if (gem.taken || !shown(gem.x, gem.y)) continue;
    const { px, py } = cellCenter(geo, gem.x, gem.y);
    ctx.globalAlpha = lit(gem.x, gem.y) ? 1 : 0.6;
    drawGem(ctx, px, py, t, gem.hue, state.clock);
    ctx.globalAlpha = 1;
  }
  for (const oil of lab.oils) {
    if (oil.taken || !shown(oil.x, oil.y)) continue;
    const { px, py } = cellCenter(geo, oil.x, oil.y);
    ctx.fillStyle = '#7a4d16';
    roundedRect(ctx, px - t * 0.16, py - t * 0.1, t * 0.32, t * 0.43, 4); ctx.fill();
    ctx.fillStyle = '#ffb35c';
    roundedRect(ctx, px - t * 0.12, py - t * 0.02, t * 0.24, t * 0.28, 3); ctx.fill();
    ctx.fillStyle = '#3a2a12';
    ctx.fillRect(px - t * 0.065, py - t * 0.26, t * 0.13, t * 0.16);
    ctx.font = `700 ${Math.max(9.5, t * 0.32)}px Georgia, serif`;
    ctx.textAlign = 'center';
    labelText(ctx, 'OIL', px, py - t * 0.39, '#ffcf8a');
  }
  for (const flare of lab.flarePickups) {
    if (flare.taken || !shown(flare.x, flare.y)) continue;
    const { px, py } = cellCenter(geo, flare.x, flare.y);
    const bob = Math.sin(state.clock * 3.4 + px * 0.03) * 1.6;
    ctx.save();
    ctx.translate(px, py + bob);
    ctx.rotate(0.6);
    ctx.fillStyle = '#c73e2e';
    roundedRect(ctx, -t * 0.09, -t * 0.3, t * 0.18, t * 0.52, 3); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    roundedRect(ctx, -t * 0.09, -t * 0.3, t * 0.18, t * 0.14, 3); ctx.fill();
    ctx.restore();
    ctx.font = `700 ${Math.max(9.5, t * 0.32)}px Georgia, serif`;
    ctx.textAlign = 'center';
    labelText(ctx, 'FLARE', px, py - t * 0.44, '#fff3c4');
  }
  for (const heart of lab.hearts) {
    if (heart.taken || !shown(heart.x, heart.y)) continue;
    const { px, py } = cellCenter(geo, heart.x, heart.y);
    ctx.fillStyle = '#ff5d73';
    ctx.font = `${t * 0.68}px Georgia, serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('♥', px, py);
  }
  for (const chest of lab.chests) {
    if (!shown(chest.x, chest.y)) continue;
    const { px, py } = cellCenter(geo, chest.x, chest.y);
    ctx.fillStyle = chest.opened ? '#4a3826' : '#7a5327';
    roundedRect(ctx, px - t * 0.37, py - t * 0.2, t * 0.74, t * 0.47, 4); ctx.fill();
    ctx.fillStyle = chest.opened ? '#5d4730' : '#a06c30';
    roundedRect(ctx, px - t * 0.37, py - t * 0.37, t * 0.74, t * 0.22, 5); ctx.fill();
    ctx.fillStyle = '#ffd34d';
    ctx.fillRect(px - 3.2, py - t * 0.19, 6.4, t * 0.22);
    if (!chest.opened) {
      ctx.font = `700 ${Math.max(9.5, t * 0.32)}px Georgia, serif`;
      ctx.textAlign = 'center';
      labelText(ctx, 'CHEST', px, py - t * 0.52, '#ffe9a8');
    }
  }
  for (const key of lab.keys) {
    if (key.taken || !shown(key.x, key.y)) continue;
    const { px, py } = cellCenter(geo, key.x, key.y);
    const g = ctx.createRadialGradient(px, py, 1, px, py, t * 1.05);
    g.addColorStop(0, 'rgba(255,230,150,0.45)');
    g.addColorStop(1, 'rgba(255,230,150,0)');
    ctx.fillStyle = g;
    ctx.fillRect(px - t * 1.05, py - t * 1.05, t * 2.1, t * 2.1);
    drawKey(ctx, px, py, t, key.color, state.clock);
  }
}

function drawSentinel(ctx, state, geo, s) {
  const { px, py } = cellCenter(geo, s.px, s.py);
  const t = geo.tile;
  const stunned = s.stun > 0;
  // vision cone: where the sentinel is looking, redder when alert
  if (!stunned) {
    const vx = s.tx - s.px;
    const vy = s.ty - s.py;
    const angle = Math.hypot(vx, vy) > 0.01
      ? Math.atan2(vy, vx)
      : Math.atan2(state.player.py - s.py, state.player.px - s.px);
    const reach = t * (s.alert ? 3.4 : 2.6);
    const cone = ctx.createRadialGradient(px, py, t * 0.2, px, py, reach);
    cone.addColorStop(0, s.alert ? 'rgba(255,71,87,0.44)' : 'rgba(255,138,92,0.27)');
    cone.addColorStop(1, 'rgba(255,71,87,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.arc(px, py, reach, angle - 0.52, angle + 0.52);
    ctx.closePath(); ctx.fill();
  }
  const hover = Math.sin(state.clock * 3.2 + s.px) * 2.2;
  ctx.save();
  ctx.translate(px, py + hover);
  ctx.scale(1.18, 1.18);
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath(); ctx.ellipse(0, t * 0.38, t * 0.32, t * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  const robe = ctx.createLinearGradient(0, -t * 0.5, 0, t * 0.42);
  robe.addColorStop(0, stunned ? '#4a4066' : '#453463');
  robe.addColorStop(1, '#1a1230');
  ctx.fillStyle = robe;
  ctx.beginPath();
  ctx.moveTo(0, -t * 0.54);
  ctx.quadraticCurveTo(t * 0.39, -t * 0.3, t * 0.33, t * 0.4);
  ctx.lineTo(t * 0.15, t * 0.27); ctx.lineTo(0, t * 0.43); ctx.lineTo(-t * 0.15, t * 0.27); ctx.lineTo(-t * 0.33, t * 0.4);
  ctx.quadraticCurveTo(-t * 0.39, -t * 0.3, 0, -t * 0.54);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(205,170,255,0.75)';
  ctx.lineWidth = 1.7; ctx.stroke();
  // clawed hands reaching for the light
  ctx.strokeStyle = '#2c2145';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  const reach = Math.sin(state.clock * 4 + s.py) * 2;
  ctx.beginPath(); ctx.moveTo(-t * 0.26, t * 0.02); ctx.lineTo(-t * 0.44, t * 0.16 + reach); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(t * 0.26, t * 0.02); ctx.lineTo(t * 0.44, t * 0.16 - reach); ctx.stroke();
  ctx.fillStyle = '#0b0716';
  ctx.beginPath(); ctx.ellipse(0, -t * 0.26, t * 0.185, t * 0.22, 0, 0, Math.PI * 2); ctx.fill();
  if (stunned) {
    ctx.fillStyle = '#ffe28a';
    ctx.font = `900 ${t * 0.34}px Georgia, serif`;
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const a = state.clock * 4 + (i * Math.PI * 2) / 3;
      ctx.fillText('✦', Math.cos(a) * t * 0.3, -t * 0.52 + Math.sin(a) * t * 0.08);
    }
  } else {
    const eyeGlow = s.alert ? '#ff4757' : '#ff8a5c';
    const eg = ctx.createRadialGradient(0, -t * 0.27, 1, 0, -t * 0.27, t * 0.34);
    eg.addColorStop(0, s.alert ? 'rgba(255,71,87,0.5)' : 'rgba(255,138,92,0.35)');
    eg.addColorStop(1, 'rgba(255,71,87,0)');
    ctx.fillStyle = eg;
    ctx.fillRect(-t * 0.34, -t * 0.61, t * 0.68, t * 0.68);
    ctx.fillStyle = eyeGlow;
    ctx.beginPath(); ctx.arc(-t * 0.075, -t * 0.27, Math.max(2.2, t * 0.052), 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(t * 0.075, -t * 0.27, Math.max(2.2, t * 0.052), 0, Math.PI * 2); ctx.fill();
    if (s.alert) {
      ctx.font = `900 ${t * 0.56}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff4757';
      ctx.fillText('!', 0, -t * 0.68);
    }
  }
  ctx.restore();
}

function drawCartographer(ctx, state, geo) {
  const p = state.player;
  const { px, py } = cellCenter(geo, p.px, p.py);
  const t = geo.tile;
  const bob = p.moving ? Math.abs(Math.sin(state.clock * 11)) * 2.6 : Math.sin(state.clock * 2.2) * 0.9;
  if (p.invuln > 0 && Math.floor(state.clock * 14) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.save();
  ctx.translate(px, py - bob);
  ctx.scale(1.22, 1.22);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.ellipse(0, t * 0.4 + bob, t * 0.32, t * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  // teal travelling cloak with a gold-trimmed hem
  const cloak = ctx.createLinearGradient(0, -t * 0.44, 0, t * 0.44);
  cloak.addColorStop(0, '#31b3a2');
  cloak.addColorStop(1, '#175c53');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -t * 0.47);
  ctx.quadraticCurveTo(t * 0.37, -t * 0.22, t * 0.33, t * 0.43);
  ctx.lineTo(-t * 0.33, t * 0.43);
  ctx.quadraticCurveTo(-t * 0.37, -t * 0.22, 0, -t * 0.47);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(160,255,235,0.6)';
  ctx.lineWidth = 1.7; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,211,77,0.85)';
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(-t * 0.3, t * 0.36); ctx.quadraticCurveTo(0, t * 0.46, t * 0.3, t * 0.36); ctx.stroke();
  // map satchel with a rolled chart
  ctx.fillStyle = '#8a5a2b';
  roundedRect(ctx, -t * 0.32, t * 0.02, t * 0.21, t * 0.28, 3); ctx.fill();
  ctx.fillStyle = '#f2e3bb';
  ctx.save();
  ctx.translate(-t * 0.21, -t * 0.08);
  ctx.rotate(0.5);
  roundedRect(ctx, -2.6, -t * 0.21, 5.2, t * 0.36, 2.6); ctx.fill();
  ctx.restore();
  // hood and face
  ctx.fillStyle = '#1d7a6d';
  ctx.beginPath(); ctx.arc(0, -t * 0.28, t * 0.225, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f4c99b';
  ctx.beginPath(); ctx.arc(p.facing * t * 0.03, -t * 0.25, t * 0.15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#20303a';
  ctx.beginPath(); ctx.arc(p.facing * t * 0.085 - t * 0.055, -t * 0.27, 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(p.facing * t * 0.085 + t * 0.055, -t * 0.27, 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(32,48,58,0.7)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(p.facing * t * 0.05, -t * 0.19, t * 0.05, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  // raised lantern on the facing side, swinging as you walk
  const swing = Math.sin(state.clock * (p.moving ? 9 : 3.4)) * 0.14;
  const lx = p.facing * t * 0.37 + Math.sin(swing) * t * 0.1;
  const ly = -t * 0.02 + Math.cos(swing) * t * 0.04;
  ctx.strokeStyle = '#3a2c14';
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(p.facing * t * 0.17, t * 0.02); ctx.lineTo(lx, ly - t * 0.15); ctx.stroke();
  ctx.fillStyle = '#2c2110';
  roundedRect(ctx, lx - t * 0.12, ly - t * 0.15, t * 0.24, t * 0.33, 3); ctx.fill();
  ctx.fillStyle = '#ffd97a';
  roundedRect(ctx, lx - t * 0.075, ly - t * 0.1, t * 0.15, t * 0.22, 2); ctx.fill();
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath(); ctx.arc(lx, ly, t * 0.05, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
  // golden compass tick pointing at the Dawn Door
  const exit = cellCenter(geo, state.lab.exit.x, state.lab.exit.y);
  const angle = Math.atan2(exit.py - py, exit.px - px);
  ctx.save();
  ctx.translate(px + Math.cos(angle) * t * 0.68, py + Math.sin(angle) * t * 0.68);
  ctx.rotate(angle);
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath();
  ctx.moveTo(8, 0); ctx.lineTo(-5.6, -5.2); ctx.lineTo(-2.7, 0); ctx.lineTo(-5.6, 5.2);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawPopups(ctx, state, geo) {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const pop of state.popups || []) {
    const { px, py } = cellCenter(geo, pop.x, pop.y);
    const rise = pop.age * geo.tile * 1.15;
    ctx.globalAlpha = clamp(1.15 - pop.age, 0, 1);
    ctx.font = `900 ${Math.max(14, geo.tile * 0.46)}px Georgia, serif`;
    ctx.strokeStyle = 'rgba(8,10,18,0.85)';
    ctx.lineWidth = 3.4;
    ctx.strokeText(pop.text, px, py - geo.tile * 0.55 - rise);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, px, py - geo.tile * 0.55 - rise);
  }
  ctx.globalAlpha = 1;
}

export function drawBoard(ctx, state) {
  const geo = boardGeometry(state.lab);
  state.geo = geo;
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake * 10, (Math.random() - 0.5) * state.shake * 10);
  }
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
  drawTrail(ctx, state, geo);
  drawWalls(ctx, state, geo);
  for (const gate of state.lab.gates.values()) {
    if (state.explored.has(cellKey(gate.x, gate.y))) drawGate(ctx, state, geo, gate);
  }
  drawItems(ctx, state, geo);
  if (state.explored.has(cellKey(state.lab.exit.x, state.lab.exit.y))) drawDawnDoor(ctx, state, geo);
  if (state.pathQueue && state.pathQueue.length > 1) {
    ctx.fillStyle = 'rgba(255,233,168,0.9)';
    for (const step of state.pathQueue.slice(1, 26)) {
      const { px, py } = cellCenter(geo, step.x, step.y);
      ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (state.hoverCell && state.mode === 'playing') {
    const { px, py } = cellCenter(geo, state.hoverCell.x, state.hoverCell.y);
    ctx.strokeStyle = 'rgba(255,233,168,0.75)';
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
  drawPopups(ctx, state, geo);
  // flare shockwave ring
  if (state.flareFx) {
    const c = cellCenter(geo, state.flareFx.x, state.flareFx.y);
    const k = state.flareFx.age / 0.9;
    ctx.strokeStyle = `rgba(255,243,196,${0.85 * (1 - k)})`;
    ctx.lineWidth = 5 * (1 - k) + 1;
    ctx.beginPath(); ctx.arc(c.px, c.py, geo.tile * (0.6 + k * 5.2), 0, Math.PI * 2); ctx.stroke();
    const fg = ctx.createRadialGradient(c.px, c.py, 2, c.px, c.py, geo.tile * 5.6);
    fg.addColorStop(0, `rgba(255,243,196,${0.34 * (1 - k)})`);
    fg.addColorStop(1, 'rgba(255,243,196,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(geo.ox - 3, geo.oy - 3, geo.w + 6, geo.h + 6);
  }
  // lantern light: a warm pool that shrinks as the oil runs thin
  const p = cellCenter(geo, state.player.px, state.player.py);
  const oilFrac = clamp(state.oil / state.oilMax, 0, 1);
  const radius = geo.tile * (3.3 + oilFrac * 3.6);
  const light = ctx.createRadialGradient(p.px, p.py, geo.tile * 0.4, p.px, p.py, radius);
  light.addColorStop(0, `rgba(${state.level.theme.glow},0.22)`);
  light.addColorStop(0.65, `rgba(${state.level.theme.glow},0.08)`);
  light.addColorStop(1, 'rgba(4,6,14,0.30)');
  ctx.fillStyle = light;
  ctx.fillRect(geo.ox - 3, geo.oy - 3, geo.w + 6, geo.h + 6);
  // low-oil heartbeat vignette
  if (oilFrac < 0.25 && state.mode === 'playing') {
    const pulse = 0.16 + Math.sin(state.clock * 5) * 0.07;
    const vg = ctx.createRadialGradient(p.px, p.py, geo.tile * 3, p.px, p.py, geo.tile * 11);
    vg.addColorStop(0, 'rgba(255,60,40,0)');
    vg.addColorStop(1, `rgba(255,60,40,${pulse})`);
    ctx.fillStyle = vg;
    ctx.fillRect(geo.ox - 3, geo.oy - 3, geo.w + 6, geo.h + 6);
  }
  if (state.flashRed > 0) {
    ctx.fillStyle = `rgba(255,60,70,${state.flashRed * 0.22})`;
    ctx.fillRect(geo.ox - 3, geo.oy - 3, geo.w + 6, geo.h + 6);
  }
  ctx.restore();
  if (state.message && state.clock < state.message.until) {
    ctx.font = '700 19px Georgia, serif';
    const w = ctx.measureText(state.message.text).width + 36;
    const x = BOARD.x + (BOARD.w - w) / 2;
    const y = BOARD.y + BOARD.h - 50;
    ctx.fillStyle = 'rgba(10,13,24,0.92)';
    roundedRect(ctx, x, y, w, 36, 10); ctx.fill();
    ctx.strokeStyle = state.message.color || '#ffd34d';
    ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#fff3d6';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(state.message.text, x + w / 2, y + 19);
  }
  ctx.restore();
}
