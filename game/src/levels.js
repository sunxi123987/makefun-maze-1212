// The five depths of the labyrinth. Each depth is bigger, darker and
// better guarded than the last, and wears its own stone and lantern light.
// Deeper depths add twin portals, cracked walls and more flare pickups.

export const LEVELS = [
  {
    name: 'Depth I — The Mossy Threshold',
    cols: 21, rows: 15, gates: 1, sentinels: 1, gems: 6, spikes: 3,
    portals: 1, cracks: 3, flares: 2,
    oil: 150, parSeconds: 95, braid: 0.10,
    theme: { floorA: '#4a7057', floorB: '#3e6249', wall: '#7fa389', wallTop: '#b7d6b4', accent: '#ffd97a', fog: '#16241b', mist: '120,180,140', glow: '255,214,120' },
  },
  {
    name: 'Depth II — The Drowned Gallery',
    cols: 23, rows: 15, gates: 1, sentinels: 2, gems: 8, spikes: 5,
    portals: 1, cracks: 4, flares: 2,
    oil: 165, parSeconds: 115, braid: 0.09,
    theme: { floorA: '#3a6284', floorB: '#31536f', wall: '#6798b8', wallTop: '#a8d2ea', accent: '#7fe3ff', fog: '#101e2c', mist: '110,170,220', glow: '140,220,255' },
  },
  {
    name: 'Depth III — The Ember Vaults',
    cols: 25, rows: 17, gates: 2, sentinels: 2, gems: 10, spikes: 7,
    portals: 1, cracks: 5, flares: 3,
    oil: 180, parSeconds: 140, braid: 0.08,
    theme: { floorA: '#75503a', floorB: '#65432f', wall: '#a8744f', wallTop: '#e0aa76', accent: '#ffb35c', fog: '#211208', mist: '220,150,90', glow: '255,176,92' },
  },
  {
    name: 'Depth IV — The Violet Deep',
    cols: 27, rows: 17, gates: 2, sentinels: 3, gems: 12, spikes: 9,
    portals: 1, cracks: 6, flares: 3,
    oil: 195, parSeconds: 165, braid: 0.07,
    theme: { floorA: '#5a4880', floorB: '#4c3c6e', wall: '#8a74b8', wallTop: '#c4aee8', accent: '#d9a7ff', fog: '#170f2a', mist: '170,140,230', glow: '205,160,255' },
  },
  {
    name: 'Depth V — The Sunken Crown',
    cols: 29, rows: 19, gates: 3, sentinels: 4, gems: 14, spikes: 12,
    portals: 1, cracks: 7, flares: 4,
    oil: 215, parSeconds: 200, braid: 0.06,
    theme: { floorA: '#6b5c3a', floorB: '#5a4d2f', wall: '#a89054', wallTop: '#e2c887', accent: '#ffe28a', fog: '#1d180c', mist: '230,200,120', glow: '255,226,138' },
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
