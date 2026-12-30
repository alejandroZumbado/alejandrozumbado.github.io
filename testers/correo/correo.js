// Confirm / unsubscribe links from our emails: /testers/correo/#<confirmar|baja>.<es|en>.<token>
import { ENDPOINT } from '/testers/config.js';
import { showGroups } from '/testers/grupos.js';
import { drawCount } from '/testers/contador.js';
import { burst } from '/testers/efectos.js';

const $ = (id) => document.getElementById(id);
const texts = JSON.parse($('texts').textContent);
// Button text of each open test; shown after the group, which is what gives access.
const TEST = { es: 'Abrir la prueba de %', en: 'Open the % test' };
const NAMES = { cannons: 'Cannons', shatterlink: 'Shatterlink', tinted: 'Tinted Showdown', dejafight: 'Déjà Fight', mundito: 'Mundito' };

/** After confirming: each chosen game with the person's own piece falling into place. */
function showMine(totals, lang) {
  const items = Object.entries(totals).map(([game, n]) => {
    const li = document.createElement('li');
    const name = document.createElement('b');
    const box = document.createElement('span');
    li.className = game;
    name.textContent = NAMES[game] ?? game;
    box.className = 'count';
    const piece = document.createElement('img');
    piece.src = `/testers/img/${game}-256.webp`;
    piece.alt = '';
    piece.width = piece.height = 256;
    piece.onerror = () => piece.remove(); // the name and the count are enough without it
    li.append(piece, name, box);
    drawCount(box, game, n, lang, n - 1);
    return li;
  });
  $('m').replaceChildren(...items);
  $('m').hidden = !items.length;
  // Every game celebrates from its own card, one after another.
  items.forEach((li, i) => setTimeout(() => {
    const r = li.getBoundingClientRect();
    burst(li.className, r.left + r.width / 2, r.top + 60, 1);
  }, 300 + i * 350));
}

function start() {
  const [, action, lang, token] = location.hash.match(/^#(confirmar|baja)\.(es|en)\.([a-f0-9]{64})$/) ?? [];
  const L = lang === 'en' ? 'en' : 'es';
  const T = texts[L];
  document.documentElement.lang = L;
  $('a').textContent = T.otra;
  $('a').href = L === 'en' ? '/testers/en/' : '/testers/';
  $('e').classList.remove('on');
  $('g').hidden = true;
  $('m').hidden = true;
  if ($('c')) $('c').hidden = true;

  const show = (title, text, move) => {
    $('h').textContent = title;
    $('p').textContent = text;
    if (move) $('h').focus();
  };
  const fail = (text) => { $('e').textContent = text; $('e').classList.add('on'); };
  if (!action) { $('b').hidden = true; show(...T.malo); return; }

  const [title, text, label, okTitle, okText, groupText, groupLabel] = T[action];
  show(title, text);
  $('b').hidden = false;
  $('b').textContent = label;
  let busy = false;
  // Only on tap: mail scanners open links by themselves and must not confirm or unsubscribe anyone.
  $('b').onclick = async () => {
    if (busy) return;
    if (!ENDPOINT) { fail(T.cerrado); return; }
    busy = true;
    $('b').textContent = T.enviando;
    $('e').classList.remove('on');
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ accion: action, token }),
        signal: AbortSignal.timeout(30000),
      });
      const r = await res.json();
      if (r.ok || r.error === 'enlace') {
        $('b').hidden = true;
        show(...(r.ok ? [okTitle, okText] : T.malo), true);
        if (r.ok && r.totales) showMine(r.totales, L);
        // totales only lists the chosen games. Unsubscribing sends none, so the link stays hidden.
        if (r.ok && r.totales) {
          const rows = [...$('c').querySelectorAll('[data-test]')];
          for (const row of rows) {
            row.hidden = !(row.dataset.test in r.totales);
            row.firstElementChild.textContent = TEST[L].replace('%', NAMES[row.dataset.test]);
          }
          $('c').hidden = rows.every((row) => row.hidden);
        }
        if (r.ok && r.grupos?.length) {
          $('gp').textContent = groupText;
          // Google's own way to leave a group: an empty message to name+unsubscribe@.
          showGroups($('gl'), r.grupos, groupLabel, (g) => (action === 'baja' ? 'mailto:' + g.correo.replace('@', '%2Bunsubscribe@') : g.url));
          $('g').hidden = false;
        }
        history.replaceState(null, '', location.pathname); // the token should not stay in the address bar
        return;
      }
      fail(T.fallo);
    } catch {
      fail(T.fallo);
    }
    busy = false;
    $('b').textContent = label;
  };
}
addEventListener('hashchange', start);
start();
