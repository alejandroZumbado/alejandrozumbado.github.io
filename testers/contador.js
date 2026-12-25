// How many people have signed up for each game: 12 themed pieces that fill up, then 20.
// The numbers are real totals from the sign-up service. If they do not arrive, nothing is shown.
const GOAL = 12;    // people Google Play asks for
const COMFORT = 20; // some leave during the 14 days, so the picture keeps growing past 12

const TEXTS = {
  es: {
    count: (n) => (n === 1 ? '1 apuntado' : `${n} apuntados`),
    left: (n) => (n === 1 ? 'Falta 1' : `Faltan ${n}`),
    more: `Sube igual: queremos llegar a ${COMFORT}`,
    cannons: ['Sube a bordo antes que nadie', 'Sé de los primeros a bordo', 'para completar la tripulación', '¡Tripulación completa!'],
    shatterlink: ['Rompe el hielo: empieza tú', 'Sé de los primeros en romper cristal', 'para completar el cristal', '¡Cristal completo!'],
    tinted: ['Pon la primera gota', 'Sé de los primeros en dar color', 'para llenar la paleta', '¡Paleta llena!'],
    dejafight: ['Levanta la primera torre', 'Sé de los primeros en la muralla', 'para cerrar la muralla', '¡Muralla en pie!'],
    mundito: ['Pon el primer corazón', 'Sé de los primeros corazones', 'para llenarlo de amor', '¡Lleno de amor!'],
    over: '¡Vaya equipo! Todavía cabes',
  },
  en: {
    count: (n) => `${n} signed up`,
    left: (n) => `${n} more`,
    more: `Join anyway: we want to reach ${COMFORT}`,
    cannons: ['Be the first on board', 'Be one of the first on board', 'to complete the crew', 'The crew is complete!'],
    shatterlink: ['Break the ice: go first', 'Be one of the first to break glass', 'to complete the glass', 'The glass is complete!'],
    tinted: ['Add the first drop', 'Be one of the first to add color', 'to fill the palette', 'The palette is full!'],
    dejafight: ['Raise the first tower', 'Be one of the first on the wall', 'to finish the wall', 'The wall is up!'],
    mundito: ['Add the first heart', 'Be one of the first hearts', 'to fill it with love', 'Full of love!'],
    over: 'What a team! There is still room',
  },
};

function phrase(game, n, T) {
  const [first, few, goal, full] = T[game];
  if (n === 0) return first;
  if (n <= 3) return few;
  if (n < GOAL) return `${T.left(GOAL - n)} ${goal}`;
  return n < COMFORT ? `${full} ${T.more}` : T.over;
}

// Pieces wait until they are on screen, so nobody misses them filling up.
const seen = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add('go'); seen.unobserve(e.target); }
}, { threshold: 0.6 });

const isTotal = (n) => Number.isInteger(n) && n >= 0;

/** Draws one game's count inside `box`. Pieces after `from` are new and play their animation. */
export function drawCount(box, game, n, lang, from = Number(box.dataset.n ?? 0)) {
  const T = TEXTS[lang] ?? TEXTS.es;
  if (!isTotal(n) || !T[game] || box.dataset.n === String(n)) return;
  const slots = n < GOAL ? GOAL : COMFORT;
  const pieces = document.createElement('span');
  pieces.className = slots === GOAL ? 'pieces' : 'pieces many';
  pieces.setAttribute('aria-hidden', 'true'); // the text below says the same
  for (let i = 0; i < slots; i++) {
    const piece = document.createElement('i');
    if (i < n) piece.className = i >= from ? 'on new' : 'on';
    piece.style.setProperty('--i', Math.max(0, i - from));
    pieces.append(piece);
  }
  const count = document.createElement('strong');
  count.textContent = T.count(n);
  const text = document.createElement('span');
  text.textContent = phrase(game, n, T);
  box.replaceChildren(pieces, ...(n ? [count, ' '] : []), text);
  box.dataset.n = n;
  box.hidden = false;
  box.classList.remove('go');
  seen.observe(box);
}

const REFRESH = 5 * 60 * 1000; // same as the service's memory: asking more often gives the same answer

/** Fills every [data-count] on the page, and again when someone comes back to it later. */
export function startCounts(endpoint, lang) {
  let last = -Infinity;
  const load = async () => {
    if (document.hidden || performance.now() - last < REFRESH) return;
    last = performance.now();
    try {
      const r = await (await fetch(endpoint, { signal: AbortSignal.timeout(20000) })).json();
      if (!r.ok) return;
      for (const box of document.querySelectorAll('[data-count]')) drawCount(box, box.dataset.count, r.totales[box.dataset.count], lang);
    } catch {
      // On purpose: the count is an extra. Without it the page and the form work the same.
    }
  };
  load();
  document.addEventListener('visibilitychange', load);
  setInterval(load, REFRESH);
}
