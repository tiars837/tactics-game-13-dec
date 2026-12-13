// Combat maths: the forecast the player reads before committing, and the
// strike resolution that explains itself afterwards (hit, miss, and why).

import { terrainAt } from './terrain.js';
import { canHitFrom, dist } from './board.js';

function adjacentAllies(units, unit) {
  return units.filter((u) => u.alive && u.side === unit.side && u !== unit && dist(u, unit) === 1);
}

// Defence a unit actually fights with, and the reasons, for the forecast.
export function defenceOf(mission, units, unit, attacker) {
  const reasons = [];
  let def = unit.magic ? 0 : unit.def;
  if (attacker && attacker.magic) {
    reasons.push('magic ignores armour');
    def = 0;
  }
  const terr = terrainAt(mission, unit.x, unit.y);
  let cover = terr ? terr.cover : 0;
  if (attacker && attacker.cls === 'archer') {
    const from = terrainAt(mission, attacker.x, attacker.y);
    if (from && from.high && cover > 0) {
      cover = Math.floor(cover / 2);
      reasons.push('longshot halves cover');
    }
  }
  if (cover > 0) reasons.push(`${terr.name.toLowerCase()} cover +${cover}`);
  def += cover;
  if (unit.side === 'player' && adjacentAllies(units, unit).some((u) => u.cls === 'knight')) {
    def += 3;
    reasons.push('Shieldwall +3');
  }
  return { def, reasons };
}

export function attackOf(units, unit, movedTiles = 0) {
  const reasons = [];
  let atk = unit.atk;
  if (unit.cls === 'rider' && movedTiles >= 2) {
    const bonus = Math.floor(movedTiles / 2);
    atk += bonus;
    reasons.push(`ember charge +${bonus} (${movedTiles} tiles)`);
  }
  if (unit.side === 'foe' && unit.cls !== 'warchief' &&
      adjacentAllies(units, unit).some((u) => u.cls === 'warchief')) {
    atk += 2;
    reasons.push('Dread Standard +2');
  }
  return { atk, reasons };
}

export function hitChanceOf(mission, attacker, defender) {
  const terr = terrainAt(mission, defender.x, defender.y);
  const dodge = terr ? terr.dodge : 0;
  const chance = Math.max(5, Math.min(100, attacker.hit - dodge));
  return { chance, dodge, terrain: terr };
}

// Full forecast for attacker striking defender from attacker's tile.
// movedTiles feeds the rider's charge. Counter is null when out of band.
export function forecast(mission, units, attacker, defender, movedTiles = 0) {
  const atk = attackOf(units, attacker, movedTiles);
  const def = defenceOf(mission, units, defender, attacker);
  const hit = hitChanceOf(mission, attacker, defender);
  const damage = Math.max(1, atk.atk - def.def);
  const splash = attacker.cls === 'mage'
    ? units.filter((u) => u.alive && u.side !== attacker.side && u !== defender && dist(u, defender) === 1)
    : [];
  let counter = null;
  if (canHitFrom(mission, defender, defender, attacker)) {
    const cAtk = attackOf(units, defender, 0);
    const cDef = defenceOf(mission, units, attacker, defender);
    const cHit = hitChanceOf(mission, defender, attacker);
    counter = {
      damage: Math.max(1, cAtk.atk - cDef.def),
      hit: cHit.chance,
      crit: defender.crit,
      kills: Math.max(1, cAtk.atk - cDef.def) >= attacker.hp,
    };
  }
  return {
    damage,
    hit: hit.chance,
    crit: attacker.crit,
    kills: damage >= defender.hp,
    splash: splash.map((u) => ({ unit: u, damage: Math.max(1, Math.floor(damage / 2)) })),
    counter,
    reasons: [...atk.reasons, ...def.reasons,
      ...(hit.dodge ? [`${hit.terrain.name.toLowerCase()} dodge ${hit.dodge > 0 ? '-' : '+'}${Math.abs(hit.dodge)} hit`] : [])],
  };
}

// Resolve one strike. Returns an event describing exactly what happened,
// including why a miss missed, so the log and floaters can teach the player.
export function resolveStrike(mission, units, attacker, defender, rng, movedTiles = 0) {
  const fc = forecast(mission, units, attacker, defender, movedTiles);
  const roll = rng.next() * 100;
  if (roll >= fc.hit) {
    const terr = terrainAt(mission, defender.x, defender.y);
    const why = terr && terr.dodge > 0
      ? `${defender.name} slips behind the ${terr.name.toLowerCase()}`
      : `${defender.name} twists aside`;
    return { kind: 'miss', attacker, defender, why, forecast: fc };
  }
  const crit = rng.next() * 100 < fc.crit;
  const damage = crit ? Math.floor(fc.damage * 1.5) : fc.damage;
  defender.hp = Math.max(0, defender.hp - damage);
  const died = defender.hp <= 0;
  if (died) defender.alive = false;
  const splashHits = [];
  for (const s of fc.splash) {
    s.unit.hp = Math.max(0, s.unit.hp - s.damage);
    if (s.unit.hp <= 0) s.unit.alive = false;
    splashHits.push({ unit: s.unit, damage: s.damage, died: !s.unit.alive });
  }
  return { kind: 'hit', attacker, defender, damage, crit, died, splashHits, forecast: fc };
}

export function healAmount() {
  return 12;
}

export function xpForKill(victim) {
  return victim.cls === 'warchief' ? 60 : 34;
}

export function xpForHit() {
  return 12;
}

// Level up at 100 XP: +4 max HP (and heal 4), +1 attack, every other level +1 defence.
export function gainXp(unit, amount) {
  if (unit.side !== 'player' || !unit.alive) return null;
  unit.xp += amount;
  if (unit.xp < 100) return null;
  unit.xp -= 100;
  unit.level += 1;
  unit.maxHp += 4;
  unit.hp = Math.min(unit.maxHp, unit.hp + 4);
  unit.atk += 1;
  if (unit.level % 2 === 0) unit.def += 1;
  return unit.level;
}
