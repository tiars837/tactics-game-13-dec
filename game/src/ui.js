// DOM side of the game: turn-order ribbon, unit card, damage forecast,
// action buttons, battle log and the full-screen cards between missions.

import { classOf } from './units.js';
import { terrainAt } from './terrain.js';

const $ = (id) => document.getElementById(id);

export function renderRibbon(order, activeId, round) {
  const ribbon = $('ribbon');
  ribbon.innerHTML = '';
  const roundChip = document.createElement('span');
  roundChip.className = 'chip';
  roundChip.textContent = 'Round ' + round;
  ribbon.appendChild(roundChip);
  for (const unit of order) {
    const chip = document.createElement('span');
    chip.className = 'chip ' + (unit.side === 'player' ? 'ally' : 'foe');
    if (!unit.alive) chip.classList.add('dead');
    else if (unit.id === activeId) chip.classList.add('now');
    else if (unit.acted) chip.classList.add('done');
    const dot = document.createElement('span');
    dot.className = 'dot';
    chip.appendChild(dot);
    chip.appendChild(document.createTextNode(unit.name));
    chip.title = `${unit.name} — ${classOf(unit).label}, HP ${unit.hp}/${unit.maxHp}`;
    ribbon.appendChild(chip);
  }
}

export function renderTurnBanner(text, isEnemy) {
  const banner = $('turn-banner');
  banner.textContent = text;
  banner.classList.toggle('enemy', !!isEnemy);
}

export function renderUnitCard(mission, unit) {
  const card = $('unit-card');
  if (!unit) {
    card.innerHTML = '<h2>Unit</h2><p style="color:var(--ink-dim)">Hover a unit to inspect it.</p>';
    return;
  }
  const cls = classOf(unit);
  const terr = terrainAt(mission, unit.x, unit.y);
  const frac = unit.hp / unit.maxHp;
  const hpClass = frac > 0.5 ? '' : frac > 0.25 ? ' low' : ' crit';
  card.innerHTML = `
    <div class="head">
      <span class="name">${unit.name}</span>
      <span class="cls">${cls.label}${unit.side === 'player' ? ' · Lv ' + unit.level : ''}</span>
      <span class="side-tag ${unit.side === 'player' ? 'ally' : 'foe'}">${unit.side === 'player' ? 'BANNER' : 'ASH-RAIDER'}</span>
    </div>
    <div class="hpbar${hpClass}"><div style="width:${Math.round(frac * 100)}%"></div><span>HP ${unit.hp} / ${unit.maxHp}</span></div>
    <div class="statgrid">
      <div><b>${unit.atk}</b><i>Attack</i></div>
      <div><b>${unit.def}</b><i>Defence</i></div>
      <div><b>${unit.move}</b><i>Move</i></div>
      <div><b>${unit.range[0]}–${unit.range[1]}</b><i>Range</i></div>
    </div>
    <p class="ability"><b>${cls.ability.name}.</b> ${cls.ability.text}</p>
    <p class="terrain-line">Standing on ${terr.name.toLowerCase()} — ${terr.blurb}</p>`;
}

export function renderForecast(attacker, defender, fc, onConfirm, onCancel) {
  const panel = $('forecast');
  if (!fc) {
    panel.hidden = true;
    panel.innerHTML = '';
    return;
  }
  panel.hidden = false;
  const counter = fc.counter
    ? `<tr><td>Counter if ${defender.name} survives</td><td>${fc.counter.damage} dmg · ${fc.counter.hit}%${fc.counter.kills ? ' · LETHAL' : ''}</td></tr>`
    : `<tr><td>Counter</td><td>none — out of reach</td></tr>`;
  const splash = fc.splash.length
    ? `<tr><td>Ember splash</td><td>${fc.splash.map((s) => `${s.unit.name} −${s.damage}`).join(', ')}</td></tr>`
    : '';
  panel.innerHTML = `
    <h2>Strike forecast</h2>
    <div class="vs"><span>${attacker.name}</span><span class="arrow">⚔</span><span>${defender.name} (HP ${defender.hp})</span></div>
    <table>
      <tr><td>Damage</td><td>${fc.damage}${fc.kills ? ' · LETHAL' : ''}</td></tr>
      <tr><td>Hit chance</td><td>${fc.hit}%</td></tr>
      <tr><td>Critical (×1.5)</td><td>${fc.crit}%</td></tr>
      ${splash}
      ${counter}
    </table>
    ${fc.reasons.length ? `<p class="why">${fc.reasons.join(' · ')}</p>` : ''}
    <div class="row">
      <button type="button" class="primary" id="fc-confirm">Strike!</button>
      <button type="button" id="fc-cancel">Back</button>
    </div>`;
  $('fc-confirm').addEventListener('click', onConfirm);
  $('fc-cancel').addEventListener('click', onCancel);
}

export function renderActions(actions) {
  const box = $('actions');
  box.innerHTML = '';
  for (const action of actions) {
    const btn = document.createElement('button');
    btn.type = 'button';
    if (action.primary) btn.className = 'primary';
    btn.disabled = !!action.disabled;
    btn.innerHTML = action.label + (action.small ? `<small>${action.small}</small>` : '');
    btn.addEventListener('click', action.onClick);
    box.appendChild(btn);
  }
}

export function pushLog(html) {
  const log = $('log');
  const li = document.createElement('li');
  li.innerHTML = html;
  log.prepend(li);
  while (log.children.length > 9) log.lastChild.remove();
}

export function clearLog() {
  $('log').innerHTML = '';
}

export function flashPhase(text) {
  const el = $('phase-flash');
  el.textContent = text;
  el.hidden = false;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  clearTimeout(flashPhase.timer);
  flashPhase.timer = setTimeout(() => { el.hidden = true; }, 1150);
}

export function showOverlay(html) {
  const overlay = $('overlay');
  overlay.innerHTML = html;
  overlay.hidden = false;
  return overlay;
}

export function hideOverlay() {
  const overlay = $('overlay');
  overlay.hidden = true;
  overlay.innerHTML = '';
}
