// Who is looking, and how anybody else is related to them.
let me = P.has(store.get('viewer')) ? store.get('viewer') : '';
const plain = n => n.replace(/\s*\(.*?\)/g, '').replace(/^Dr\. /, '');
const word = (id, m, f, x) => ({m, f}[P.get(id).sex] || x);
const upFrom = id => {
  const seen = new Map([[id, {d: 0, q: false, near: false}]]), queue = [id];
  while (queue.length) { const c = queue.shift(), at = seen.get(c), r = rel.get(c); for (const p of r.parents) if (!seen.has(p)) { seen.set(p, {d: at.d + 1, q: at.q || r.q.has(p), near: at.q, via: c}); queue.push(p); } }
  return seen;
};
const great = n => 'great-'.repeat(Math.max(0, n));
const ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const TIMES = ['', ' once removed', ' twice removed', ' three times removed'];
/* two people known to be siblings stay certain, even when their parent is only a guess */
const said = (x, y) => [P.get(x)?.sibs || []].flat().includes(y), known = (x, y) => !!x && !!y && (said(x, y) || said(y, x));
/* blood: a steps up from one person to the shared ancestor, b steps down to the other */
function blood(from, to) {
  const A1 = upFrom(from), B1 = upFrom(to); let best = null, shared = 0;
  for (const [id, a] of A1) { const b = B1.get(id); if (!b) continue; if (a.d === 1 && b.d === 1) shared++; if (!best || a.d + b.d < best.a + best.b) best = {a: a.d, b: b.d, q: known(a.via, b.via) ? a.near || b.near : a.q || b.q}; }
  if (!best) return null;
  const {a, b} = best, w = (m, f, x) => word(to, m, f, x), both = [from, to].every(x => new Set(rel.get(x).parents).size === 2);
  const t = !a && !b ? 'self'
    : !b ? a === 1 ? w('father', 'mother', 'parent') : a > 6 ? `ancestor, ${a} generations back` : great(a - 2) + w('grandfather', 'grandmother', 'grandparent')
    : !a ? b === 1 ? w('son', 'daughter', 'child') : b > 6 ? `descendant, ${b} generations on` : great(b - 2) + w('grandson', 'granddaughter', 'grandchild')
    : a === 1 && b === 1 ? (both && shared === 1 ? 'half-' : '') + w('brother', 'sister', 'sibling')
    : b === 1 ? a === 2 ? w('uncle', 'aunt', 'aunt or uncle') : great(a - 3) + w('granduncle', 'grandaunt', 'grandaunt or granduncle')
    : a === 1 ? b === 2 ? w('nephew', 'niece', 'niece or nephew') : great(b - 3) + w('grandnephew', 'grandniece', 'grandniece or grandnephew')
    : Math.min(a, b) > 11 || Math.abs(a - b) > 3 ? 'distant cousin' : ORD[Math.min(a, b) - 1] + ' cousin' + TIMES[Math.abs(a - b)];
  return {t, a, b, q: best.q};
}
const ended = w => /divorced|ended/i.test(w || '') ? 'former ' : '';
const engaged = w => /engaged/i.test(w || '');
const spouse = (id, w) => engaged(w) ? word(id, 'fiancé', 'fiancée', 'fiancé(e)') : ended(w) + word(id, 'husband', 'wife', 'partner');
function kin(from, to) {
  if (!from || from === to) return null;
  const own = blood(from, to); if (own) return own;
  const direct = rel.get(from).partners.find(x => x.id === to); if (direct) return {t: spouse(to, direct.w)};
  const near = (rows, get) => rows.map(x => ({x, k: get(x)})).filter(y => y.k).sort((p, q) => p.k.a + p.k.b - q.k.a - q.k.b)[0];
  const inLaw = (k, w, id) => { const m = (x, y, z) => ended(w) + word(id, x, y, z) + '-in-law'; return k.a === 1 && k.b === 1 && !engaged(w) ? m('brother', 'sister', 'sibling') : null; };
  /* somebody married to a relative */
  const m = near(rel.get(to).partners, x => blood(from, x.id));
  if (m) {
    const {x, k} = m, up = k.a === 2 && k.b === 1 && !ended(x.w) && !engaged(x.w) ? word(to, 'uncle', 'aunt', 'relative') + ' by marriage' : null;
    return {q: k.q, t: k.a === 0 && k.b === 1 && !engaged(x.w) ? ended(x.w) + word(to, 'son', 'daughter', 'child') + '-in-law' : inLaw(k, x.w, to) || up || `${k.t}’s ${spouse(to, x.w)}`};
  }
  /* a relative of the husband or wife */
  const s = near(rel.get(from).partners, x => blood(x.id, to));
  if (s) {
    const {x, k} = s;
    return {q: k.q, t: k.a === 1 && k.b === 0 && !engaged(x.w) ? ended(x.w) + word(to, 'father', 'mother', 'parent') + '-in-law' : inLaw(k, x.w, to) || `${spouse(x.id, x.w)}’s ${k.t}`};
  }
  return null;
}
const steps = (from, to) => {
  const prev = new Map([[from, null]]), queue = [from];
  while (queue.length && !prev.has(to)) { const id = queue.shift(), r = rel.get(id); for (const n of [...r.parents, ...r.partners.map(p => p.id), ...r.kids]) if (!prev.has(n)) { prev.set(n, id); queue.push(n); } }
  if (!prev.has(to)) return [];
  const out = []; for (let x = to; x; x = prev.get(x)) out.push(x); return out.reverse();
};
const kinText = id => { const k = kin(me, id); return k ? `${k.q ? 'Probably your' : 'Your'} ${k.t}` : ''; };
/* what stands under a name: the place in the family, or the link to whoever is looking */
const relation = p => !me ? p.r || '' : p.id === me ? 'You' : kinText(p.id) || p.r || '';

