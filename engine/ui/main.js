// Views, controls, search, dialogs, links and keyboard.
const VIEWS = {tree: 'Tree', artifacts: 'Artifacts', timeline: 'Timeline', places: 'Places', summary: 'Summary'};
const modal = $('#modal'), ctl = $('#ctl');
const zoomPill = `<div class="pill zoom"><button data-z="-" aria-label="Zoom out">${ic('minus', 's')}</button><span>100%</span><button data-z="+" aria-label="Zoom in">${ic('plus', 's')}</button></div>`;
const fitBtn = `<button class="pill round" data-c="fit" aria-label="Fit to screen">${ic('fit')}</button>`;
function drawControls() {
  const v = document.body.dataset.view, seg = (rows, on) => rows.map(([k, t]) => `<button data-s="${k}" aria-pressed="${k === on}">${t}</button>`).join('');
  $('#seg').innerHTML = v === 'artifacts' ? seg([['gallery', 'Gallery'], ['index', 'Index']], V.mode) : v === 'timeline' ? seg([['stories', 'Stories'], ['all', 'All events']], tlMode) : '';
  ctl.innerHTML = v === 'tree' ? `${T.mode === 'fan' ? `<button class="pill" data-c="gens" aria-haspopup="menu">${ic('layers')}${T.gens >= depth(T.root) ? 'Full line' : T.gens + (small() ? ' gen.' : ' generations')}${ic('down', 's')}</button><button class="pill" data-c="root" aria-haspopup="dialog"><span>${esc(plain(P.get(T.root).n))}</span>${ic('down', 's')}</button>` : ''}<button class="pill" data-c="layout" aria-label="Layout" aria-haspopup="menu">${ic(T.mode)}${T.mode === 'fan' ? small() ? '' : 'Fan chart' : 'Tree'}${ic('down', 's')}</button>${small() ? '' : zoomPill}${fitBtn}`
    : v === 'artifacts' ? (V.mode === 'gallery' ? zoomPill : `<button class="pill" data-c="sort">${V.newest ? 'Newest' : 'Oldest'} first${ic(V.newest ? 'up' : 'down', 's')}</button>`)
    : v === 'places' ? `<button class="pill" data-c="era" aria-haspopup="menu">${ic('cal')}${ERAS[M.era][0]}${ic('down', 's')}</button>${zoomPill}${fitBtn}`
    : v === 'summary' ? `<button class="pill" data-c="print">${ic('get')}Download</button>` : '';
  if (v === 'tree') treeCam.set({}); if (v === 'places') mapCam.set({}); if (v === 'artifacts' && V.mode === 'gallery') $('#ctl .zoom span').textContent = Math.round(V.size * 100) + '%';
}
function setView(v) {
  if (document.body.dataset.view !== v) { closeSheet(); document.body.dataset.view = v; }
  hideTip(); $('#nav').innerHTML = Object.entries(VIEWS).map(([k, t]) => `<button data-view="${k}" aria-pressed="${k === v}">${t}</button>`).join('');
  if (v === 'places') { loadMap(); if (!M.fitted) { M.fitted = true; fitPlaces(undefined, 0); } }
  drawControls();
}

/* the address bar holds the open view, person (#p=), artifact (#a=) or place (#l=) */
let clicked = null;
const go = h => { if (location.hash.slice(1) === h) route(); else location.hash = h; };
function route() {
  const h = decodeURIComponent(location.hash.slice(1)), [k, id] = h.split('=');
  pop.hidden = true; closeMenu(); closeModal();
  if (k === 'a') { if (viewer.hidden) V.back = !reader.hidden ? 'b=' + reader.dataset.id : sheet ? `${sheet.kind}=${encodeURIComponent(sheet.id)}` : null; return openDoc(id, clicked); }
  closeDoc();
  if (k === 'b' && P.get(id)?.art) { if (reader.dataset.id === id) return; closeSheet(); return openReader(id); }
  closeReader();
  if (k === 'b') return go('p=' + id);
  if (k === 'help') { closeSheet(); setView(document.body.dataset.view); return openGaps(); }
  if (k === 'p') return openPerson(id);
  if (k === 'l') return openPlace(id);
  closeSheet(); setView(VIEWS[k] ? k : 'tree');
}
addEventListener('hashchange', route);

