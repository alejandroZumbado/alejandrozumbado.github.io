// The cover: five worlds that take turns until someone touches something, and the answer to every choice.
// Only decoration and guidance: signing up (testers.js) works the same if this file fails.
import { burst } from '/testers/efectos.js';

const hero = document.querySelector('#hero');
const box = document.querySelector('#worlds');
const worlds = Object.fromEntries([...box.children].map((w) => [w.dataset.world, w]));
const order = Object.keys(worlds);
const tiles = [...document.querySelectorAll('.tile')];
const picks = tiles.map((t) => t.querySelector('input'));
const go = document.querySelector('#go');
const pause = document.querySelector('#pause');
const data = document.querySelector('#datos');
const yours = document.querySelector('#yours');
const wide = matchMedia('(min-width: 60rem)');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const TURN = 5500; // ms per world while nobody has touched anything

let current = 'cannons';
let moving = !calm.matches && !navigator.connection?.saveData;
let touring = true;
let onScreen = true;

// The scenery ends where the tiles begin; text size and language change that height.
const measure = () => {
  const dock = document.querySelector('#juegos');
  hero.style.setProperty('--dock', `${dock.offsetHeight - 30}px`);
  hero.style.setProperty('--stage', `${dock.offsetTop + 30}px`);
};
new ResizeObserver(measure).observe(document.querySelector('.tiles'));
new ResizeObserver(measure).observe(document.querySelector('.lead'));

/* ---- how each world opens: outlines around 0,0 with radius about 1, all with 40 points ---- */
const ring = (f) => Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * Math.PI * 2; const r = f(i, a); return [Math.cos(a) * r, Math.sin(a) * r]; });
const SHAPES = {
  cannons: ring(() => 1),
  shatterlink: ring((i) => (i % 5 === 0 ? 1.5 : i % 5 === 2 ? 0.75 : 1)),
  tinted: ring((i, a) => 1 + 0.22 * Math.sin(a * 7) + 0.1 * Math.sin(a * 3 + 1)),
  dejafight: ring((i, a) => (1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)))) * (i % 4 < 2 ? 1 : 0.82)),
  mundito: Array.from({ length: 40 }, (_, i) => { const t = (i / 40) * Math.PI * 2; return [Math.sin(t) ** 3, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16]; }),
};
const polygon = (game, x, y, r) => `polygon(${SHAPES[game].map(([a, b]) => `${(x + a * r).toFixed(1)}px ${(y + b * r).toFixed(1)}px`).join(',')})`;

const video = (world) => world.querySelector('video');
function playVideo() {
  for (const [game, world] of Object.entries(worlds)) {
    const v = video(world);
    if (game === current && moving && onScreen) v.play().then(() => v.classList.add('ready'), () => {}); // not allowed to play: the still picture stays
    else v.pause();
  }
}

/** Puts a game's world on the cover, opening from x, y (page pixels inside the cover). */
async function show(game, x, y) {
  if (game === current) return;
  current = game;
  const next = worlds[game];
  // Load its pictures before opening, but never wait long: a slow network must not freeze the cover.
  const images = [...next.querySelectorAll('img')];
  images.forEach((i) => { i.loading = 'eager'; });
  await Promise.race([Promise.allSettled(images.map((i) => i.decode())), new Promise((ok) => setTimeout(ok, 900))]);
  if (current !== game) return; // another one was asked for meanwhile
  const before = box.querySelector('.world.on');
  Object.values(worlds).forEach((w) => w.classList.remove('leaving'));
  if (before && before !== next) { before.classList.add('leaving'); before.classList.remove('on'); }
  next.classList.add('on');
  hero.dataset.world = game;
  playVideo();
  const leave = () => before?.classList.remove('leaving');
  if (calm.matches || !moving) { leave(); return; }
  const { width, height } = box.getBoundingClientRect();
  const cx = x ?? width * (wide.matches ? 0.74 : 0.5);
  const cy = Math.min(y ?? height * (wide.matches ? 0.4 : 0.75), height);
  const far = Math.hypot(Math.max(cx, width - cx), Math.max(cy, height - cy)) * 2.1; // hearts and stars have deep notches
  next.animate([{ clipPath: polygon(game, cx, cy, 1) }, { clipPath: polygon(game, cx, cy, far) }], { duration: 750, easing: 'cubic-bezier(.5,0,.3,1)' }).finished.then(leave, leave);
}

