// Emberfall Banner — game flow: initiative turns, player input, enemy turns,
// mission progression. Rendering lives in render.js, panels in ui.js.

import { MISSIONS, terrainAt } from './terrain.js';
import { HEROES, makeUnit, foeName, classOf } from './units.js';
import { movementRange, pathTo, canHitFrom, strikeTiles, key, dist } from './board.js';
import { forecast, resolveStrike, healAmount, xpForKill, xpForHit, gainXp } from './combat.js';
import { planFoeTurn } from './ai.js';
import { drawBoard, tileCenter, TILE } from './render.js';
import { Fx } from './fx.js';
import { sfx, setSound, soundOn } from './audio.js';
import {
  renderRibbon, renderTurnBanner, renderUnitCard, renderForecast,
  renderActions, pushLog, clearLog, flashPhase, showOverlay, hideOverlay,
} from './ui.js';
import { makeRng } from './rng.js';

const params = new URLSearchParams(location.search);
const SEED = params.get('seed') || 'emberfall';
const SHOT = params.get('shot');
const rng = makeRng(SEED);

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');

const state = {
  missionIndex: 0,
  mission: MISSIONS[0],
  units: [],
  order: [],
  round: 1,
  active: null,
  phase: 'title', // title | move | act | forecast | animating | over
  range: null,
  hover: null,
  forecastTarget: null,
  positions: new Map(),
  fx: new Fx(),
  heroSnapshot: null,
  busy: false,
};

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const heroes = () => state.units.filter((u) => u.side === 'player');
const foes = () => state.units.filter((u) => u.side === 'foe');
const aliveHeroes = () => heroes().filter((u) => u.alive);
const aliveFoes = () => foes().filter((u) => u.alive);

// ---------------------------------------------------------------- setup

function buildHeroes() {
  return HEROES.map((h) => makeUnit({ name: h.name, cls: h.cls, side: 'player', x: 0, y: 0 }));
}

let heroRoster = buildHeroes();

function snapshotHeroes() {
  return heroRoster.map((h) => ({
    hp: h.hp, maxHp: h.maxHp, atk: h.atk, def: h.def, level: h.level, xp: h.xp,
  }));
}

function restoreHeroes(snap) {
  heroRoster.forEach((h, i) => Object.assign(h, snap[i], { alive: true, acted: false }));
}

function startMission(index, { keepSnapshot = false } = {}) {
  state.missionIndex = index;
  state.mission = MISSIONS[index];
  if (!keepSnapshot) state.heroSnapshot = snapshotHeroes();

  const foeCounts = {};
  const foeUnits = state.mission.foes.map((f) => {
    const n = foeCounts[f.cls] = (foeCounts[f.cls] || 0) + 1;
    return makeUnit({
      name: foeName(f.cls, n - 1), cls: f.cls, side: 'foe', x: f.at[0], y: f.at[1],
    });
  });
  heroRoster.forEach((h, i) => {
    const [x, y] = state.mission.playerSpots[i];
    h.x = x; h.y = y; h.alive = true; h.acted = false; h.movedTiles = 0;
  });
  state.units = [...heroRoster, ...foeUnits];
  state.round = 1;
  state.order = [...state.units].sort((a, b) =>
    b.speed - a.speed || (a.side === b.side ? a.id - b.id : a.side === 'player' ? -1 : 1));
  state.positions = new Map(state.units.map((u) => [u.id, tileCenter(u.x, u.y)]));
  state.active = null;
  state.phase = 'animating';
  state.forecastTarget = null;

  document.getElementById('mission-line').textContent =
    state.mission.title + ' · ' + state.mission.objective;
  document.getElementById('seed-line').textContent = 'seed: ' + SEED;
  clearLog();
  pushLog(`<b>${state.mission.title}</b> — ${state.mission.objective}`);
  renderForecast(null);
  renderActions([]);
  refreshPanels();
}

function refreshPanels(inspect = state.active) {
  renderRibbon(state.order, state.active ? state.active.id : null, state.round);
  renderUnitCard(state.mission, inspect);
  if (state.active) {
    const mine = state.active.side === 'player';
    renderTurnBanner(
      `Round ${state.round} · ${state.active.name}'s turn${mine ? '' : ' — ash-raiders move'}`,
      !mine,
    );
  }
}

