// Short bursts drawn on one canvas, each game with its own. The canvas only exists while something moves.
const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const COLORS = {
  cannons: ['#6e3b22', '#9a5a34', '#f7b43c', '#ffd876'],
  shatterlink: ['#d9fbff', '#86e1ea', '#ff8fdc', '#b9a8ff', '#fff'],
  tinted: ['#ee3f3f', '#2f7cf6', '#23b35f', '#ffc62b'],
  dejafight: ['#6d7096', '#8a8db3', '#565a82'],
  mundito: ['#ff4f7f', '#ff8fb0', '#fff', '#ffc62b'],
};

const heart = new Path2D('M0 10C-7 4-11 0-11-4.500a5.500 5.500 0 0 1 11-1.500 5.500 5.500 0 0 1 11 1.500C11 0 7 4 0 10z');

/** Paint stain around 0,0 with radius about 1: a body with round drops still joined to it. */
function stain() {
  const p = new Path2D();
  p.arc(0, 0, 0.6, 0, TAU);
  for (let i = 0; i < 9; i++) {
    const a = ((i + rnd(-0.25, 0.25)) / 9) * TAU, d = rnd(0.6, 0.95), r = rnd(0.1, 0.22), x = Math.cos(a), y = Math.sin(a);
    // Same direction as the circles, or the overlaps would turn into holes.
    p.moveTo(y * r * 0.8, -x * r * 0.8); p.lineTo(x * d + y * r * 0.7, y * d - x * r * 0.7); p.lineTo(x * d - y * r * 0.7, y * d + x * r * 0.7); p.lineTo(-y * r * 0.8, x * r * 0.8); p.closePath();
    p.moveTo(x * d + r, y * d); p.arc(x * d, y * d, r, 0, TAU);
  }
  return p;
}

// Every particle: x, y, vx, vy (px/s), g (gravity), t (age), life, and draw(ctx, k) with k = 0..1 of its life.
const chunk = (x, y, o) => ({ x, y, vx: 0, vy: 0, g: 1500, t: 0, life: 1, a: rnd(0, TAU), va: rnd(-9, 9), ...o });
const fade = (k, from = 0.7) => (k < from ? 1 : 1 - (k - from) / (1 - from));

