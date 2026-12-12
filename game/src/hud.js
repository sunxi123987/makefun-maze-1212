// Heads-up display: the timed-and-counted run across the top (clock,
// steps, gems, keys, score), the chart panel on the right with the
// objective checklist and legend, and the title / pause / victory /
// defeat overlays. Buttons register themselves for mouse clicks.

import { clamp, formatClock } from './rng.js';
import { BOARD, PANEL, roundedRect } from './render.js';
import { drawMinimap } from './minimap.js';
import { DIFFICULTIES, LEVELS } from './levels.js';

export function drawButton(ctx, state, x, y, w, h, id, label, { primary = false, small = false } = {}) {
  const hover = state.mouse.x >= x && state.mouse.x <= x + w && state.mouse.y >= y && state.mouse.y <= y + h;
  ctx.fillStyle = primary ? (hover ? '#ffd34d' : '#e8b93c') : (hover ? '#263154' : '#18203c');
  roundedRect(ctx, x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = primary ? '#ffe9a8' : 'rgba(159,232,216,0.5)';
  ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = primary ? '#241a05' : '#e8f2ff';
  ctx.font = `800 ${small ? 13 : 15}px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  state.buttons.push({ x, y, w, h, id });
}

function statCard(ctx, x, y, w, label, value, ink) {
  ctx.fillStyle = '#101527';
  roundedRect(ctx, x, y, w, 52, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(120,140,190,0.35)';
  ctx.lineWidth = 1.2; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#93a4c9';
  ctx.font = '700 10.5px Georgia, serif';
  ctx.fillText(label, x + w / 2, y + 14);
  ctx.fillStyle = ink;
  ctx.font = '800 21px Georgia, serif';
  ctx.fillText(value, x + w / 2, y + 36);
}

export function drawTopBar(ctx, state) {
  ctx.fillStyle = '#0c1122';
  roundedRect(ctx, 12, 10, 1256, 58, 13); ctx.fill();
  ctx.strokeStyle = 'rgba(255,211,77,0.4)';
  ctx.lineWidth = 1.6; ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd34d';
  ctx.font = '900 25px Georgia, serif';
  ctx.fillText('🏮 LANTERN LABYRINTH', 28, 32);
  ctx.fillStyle = '#a9bce0';
  ctx.font = 'italic 600 13.5px Georgia, serif';
  ctx.fillText(`${state.level.name}  ·  seed “${state.seedWord}”  ·  ${DIFFICULTIES[state.difficulty].label}`, 30, 55);

  const gemsTotal = state.lab.gems.length;
  const keysTotal = state.lab.keys.length;
  const items = [
    ['⏱ TIME', formatClock(state.elapsed), state.elapsed > state.level.parSeconds ? '#ffb35c' : '#ffffff'],
    ['👣 STEPS', String(state.steps), '#ffffff'],
    ['◆ GEMS', `${state.gemsCollected}/${gemsTotal}`, '#57e6c9'],
    ['🗝 KEYS', `${state.keysCollected}/${keysTotal}`, '#ffd34d'],
    ['✦ FLARES', String(state.flares ?? 0), '#fff3c4'],
    ['★ SCORE', String(state.score), '#ffe9a8'],
  ];
  let x = 532;
  for (const [label, value, ink] of items) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#93a4c9';
    ctx.font = '700 10.5px Georgia, serif';
    ctx.fillText(label, x + 46, 24);
    ctx.fillStyle = ink;
    ctx.font = '800 24px Georgia, serif';
    ctx.fillText(value, x + 46, 48);
    x += 94;
  }
  // hearts
  ctx.textAlign = 'left';
  ctx.font = '21px Georgia, serif';
  for (let i = 0; i < state.maxHearts; i++) {
    ctx.fillStyle = i < state.hearts ? '#ff5d73' : 'rgba(255,93,115,0.22)';
    ctx.fillText('♥', 1104 + i * 23, 40);
  }
  drawButton(ctx, state, 1196, 18, 60, 42, 'mute', state.sound.muted ? '🔇' : '🔊', { small: true });
}

export function drawSidePanel(ctx, state) {
  const { x, y, w } = PANEL;
  drawMinimap(ctx, state, x, y, w, 252);

  // objective checklist: the run's contract, ticked off as you go
  const oy = y + 264;
  ctx.fillStyle = '#101527';
  roundedRect(ctx, x, oy, w, 118, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(120,140,190,0.35)';
  ctx.lineWidth = 1.2; ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '800 15px Georgia, serif';
  ctx.fillText('THE RUN — timed & counted', x + 14, oy + 19);
  const nextKey = state.lab.keys.find((k) => !k.taken);
  const rows = [
    [state.keysCollected >= state.lab.keys.length, `Find ${state.lab.keys.map((k) => k.color.name).join(' + ')}  (${state.keysCollected}/${state.lab.keys.length})`],
    [state.exploredPct >= 60, `Chart 60% of the maze  (${Math.round(state.exploredPct)}%)`],
    [state.gemsCollected >= Math.ceil(state.lab.gems.length / 2), `Gather half the gems  (${state.gemsCollected}/${state.lab.gems.length})`],
    [state.mode === 'won', nextKey ? `Reach the ★ Dawn Door (exit)` : 'Reach the ★ Dawn Door — it is open!'],
  ];
  rows.forEach(([done, text], i) => {
    const ry = oy + 44 + i * 19;
    ctx.fillStyle = done ? '#57e6c9' : '#5d6f96';
    ctx.font = '800 14px Georgia, serif';
    ctx.fillText(done ? '☑' : '☐', x + 16, ry);
    ctx.fillStyle = done ? '#b8fff2' : '#dbe6ff';
    ctx.font = '600 14.5px Georgia, serif';
    ctx.fillText(text, x + 40, ry);
  });

  // lantern oil: the soft clock that makes wrong turns cost something
  const ly = oy + 130;
  ctx.fillStyle = '#101527';
  roundedRect(ctx, x, ly, w, 64, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(120,140,190,0.35)';
  ctx.lineWidth = 1.2; ctx.stroke();
  const oilFrac = clamp(state.oil / state.oilMax, 0, 1);
  ctx.fillStyle = oilFrac < 0.25 ? '#ff8a5c' : '#ffe9a8';
  ctx.font = '800 14px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(oilFrac < 0.25 ? '🪔 LANTERN OIL — RUNNING DRY!' : '🪔 LANTERN OIL', x + 14, ly + 18);
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.ceil(state.oil)}s`, x + w - 14, ly + 18);
  ctx.fillStyle = '#1c2745';
  roundedRect(ctx, x + 14, ly + 32, w - 28, 16, 8); ctx.fill();
  const oilGrad = ctx.createLinearGradient(x + 14, 0, x + w - 14, 0);
  oilGrad.addColorStop(0, oilFrac < 0.25 ? '#ff5d47' : '#ff9d3c');
  oilGrad.addColorStop(1, '#ffd34d');
  ctx.fillStyle = oilGrad;
  if (oilFrac > 0.01) { roundedRect(ctx, x + 14, ly + 32, (w - 28) * oilFrac, 16, 8); ctx.fill(); }

  // legend + controls, so every mark on the board explains itself
  const gy = ly + 76;
  ctx.fillStyle = '#101527';
  roundedRect(ctx, x, gy, w, 96, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(120,140,190,0.35)';
  ctx.lineWidth = 1.2; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = '600 13.5px Georgia, serif';
  const legend = [
    ['★', '#ffd34d', 'Dawn Door (exit)', '🗝', '#ffd34d', 'key opens gate'],
    ['◆', '#57e6c9', 'gem +100 pts', '🌀', '#4dd8ff', 'twin portals'],
    ['👁', '#ff4757', 'sentinel — avoid!', '✦', '#fff3c4', 'F: flare / blast'],
  ];
  legend.forEach((row, i) => {
    const ry = gy + 20 + i * 20;
    ctx.fillStyle = row[1]; ctx.fillText(row[0], x + 14, ry);
    ctx.fillStyle = '#dbe6ff'; ctx.fillText(row[2], x + 36, ry);
    ctx.fillStyle = row[4]; ctx.fillText(row[3], x + 178, ry);
    ctx.fillStyle = '#dbe6ff'; ctx.fillText(row[5], x + 202, ry);
  });
  ctx.fillStyle = '#93a4c9';
  ctx.font = 'italic 600 12.5px Georgia, serif';
  ctx.fillText('WASD walk · click to pathfind · F flare / blast cracked walls', x + 14, gy + 82);

  const by = gy + 108;
  drawButton(ctx, state, x, by, 108, 40, 'pause', state.mode === 'paused' ? '▶ RESUME' : '⏸ PAUSE', { small: true });
  drawButton(ctx, state, x + 116, by, 108, 40, 'restart', '↻ RESTART', { small: true });
  drawButton(ctx, state, x + 232, by, 114, 40, 'menu', '☰ DEPTHS', { small: true });
}

export function drawBottomStrip(ctx, state) {
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#7e90b8';
  ctx.font = 'italic 600 13px Georgia, serif';
  const par = formatClock(state.level.parSeconds);
  ctx.fillText(`Par ${par} for ★★★ · wrong turns burn oil · F flare charts wide & blasts cracked walls · portals fold the stone · P pause · R restart`, BOARD.x + 4, 692);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#a9bce0';
  ctx.fillText(`Depth ${state.levelIndex + 1} of ${LEVELS.length}`, BOARD.x + BOARD.w, 692);
}

function overlayPanel(ctx, w, h) {
  ctx.fillStyle = 'rgba(5,8,17,0.56)';
  ctx.fillRect(0, 0, 1280, 720);
  const x = (1280 - w) / 2;
  const y = (720 - h) / 2;
  ctx.fillStyle = '#0e1428';
  roundedRect(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = 2; ctx.stroke();
  return { x, y };
}

export function drawTitleOverlay(ctx, state) {
  const { x, y } = overlayPanel(ctx, 640, 520);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd34d';
  ctx.font = '900 46px Georgia, serif';
  ctx.fillText('🏮 LANTERN LABYRINTH', 640, y + 58);
  ctx.fillStyle = '#dbe6ff';
  ctx.font = 'italic 600 17px Georgia, serif';
  ctx.fillText('Chart the dark. Find the Dawn Door. Mind your oil.', 640, y + 98);
  ctx.font = '600 15.5px Georgia, serif';
  ctx.fillStyle = '#a9bce0';
  const lines = [
    'Five procedurally-carved depths. Your lantern reveals the stone,',
    'the chart inks itself in as you explore, and every run is timed',
    'and counted — steps, gems, keys, oil and all.',
    'Keys open matching gates. Twin portals fold the stone.',
    'Burn a flare (F) to chart wide, stun sentinels, blast cracks.',
    'Dead ends hide treasure… and teeth.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, y + 130 + i * 22));

  ctx.fillStyle = '#ffe9a8';
  ctx.font = '800 14px Georgia, serif';
  ctx.fillText('CHOOSE YOUR DESCENT', 640, y + 272);
  const ids = Object.keys(DIFFICULTIES);
  ids.forEach((id, i) => {
    const bx = x + 52 + i * 184;
    const selected = state.difficulty === id;
    drawButton(ctx, state, bx, y + 292, 168, 46, `difficulty:${id}`, DIFFICULTIES[id].label.toUpperCase(), { primary: selected, small: true });
  });
  ctx.fillStyle = '#93a4c9';
  ctx.font = 'italic 600 13.5px Georgia, serif';
  ctx.fillText(DIFFICULTIES[state.difficulty].blurb, 640, y + 358);

  ctx.fillStyle = '#ffe9a8';
  ctx.font = '800 14px Georgia, serif';
  ctx.fillText('DEPTH', 640, y + 392);
  LEVELS.forEach((level, i) => {
    drawButton(ctx, state, x + 118 + i * 84, y + 408, 72, 38, `level:${i}`, `${['I', 'II', 'III', 'IV', 'V'][i]}`, { primary: state.levelIndex === i, small: true });
  });
  drawButton(ctx, state, 640 - 150, y + 458, 300, 50, 'start', '▶  ENTER THE LABYRINTH', { primary: true });
}

export function drawPauseOverlay(ctx, state) {
  const { y } = overlayPanel(ctx, 460, 300);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd34d';
  ctx.font = '900 38px Georgia, serif';
  ctx.fillText('⏸ PAUSED', 640, y + 62);
  ctx.fillStyle = '#dbe6ff';
  ctx.font = '600 16px Georgia, serif';
  ctx.fillText(`Time ${formatClock(state.elapsed)} · Steps ${state.steps} · Charted ${Math.round(state.exploredPct)}%`, 640, y + 108);
  drawButton(ctx, state, 640 - 130, y + 140, 260, 48, 'pause', '▶ RESUME', { primary: true });
  drawButton(ctx, state, 640 - 130, y + 200, 124, 42, 'restart', '↻ RESTART', { small: true });
  drawButton(ctx, state, 640 + 6, y + 200, 124, 42, 'menu', '☰ DEPTHS', { small: true });
}

export function starRating(state) {
  let stars = 1;
  if (state.elapsed <= state.level.parSeconds) stars++;
  if (state.gemsCollected >= Math.ceil(state.lab.gems.length / 2) && state.exploredPct >= 55) stars++;
  return stars;
}

export function drawEndOverlay(ctx, state) {
  const won = state.mode === 'won';
  const { x, y } = overlayPanel(ctx, 620, 470);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = won ? '#ffd34d' : '#ff8a9a';
  ctx.font = '900 42px Georgia, serif';
  ctx.fillText(won ? '🌅 THE DAWN DOOR OPENS!' : '🕯 THE LANTERN DIES', 640, y + 56);
  ctx.fillStyle = '#dbe6ff';
  ctx.font = 'italic 600 16px Georgia, serif';
  ctx.fillText(won ? `${state.level.name} — charted and escaped.` : state.loseReason || 'The dark keeps its chart.', 640, y + 96);
  if (won) {
    const stars = starRating(state);
    ctx.font = '44px Georgia, serif';
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < stars ? '#ffd34d' : 'rgba(255,211,77,0.22)';
      ctx.fillText('★', 640 + (i - 1) * 56, y + 142);
    }
  }
  const cards = [
    ['⏱ TIME', formatClock(state.elapsed), '#ffffff'],
    ['👣 STEPS', String(state.steps), '#ffffff'],
    ['◆ GEMS', `${state.gemsCollected}/${state.lab.gems.length}`, '#57e6c9'],
    ['✦ CHARTED', `${Math.round(state.exploredPct)}%`, '#9fe8d8'],
    ['★ SCORE', String(state.score), '#ffe9a8'],
  ];
  cards.forEach(([label, value, ink], i) => {
    statCard(ctx, x + 34 + i * 112, y + (won ? 182 : 150), 102, label, value, ink);
  });
  ctx.fillStyle = '#a9bce0';
  ctx.font = '600 14.5px Georgia, serif';
  const breakdown = won
    ? `Gems ${state.gemsCollected * 100} · chest ${state.chestScore} · chart ${Math.round(state.exploredPct) * 4} · time bonus ${state.timeBonus} · hearts ${state.hearts * 150}`
    : `You charted ${Math.round(state.exploredPct)}% and gathered ${state.gemsCollected} gems before the dark won.`;
  ctx.fillText(breakdown, 640, y + (won ? 262 : 232));
  const by = y + (won ? 292 : 262);
  if (won && state.levelIndex < LEVELS.length - 1) {
    drawButton(ctx, state, 640 - 262, by, 252, 52, 'next', '▼ DESCEND DEEPER', { primary: true });
    drawButton(ctx, state, 640 + 10, by, 252, 52, 'restart', '↻ REPLAY DEPTH');
  } else {
    drawButton(ctx, state, 640 - 262, by, 252, 52, 'restart', won ? '↻ PLAY AGAIN' : '↻ TRY AGAIN', { primary: true });
    drawButton(ctx, state, 640 + 10, by, 252, 52, 'menu', '☰ CHOOSE DEPTH');
  }
  if (won && state.levelIndex >= LEVELS.length - 1) {
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '800 16px Georgia, serif';
    ctx.fillText('👑 You hold the Sunken Crown — every depth charted!', 640, by + 86);
  }
}