// ---------------------------------------------------------------- turns

async function nextTurn() {
  if (checkEnd()) return;
  let next = state.order.find((u) => u.alive && !u.acted);
  if (!next) {
    state.round += 1;
    for (const u of state.units) u.acted = false;
    // Forts mend their holders at the round's turn.
    for (const u of state.units) {
      if (!u.alive) continue;
      const terr = terrainAt(state.mission, u.x, u.y);
      if (terr && terr.heal && u.hp < u.maxHp) {
        u.hp = Math.min(u.maxHp, u.hp + terr.heal);
        const c = tileCenter(u.x, u.y);
        state.fx.floater(c.x, c.y - 40, `+${terr.heal}`, '#8fd14f');
        pushLog(`${u.name} rests in the fort and recovers ${terr.heal} HP.`);
      }
    }
    flashPhase('Round ' + state.round);
    sfx.turn();
    await wait(650);
    next = state.order.find((u) => u.alive && !u.acted);
  }
  state.active = next;
  state.active.movedTiles = 0;
  state.forecastTarget = null;
  renderForecast(null);
  refreshPanels();

  if (next.side === 'foe') {
    state.phase = 'animating';
    renderActions([]);
    await wait(420);
    await runFoeTurn(next);
  } else {
    enterMovePhase();
  }
}

function enterMovePhase() {
  const unit = state.active;
  state.phase = 'move';
  state.range = movementRange(state.mission, state.units, unit);
  renderActions([
    {
      label: `Wait — end ${unit.name}'s turn`,
      small: 'Space. Staying put keeps cover and Shieldwall in place.',
      onClick: () => endPlayerTurn(),
    },
  ]);
  refreshPanels();
}

function enterActPhase() {
  const unit = state.active;
  state.phase = 'act';
  const targets = aliveFoes().filter((f) => canHitFrom(state.mission, unit, unit, f));
  const actions = [];
  if (unit.cls === 'cleric') {
    const hurt = aliveHeroes().filter((h) => h.hp < h.maxHp && dist(h, unit) <= 2);
    actions.push({
      label: hurt.length ? 'Mend — click a green-ringed ally' : 'Mend — no wounded ally in reach',
      small: `Restore ${healAmount()} HP to an ally within 2 tiles.`,
      disabled: !hurt.length,
      onClick: () => {},
    });
  }
  actions.push({
    label: targets.length ? `Strike — click a red-ringed foe (${targets.length} in reach)` : 'No foe in weapon reach',
    small: 'You will see the full forecast before committing.',
    disabled: !targets.length,
    onClick: () => {},
  });
  actions.push({
    label: 'Undo move',
    small: 'Esc. Step back and choose another tile.',
    onClick: () => undoMove(),
  });
  actions.push({
    label: `Wait — end ${unit.name}'s turn`,
    small: 'Space.',
    primary: !targets.length,
    onClick: () => endPlayerTurn(),
  });
  renderActions(actions);
  refreshPanels();
}

function undoMove() {
  const unit = state.active;
  if (!unit || state.phase !== 'act') return;
  unit.x = unit.turnStart.x;
  unit.y = unit.turnStart.y;
  unit.movedTiles = 0;
  state.positions.set(unit.id, tileCenter(unit.x, unit.y));
  sfx.select();
  enterMovePhase();
}

async function endPlayerTurn() {
  if (state.busy || !state.active || state.active.side !== 'player') return;
  state.active.acted = true;
  state.phase = 'animating';
  renderActions([]);
  renderForecast(null);
  await wait(180);
  nextTurn();
}

async function runFoeTurn(foe) {
  state.busy = true;
  const plan = planFoeTurn(state.mission, state.units, foe);
  await animatePath(foe, plan.path);
  foe.movedTiles = plan.path.length - 1;
  if (plan.target && plan.target.alive && canHitFrom(state.mission, foe, foe, plan.target)) {
    await strikeSequence(foe, plan.target);
  } else {
    pushLog(`${foe.name} advances through the ${terrainAt(state.mission, foe.x, foe.y).name.toLowerCase()}.`);
    await wait(220);
  }
  foe.acted = true;
  state.busy = false;
  refreshPanels();
  nextTurn();
}