const makers = {
  cannons(x, y, s) {
    const out = [];
    for (let i = 0; i < 16; i++) { // smoke
      const a = rnd(0, TAU), v = rnd(30, 190) * s, r = rnd(16, 40) * s;
      out.push(chunk(x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: -80, life: rnd(0.6, 1.1), draw: (c, k) => { c.globalAlpha = 0.75 * (1 - k); c.fillStyle = k < 0.12 ? '#ffe7a8' : '#fff'; c.beginPath(); c.arc(0, 0, r * (0.5 + k * 1.3), 0, TAU); c.fill(); } }));
    }
    for (let i = 0; i < 20; i++) { // splinters and coins
      const a = rnd(-Math.PI, 0), v = rnd(250, 800) * s, coin = i % 3 === 0, w = rnd(6, 20) * s, col = coin ? '#ffd23f' : pick(COLORS.cannons);
      out.push(chunk(x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(0.8, 1.3), draw: (c, k) => { c.globalAlpha = fade(k); c.fillStyle = col; if (coin) { c.beginPath(); c.ellipse(0, 0, 8 * s, 8 * s * Math.abs(Math.cos(k * 14)), 0, 0, TAU); c.fill(); } else c.fillRect(-w / 2, -2.5 * s, w, 5 * s); } }));
    }
    for (let i = 0; i < 3; i++) { // cannonballs
      out.push(chunk(x, y, { vx: rnd(-420, 420) * s, vy: rnd(-1050, -750) * s, g: 1700, life: 1.4, draw: (c, k) => { c.globalAlpha = fade(k, 0.9); c.fillStyle = '#14213d'; c.beginPath(); c.arc(0, 0, 14 * s, 0, TAU); c.fill(); c.fillStyle = '#7f8bb0'; c.beginPath(); c.arc(-4 * s, -5 * s, 3.5 * s, 0, TAU); c.fill(); } }));
    }
    return out;
  },
  shatterlink(x, y, s) {
    const cracks = Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * TAU + rnd(-0.2, 0.2), pts = [[0, 0]];
      for (let r = 45; r < 240; r += 45) pts.push([Math.cos(a + rnd(-0.2, 0.2)) * r * s, Math.sin(a + rnd(-0.2, 0.2)) * r * s]);
      return pts;
    });
    const out = [chunk(x, y, { g: 0, a: 0, va: 0, life: 0.55, draw: (c, k) => {
      c.globalAlpha = 1 - k; c.strokeStyle = '#fff'; c.lineWidth = 3 * s; c.lineJoin = 'round'; c.beginPath();
      const n = 1 + Math.min(1, k * 4) * 4;
      for (const pts of cracks) { c.moveTo(0, 0); pts.slice(1, Math.ceil(n)).forEach((p) => c.lineTo(...p)); }
      c.stroke();
    } })];
    for (let i = 0; i < 42; i++) {
      const a = rnd(0, TAU), v = rnd(120, 780) * s, r = rnd(7, 26) * s, col = pick(COLORS.shatterlink), b = rnd(1.6, 2.6), d = rnd(3.4, 4.6);
      out.push(chunk(x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 220, g: 1300, life: rnd(0.8, 1.5), draw: (c, k) => {
        c.globalAlpha = 0.9 * fade(k); c.fillStyle = col; c.scale(1, Math.cos(k * 9)); c.beginPath(); c.moveTo(r, 0); c.lineTo(Math.cos(b) * r, Math.sin(b) * r); c.lineTo(Math.cos(d) * r * 0.8, Math.sin(d) * r * 0.8); c.fill();
      } }));
    }
    return out;
  },
  tinted(x, y, s) {
    const out = [];
    for (let i = 0; i < 9; i++) { // stains that stick and run down
      const col = COLORS.tinted[i % 4], r = rnd(26, 74) * s, shape = stain(), a = (i / 9) * TAU, d = i ? rnd(60, 190) * s : 0, run = rnd(20, 70) * s;
      out.push(chunk(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, { g: 0, a: 0, va: 0, t: -i * 0.035, life: 1.25, draw: (c, k) => {
        const z = Math.min(1, k * 7), pop = z < 1 ? z * 1.15 : 1;
        c.globalAlpha = fade(k, 0.65); c.fillStyle = col;
        c.save(); c.scale(r * pop, r * pop); c.fill(shape); c.restore();
        if (z === 1) for (const q of [-0.38, 0.05, 0.4]) { const h = Math.max(0, k - 0.15) * run * (1.4 - Math.abs(q)); c.beginPath(); c.roundRect(q * r - 4 * s, 0, 8 * s, r * 0.45 + h, 4 * s); c.fill(); }
      } }));
    }
    for (let i = 0; i < 26; i++) {
      const a = rnd(0, TAU), v = rnd(200, 760) * s, r = rnd(3, 10) * s, col = pick(COLORS.tinted);
      out.push(chunk(x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 200, life: rnd(0.6, 1.1), draw: (c, k) => { c.globalAlpha = fade(k); c.fillStyle = col; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); } }));
    }
    return out;
  },
  dejafight(x, y, s) {
    const out = [], w = 46 * s, h = 26 * s;
    // A tower builds itself brick by brick; its echo appears beside it a moment later.
    for (const echo of [true, false]) {
      for (let row = 0; row < 7; row++) for (let col = 0; col < 3; col++) {
        if (row === 6 && col === 1) continue; // battlement gap
        const tx = (col - 1) * w + (echo ? 26 * s : 0), ty = 80 * s - row * h - (echo ? 12 * s : 0), colr = pick(COLORS.dejafight), late = row * 0.06 + (echo ? 0.22 : 0);
        out.push(chunk(x, y, { g: 0, a: 0, va: 0, t: -late, life: 1.5 - late, draw: (c, k) => {
          const f = Math.min(1, k * 5), drop = (1 - f * f) * -260 * s, gone = k > 0.72 ? (k - 0.72) / 0.28 : 0;
          c.globalAlpha = (echo ? 0.6 : 1) * (1 - gone); c.translate(tx + gone * (col - 1) * 60 * s, ty + drop + gone * gone * 200 * s); c.rotate(gone * (col - 1));
          if (echo) { c.strokeStyle = '#7fe3ff'; c.lineWidth = 3 * s; c.strokeRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4); } else { c.fillStyle = colr; c.fillRect(-w / 2 + 1, -h / 2 + 1, w - 2, h - 2); c.fillStyle = 'rgb(255 255 255 / .22)'; c.fillRect(-w / 2 + 1, -h / 2 + 1, w - 2, 4 * s); }
        } }));
      }
    }
    for (let i = 0; i < 14; i++) { const a = rnd(0, TAU), v = rnd(250, 650) * s; out.push(chunk(x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 0, a, va: 0, life: 0.45, draw: (c, k) => { c.globalAlpha = 1 - k; c.fillStyle = '#7fe3ff'; c.fillRect(0, -2, 30 * s * (1 - k), 4); } })); }
    return out;
  },
  mundito(x, y, s) {
    const out = [];
    for (let i = 0; i < 26; i++) {
      const z = rnd(0.7, 2.7) * s, col = pick(COLORS.mundito), sway = rnd(20, 60) * s, ph = rnd(0, TAU);
      out.push(chunk(x + rnd(-70, 70) * s, y + rnd(-10, 40) * s, { vx: rnd(-130, 130) * s, vy: rnd(-520, -170) * s, g: -60, a: rnd(-0.4, 0.4), va: rnd(-0.8, 0.8), t: -rnd(0, 0.35), life: rnd(1, 1.7), draw: (c, k) => {
        c.translate(Math.sin(ph + k * 7) * sway * k, 0); const p = Math.min(1, k * 6) * z; c.globalAlpha = fade(k); c.scale(p, p); c.fillStyle = col; c.fill(heart); c.strokeStyle = '#14213d'; c.lineWidth = 1.4; c.stroke(heart);
      } }));
    }
    return out;
  },
};

