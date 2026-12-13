// Canvas rendering: terrain with hand-drawn detail, range overlays that never
// hide the board, and a distinct silhouette for every unit class.

import { COLS, ROWS, tileChar } from './terrain.js';
import { decorRng } from './rng.js';

export const TILE = 72;
export const BOARD_W = COLS * TILE;
export const BOARD_H = ROWS * TILE;

export const tileCenter = (x, y) => ({ x: x * TILE + TILE / 2, y: y * TILE + TILE / 2 });

const decorCache = new Map();
function decorFor(seed, x, y) {
  const k = seed + ':' + x + ',' + y;
  if (!decorCache.has(k)) {
    const rng = decorRng(k);
    decorCache.set(k, Array.from({ length: 6 }, () => [rng.next(), rng.next(), rng.next()]));
  }
  return decorCache.get(k);
}

function drawTerrain(ctx, mission, seed, now) {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const ch = tileChar(mission, x, y);
      const px = x * TILE, py = y * TILE;
      const d = decorFor(seed, x, y);
      const checker = (x + y) % 2 === 0;

      if (ch === '~') {
        ctx.fillStyle = checker ? '#3d7ea6' : '#37759c';
        ctx.fillRect(px, py, TILE, TILE);
        ctx.strokeStyle = 'rgba(190,230,255,0.5)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const wy = py + 14 + i * 22 + Math.sin(now / 600 + x + i * 2) * 2;
          ctx.beginPath();
          ctx.moveTo(px + 8, wy);
          ctx.quadraticCurveTo(px + 24, wy - 5, px + 38, wy);
          ctx.quadraticCurveTo(px + 52, wy + 5, px + 64, wy);
          ctx.stroke();
        }
        continue;
      }

      // Ground base by kind.
      const bases = {
        '.': checker ? '#7fa653' : '#759c4c',
        f: checker ? '#5f8440' : '#567a3a',
        h: checker ? '#a39a5e' : '#999153',
        '=': '#8a6844',
        '#': '#6b6152',
        F: '#93836a',
        r: checker ? '#b08d5f' : '#a6845a',
        s: checker ? '#7d7264' : '#73685c',
      };
      ctx.fillStyle = bases[ch] || bases['.'];
      ctx.fillRect(px, py, TILE, TILE);

      if (ch === '.' || ch === 'f' || ch === 'h') {
        ctx.strokeStyle = 'rgba(30,50,20,0.35)';
        ctx.lineWidth = 1.6;
        for (const [rx, ry] of d.slice(0, 4)) {
          const gx = px + 8 + rx * 56, gy = py + 12 + ry * 52;
          ctx.beginPath();
          ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 7);
          ctx.moveTo(gx + 4, gy); ctx.lineTo(gx + 5, gy - 8);
          ctx.stroke();
        }
      }
      if (ch === 's') {
        ctx.fillStyle = 'rgba(20,16,12,0.35)';
        for (const [rx, ry, rs] of d.slice(0, 4)) {
          ctx.beginPath();
          ctx.ellipse(px + 12 + rx * 48, py + 14 + ry * 46, 5 + rs * 8, 3 + rs * 4, rs, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(255,140,60,0.75)';
        for (const [rx, ry] of d.slice(4)) {
          ctx.fillRect(px + 10 + rx * 52, py + 12 + ry * 50, 2.4, 2.4);
        }
      }
      if (ch === 'r') {
        ctx.fillStyle = 'rgba(60,45,28,0.4)';
        for (const [rx, ry] of d.slice(0, 5)) {
          ctx.beginPath();
          ctx.ellipse(px + 10 + rx * 52, py + 12 + ry * 50, 4, 2.6, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (ch === 'h') {
        ctx.strokeStyle = 'rgba(52,48,26,0.55)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(px + 8, py + 56);
        ctx.quadraticCurveTo(px + 36, py + 16, px + 64, py + 56);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(px + 20, py + 56);
        ctx.quadraticCurveTo(px + 36, py + 30, px + 52, py + 56);
        ctx.stroke();
      }
      if (ch === 'f') {
        const trees = [[20, 30], [46, 22], [34, 48]];
        for (const [tx, ty] of trees) {
          ctx.fillStyle = '#4a3520';
          ctx.fillRect(px + tx - 2.5, py + ty + 12, 5, 10);
          ctx.fillStyle = '#35652a';
          ctx.beginPath();
          ctx.moveTo(px + tx, py + ty - 22);
          ctx.lineTo(px + tx - 15, py + ty + 8);
          ctx.lineTo(px + tx - 7, py + ty + 8);
          ctx.lineTo(px + tx - 17, py + ty + 20);
          ctx.lineTo(px + tx + 17, py + ty + 20);
          ctx.lineTo(px + tx + 7, py + ty + 8);
          ctx.lineTo(px + tx + 15, py + ty + 8);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = 'rgba(140,200,110,0.5)';
          ctx.beginPath();
          ctx.moveTo(px + tx, py + ty - 22);
          ctx.lineTo(px + tx - 8, py + ty - 2);
          ctx.lineTo(px + tx + 2, py + ty - 2);
          ctx.closePath();
          ctx.fill();
        }
      }
      if (ch === '=') {
        ctx.fillStyle = '#3d7ea6';
        ctx.fillRect(px, py, 7, TILE);
        ctx.fillRect(px + TILE - 7, py, 7, TILE);
        ctx.fillStyle = '#8a6844';
        for (let i = 0; i < 5; i++) ctx.fillRect(px + 8, py + 4 + i * 14, TILE - 16, 10);
        ctx.fillStyle = '#6e5233';
        ctx.fillRect(px + 8, py + 2, 5, TILE - 4);
        ctx.fillRect(px + TILE - 13, py + 2, 5, TILE - 4);
      }
      if (ch === '#') {
        ctx.fillStyle = '#5d5546';
        ctx.fillRect(px + 3, py + 10, TILE - 6, TILE - 14);
        ctx.fillStyle = '#6d6352';
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            const off = r % 2 ? 11 : 0;
            ctx.fillRect(px + 7 + c * 21 + off, py + 14 + r * 17, 18, 13);
          }
        }
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fillRect(px + 3, py + TILE - 10, TILE - 6, 6);
      }
      if (ch === 'F') {
        ctx.fillStyle = '#7a6d58';
        ctx.fillRect(px + 5, py + 8, TILE - 10, TILE - 12);
        ctx.fillStyle = '#8d7f68';
        for (let i = 0; i < 4; i++) ctx.fillRect(px + 7 + i * 16, py + 3, 11, 12);
        ctx.strokeStyle = 'rgba(40,32,20,0.5)';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(px + 5.5, py + 8.5, TILE - 11, TILE - 13);
        // Banner pole with a pennant, so the fort reads at thumbnail size.
        ctx.strokeStyle = '#3d2c1b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(px + TILE - 13, py + 6);
        ctx.lineTo(px + TILE - 13, py + 34);
        ctx.stroke();
        ctx.fillStyle = '#d95f26';
        ctx.beginPath();
        ctx.moveTo(px + TILE - 13, py + 7);
        ctx.lineTo(px + TILE - 30, py + 12);
        ctx.lineTo(px + TILE - 13, py + 18);
        ctx.closePath();
        ctx.fill();
      }

      ctx.strokeStyle = 'rgba(24,18,10,0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
    }
  }
}