// A picture that never arrives leaves its colour, not the browser's broken icon.
const hide = (img) => { img.style.visibility = 'hidden'; };
document.addEventListener('error', (e) => { if (e.target.tagName === 'IMG') hide(e.target); }, true);
document.querySelectorAll('img').forEach((i) => { if (i.complete && !i.naturalWidth && i.currentSrc) hide(i); });

const stopTour = () => { touring = false; };
setInterval(() => {
  if (touring && moving && onScreen && !document.hidden) show(order[(order.indexOf(current) + 1) % order.length]);
}, TURN);

/** Replays an element's one-off reaction. */
function react(el) {
  el.classList.remove('hit');
  void el.offsetWidth; // restart the animation if it was still running
  el.classList.add('hit');
}
document.addEventListener('animationend', (e) => e.target.classList?.remove('hit'));

const centre = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

/* ---- tiles ---- */
let hover;
tiles.forEach((tile, i) => {
  const game = picks[i].value;
  const from = () => { const a = centre(tile), b = box.getBoundingClientRect(); return [a[0] - b.left, a[1] - b.top]; };
  tile.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'mouse') return;
    stopTour();
    clearTimeout(hover);
    hover = setTimeout(() => show(game, ...from()), 110); // crossing the row quickly does not open every world
  });
  picks[i].addEventListener('focus', () => { if (picks[i].matches(':focus-visible')) { stopTour(); show(game, ...from()); } });
  picks[i].addEventListener('change', () => {
    stopTour();
    show(game, ...from());
    if (picks[i].checked) { react(tile); burst(game, ...centre(tile.querySelector('.token')), wide.matches ? 1.1 : 0.85); }
    update();
  });
});

// Tapping the big piece is just for fun.
box.addEventListener('click', (e) => {
  const piece = e.target.closest('.piece');
  if (!piece) return;
  stopTour();
  react(piece);
  burst(current, ...centre(piece), wide.matches ? 1.6 : 1);
});

/* ---- the way to the next step ---- */
function update() {
  const chosen = tiles.filter((_, i) => picks[i].checked);
  const n = chosen.length;
  go.textContent = n === 1 ? go.dataset.one : go.dataset.many.replace('%', n);
  go.classList.toggle('ready', n > 0);
  yours.hidden = !n;
  const list = yours.querySelector('ul');
  // Keep the ones already there, so only the new one animates.
  const kept = new Map([...list.children].map((li) => [li.dataset.game, li]));
  list.replaceChildren(...chosen.map((tile) => {
    const game = tile.querySelector('input').value;
    if (kept.has(game)) return kept.get(game);
    const li = document.createElement('li');
    li.className = game;
    li.dataset.game = game;
    const img = tile.querySelector('.token').cloneNode();
    li.append(img, tile.querySelector('b').textContent);
    return li;
  }));
}
go.addEventListener('click', (e) => {
  e.preventDefault();
  data.scrollIntoView();
  document.querySelector('#correo').focus({ preventScroll: true });
});
new IntersectionObserver(([e]) => go.classList.toggle('away', e.isIntersecting || e.boundingClientRect.top < 0), { rootMargin: '0px 0px -15% 0px' }).observe(data);
update(); // the browser may have kept the choices after going back

/* ---- moving or still ---- */
function setMoving(on) {
  moving = on;
  pause.setAttribute('aria-label', on ? pause.dataset.pause : pause.dataset.play);
  pause.classList.toggle('off', !on);
  hero.classList.toggle('still', !on || !onScreen);
  playVideo();
}
pause.addEventListener('click', () => { if (moving) stopTour(); setMoving(!moving); });
pause.hidden = false;
new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; setMoving(moving); }).observe(box);
addEventListener('load', () => setMoving(moving), { once: true });

/* ---- signed up ---- */
document.addEventListener('apuntado', (e) => {
  const party = document.querySelector('#party');
  party.replaceChildren(...e.detail.map((game, n) => {
    const img = tiles[order.indexOf(game)].querySelector('.token').cloneNode();
    img.style.setProperty('--n', n);
    return img;
  }));
  e.detail.forEach((game, n) => setTimeout(() => burst(game, innerWidth * (wide.matches ? 0.6 + 0.3 * ((n + 0.5) / e.detail.length) : (n + 0.5) / e.detail.length), innerHeight * (n % 2 ? 0.16 : 0.3), wide.matches ? 1.4 : 0.85), 350 + n * 380));
});

if (moving) { hero.classList.add('enter'); setTimeout(() => hero.classList.remove('enter'), 1600); }