// ---------------------------------------------------------------- combat

async function animatePath(unit, path) {
  if (!path || path.length < 2) {
    unit.x = path ? path[0].x : unit.x;
    unit.y = path ? path[0].y : unit.y;
    return;
  }
  const pos = state.positions.get(unit.id);
  for (const step of path.slice(1)) {
    const target = tileCenter(step.x, step.y);
    const from = { ...pos };
    const t0 = performance.now();
    const dur = 150;
    sfx.step();
    await new Promise((resolve) => {
      const tick = () => {
        const t = Math.min(1, (performance.now() - t0) / dur);
        pos.x = from.x + (target.x - from.x) * t;
        pos.y = from.y + (target.y - from.y) * t - Math.sin(t * Math.PI) * 7;
        if (t < 1) requestAnimationFrame(tick);
        else resolve();
      };
      tick();
    });
    unit.x = step.x;
    unit.y = step.y;
  }
  const c = tileCenter(unit.x, unit.y);
  pos.x = c.x; pos.y = c.y;
}

async function lunge(attacker, defender) {
  const pos = state.positions.get(attacker.id);
  const home = tileCenter(attacker.x, attacker.y);
  const toward = tileCenter(defender.x, defender.y);
  const dx = (toward.x - home.x) * 0.32;
  const dy = (toward.y - home.y) * 0.32;
  const t0 = performance.now();
  await new Promise((resolve) => {
    const tick = () => {
      const t = Math.min(1, (performance.now() - t0) / 300);
      const k = Math.sin(t * Math.PI);
      pos.x = home.x + dx * k;
      pos.y = home.y + dy * k;
      if (t < 1) requestAnimationFrame(tick);
      else { pos.x = home.x; pos.y = home.y; resolve(); }
    };
    tick();
  });
}

function awardXp(unit, amount) {
  const level = gainXp(unit, amount);
  if (level) {
    const c = tileCenter(unit.x, unit.y);
    state.fx.floater(c.x, c.y - 58, 'LEVEL ' + level + '!', '#ffd166', true);
    state.fx.burst(c.x, c.y - 30, '#ffd166', 22, 120);
    sfx.levelup();
    pushLog(`<b>${unit.name}</b> reaches level ${level}! +4 HP, +1 attack${level % 2 === 0 ? ', +1 defence' : ''}.`);
  }
}

async function applyStrike(attacker, defender) {
  const ranged = dist(attacker, defender) > 1;
  if (attacker.magic) sfx.magic();
  else if (ranged) sfx.bow();
  else sfx.swing();
  await lunge(attacker, defender);
  const ev = resolveStrike(state.mission, state.units, attacker, defender, rng, attacker.movedTiles || 0);
  const c = tileCenter(defender.x, defender.y);
  if (ev.kind === 'miss') {
    state.fx.floater(c.x, c.y - 46, 'MISS', '#ff9a8a');
    sfx.miss();
    pushLog(`<span class="miss">${attacker.name} strikes at ${defender.name} — miss.</span> ${ev.why}. (${ev.forecast.hit}% to hit)`);
  } else {
    state.fx.flash(defender);
    state.fx.floater(c.x, c.y - 46, (ev.crit ? 'CRIT ' : '') + '−' + ev.damage, ev.crit ? '#ffd166' : '#fff3dd', ev.crit);
    state.fx.burst(c.x, c.y - 26, attacker.magic ? '#ff9a3c' : '#e8dcc0', ev.crit ? 26 : 15);
    if (ev.crit) { sfx.crit(); state.fx.shake(6, 280); } else sfx.hit();
    pushLog(`<span class="hit">${attacker.name} hits ${defender.name} for ${ev.damage}${ev.crit ? ' — critical!' : ''}</span> ${defender.alive ? `(${defender.hp} HP left)` : ''}`);
    for (const s of ev.splashHits) {
      const sc = tileCenter(s.unit.x, s.unit.y);
      state.fx.floater(sc.x, sc.y - 46, '−' + s.damage, '#ffb84d');
      state.fx.burst(sc.x, sc.y - 26, '#ff9a3c', 12);
      pushLog(`Ember splash scorches ${s.unit.name} for ${s.damage}.`);
      if (s.died) announceDeath(s.unit, attacker);
    }
    if (ev.died) announceDeath(defender, attacker);
    awardXp(attacker, xpForHit() + (ev.died ? xpForKill(defender) : 0));
  }
  refreshPanels(state.active);
  await wait(520);
  return ev;
}