/* a small dialog for choosing a person */
function pickPerson(title, note, rows, none, done) {
  openModal(`<div class="sb">${ic('search')}<input id="q" placeholder="${esc(title)}" aria-label="${esc(title)}" autocomplete="off">${xbtn}</div><p class="pn-note">${esc(note)}</p><div class="sr" id="hits"></div>`);
  const q = $('#q'), draw = () => {
    const words = fold(q.value).split(/\s+/).filter(Boolean), list = rows.filter(p => words.every(w => fold([p.n, p.zh].join(' ')).includes(w)));
    $('#hits').innerHTML = (none && !words.length ? `<button class="row" data-who=""><span class="th f" style="width:39px;height:39px;border-radius:50%">${ic('tree')}</span><span><b>${esc(none)}</b></span></button>` : '')
      + list.map(p => `<button class="row" data-who="${p.id}">${av(p)}<span><b>${esc(p.n)}</b><small>${esc(p.r || '')}</small></span></button>`).join('') || '<p class="hint">Nobody found. Try a shorter word.</p>';
  };
  q.oninput = draw; draw(); q.focus();
  $('#hits').onclick = e => { const b = e.target.closest('[data-who]'); if (!b) return; e.stopPropagation(); closeModal(); done(b.dataset.who); };
}
const living = D.people.filter(p => !/^d\.|died|[–-]\s*(about )?\d{4}/i.test(p.d || '')).sort((a, b) => a.n.localeCompare(b.n));
function setViewer(id) {
  me = id; store.set('viewer', id); T.root = id || HOME; T.sel = id || null; drawMe(); drawControls();
  if (sheet?.kind === 'p') openPerson(sheet.id); else drawBoth();
  if (document.body.dataset.view === 'tree' && !sheet) id ? showInTree(id) : firstLook();
}
const chooseMe = () => pickPerson('Who are you?', 'Pick yourself and the tree says how everyone is related to you. It is remembered on this device only.', living, me ? 'Nobody, show the whole family' : '', setViewer);
function drawMe() {
  const p = P.get(me);
  $('#me').innerHTML = p ? `${av(p)}<span>${esc(plain(p.n))}</span>` : `${ic('user')}<span>Who are you?</span>`;
  $('#me').setAttribute('aria-label', p ? `You are ${p.n}. Change` : 'Who are you?');
}
