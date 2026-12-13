// Terrain kinds and the three mission maps. One character per tile:
//   .  meadow        f  forest (cover)     h  hill (high ground)
//   ~  river         =  bridge             #  stone wall
//   F  fort          r  road               s  ash (scorched ground)

export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, cover: 0, dodge: 0, blurb: 'Open grass. No cover.' },
  f: { name: 'Forest', cost: 2, cover: 2, dodge: 20, blurb: 'Forest: +2 defence, +20 dodge, slow to cross.' },
  h: { name: 'Hill', cost: 2, cover: 1, dodge: 10, high: true, blurb: 'Hill: +1 defence, +10 dodge; archers and mages reach one tile farther.' },
  '~': { name: 'River', cost: Infinity, cover: 0, dodge: 0, blurb: 'River: impassable except at a bridge.' },
  '=': { name: 'Bridge', cost: 1, cover: 0, dodge: 0, blurb: 'Bridge over the river. A chokepoint — hold it or rush it.' },
  '#': { name: 'Stone wall', cost: Infinity, cover: 0, dodge: 0, blurb: 'Ruined wall: impassable, blocks nothing else.' },
  F: { name: 'Fort', cost: 1, cover: 3, dodge: 25, heal: 4, blurb: 'Fort: +3 defence, +25 dodge, restores 4 HP each round.' },
  r: { name: 'Road', cost: 1, cover: 0, dodge: 0, blurb: 'Old road. Fast and exposed.' },
  s: { name: 'Ash field', cost: 1, cover: 0, dodge: -10, blurb: 'Ash field: -10 dodge. The ground itself betrays you.' },
};

export const COLS = 12;
export const ROWS = 9;

export const MISSIONS = [
  {
    id: 'meadow',
    title: 'Mission I — The Meadow Ambush',
    brief: 'Ash-raiders have burned the mill and wait in the treeline. Drive them off the meadow. Use the forest for cover and keep Sella, your cleric, behind the line.',
    objective: 'Defeat every raider.',
    rows: [
      '....ff....f.',
      '.f....hh....',
      '....f....f..',
      '..hh....~~..',
      '.f...rr.~~f.',
      '....rr...~~.',
      '..f.rr..f...',
      '....rr....h.',
      '.f...rr..f..',
    ],
    playerSpots: [[1, 7], [2, 8], [0, 6], [1, 8], [3, 7]],
    foes: [
      { cls: 'skirmisher', at: [9, 1] },
      { cls: 'brute', at: [7, 3] },
      { cls: 'skirmisher', at: [10, 4] },
      { cls: 'hexer', at: [9, 6] },
      { cls: 'brute', at: [7, 5] },
      { cls: 'skirmisher', at: [10, 7] },
    ],
  },
  {
    id: 'river',
    title: 'Mission II — The Ford at Emberfall',
    brief: 'The only bridge for a day\'s ride is held by raiders, with a fort on the far bank. Cross under fire, seize the fort, and do not let the river split your banner.',
    objective: 'Defeat every raider. The fort heals whoever holds it.',
    rows: [
      '...f.~~..f..',
      '.h...~~...h.',
      '....f~~.f...',
      '..f..~~....f',
      '.rr..==..rr.',
      '....f~~..F..',
      '..h..~~.f...',
      '.f...~~...f.',
      '....h~~..h..',
    ],
    playerSpots: [[1, 4], [0, 3], [0, 5], [1, 6], [2, 4]],
    foes: [
      { cls: 'skirmisher', at: [7, 4] },
      { cls: 'brute', at: [8, 3] },
      { cls: 'archer-foe', at: [9, 2] },
      { cls: 'hexer', at: [9, 6] },
      { cls: 'brute', at: [8, 5] },
      { cls: 'skirmisher', at: [10, 4] },
      { cls: 'archer-foe', at: [10, 7] },
      { cls: 'skirmisher', at: [10, 1] },
    ],
  },
  {
    id: 'fort',
    title: 'Mission III — The Ashen Standard',
    brief: 'Warchief Brakka has raised the Ashen Standard in the ruined fort. Break his guard, weather the ash fields, and bring the banner down. Brakka hits like a falling gate — soften him first.',
    objective: 'Defeat Brakka and his guard.',
    rows: [
      '.f..ss..#F#.',
      '....ss..#..#',
      '..f.....ss..',
      '.hh..f......',
      '....rr..f.h.',
      '..f.rr......',
      '....rr..ss..',
      '.h..rr..ss.f',
      '..f....f....',
    ],
    playerSpots: [[2, 8], [1, 7], [0, 8], [3, 8], [2, 6]],
    foes: [
      { cls: 'warchief', at: [9, 0] },
      { cls: 'brute', at: [8, 2] },
      { cls: 'brute', at: [10, 2] },
      { cls: 'hexer', at: [7, 1] },
      { cls: 'archer-foe', at: [10, 4] },
      { cls: 'skirmisher', at: [6, 4] },
      { cls: 'hexer', at: [5, 2] },
    ],
  },
];

export function terrainAt(mission, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return TERRAIN[mission.rows[y][x]];
}

export function tileChar(mission, x, y) {
  return mission.rows[y][x];
}