function announceDeath(unit, killer) {
  const c = tileCenter(unit.x, unit.y);
  state.fx.burst(c.x, c.y - 24, unit.side === 'player' ? '#ffd166' : '#ff6b5e', 30, 170);
  state.fx.shake(5, 260);
  sfx.death();
  pushLog(`<span class="death">${unit.name} falls${killer ? ' to ' + killer.name : ''}.</span>`);
}

async function strikeSequence(attacker, defender) {
  const ev = await applyStrike(attacker, defender);
  if (defender.alive && attacker.alive && canHitFrom(state.mission, defender, defender, attacker)) {
    await wait(200);
    pushLog(`${defender.name} counters!`);
    await applyStrike(defender, attacker);
  }
  return ev;
}

async function playerStrike(target) {
  const unit = state.active;
  state.busy = true;
  state.phase = 'animating';
  renderForecast(null);
  renderActions([]);
  await strikeSequence(unit, target);
  unit.acted = true;
  state.busy = false;
  refreshPanels();
  nextTurn();
}

async function playerHeal(target) {
  const unit = state.active;
  state.busy = true;
  state.phase = 'animating';
  renderActions([]);
  const amount = Math.min(healAmount(), target.maxHp - target.hp);
  target.hp += amount;
  const c = tileCenter(target.x, target.y);
  state.fx.floater(c.x, c.y - 46, '+' + amount, '#8fd14f', true);
  state.fx.burst(c.x, c.y - 30, '#b7e26b', 18, 90);
  sfx.heal();
  pushLog(`<span class="hit">${unit.name} mends ${target.name} for ${amount} HP.</span>`);
  awardXp(unit, 16);
  await wait(560);
  unit.acted = true;
  state.busy = false;
  refreshPanels();
  nextTurn();
}

// ---------------------------------------------------------------- end states

function checkEnd() {
  if (state.phase === 'over') return true;
  if (aliveFoes().length === 0) {
    state.phase = 'over';
    sfx.victory();
    const last = state.missionIndex >= MISSIONS.length - 1;
    const roster = heroRoster.map((h) =>
      `<span>${h.name} · ${classOf(h).label} Lv ${h.level} · HP ${Math.max(0, h.hp)}/${h.maxHp}</span>`).join('');
    showOverlay(`<div class="card">
      <h2>${last ? 'The banner stands' : 'Victory'}</h2>
      <p>${last
        ? 'Brakka\'s standard burns in the fort yard. The road to Emberfall is open, and five names are sung in every hall along it.'
        : state.mission.title + ' is won. The banner catches its breath before the next march.'}</p>
      <div class="roster">${roster}</div>
      <p class="small">Survivors recover half their wounds on the march. Levels and experience carry on.</p>
      <div class="row">
        ${last
          ? '<button type="button" class="primary" id="ov-again">Play the campaign again</button>'
          : '<button type="button" class="primary" id="ov-next">March to the next mission</button>'}
      </div>
    </div>`);
    const btn = document.getElementById(last ? 'ov-again' : 'ov-next');
    btn.addEventListener('click', () => {
      hideOverlay();
      if (last) {
        heroRoster = buildHeroes();
        startMission(0);
      } else {
        for (const h of heroRoster) {
          if (h.alive) h.hp = Math.min(h.maxHp, h.hp + Math.ceil((h.maxHp - h.hp) / 2));
          else { h.alive = true; h.hp = Math.ceil(h.maxHp / 2); }
        }
        startMission(state.missionIndex + 1);
      }
      briefThenBegin();
    });
    return true;
  }
  if (aliveHeroes().length === 0) {
    state.phase = 'over';
    sfx.defeat();
    showOverlay(`<div class="card">
      <h2>The banner falls</h2>
      <p>Every hero is down and the ash takes the field. But banners are raised again — regroup and try the mission once more.</p>
      <p class="small">Tip: forest and fort cover turn hits into misses, and the forecast always shows the counter before you commit.</p>
      <div class="row"><button type="button" class="primary" id="ov-retry">Retry ${state.mission.title.split('—')[0].trim()}</button></div>
    </div>`);
    document.getElementById('ov-retry').addEventListener('click', () => {
      hideOverlay();
      restoreHeroes(state.heroSnapshot);
      startMission(state.missionIndex, { keepSnapshot: true });
      briefThenBegin();
    });
    return true;
  }
  return false;
}

