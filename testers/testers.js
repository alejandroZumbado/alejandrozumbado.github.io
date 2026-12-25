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
    // text/plain on purpose: Apps Script cannot answer the CORS preflight that JSON would trigger.
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        accion: 'alta', correo: form.correo.value, juegos: picks.filter((p) => p.checked).map((p) => p.value),
        android: form.android.checked, mayor: form.mayor.checked, idioma: document.documentElement.lang,
        apodo: form.apodo.value, ms: Math.round(performance.now() - opened),
      }),
      signal: AbortSignal.timeout(30000),
    });
    const r = await res.json();
    if (r.ok) {
      form.hidden = true;
      done.hidden = false;
      document.dispatchEvent(new CustomEvent('apuntado', { detail: picks.filter((p) => p.checked).map((p) => p.value) })); // portada.js celebrates
      const groups = r.grupos ?? [];
      document.querySelector('#con-grupos').hidden = !groups.length;
      document.querySelector('#sin-grupos').hidden = !!groups.length;
      showGroups(document.querySelector('#grupos'), groups, T.unirme, (g) => g.url);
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

document.querySelector('#otro').addEventListener('click', () => {
  done.hidden = true;
  form.hidden = false;
  form.correo.focus();
});
