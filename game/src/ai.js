// Enemy brain: every raider weighs every tile it can reach and every hero it
// could strike from there, then picks the plan with the best expected trade.
// Cover, kills, wounded prey and staying in weapon band all count.

import { terrainAt } from './terrain.js';
import { movementRange, canHitFrom, dist } from './board.js';
import { forecast } from './combat.js';

function tileScore(mission, units, foe, node) {
  const terr = terrainAt(mission, node.x, node.y);
  let score = 0;
  if (terr) score += terr.cover * 6 + terr.dodge * 0.35;
  if (terr && terr.heal) score += 14;
  // Ranged raiders keep their band: standing next to a hero is a mistake.
  const heroes = units.filter((u) => u.alive && u.side === 'player');
  const nearest = Math.min(...heroes.map((h) => Math.abs(h.x - node.x) + Math.abs(h.y - node.y)));
  if (foe.range[0] >= 2 && nearest <= 1) score -= 26;
  if (foe.cls === 'warchief') {
    const guardNear = units.filter((u) => u.alive && u.side === 'foe' && u !== foe &&
      Math.abs(u.x - node.x) + Math.abs(u.y - node.y) === 1).length;
    score += guardNear * 5; // the Standard wants its guard close
  }
  return score;
}

function strikeScore(mission, units, foe, from, target, movedTiles) {
  const ghost = { ...foe, x: from.x, y: from.y };
  const fc = forecast(mission, units, ghost, target, movedTiles);
  let score = fc.damage * (fc.hit / 100) * 10;
  if (fc.kills) score += 90;
  if (target.hp <= fc.damage + 4) score += 18;          // finish the wounded
  if (target.cls === 'cleric') score += 16;              // silence the healer
  if (target.cls === 'mage') score += 10;
  score += fc.splash.length * 12;
  if (fc.counter) score -= fc.counter.damage * (fc.counter.hit / 100) * 7;
  if (fc.counter && fc.counter.kills) score -= 70;       // do not trade its life away
  return score;
}

// Returns { path, target } — path includes the start tile; target may be null
// when no hero is reachable, in which case the raider advances on the banner.
export function planFoeTurn(mission, units, foe) {
  const range = movementRange(mission, units, foe);
  const heroes = units.filter((u) => u.alive && u.side === 'player');
  let best = null;

  for (const node of range.stops.values()) {
    const moved = node.cost;
    let bestTarget = null;
    let bestStrike = -Infinity;
    for (const hero of heroes) {
      if (!canHitFrom(mission, foe, node, hero)) continue;
      const s = strikeScore(mission, units, foe, node, hero, moved);
      if (s > bestStrike) { bestStrike = s; bestTarget = hero; }
    }
    const advance = -Math.min(...heroes.map((h) => dist(node, h))) * 3.2;
    const score = tileScore(mission, units, foe, node) + advance +
      (bestTarget ? 40 + bestStrike : 0) - moved * 0.4;
    if (!best || score > best.score) {
      best = { node, target: bestTarget, score };
    }
  }

  // Rebuild the path to the chosen tile.
  const path = [];
  let node = best.node;
  const seen = new Set();
  while (node && !seen.has(node.x + ',' + node.y)) {
    seen.add(node.x + ',' + node.y);
    path.unshift({ x: node.x, y: node.y });
    node = node.prev ? range.reach.get(node.prev) : null;
  }
  return { path, target: best.target, dest: { x: best.node.x, y: best.node.y } };
}
