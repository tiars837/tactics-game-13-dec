// Battle feedback: floating numbers, ember particles, hit flashes, shake.
// Everything here is cosmetic and timed in milliseconds of wall clock.

export class Fx {
  constructor() {
    this.floaters = [];
    this.particles = [];
    this.flashes = new Map(); // unit id -> until timestamp
    this.shakeUntil = 0;
    this.shakePower = 0;
  }

  floater(x, y, text, color = '#fff3dd', big = false) {
    this.floaters.push({ x, y, text, color, big, born: performance.now(), life: 1250 });
  }

  burst(x, y, color, count = 16, speed = 130) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.85);
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 55,
        color, born: performance.now(), life: 520 + Math.random() * 420,
        size: 2 + Math.random() * 3.4,
      });
    }
  }

  flash(unit) {
    this.flashes.set(unit.id, performance.now() + 260);
  }

  shake(power = 5, ms = 240) {
    this.shakeUntil = performance.now() + ms;
    this.shakePower = power;
  }

  offset(now) {
    if (now >= this.shakeUntil) return { x: 0, y: 0 };
    const t = (this.shakeUntil - now) / 240;
    return {
      x: (Math.random() - 0.5) * 2 * this.shakePower * t,
      y: (Math.random() - 0.5) * 2 * this.shakePower * t,
    };
  }

  isFlashing(unit, now) {
    return (this.flashes.get(unit.id) || 0) > now;
  }

  draw(ctx, now) {
    this.particles = this.particles.filter((p) => now - p.born < p.life);
    for (const p of this.particles) {
      const t = (now - p.born) / 1000;
      const alpha = 1 - (now - p.born) / p.life;
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x + p.vx * t, p.y + p.vy * t + 190 * t * t, p.size * alpha + 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    this.floaters = this.floaters.filter((f) => now - f.born < f.life);
    for (const f of this.floaters) {
      const t = (now - f.born) / f.life;
      const rise = 46 * (1 - Math.pow(1 - t, 2));
      ctx.globalAlpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      ctx.font = `bold ${f.big ? 30 : 21}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(20,10,4,0.85)';
      ctx.strokeText(f.text, f.x, f.y - rise);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y - rise);
    }
    ctx.globalAlpha = 1;
  }
}