function drawOverlays(ctx, view, now) {
  // Strike reach first (under move range): a warm wash, never opaque.
  if (view.strikeTiles) {
    ctx.fillStyle = 'rgba(255,84,60,0.22)';
    for (const t of view.strikeTiles) ctx.fillRect(t.x * TILE + 1, t.y * TILE + 1, TILE - 2, TILE - 2);
    ctx.strokeStyle = 'rgba(255,120,90,0.55)';
    ctx.lineWidth = 1.6;
    for (const t of view.strikeTiles) ctx.strokeRect(t.x * TILE + 2, t.y * TILE + 2, TILE - 4, TILE - 4);
  }
  if (view.moveTiles) {
    for (const t of view.moveTiles) {
      ctx.fillStyle = 'rgba(90,170,255,0.30)';
      ctx.fillRect(t.x * TILE + 2, t.y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(170,220,255,0.85)';
      ctx.lineWidth = 2;
      ctx.strokeRect(t.x * TILE + 3, t.y * TILE + 3, TILE - 6, TILE - 6);
    }
  }
  if (view.healTiles) {
    for (const t of view.healTiles) {
      ctx.fillStyle = 'rgba(120,230,140,0.30)';
      ctx.fillRect(t.x * TILE + 2, t.y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(190,255,200,0.9)';
      ctx.lineWidth = 2;
      ctx.strokeRect(t.x * TILE + 3, t.y * TILE + 3, TILE - 6, TILE - 6);
    }
  }
  if (view.path && view.path.length > 1) {
    ctx.fillStyle = 'rgba(255,243,221,0.95)';
    for (const p of view.path.slice(1)) {
      const c = tileCenter(p.x, p.y);
      ctx.beginPath();
      ctx.arc(c.x, c.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (view.hover) {
    ctx.strokeStyle = 'rgba(255,243,221,0.9)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(view.hover.x * TILE + 2, view.hover.y * TILE + 2, TILE - 4, TILE - 4);
  }
  if (view.targetRing) {
    const c = tileCenter(view.targetRing.x, view.targetRing.y);
    const pulse = 26 + Math.sin(now / 160) * 3;
    ctx.strokeStyle = '#ff5340';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(c.x, c.y, pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      ctx.moveTo(c.x + dx * (pulse - 6), c.y + dy * (pulse - 6));
      ctx.lineTo(c.x + dx * (pulse + 6), c.y + dy * (pulse + 6));
    }
    ctx.stroke();
  }
}

// ---- unit figures -------------------------------------------------------
// Each class is a small vector figure; team colour comes from cloak/trim.

const SKIN = '#e8b98a';

function figureBase(ctx, cx, baseY, cloak, trim) {
  // cloak body
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(cx - 13, baseY);
  ctx.quadraticCurveTo(cx - 15, baseY - 26, cx - 8, baseY - 34);
  ctx.lineTo(cx + 8, baseY - 34);
  ctx.quadraticCurveTo(cx + 15, baseY - 26, cx + 13, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = trim;
  ctx.fillRect(cx - 13, baseY - 4, 26, 4);
  // head
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.arc(cx, baseY - 41, 8.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawFigure(ctx, unit, cx, baseY, now) {
  const ally = unit.side === 'player';
  const cloak = ally ? '#33549e' : '#7a2e26';
  const trim = ally ? '#ffd166' : '#ff8a5e';
  const dark = '#2b2118';
  const bob = Math.sin(now / 480 + unit.id * 1.7) * 1.4;
  baseY += bob;
  ctx.lineCap = 'round';

  switch (unit.cls) {
    case 'knight': {
      figureBase(ctx, cx, baseY, '#5a6577', trim);
      // great helm with plume
      ctx.fillStyle = '#9aa7ba';
      ctx.fillRect(cx - 9, baseY - 52, 18, 17);
      ctx.fillStyle = dark;
      ctx.fillRect(cx - 6, baseY - 44, 12, 3);
      ctx.fillStyle = '#d95f26';
      ctx.beginPath();
      ctx.moveTo(cx, baseY - 52);
      ctx.quadraticCurveTo(cx + 14, baseY - 58, cx + 12, baseY - 44);
      ctx.quadraticCurveTo(cx + 6, baseY - 48, cx, baseY - 46);
      ctx.closePath(); ctx.fill();
      // tower shield
      ctx.fillStyle = '#33549e';
      ctx.beginPath();
      ctx.moveTo(cx - 24, baseY - 36);
      ctx.lineTo(cx - 7, baseY - 36);
      ctx.lineTo(cx - 7, baseY - 8);
      ctx.quadraticCurveTo(cx - 15, baseY - 1, cx - 24, baseY - 8);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = trim; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.fillStyle = trim;
      ctx.fillRect(cx - 17.5, baseY - 33, 4, 22);
      ctx.fillRect(cx - 22, baseY - 26, 13, 4);
      // sword
      ctx.strokeStyle = '#cfd8e6'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(cx + 13, baseY - 26); ctx.lineTo(cx + 24, baseY - 42); ctx.stroke();
      break;
    }
    case 'rider': {
      // horse
      ctx.fillStyle = '#6e4a2c';
      ctx.beginPath();
      ctx.ellipse(cx, baseY - 16, 24, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath(); // neck + head
      ctx.moveTo(cx + 16, baseY - 22);
      ctx.lineTo(cx + 30, baseY - 36);
      ctx.lineTo(cx + 37, baseY - 30);
      ctx.lineTo(cx + 27, baseY - 16);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#54381f'; ctx.lineWidth = 4.5;
      for (const lx of [-16, -8, 10, 18]) {
        ctx.beginPath(); ctx.moveTo(cx + lx, baseY - 10); ctx.lineTo(cx + lx + (lx < 0 ? -3 : 3), baseY); ctx.stroke();
      }
      ctx.strokeStyle = '#3d2a16'; ctx.lineWidth = 4; // tail
      ctx.beginPath(); ctx.moveTo(cx - 23, baseY - 20); ctx.quadraticCurveTo(cx - 32, baseY - 12, cx - 29, baseY - 2); ctx.stroke();
      ctx.fillStyle = trim; // saddle blanket
      ctx.fillRect(cx - 11, baseY - 27, 22, 9);
      figureBase(ctx, cx, baseY - 20, cloak, trim);
      ctx.fillStyle = '#8a5a33'; // hair
      ctx.beginPath(); ctx.arc(cx, baseY - 63, 8.5, Math.PI, Math.PI * 2); ctx.fill();
      // lance
      ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(cx + 8, baseY - 44); ctx.lineTo(cx + 38, baseY - 58); ctx.stroke();
      ctx.fillStyle = '#d95f26';
      ctx.beginPath();
      ctx.moveTo(cx + 30, baseY - 54); ctx.lineTo(cx + 40, baseY - 59); ctx.lineTo(cx + 31, baseY - 47);
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'archer':
    case 'archer-foe': {
      figureBase(ctx, cx, baseY, ally ? '#3f6b35' : '#4c3a2e', trim);
      ctx.fillStyle = ally ? '#2c4d22' : '#33241c'; // hood
      ctx.beginPath();
      ctx.arc(cx, baseY - 43, 10.5, Math.PI * 0.95, Math.PI * 2.05);
      ctx.lineTo(cx + 9, baseY - 34); ctx.lineTo(cx - 9, baseY - 34);
      ctx.closePath(); ctx.fill();
      // bow
      ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.arc(cx + 15, baseY - 30, 19, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,243,221,0.85)'; ctx.lineWidth = 1.4;
      const bx = cx + 15 + 19 * Math.cos(Math.PI * 0.42);
      ctx.beginPath();
      ctx.moveTo(bx, baseY - 30 - 19 * Math.sin(Math.PI * 0.42));
      ctx.lineTo(bx, baseY - 30 + 19 * Math.sin(Math.PI * 0.42));
      ctx.stroke();
      break;
    }
    case 'mage': {
      figureBase(ctx, cx, baseY, '#5b3a8a', trim);
      ctx.fillStyle = '#452a6e'; // pointed hat
      ctx.beginPath();
      ctx.moveTo(cx - 13, baseY - 47);
      ctx.quadraticCurveTo(cx + 2, baseY - 78, cx + 13, baseY - 70);
      ctx.quadraticCurveTo(cx + 6, baseY - 58, cx + 13, baseY - 47);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = trim;
      ctx.fillRect(cx - 13, baseY - 49, 26, 4);
      // staff with ember orb
      ctx.strokeStyle = '#6e4a2c'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(cx + 15, baseY); ctx.lineTo(cx + 18, baseY - 52); ctx.stroke();
      const glow = 0.6 + Math.sin(now / 240) * 0.25;
      ctx.fillStyle = `rgba(255,154,60,${glow})`;
      ctx.beginPath(); ctx.arc(cx + 18, baseY - 57, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(cx + 18, baseY - 57, 4, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'cleric': {
      figureBase(ctx, cx, baseY, '#e8e0cc', '#d95f26');
      ctx.fillStyle = '#c9a86a'; // hair
      ctx.beginPath(); ctx.arc(cx, baseY - 43, 9.5, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillRect(cx - 9.5, baseY - 43, 4, 14);
      ctx.fillRect(cx + 5.5, baseY - 43, 4, 14);
      // sun staff
      ctx.strokeStyle = '#8a6844'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(cx + 15, baseY); ctx.lineTo(cx + 15, baseY - 48); ctx.stroke();
      ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx + 15, baseY - 55, 7.5, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.moveTo(cx + 15 + Math.cos(a) * 10, baseY - 55 + Math.sin(a) * 10);
        ctx.lineTo(cx + 15 + Math.cos(a) * 14, baseY - 55 + Math.sin(a) * 14);
      }
      ctx.stroke();
      break;
    }
    case 'brute': {
      // bulky torso, small head, big maul
      ctx.fillStyle = '#5e3a2a';
      ctx.beginPath();
      ctx.moveTo(cx - 18, baseY);
      ctx.quadraticCurveTo(cx - 21, baseY - 34, cx - 11, baseY - 42);
      ctx.lineTo(cx + 11, baseY - 42);
      ctx.quadraticCurveTo(cx + 21, baseY - 34, cx + 18, baseY);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = SKIN;
      ctx.beginPath(); ctx.arc(cx, baseY - 48, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = dark; // war paint
      ctx.fillRect(cx - 8, baseY - 50, 16, 3.4);
      ctx.strokeStyle = '#6e4a2c'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(cx + 15, baseY - 30); ctx.lineTo(cx + 27, baseY - 52); ctx.stroke();
      ctx.fillStyle = '#7d7466';
      ctx.save();
      ctx.translate(cx + 29, baseY - 56);
      ctx.rotate(0.5);
      ctx.fillRect(-11, -8, 22, 16);
      ctx.restore();
      break;
    }
    case 'skirmisher': {
      ctx.save();
      ctx.translate(cx, baseY);
      ctx.rotate(-0.08);
      figureBase(ctx, 0, 0, '#3d3d4a', trim);
      ctx.fillStyle = '#26262f'; // hood
      ctx.beginPath();
      ctx.arc(0, -43, 10.5, Math.PI * 0.95, Math.PI * 2.05);
      ctx.lineTo(9, -34); ctx.lineTo(-9, -34);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#cfd8e6'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(12, -24); ctx.lineTo(24, -34); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-12, -22); ctx.lineTo(-23, -30); ctx.stroke();
      ctx.restore();
      break;
    }
    case 'hexer': {
      figureBase(ctx, cx, baseY, '#37452e', '#a8e063');
      ctx.fillStyle = '#26331f'; // horned hood
      ctx.beginPath();
      ctx.arc(cx, baseY - 43, 11, Math.PI * 0.9, Math.PI * 2.1);
      ctx.lineTo(cx + 10, baseY - 32); ctx.lineTo(cx - 10, baseY - 32);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#d8cfb8'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(cx - 9, baseY - 50); ctx.quadraticCurveTo(cx - 18, baseY - 58, cx - 16, baseY - 66); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 9, baseY - 50); ctx.quadraticCurveTo(cx + 18, baseY - 58, cx + 16, baseY - 66); ctx.stroke();
      const glow = 0.55 + Math.sin(now / 200 + 2) * 0.3;
      ctx.fillStyle = `rgba(140,230,90,${glow})`;
      ctx.beginPath(); ctx.arc(cx + 17, baseY - 34, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d8ffb0';
      ctx.beginPath(); ctx.arc(cx + 17, baseY - 34, 3.2, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'warchief': {
      ctx.save();
      ctx.translate(cx, baseY);
      ctx.scale(1.22, 1.22);
      figureBase(ctx, 0, 0, '#4a2320', '#ffb84d');
      // horned helm
      ctx.fillStyle = '#3a3f4a';
      ctx.fillRect(-10, -54, 20, 15);
      ctx.fillStyle = dark;
      ctx.fillRect(-7, -45, 14, 3.4);
      ctx.strokeStyle = '#d8cfb8'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-10, -52); ctx.quadraticCurveTo(-22, -58, -21, -70); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(10, -52); ctx.quadraticCurveTo(22, -58, 21, -70); ctx.stroke();
      // great axe
      ctx.strokeStyle = '#6e4a2c'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(15, -14); ctx.lineTo(24, -52); ctx.stroke();
      ctx.fillStyle = '#9aa7ba';
      ctx.beginPath();
      ctx.moveTo(24, -58);
      ctx.quadraticCurveTo(40, -52, 38, -36);
      ctx.quadraticCurveTo(30, -42, 23, -42);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      // ash standard on his back
      ctx.strokeStyle = '#3d2c1b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx - 20, baseY - 6); ctx.lineTo(cx - 24, baseY - 74); ctx.stroke();
      ctx.fillStyle = '#8a2e22';
      ctx.beginPath();
      ctx.moveTo(cx - 24, baseY - 74);
      ctx.lineTo(cx - 44, baseY - 66);
      ctx.lineTo(cx - 24, baseY - 56);
      ctx.closePath(); ctx.fill();
      break;
    }
    default:
      figureBase(ctx, cx, baseY, cloak, trim);
  }
}

function drawUnit(ctx, unit, view, now) {
  const pos = view.positions.get(unit.id) || tileCenter(unit.x, unit.y);
  const cx = pos.x;
  const baseY = pos.y + 26;

  // ground shadow + team ring
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 3, 24, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  const isActive = view.activeId === unit.id;
  ctx.strokeStyle = unit.side === 'player' ? 'rgba(255,209,102,0.95)' : 'rgba(255,107,94,0.95)';
  ctx.lineWidth = isActive ? 3.5 : 2.2;
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 3, isActive ? 27 + Math.sin(now / 200) * 2 : 24, 8, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.save();
  if (unit.acted && !isActive) ctx.globalAlpha = 0.74;
  ctx.translate(cx, baseY);
  ctx.scale(1.14, 1.14);
  ctx.translate(-cx, -baseY);
  drawFigure(ctx, unit, cx, baseY, now);
  if (view.fx && view.fx.isFlashing(unit, now)) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255,80,60,0.45)';
    ctx.fillRect(cx - 34, baseY - 82, 68, 86);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();

  // HP bar above the head
  const w = 46, h = 7;
  const bx = cx - w / 2, by = baseY - 92;
  ctx.fillStyle = 'rgba(10,6,3,0.75)';
  ctx.fillRect(bx - 1, by - 1, w + 2, h + 2);
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#8fd14f' : frac > 0.25 ? '#ffb84d' : '#ff6b5e';
  ctx.fillRect(bx, by, w * frac, h);
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(20,10,4,0.9)';
  const label = `${unit.hp}`;
  ctx.strokeText(label, cx, by - 3);
  ctx.fillStyle = '#fff3dd';
  ctx.fillText(label, cx, by - 3);

  if (isActive) {
    const bounce = Math.abs(Math.sin(now / 260)) * 6;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(cx - 8, by - 26 - bounce);
    ctx.lineTo(cx + 8, by - 26 - bounce);
    ctx.lineTo(cx, by - 15 - bounce);
    ctx.closePath();
    ctx.fill();
  }
}

// view: { mission, seed, units, positions, activeId, moveTiles, strikeTiles,
//         healTiles, path, hover, targetRing, fx }
export function drawBoard(ctx, view, now) {
  ctx.clearRect(0, 0, BOARD_W, BOARD_H);
  const off = view.fx ? view.fx.offset(now) : { x: 0, y: 0 };
  ctx.save();
  ctx.translate(off.x, off.y);
  drawTerrain(ctx, view.mission, view.seed, now);
  drawOverlays(ctx, view, now);
  const sorted = [...view.units].filter((u) => u.alive)
    .sort((a, b) => (view.positions.get(a.id)?.y ?? a.y) - (view.positions.get(b.id)?.y ?? b.y));
  for (const unit of sorted) drawUnit(ctx, unit, view, now);
  if (view.fx) view.fx.draw(ctx, now);
  ctx.restore();

  // vignette
  const grad = ctx.createRadialGradient(BOARD_W / 2, BOARD_H / 2, BOARD_H * 0.42, BOARD_W / 2, BOARD_H / 2, BOARD_H * 0.85);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(10,5,2,0.16)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, BOARD_W, BOARD_H);
}