/* dialogs */
let modalBack = null;
function openModal(html) { modalBack = document.activeElement; modal.innerHTML = `<div class="mo" role="dialog" aria-modal="true">${html}</div>`; modal.hidden = false; hideTip(); }
function closeModal() { if (modal.hidden) return; modal.hidden = true; modal.innerHTML = ''; modalBack?.focus?.({preventScroll: true}); }
modal.addEventListener('click', e => { if (e.target === modal || e.target.closest('[data-x]')) closeModal(); });
const xbtn = `<button class="rb" data-x aria-label="Close">${ic('x')}</button>`;
function openGaps() {
  const asks = D.people.filter(p => p.ask), pics = DOCS.filter(d => d.faces && d.faces.length > Object.keys(d.named).length).sort((a, b) => b.yr - a.yr);
  openModal(`<div class="ab">${xbtn}<h2>Help fill the gaps</h2><p>Open any photo or person below and leave a comment. A name, a date or an old photo is enough.</p>${pics.length ? '<h3>Who are they?</h3>' : ''}<div class="pg">${pics.map(d => `<button data-a="${d.id}"><img src="${d.img}" alt="" loading="lazy"><b>${esc(d.t)}</b><small>${esc(d.y)} · ${plural(d.faces.length - Object.keys(d.named).length, 'face')} to name</small></button>`).join('')}</div>${asks.length ? '<h3>Open questions</h3>' : ''}${asks.map(p => personRow(p.id, p.ask)).join('')}<div id="recent"></div></div>`);
  drawRecent($('#recent')); $$('.ab .row small').forEach(s => { s.style.whiteSpace = 'normal'; });
}
const openAbout = () => openModal(`<div class="ab">${xbtn}<h2>About this archive</h2><p>${plural(D.people.length, 'person', 'people')}, ${plural(D.docs.length, 'image')} and ${plural(D.sources.length, 'citation')}.</p>${D.site.about ? `<p>${esc(D.site.about)}</p>` : ''}<p>Small numbers open the source behind a sentence. A dashed line or a dashed frame marks a link that is not proven.</p><p>The layout follows Tyler Beauchamp’s family tree. The map outlines come from Natural Earth.</p></div>`);
function openSearch() {
  let kind = 'all';
  openModal(`<div class="sb">${ic('search')}<input id="q" placeholder="Search people, records and places" aria-label="Search" autocomplete="off">${xbtn}</div><div class="sf">${[['all', 'All'], ['p', 'People'], ['r', 'Records'], ['l', 'Places']].map(([k, t]) => `<button data-k="${k}" aria-pressed="${k === 'all'}">${t}</button>`).join('')}</div><div class="sr" id="hits"></div>`);
  const q = $('#q');
  const draw = () => {
    const words = fold(q.value).split(/\s+/).filter(Boolean), hit = s => words.every(w => fold(s).includes(w)), cap = kind === 'all' ? 6 : 99;
    const people = D.people.filter(p => hit([p.n, p.zh, relation(p), p.d].join(' '))).sort((a, b) => (words.length ? 0 : b.g - a.g || a.x - b.x));
    const recs = [...DOCS.filter(d => hit([d.t, d.k, d.y, d.sum, d.text].join(' '))).map(docRow), ...D.sources.filter(s => hit([s.n, s.k].join(' '))).map(srcRow)];
    const spots = POINTS.filter(p => hit(p.n + ' ' + p.reg + ' ' + p.t)).map(p => `<button class="row" data-l="${esc(p.n)}"><span class="th f" style="width:39px;height:39px;border-radius:50%">${ic('aim')}</span><span><b>${esc(p.n)}</b><small>${esc(p.reg)} · ${plural(p.count, 'person', 'people')}</small></span>${ic('right')}</button>`);
    const group = (k, t, rows) => (kind === 'all' || kind === k) && rows.length ? `<h4>${t}<span>${rows.length}</span></h4>${rows.slice(0, cap).join('')}` : '';
    $('#hits').innerHTML = group('p', 'People', people.map(p => personRow(p.id))) + group('r', 'Records', recs) + group('l', 'Places', spots) || '<p class="hint">Nothing found. Try a shorter word.</p>';
  };
  q.oninput = draw; draw(); q.focus();
  $('.sf').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; kind = b.dataset.k; $$('.sf button').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); };
  $('.mo').onkeydown = e => {
    const rows = $$('#hits .row'), i = rows.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); rows[Math.min(i + 1, rows.length - 1)]?.focus(); } if (e.key === 'ArrowUp') { e.preventDefault(); (rows[i - 1] || q).focus(); }
    if (e.key === 'Enter' && document.activeElement === q) rows[0]?.click();
  };
}
function saveData() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(D, null, 1)], {type: 'application/json'})), a = Object.assign(document.createElement('a'), {href: url, download: 'family-tree.json'});
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function printStory() { setView('summary'); await Promise.all($$('#sm img').map(i => { i.loading = 'eager'; return i.decode().catch(() => null); })); print(); }