function briefThenBegin() {
  const m = state.mission;
  showOverlay(`<div class="card">
    <h2>${m.title}</h2>
    <p>${m.brief}</p>
    <p class="small"><b>Objective:</b> ${m.objective} Units act in speed order — watch the ribbon above the board.</p>
    <div class="row"><button type="button" class="primary" id="ov-begin">Raise the banner</button></div>
  </div>`);
  document.getElementById('ov-begin').addEventListener('click', () => {
    hideOverlay();
    flashPhase(m.title.split('—')[1].trim());
    sfx.turn();
    setTimeout(nextTurn, 500);
  });
}

function showHelp() {
  showOverlay(`<div class="card">
    <h2>How to play</h2>
    <ul>
      <li>Units act one at a time in <b>speed order</b> — the ribbon above the board is the turn order, the glowing chip acts now.</li>
      <li>On a hero's turn, click a <b>blue tile</b> to move (forest and hills cost 2), then click a <b>red-ringed foe</b> to see the forecast: damage, hit chance, crit, splash and the counter. Nothing is spent until you press Strike.</li>
      <li><b>Terrain matters:</b> forest +2 defence and +20 dodge, fort +3/+25 and heals, hills extend archer and mage range, ash fields make you easier to hit.</li>
      <li><b>Abilities combine:</b> Bram's Shieldwall guards neighbours, Ysolt's charge grows with distance run, Fen's longshot halves cover from a hill, Mira's nova splashes, Sella mends.</li>
      <li>Magic ignores armour. Archers cannot shoot adjacent foes. A foe that survives and can reach you <b>counters</b>.</li>
      <li>Win all three missions. Heroes level up and carry wounds between them.</li>
    </ul>
    <div class="row"><button type="button" class="primary" id="ov-close">Back to the battle</button></div>
  </div>`);
  document.getElementById('ov-close').addEventListener('click', hideOverlay);
}

// ---------------------------------------------------------------- input

function tileFromEvent(ev) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((ev.clientX - rect.left) / rect.width * canvas.width / TILE);
  const y = Math.floor((ev.clientY - rect.top) / rect.height * canvas.height / TILE);
  return { x, y };
}