let canvas, ctx, ratio, last, parts = [];

function frame(now) {
  const dt = Math.min(0.04, (now - last) / 1000);
  last = now;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  parts = parts.filter((p) => p.t < p.life);
  for (const p of parts) {
    p.t += dt;
    if (p.t < 0 || p.t >= p.life) continue; // still waiting its turn, or just finished
    p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
    ctx.setTransform(ratio, 0, 0, ratio, p.x * ratio, p.y * ratio);
    ctx.rotate(p.a);
    p.draw(ctx, p.t / p.life);
  }
  if (parts.length) requestAnimationFrame(frame);
  else { canvas.remove(); canvas = null; }
}

/** Fires a game's effect at x, y of the screen. `size` 1 = a phone-sized burst. */
export function burst(game, x, y, size = 1) {
  if (!makers[game] || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  parts.push(...makers[game](x, y, size));
  if (parts.length > 260) parts.splice(0, parts.length - 260); // many quick taps on a slow phone
  if (canvas) return;
  canvas = document.createElement('canvas');
  canvas.className = 'fx';
  canvas.setAttribute('aria-hidden', 'true');
  ratio = Math.min(devicePixelRatio || 1, 1.5);
  canvas.width = innerWidth * ratio;
  canvas.height = innerHeight * ratio;
  ctx = canvas.getContext('2d');
  document.body.append(canvas);
  last = performance.now();
  requestAnimationFrame(frame);
}