/* clicks */
$('#nav').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (b) go(b.dataset.view); });
$('#seg').addEventListener('click', e => {
  const s = e.target.closest('[data-s]')?.dataset.s; if (!s) return;
  if (document.body.dataset.view === 'artifacts') { V.mode = s; drawArtifacts(); art.scrollTop = 0; } else { tlMode = s; drawTimeline(); tl.scrollTop = 0; }
  drawControls();
});
$('#brand').onclick = e => openMenu(e.currentTarget, [['all', 'Everyone'], ...D.site.branches.filter(b => D.people.some(p => p.c === b.c)).map(b => [b.c, esc(b.name)])].map(([k, t]) => item('b:' + k, t, '', T.branch === k)).join('') + '<hr>' + item('print', 'Print the story', 'get') + item('data', 'Download the data', 'file') + item('about', 'About this archive', 'info'), v => {
  if (v.startsWith('b:')) { T.branch = v.slice(2); go('tree'); drawBoth(); } if (v === 'print') printStory(); if (v === 'data') saveData(); if (v === 'about') openAbout();
});
$('#find').onclick = openSearch; $('#me').onclick = chooseMe; $('#plus').onclick = openGaps; $('#veil').onclick = () => go(document.body.dataset.view);
ctl.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const v = document.body.dataset.view, c = b.dataset.c;
  if (b.dataset.z) { const f = b.dataset.z === '+' ? 1.350 : 1 / 1.350; if (v === 'tree') treeCam.zoom(f); if (v === 'places') mapCam.zoom(f * f); if (v === 'artifacts') { V.size = clamp(V.size * (f > 1 ? 1.250 : .8), .6, 2.200); sizeWall(); drawControls(); } }
  if (c === 'fit') v === 'tree' ? fitTree() : fitPlaces();
  if (c === 'gens') openMenu(b, `<div class="lab">Generations</div><div class="gen">${[2, 3, 4, 5, 6].filter(n => n < depth(T.root)).map(n => `<button data-v="${n}" class="${T.gens === n ? 'on' : ''}">${n}</button>`).join('')}<button class="w${T.gens >= depth(T.root) ? ' on' : ''}" data-v="${ALLGEN}">Full line</button></div>`, n => { T.gens = +n; drawFan(); drawControls(); fitTree(); });
  if (c === 'root') pickPerson('Whose ancestors?', 'The fan chart shows one person’s parents, grandparents and so on.', D.people.filter(p => rel.get(p.id).parents.length).sort((a, b) => a.n.localeCompare(b.n)), '', id => { T.root = id; drawFan(); drawControls(); fitTree(); });
  if (c === 'layout') openMenu(b, `<div class="lab">Layout</div>${item('tree', 'Tree', 'tree', T.mode === 'tree')}${item('fan', 'Fan chart', 'fan', T.mode === 'fan')}${T.mode === 'tree' ? `<hr><div class="lab">Show under names</div>${item('l:r', 'Relationship', '', T.label === 'r')}${item('l:d', 'Life dates', '', T.label === 'd')}${D.people.some(p => p.zh) ? item('l:zh', esc(D.site.other || 'Other name'), '', T.label === 'zh') : ''}` : ''}`, x => { if (x.startsWith('l:')) { T.label = x.slice(2); drawTree(); } else if (x !== T.mode) setMode(x); });
  if (c === 'era') openMenu(b, `<div class="lab">Years</div>${Object.entries(ERAS).map(([k, r]) => item(k, r[0], '', M.era === k)).join('')}`, k => { M.era = k; drawControls(); fitPlaces(); });
  if (c === 'sort') { V.newest = !V.newest; drawArtifacts(); drawControls(); } if (c === 'print') printStory();
});
document.addEventListener('click', e => {
  const t = e.target, c = t.closest('[data-cite]');
  if (c) { e.stopPropagation(); return showSource(c.dataset.cite, c); }
  if (!t.closest('#pop')) pop.hidden = true;
  if (!t.closest('#menu') && !menuFor?.contains(t)) closeMenu();
  const bio = t.closest('[data-b]'), to = t.closest('[data-go]'); if (bio) return go('b=' + bio.dataset.b); if (to) return go(to.dataset.go);
  const a = t.closest('[data-a]'), p = t.closest('[data-p]'), l = t.closest('.row[data-l]');
  if (a) { clicked = $('img', a) || (a.tagName === 'IMG' ? a : null); return go('a=' + a.dataset.a); }
  if (p) return go('p=' + p.dataset.p); if (l) go('l=' + encodeURIComponent(l.dataset.l));
});
addEventListener('keydown', e => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); return modal.hidden ? openSearch() : closeModal(); }
  if (e.key === 'Escape') { if (!menu.hidden || !pop.hidden) { closeMenu(); pop.hidden = true; } else if (!modal.hidden) closeModal(); else if (!viewer.hidden) go(V.back || document.body.dataset.view); else if (!reader.hidden) go('p=' + reader.dataset.id); else if (sheet) go(document.body.dataset.view); return; }
  if (e.key === 'Tab' && !modal.hidden | !viewer.hidden) { const box = modal.hidden ? viewer : modal, f = $$('button,a[href],input,textarea,select', box).filter(x => x.offsetParent && getComputedStyle(x).visibility !== 'hidden'), i = f.indexOf(document.activeElement); if (f.length && (i < 0 || i === (e.shiftKey ? 0 : f.length - 1))) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } return; }
  if (typing || !modal.hidden || (!reader.hidden && viewer.hidden)) return;
  if (!viewer.hidden) { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); return; }
  if ((e.key === 'Enter' || e.key === ' ') && document.activeElement?.matches?.('[role=button]')) { e.preventDefault(); document.activeElement.dispatchEvent(new MouseEvent('click', {bubbles: true})); }
  if (document.body.dataset.view === 'tree') { if (e.key === '+' || e.key === '=') treeCam.zoom(1.350); if (e.key === '-') treeCam.zoom(1 / 1.350); if (e.key === '0') fitTree(); }
});
let sized = 0;
addEventListener('resize', () => { clearTimeout(sized); sized = setTimeout(() => { if (!small()) fitTree(0); if (M.fitted) fitPlaces(undefined, 0); if (!viewer.hidden) viewCam.set(fitDoc()); }, 120); });

$('#brand i').textContent = D.site.title;
drawArtifacts(); drawTimeline(); drawSummary(); drawMe(); drawBoth(); setView('tree'); firstLook(); route();
document.fonts?.ready.then(() => { drawFan(); treeCam.set({}); });
