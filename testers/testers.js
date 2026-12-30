// Sign-up form. The server answers the same whether or not the email is already known,
// so this page can never tell anyone who is on the list.
import { ENDPOINT } from '/testers/config.js';
import { showGroups } from '/testers/grupos.js';
import { startCounts } from '/testers/contador.js';

const form = document.querySelector('#form');
const T = JSON.parse(document.querySelector('#texts').textContent);
const button = form.querySelector('button');
const status = document.querySelector('#status');
const done = document.querySelector('#done');
const picks = [...form.querySelectorAll('[name="juegos"]')];
const opened = performance.now();
let sending = false;
let sent = null; // last sign-up, kept only in this page so the email can be sent again

if (ENDPOINT) startCounts(ENDPOINT, document.documentElement.lang);

const setError = (el, text) => {
  const box = document.getElementById(el.dataset.error);
  box.textContent = text;
  box.classList.toggle('on', !!text);
  el.setAttribute('aria-invalid', String(!!text));
  if (text) el.setAttribute('aria-describedby', box.id);
  else el.removeAttribute('aria-describedby');
};

const checks = {
  juegos: () => setError(picks[0], picks.some((p) => p.checked) ? '' : T.juegos),
  correo: () => {
    const v = form.correo.validity;
    setError(form.correo, v.valueMissing ? T.falta : v.valid ? '' : T.correo);
  },
  android: () => setError(form.android, form.android.checked ? '' : T.android),
  mayor: () => setError(form.mayor, form.mayor.checked ? '' : T.mayor),
};

// Errors appear on submit (or on leaving a mistyped email) and go away as soon as they are fixed.
form.addEventListener('input', (e) => {
  const field = e.target.name === 'juegos' ? picks[0] : e.target;
  if (field.getAttribute('aria-invalid') === 'true') checks[field.name]?.();
});
// A moment later: showing it during a tap pushed the next checkbox away from the finger and the tap was lost.
form.correo.addEventListener('blur', () => setTimeout(() => { if (form.correo.value && document.activeElement !== form.correo) checks.correo(); }, 300));

const say = (text) => { status.textContent = text; status.classList.toggle('on', !!text); };

// text/plain on purpose: Apps Script cannot answer the CORS preflight that JSON would trigger.
const post = async (data) => (await fetch(ENDPOINT, {
  method: 'POST',
  headers: { 'Content-Type': 'text/plain;charset=utf-8' },
  body: JSON.stringify(data),
  signal: AbortSignal.timeout(30000),
})).json();

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (sending) return;
  form.correo.value = form.correo.value.trim();
  Object.values(checks).forEach((check) => check());
  const bad = form.querySelector('[aria-invalid="true"]');
  if (bad) { say(''); bad.focus(); return; }
  if (!ENDPOINT) { say(T.cerrado); return; }

  sending = true;
  button.setAttribute('aria-disabled', 'true');
  button.textContent = T.enviando;
  say('');
  try {
    // A real person needs over 2 s; wait instead of failing if autofill was very quick.
    await new Promise((ok) => setTimeout(ok, Math.max(0, 2100 - (performance.now() - opened))));
    const data = {
      accion: 'alta', correo: form.correo.value, juegos: picks.filter((p) => p.checked).map((p) => p.value),
      android: form.android.checked, mayor: form.mayor.checked, idioma: document.documentElement.lang,
      apodo: form.apodo.value, ms: Math.round(performance.now() - opened),
    };
    const r = await post(data);
    if (r.ok) {
      form.hidden = true;
      done.hidden = false;
      document.dispatchEvent(new CustomEvent('apuntado', { detail: picks.filter((p) => p.checked).map((p) => p.value) })); // portada.js celebrates
      const groups = r.grupos ?? [];
      document.querySelector('#con-grupos').hidden = !groups.length;
      showGroups(document.querySelector('#grupos'), groups, T.unirme, (g) => g.url);
      document.querySelector('#correo-b').open = !groups.length; // without groups, the email is the only way
      // Only the open tests of the chosen games. Optional check: a cached older page has no such box.
      const tests = document.querySelector('#paso-pruebas');
      if (tests) {
        const rows = [...tests.querySelectorAll('[data-test]')];
        for (const row of rows) row.hidden = !data.juegos.includes(row.dataset.test);
        tests.hidden = rows.every((row) => row.hidden);
      }
      sent = data;
      document.querySelector('#enviado-a').textContent = data.correo;
      startResend();
      done.querySelector('h2').focus();
      form.correo.value = '';
    } else if (r.error === 'correo') { setError(form.correo, T.correo); form.correo.focus(); }
    else say(r.error === 'lleno' ? T.lleno : T.fallo);
  } catch {
    say(navigator.onLine ? T.fallo : T.sinred);
  } finally {
    sending = false;
    button.removeAttribute('aria-disabled');
    button.textContent = T.enviar;
  }
});

// Marks which groups were opened. Google does not tell this page whether the person really joined.
document.querySelector('#grupos').addEventListener('click', (e) => {
  const link = e.target.closest('.join');
  if (!link || link.classList.contains('opened')) return;
  link.classList.add('opened');
  const said = document.createElement('span');
  said.className = 'visually-hidden';
  said.textContent = ` (${T.abierto})`;
  link.append(said);
});

/* ---- send the email again ----
   It repeats the same sign-up. The service decides whether an email really goes out, with these same waits
   (ESPERAS_REENVIO in Codigo.gs), and never says so: that would tell who is on the list. */
const WAITS = [2 * 60, 15 * 60]; // seconds before the 2nd and the 3rd email
const again = document.querySelector('#reenviar');
const note = document.querySelector('#reenvio');
let round = 0;
let readyAt = 0;
let clock;

const locked = (on) => again.setAttribute('aria-disabled', String(on));

function tick() {
  const left = Math.ceil((readyAt - Date.now()) / 1000);
  locked(left > 0);
  if (left > 0) again.textContent = T.reenviarEn.replace('%', `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
  else { clearInterval(clock); again.textContent = T.reenviar; }
}

function wait() {
  clearInterval(clock);
  again.hidden = round >= WAITS.length;
  if (again.hidden) return;
  readyAt = Date.now() + (WAITS[round] + 5) * 1000; // a little later than the service, so it never arrives early
  clock = setInterval(tick, 1000);
  tick();
}

function startResend() { round = 0; note.textContent = ''; wait(); }

again.addEventListener('click', async () => {
  if (again.getAttribute('aria-disabled') === 'true' || !sent) return;
  const mine = sent;
  locked(true);
  again.textContent = T.enviando;
  note.textContent = '';
  let r;
  try { r = await post({ ...mine, ms: Math.round(performance.now() - opened) }); } catch { r = null; } // shown just below
  if (sent !== mine) return; // they went back to sign up another email meanwhile
  if (!r?.ok) { note.textContent = r?.error === 'lleno' ? T.lleno : T.reenvioFallo; again.textContent = T.reenviar; locked(false); return; }
  round++;
  note.textContent = round >= WAITS.length ? T.sinmas : T.reenviado;
  wait();
});

document.querySelector('#otro').addEventListener('click', () => {
  sent = null;
  clearInterval(clock);
  done.hidden = true;
  form.hidden = false;
  form.correo.focus();
});
