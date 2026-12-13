// Board geometry: movement ranges over terrain costs, paths, weapon reach.

import { COLS, ROWS, terrainAt } from './terrain.js';

export const key = (x, y) => x + ',' + y;
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function unitAt(units, x, y) {
  return units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

// Dijkstra from the unit's tile. Enemies block passage; allies may be passed
// through but not stopped on. Returns Map key -> {x, y, cost, prev}.
export function movementRange(mission, units, unit) {
  const start = key(unit.x, unit.y);
  const best = new Map([[start, { x: unit.x, y: unit.y, cost: 0, prev: null }]]);
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    const curNode = best.get(key(cur.x, cur.y));
    if (!curNode || cur.cost > curNode.cost) continue;
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBoard(nx, ny)) continue;
      const terr = terrainAt(mission, nx, ny);
      if (!terr || !isFinite(terr.cost)) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.side !== unit.side) continue; // foes block
      const cost = cur.cost + terr.cost;
      if (cost > unit.move) continue;
      const k = key(nx, ny);
      const known = best.get(k);
      if (!known || cost < known.cost) {
        best.set(k, { x: nx, y: ny, cost, prev: key(cur.x, cur.y) });
        frontier.push({ x: nx, y: ny, cost });
      }
    }
  }
  // Tiles the unit may actually stop on: reachable, empty (or its own start).
  const stops = new Map();
  for (const [k, node] of best) {
    const occupant = unitAt(units, node.x, node.y);
    if (!occupant || occupant === unit) stops.set(k, node);
  }
  return { reach: best, stops };
}

export function pathTo(range, x, y) {
  const path = [];
  let k = key(x, y);
  let guard = 0;
  while (k && guard++ < 200) {
    const node = range.reach.get(k);
    if (!node) return null;
    path.unshift({ x: node.x, y: node.y });
    k = node.prev;
  }
  return path;
}

// Effective weapon band, widened on high ground for archer and mage kinds.
export function weaponBand(mission, unit, from = unit) {
  let [lo, hi] = unit.range;
  const terr = terrainAt(mission, from.x, from.y);
  if (terr && terr.high && (unit.cls === 'archer' || unit.cls === 'mage' || unit.cls === 'archer-foe')) {
    hi += 1;
  }
  return [lo, hi];
}

export function canHitFrom(mission, unit, from, target) {
  const [lo, hi] = weaponBand(mission, unit, from);
  const d = Math.abs(from.x - target.x) + Math.abs(from.y - target.y);
  return d >= lo && d <= hi;
}

// Every tile the unit could strike from a given tile (for the red overlay).
export function strikeTiles(mission, unit, from) {
  const [lo, hi] = weaponBand(mission, unit, from);
  const tiles = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const d = Math.abs(from.x - x) + Math.abs(from.y - y);
      if (d >= lo && d <= hi) tiles.push({ x, y });
    }
  }
  return tiles;
}

// Threat map: tiles any foe could strike next activation (move + reach).
export function threatTiles(mission, units, side) {
  const threatened = new Set();
  for (const foe of units) {
    if (!foe.alive || foe.side === side) continue;
    const range = movementRange(mission, units, foe);
    for (const node of range.stops.values()) {
      for (const t of strikeTiles(mission, foe, node)) threatened.add(key(t.x, t.y));
    }
  }
  return threatened;
}
