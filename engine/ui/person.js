// The right-hand sheet: a person's story, family, sources and comments.
const drawer = $('#drawer');
let sheet = null, tab = 'story', opener = null;
function openSheet(html, label) {
  if (!drawer.classList.contains('on')) opener = document.activeElement;
  drawer.innerHTML = html; drawer.classList.remove('min'); drawer.classList.add('on');
  drawer.setAttribute('aria-hidden', 'false'); drawer.setAttribute('aria-label', label);
  document.body.classList.add('open');
  $('#dscroll').addEventListener('scroll', e => drawer.classList.toggle('min', e.target.scrollTop > 92), {passive: true});
}
function closeSheet() {
  if (!sheet) return; sheet = null; drawer.classList.remove('on'); drawer.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('open'); if (T.sel) { T.sel = null; drawBoth(); } placeSel(null); opener?.focus?.({preventScroll: true});
}
const strip = (docs, title = 'Artifacts') => docs.length ? `<div class="dh"><h3>${title}</h3><span>${plural(docs.length, 'image')}</span></div><div class="strip">${docs.map(d => `<button data-a="${d.id}" aria-label="${esc(d.t)}"><img src="${d.img}" alt="${esc(d.t)}" loading="lazy"></button>`).join('')}</div>` : '';
const eventHTML = e => { const d = A.get(e.doc); return `<div class="ev"><div><time>${esc(e.y)}${e.pl ? ' · ' + esc(e.pl) : ''}</time><b>${esc(e.h)}</b><p>${esc(e.t)}</p>${d ? `<button class="ref" data-a="${d.id}">${ic('file')}<span>${esc(d.t)}</span></button>` : ''}${(e.src || []).slice(0, 3).map(s => `<button class="ref" data-cite="${s}">${ic('link')}<span>${esc(S.get(s).n)}</span></button>`).join('')}</div>${d ? `<button data-a="${d.id}" aria-label="${esc(d.t)}"><img src="${d.img}" alt="" loading="lazy"></button>` : ''}</div>`; };
function kinRow(p) {
  if (!me) return `<button class="banner" data-me>${ic('path')}<span>How are you related to ${esc(plain(p.n))}?</span>${ic('right')}</button>`;
  if (p.id === me) return `<div class="banner">${ic('path')}<span>This is you</span></div>`;
  const path = steps(me, p.id), text = kinText(p.id);
  if (!path.length) return `<div class="banner warn">${ic('info')}<span>How this person connects to you is not known yet.</span></div>`;
  return `<button class="banner" data-path aria-expanded="false">${ic('path')}<span>${esc(text || 'Related to you by marriage')} · ${plural(path.length - 1, 'step')}</span>${ic('right')}</button><div class="chain" hidden>${path.map(id => `<button data-p="${id}">${id === me ? 'You' : esc(P.get(id).n)}</button>`).join('<span>→</span>')}</div>`;
}
const TABS = {
  story(p) {
    const bio = p.art ? p.art.lead.filter(b => b.t) : p.bio?.length ? p.bio : [{t: p.t || 'Nothing written yet.', src: p.src}], ev = eventsOf(p.id);
    return `${kinRow(p)}
      ${p.q ? `<div class="banner warn">${ic('info')}<span>One link here is not proven yet.</span></div>` : ''}
      <div class="prose">${bio.map(b => `<p>${esc(b.t)}${cite(b.src)}</p>`).join('')}</div>${p.art?.sec?.length ? `<button class="dark full" data-b="${p.id}">${ic('book')}Read the full biography<small>${artWords(p.art).toLocaleString()} words</small></button>` : ''}
      ${(p.quotes || []).map(q => `<blockquote class="pull">“${esc(q.q)}”<footer>${esc(q.by || '')}${cite(q.src)}</footer></blockquote>`).join('')}
      ${p.ask ? `<div class="ask"><b>Do you know?</b>${esc(p.ask)}</div>` : ''}${strip(docsOf(p.id))}
      ${ev.length ? `<div class="dh"><h3>Life events</h3><span>${ev.length}</span></div>${ev.map(eventHTML).join('')}` : ''}`;
  },
  family(p) {
    const r = rel.get(p.id), note = id => [r.q.has(id) ? 'Link not proven' : '', relation(P.get(id)), P.get(id).d].filter(Boolean).join(' · ');
    const list = (h, ids, f = note) => ids.length ? `<div class="dh"><h3>${h}</h3><span>${ids.length}</span></div>${ids.map(id => personRow(id, f(id))).join('')}` : '';
    const wed = id => r.partners.find(x => x.id === id).w || note(id), partners = [...new Set(r.partners.map(x => x.id))];
    return list('Parents', r.parents) + list(partners.length > 1 ? 'Partners' : 'Partner', partners, wed) + list('Children', [...new Set(r.kids)]) + list('Siblings', siblings(p.id)) || '<p class="hint">No relatives recorded yet.</p>';
  },
  sources(p) {
    const ids = [...new Set([p.src, ...(p.art ? [...p.art.lead, ...(p.art.sec || []).flatMap(x => x.p)].map(x => x.src || []) : []), ...(p.bio || []).map(b => b.src), ...(p.quotes || []).map(q => q.src), ...eventsOf(p.id).map(e => e.src)].flat().filter(s => S.has(s)))];
    const docs = docsOf(p.id);
    return `${docs.length ? `<div class="dh"><h3>Documents</h3><span>${docs.length}</span></div>${docs.map(docRow).join('')}` : ''}<div class="dh"><h3>Citations</h3><span>${ids.length}</span></div>${ids.map(s => srcRow(S.get(s))).join('') || '<p class="hint">None yet.</p>'}`;
  },
  comments(p) { return '<div id="pcm"></div>'; },
};
function drawTab() {
  const p = P.get(sheet.id), sc = $('#dscroll');
  $('#body').innerHTML = TABS[tab](p); $$('.tabs button', drawer).forEach(b => b.setAttribute('aria-selected', b.dataset.t === tab));
  if (tab === 'comments') mountComments($('#pcm'), 'p.' + p.id);
  if (sc.scrollTop > 200) sc.scrollTop = 200;
}
function openPerson(id) {
  const p = P.get(id); if (!p) return go('tree');
  sheet = {kind: 'p', id}; tab = 'story'; placeSel(null);
  openSheet(`<div class="mini">${av(p)}<b>${esc(p.n)}</b></div><div class="dtop"><button class="rb" data-close aria-label="Close">${ic('x')}</button></div><div id="dscroll"><div class="who">${av(p)}<div><h2>${esc(p.n)}</h2><p>${esc([p.r, p.d, p.zh].filter(Boolean).join(' · '))}</p></div></div>
    <div class="act"><button data-show>${ic('tree')}Show in tree</button><button data-copy>${ic('link')}<span>Copy link</span></button></div>
    <div class="tabs"><div role="tablist">${['story', 'family', 'sources', 'comments'].map(t => `<button role="tab" data-t="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div></div><div id="body"></div></div>`, p.n);
  drawTab(); T.sel = id; if (document.body.dataset.view === 'tree') drawBoth();
  $('[data-close]', drawer).focus({preventScroll: true});
}
drawer.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.t) { tab = b.dataset.t; drawTab(); }
  if ('me' in b.dataset) chooseMe();
  if ('close' in b.dataset) go(document.body.dataset.view);
  if ('path' in b.dataset) { const on = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', on); b.nextElementSibling.hidden = !on; }
  if ('show' in b.dataset) { const id = sheet.id; setView('tree'); if (small()) go('tree'); showInTree(id); }
  if ('copy' in b.dataset) { let ok = true; try { await navigator.clipboard.writeText(location.href); } catch { ok = false; } const s = $('span', b); s.textContent = ok ? 'Copied' : 'Copy the address bar'; setTimeout(() => { s.textContent = 'Copy link'; }, 1600); }
});
