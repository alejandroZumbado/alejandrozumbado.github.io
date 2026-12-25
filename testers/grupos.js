// One button per Google Group. Joining is what gives access on Google Play, and only the person can do it.
// The addresses come from the sign-up service, so they are kept in one place (GRUPOS in Codigo.gs).
export function showGroups(list, groups, label, href) {
  list.replaceChildren(...groups.map((g) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.className = `join ${g.juego}`;
    a.href = href(g);
    a.rel = 'noopener noreferrer';
    if (a.protocol === 'https:') a.target = '_blank'; // keeps this page open for the next group
    a.textContent = label.replace('%', g.nombre);
    li.append(a);
    return li;
  }));
}