function unitOnTile(x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

canvas.addEventListener('mousemove', (ev) => {
  const t = tileFromEvent(ev);
  state.hover = t;
  const occupant = unitOnTile(t.x, t.y);
  if (occupant) renderUnitCard(state.mission, occupant);
  else if (state.active) renderUnitCard(state.mission, state.active);
});

canvas.addEventListener('mouseleave', () => { state.hover = null; });

canvas.addEventListener('click', async (ev) => {
  if (state.busy || !state.active || state.active.side !== 'player') return;
  const t = tileFromEvent(ev);
  const unit = state.active;
  const occupant = unitOnTile(t.x, t.y);

  if (state.phase === 'move') {
    // Strike without moving first.
    if (occupant && occupant.side === 'foe' && canHitFrom(state.mission, unit, unit, occupant)) {
      unit.turnStart = { x: unit.x, y: unit.y };
      openForecast(occupant);
      return;
    }
    const node = state.range.stops.get(key(t.x, t.y));
    if (!node) { sfx.select(); return; }
    state.busy = true;
    unit.turnStart = { x: unit.x, y: unit.y };
    const path = pathTo(state.range, t.x, t.y);
    await animatePath(unit, path);
    unit.movedTiles = path.length - 1;
    state.busy = false;
    enterActPhase();
    return;
  }

  if (state.phase === 'act') {
    if (occupant && occupant.side === 'foe' && canHitFrom(state.mission, unit, unit, occupant)) {
      openForecast(occupant);
      return;
    }
    if (unit.cls === 'cleric' && occupant && occupant.side === 'player' &&
        occupant.hp < occupant.maxHp && dist(occupant, unit) <= 2) {
      playerHeal(occupant);
      return;
    }
    sfx.select();
    return;
  }

  if (state.phase === 'forecast') {
    if (occupant && occupant.side === 'foe' && occupant !== state.forecastTarget &&
        canHitFrom(state.mission, unit, unit, occupant)) {
      openForecast(occupant);
    }
  }
});

function openForecast(target) {
  const unit = state.active;
  state.phase = 'forecast';
  state.forecastTarget = target;
  sfx.select();
  const fc = forecast(state.mission, state.units, unit, target, unit.movedTiles || 0);
  renderForecast(unit, target, fc,
    () => playerStrike(target),
    () => {
      state.forecastTarget = null;
      renderForecast(null);
      enterActPhase();
    });
  renderUnitCard(state.mission, target);
}

document.addEventListener('keydown', (ev) => {
  if (ev.key === ' ') {
    ev.preventDefault();
    if (state.phase === 'move' || state.phase === 'act') endPlayerTurn();
  } else if (ev.key === 'Escape') {
    if (state.phase === 'forecast') {
      state.forecastTarget = null;
      renderForecast(null);
      enterActPhase();
    } else if (state.phase === 'act') undoMove();
  } else if (ev.key === 'h' || ev.key === 'H') showHelp();
  else if (ev.key === 'm' || ev.key === 'M') toggleSound();
  else if (ev.key === 'r' || ev.key === 'R') restartMission();
});

function toggleSound() {
  const on = setSound(!soundOn());
  document.getElementById('btn-sound').textContent = on ? 'Sound on' : 'Sound off';
  if (on) sfx.select();
}

function restartMission() {
  if (state.busy) return;
  hideOverlay();
  restoreHeroes(state.heroSnapshot);
  startMission(state.missionIndex, { keepSnapshot: true });
  briefThenBegin();
}

document.getElementById('btn-help').addEventListener('click', showHelp);
document.getElementById('btn-sound').addEventListener('click', toggleSound);
document.getElementById('btn-restart').addEventListener('click', restartMission);

// ---------------------------------------------------------------- view

function currentView() {
  const unit = state.active;
  let moveTiles = null;
  let strikes = null;
  let healTiles = null;
  let path = null;
  if (unit && unit.side === 'player' && !state.busy) {
    if (state.phase === 'move' && state.range) {
      moveTiles = [...state.range.stops.values()];
      strikes = strikeTiles(state.mission, unit, unit);
      if (state.hover && state.range.stops.has(key(state.hover.x, state.hover.y))) {
        path = pathTo(state.range, state.hover.x, state.hover.y);
      }
    } else if (state.phase === 'act' || state.phase === 'forecast') {
      strikes = strikeTiles(state.mission, unit, unit);
      if (unit.cls === 'cleric') {
        healTiles = aliveHeroes()
          .filter((h) => h.hp < h.maxHp && dist(h, unit) <= 2)
          .map((h) => ({ x: h.x, y: h.y }));
      }
    }
  }
  return {
    mission: state.mission,
    seed: SEED,
    units: state.units,
    positions: state.positions,
    activeId: unit ? unit.id : null,
    moveTiles,
    strikeTiles: strikes,
    healTiles,
    path,
    hover: state.hover,
    targetRing: state.forecastTarget
      ? { x: state.forecastTarget.x, y: state.forecastTarget.y }
      : null,
    fx: state.fx,
  };
}

function frame(now) {
  drawBoard(ctx, currentView(), now);
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- screenshot scenes
// Deterministic mid-battle setups so the cover shows the real game at its
// most complete: move range, forecast, turn ribbon, wounded units, log.

function place(unit, x, y, hp = null, acted = false) {
  unit.x = x; unit.y = y; unit.acted = acted;
  if (hp !== null) unit.hp = hp;
  state.positions.set(unit.id, tileCenter(x, y));
}

function byName(name) {
  return state.units.find((u) => u.name === name);
}

function shotScene(kind) {
  if (kind === 'river') {
    startMission(1);
    // Fen on the hill west of the river, forecast on the bridge skirmisher.
    place(byName('Bram'), 3, 4, 24, true);
    place(byName('Ysolt'), 2, 3, 24, true);
    place(byName('Fen'), 1, 1, 20);
    place(byName('Mira'), 2, 5, 15);
    place(byName('Sella'), 1, 6, 21);
    const vex = foes().find((f) => f.cls === 'skirmisher');
    place(vex, 6, 4, 13);
    const brute = foes().find((f) => f.cls === 'brute');
    place(brute, 7, 3, 30);
    state.round = 3;
    state.active = byName('Fen');
    state.active.turnStart = { x: 1, y: 1 };
    pushLog('<span class="hit">Ysolt\'s charge hits Ghor for 9 — critical!</span> (21 HP left)');
    pushLog('Vex holds the bridge. Fen takes the hill for a longshot.');
    enterMovePhase();
    openForecast(vex);
    return;
  }
  if (kind === 'nova' || kind === 'boss') {
    startMission(2);
    place(byName('Bram'), 8, 3, 19, true);
    place(byName('Ysolt'), 6, 5, 17);
    place(byName('Fen'), 4, 3, 20, true);
    place(byName('Mira'), 7, 3, 18);
    place(byName('Sella'), 6, 6, 13);
    const brakka = byName('Brakka');
    place(brakka, 9, 2, 31);
    const brutes = foes().filter((f) => f.cls === 'brute');
    place(brutes[0], 8, 2, 22);
    place(brutes[1], 10, 2, 30);
    state.round = 5;
    pushLog('<span class="death">Quill falls to Mira.</span>');
    pushLog('Brakka\'s guard closes around the standard. Mira\'s nova can catch them all.');
    if (kind === 'nova') {
      state.active = byName('Mira');
      state.active.turnStart = { x: 7, y: 3 };
      enterMovePhase();
      openForecast(brutes[0]);
    } else {
      place(byName('Bram'), 9, 3, 19);
      state.active = byName('Bram');
      state.active.turnStart = { x: 9, y: 3 };
      state.active.movedTiles = 0;
      enterMovePhase();
      openForecast(brakka);
    }
    return;
  }
  // cover: mission I, Ysolt mid-charge with range + forecast open.
  startMission(0);
  place(byName('Bram'), 5, 5, 26, true);
  place(byName('Ysolt'), 6, 4, 24);
  place(byName('Fen'), 3, 6, 20, true);
  place(byName('Mira'), 4, 7, 18);
  place(byName('Sella'), 4, 8, 21);
  const brute = foes().find((f) => f.cls === 'brute');
  place(brute, 7, 4, 21);
  const skirm = foes().filter((f) => f.cls === 'skirmisher');
  place(skirm[0], 8, 2, 20);
  place(skirm[1], 9, 6, 12);
  state.round = 3;
  state.active = byName('Ysolt');
  state.active.turnStart = { x: 6, y: 4 };
  state.active.movedTiles = 5;
  state.hover = { x: 7, y: 5 };
  pushLog('<span class="hit">Fen hits Vex for 8.</span> (12 HP left)');
  pushLog('<span class="miss">Odra\'s hex misses Bram.</span> Bram slips behind the forest. (64% to hit)');
  pushLog('Ysolt spurs down the road — the charge is building.');
  enterMovePhase();
  openForecast(brute);
}

// ---------------------------------------------------------------- boot

if (SHOT) {
  shotScene(SHOT);
} else {
  startMission(0);
  showOverlay(`<div class="card">
    <h2>Emberfall Banner</h2>
    <p>Ash-raiders burn the valley road by road. Five heroes, three missions, and every tile of forest, hill and fort between you and the Ashen Standard.</p>
    <p class="small">Turn-based tactics: initiative order, movement and weapon ranges, cover, damage forecasts with counters, abilities that combine — and a warchief at the end of the road.</p>
    <div class="roster">
      <span>♞ Bram · Knight</span><span>Ysolt · Rider</span><span>Fen · Archer</span><span>Mira · Mage</span><span>Sella · Cleric</span>
    </div>
    <div class="row">
      <button type="button" class="primary" id="ov-start">Begin Mission I</button>
      <button type="button" id="ov-how">How to play</button>
    </div>
  </div>`);
  document.getElementById('ov-start').addEventListener('click', () => {
    hideOverlay();
    briefThenBegin();
  });
  document.getElementById('ov-how').addEventListener('click', showHelp);
}
requestAnimationFrame(frame);
