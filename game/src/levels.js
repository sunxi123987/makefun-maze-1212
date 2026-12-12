// The five depths of the labyrinth. Each depth is bigger, darker and
// better guarded than the last, and wears its own stone and lantern light.

export const LEVELS = [
  {
    name: 'Depth I — The Mossy Threshold',
    cols: 21, rows: 15, gates: 1, sentinels: 1, gems: 6, spikes: 3,
    oil: 150, parSeconds: 95, braid: 0.10,
    theme: { floorA: '#3d5a46', floorB: '#334d3b', wall: '#6d8a72', wallTop: '#a3c2a4', accent: '#ffd97a', fog: '#0a120d', glow: '255,214,120' },
  },
  {
    name: 'Depth II — The Drowned Gallery',
    cols: 23, rows: 15, gates: 1, sentinels: 2, gems: 8, spikes: 5,
    oil: 165, parSeconds: 115, braid: 0.09,
    theme: { floorA: '#2f4d66', floorB: '#274259', wall: '#55809e', wallTop: '#93bcd4', accent: '#7fe3ff', fog: '#08111a', glow: '140,220,255' },
  },
  {
    name: 'Depth III — The Ember Vaults',
    cols: 25, rows: 17, gates: 2, sentinels: 2, gems: 10, spikes: 7,
    oil: 180, parSeconds: 140, braid: 0.08,
    theme: { floorA: '#5f4232', floorB: '#51382a', wall: '#8f6248', wallTop: '#c9976b', accent: '#ffb35c', fog: '#140c08', glow: '255,176,92' },
  },
  {
    name: 'Depth IV — The Violet Deep',
    cols: 27, rows: 17, gates: 2, sentinels: 3, gems: 12, spikes: 9,
    oil: 195, parSeconds: 165, braid: 0.07,
    theme: { floorA: '#4a3a68', floorB: '#40315a', wall: '#75609e', wallTop: '#ab97d4', accent: '#d9a7ff', fog: '#0e0a1a', glow: '205,160,255' },
  },
  {
    name: 'Depth V — The Sunken Crown',
    cols: 29, rows: 19, gates: 3, sentinels: 4, gems: 14, spikes: 12,
    oil: 215, parSeconds: 200, braid: 0.06,
    theme: { floorA: '#554a30', floorB: '#483f28', wall: '#8f7a48', wallTop: '#c9ae6e', accent: '#ffe28a', fog: '#12100a', glow: '255,226,138' },
  },
];

export const DIFFICULTIES = {
  wanderer: { label: 'Wanderer', hearts: 5, oilDrain: 0.65, sentinelSpeed: 1.55, blurb: 'A forgiving lantern, slow sentinels.' },
  cartographer: { label: 'Cartographer', hearts: 4, oilDrain: 1.0, sentinelSpeed: 1.95, blurb: 'The intended descent. Chart or perish.' },
  nightmare: { label: 'Nightmare', hearts: 3, oilDrain: 1.45, sentinelSpeed: 2.45, blurb: 'Thin oil, fast sentinels, no mercy.' },
};

export const GATE_COLORS = [
  { id: 'sun', name: 'Sun Key', ink: '#ffd34d', deep: '#8a6414' },
  { id: 'tide', name: 'Tide Key', ink: '#4dd8ff', deep: '#14607a' },
  { id: 'rose', name: 'Rose Key', ink: '#ff7ab0', deep: '#7a1f45' },
];
