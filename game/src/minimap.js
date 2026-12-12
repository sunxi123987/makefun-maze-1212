// The chart: a parchment minimap that fills in cell by cell as the
// cartographer explores. Unexplored stone stays blank parchment-dark;
// charted corridors ink themselves in, with the Dawn Door starred gold,
// keys and gems dotted, sentinels as red eyes and you as a teal lantern.

import { cellKey } from './rng.js';
import { roundedRect } from './render.js';

export function drawMinimap(ctx, state, x, y, w, h) {
  const { lab, explored } = state;
  ctx.fillStyle = '#101527';
  roundedRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,211,77,0.4)';
  ctx.lineWidth = 1.6; ctx.stroke();

  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 15px Georgia, serif';
  ctx.fillText('✦ THE CHART — fills as you go', x + 14, y + 19);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#9fe8d8';
  ctx.font = '800 17px Georgia, serif';
  ctx.fillText(`${Math.round(state.exploredPct)}% charted`, x + w - 14, y + 19);

  const mapX = x + 14;
  const mapY = y + 36;
  const mapW = w - 28;
  const mapH = h - 50;
  const cw = mapW / lab.cols;
  const ch = mapH / lab.rows;
  ctx.fillStyle = '#0a0f1e';
  roundedRect(ctx, mapX - 3, mapY - 3, mapW + 6, mapH + 6, 8); ctx.fill();

  for (const cell of lab.maze.cells) {
    const px = mapX + cell.x * cw;
    const py = mapY + cell.y * ch;
    if (!explored.has(cellKey(cell.x, cell.y))) {
      ctx.fillStyle = 'rgba(70,82,115,0.16)';
      ctx.fillRect(px + 0.5, py + 0.5, cw - 1, ch - 1);
      continue;
    }
    const near = state.visible.has(cellKey(cell.x, cell.y));
    ctx.fillStyle = near ? '#e8d9a8' : '#8f9bb8';
    ctx.fillRect(px + 0.5, py + 0.5, cw - 1, ch - 1);
    ctx.strokeStyle = 'rgba(24,20,12,0.75)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    if (cell.walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + cw, py); }
    if (cell.walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + ch); }
    if (cell.x === lab.cols - 1 && cell.walls.e) { ctx.moveTo(px + cw, py); ctx.lineTo(px + cw, py + ch); }
    if (cell.y === lab.rows - 1 && cell.walls.s) { ctx.moveTo(px, py + ch); ctx.lineTo(px + cw, py + ch); }
    ctx.stroke();
  }

  const dot = (cx, cy, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(mapX + (cx + 0.5) * cw, mapY + (cy + 0.5) * ch, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const gate of lab.gates.values()) {
    if (gate.locked && explored.has(cellKey(gate.x, gate.y))) dot(gate.x, gate.y, 3.4, gate.color.ink);
  }
  for (const gem of lab.gems) if (!gem.taken && explored.has(cellKey(gem.x, gem.y))) dot(gem.x, gem.y, 2.4, '#57e6c9');
  for (const key of lab.keys) if (!key.taken && explored.has(cellKey(key.x, key.y))) dot(key.x, key.y, 3.6, key.color.ink);
  for (const portal of lab.portals) {
    if (explored.has(cellKey(portal.x, portal.y))) {
      dot(portal.x, portal.y, 4.2, portal.hue);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(mapX + (portal.x + 0.5) * cw, mapY + (portal.y + 0.5) * ch, 4.2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  for (const s of lab.sentinels) {
    if (explored.has(cellKey(Math.round(s.px), Math.round(s.py)))) dot(s.px, s.py, 3.4, '#ff4757');
  }
  // the Dawn Door is always starred: the way out is worth finding
  const ex = mapX + (lab.exit.x + 0.5) * cw;
  const ey = mapY + (lab.exit.y + 0.5) * ch;
  const pulse = 1 + Math.sin(state.clock * 3) * 0.18;
  ctx.fillStyle = '#ffd34d';
  ctx.font = `${15 * pulse}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('★', ex, ey + 1);
  ctx.font = '700 10px Georgia, serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('EXIT', ex, Math.min(ey + 13, mapY + mapH - 4));
  // you, with a lantern halo
  const youX = mapX + (state.player.px + 0.5) * cw;
  const youY = mapY + (state.player.py + 0.5) * ch;
  const halo = ctx.createRadialGradient(youX, youY, 1, youX, youY, 15);
  halo.addColorStop(0, 'rgba(120,255,225,0.65)');
  halo.addColorStop(1, 'rgba(120,255,225,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(youX - 15, youY - 15, 30, 30);
  dot(state.player.px, state.player.py, 4.2, '#2ee6c8');
  ctx.strokeStyle = '#eafffa';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(youX, youY, 4.2, 0, Math.PI * 2); ctx.stroke();
  ctx.font = '700 10px Georgia, serif';
  ctx.fillStyle = '#b8fff2';
  ctx.fillText('YOU', youX, Math.max(youY - 11, mapY + 6));
}
