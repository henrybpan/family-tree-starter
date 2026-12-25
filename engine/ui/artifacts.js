// Gallery wall, source index and the full-screen viewer.
const art = $('#artifacts'), viewer = $('#viewer');
const V = {mode: 'gallery', newest: false, size: 1, list: [], i: 0, mark: -1, page: 'info', from: null};
const docYear = d => yearOf(d.y) ?? 9999;
const byAge = rows => [...rows].sort((a, b) => a.yr - b.yr);
const DOCS = byAge(D.docs.map(d => ({...d, yr: docYear(d)})));
function drawArtifacts() {
  if (!DOCS.length && V.mode === 'gallery') { art.innerHTML = nothing('No photos or documents yet', 'Put pictures in the photos folder and list them in data/documents.json.'); return; }
  if (V.mode === 'gallery') {
    art.innerHTML = `<div id="wall">${DOCS.map(d => `<button class="wp" data-a="${d.id}" data-tip="${esc(d.t)} · ${esc(d.y)}" aria-label="${esc(d.t)}"><img src="${d.img}" alt="" loading="lazy" style="transform:rotate(${(tilt(d.id) * .6).toFixed(2)}deg)"></button>`).join('')}</div>`;
    return sizeWall();
  }
  const rows = [...DOCS.map(d => ({yr: d.yr, y: d.y, html: `<button class="ir" data-a="${d.id}"><img class="th" src="${d.img}" alt="" loading="lazy"><span><b>${esc(d.t)}</b><small>${esc(d.k)}${d.cred ? ' · ' + esc(d.cred) : ''}</small></span><time>${esc(d.y)}</time>${ic('right')}</button>`})),
    ...D.sources.map(s => ({yr: yearOf(s.k) ?? yearOf(s.n) ?? 9999, y: yearOf(s.k) ?? yearOf(s.n) ?? '', html: `<button class="ir" data-cite="${s.id}"><span class="th f">${ic('file')}</span><span><b>${esc(s.n)}</b><small>${esc(s.k)}</small></span><time>${yearOf(s.k) ?? yearOf(s.n) ?? ''}</time>${ic('right')}</button>`}))];
  const sorted = byAge(rows); if (V.newest) sorted.reverse();
  art.innerHTML = `<div class="page"><header><h1>Source index</h1><span>${DOCS.length} images, ${D.sources.length} citations</span></header>${sorted.map(r => r.html).join('')}</div>`;
}
const sizeWall = () => { const w = $('#wall'); if (w) { w.style.setProperty('--cw', 196 * V.size + 'px'); w.style.setProperty('--ch', 276 * V.size + 'px'); } };
art.addEventListener('pointerover', e => { const b = e.pointerType === 'mouse' && e.target.closest('[data-tip]'); if (!b) return hideTip(); const r = $('img', b).getBoundingClientRect(); showTip(b.dataset.tip, r.left + r.width / 2, r.bottom + 48); });
art.addEventListener('pointerleave', hideTip); art.addEventListener('scroll', hideTip, {passive: true});

let viewCam = null;
const doc = () => V.list[V.i];
function openDoc(id, from) {
  const d = DOCS.find(x => x.id === id); if (!d) return go('artifacts');
  const was = viewer.hidden; V.list = DOCS; V.i = DOCS.indexOf(d); V.mark = -1; V.page = 'info'; hideTip();
  if (was) {
    V.from = from || null; const info = innerWidth > 1100 && (d.marks?.length || d.faces) ? 'info' : '';
    viewer.innerHTML = `<div class="vn"></div><div class="vt"><a class="vb" id="vout" target="_blank" rel="noopener noreferrer" aria-label="Open the original">${ic('out')}</a><button class="vb" data-info aria-label="Information">${ic('info')}</button><button class="vb" data-x aria-label="Close">${ic('x')}</button></div><div id="vp"><div id="vw"></div></div><button class="vb va" id="vprev" aria-label="Previous">${ic('left')}</button><button class="vb va" id="vnext" aria-label="Next">${ic('right')}</button><div id="vc"></div><div id="vz" class="pill zoom"><button data-z="-" aria-label="Zoom out">${ic('minus', 's')}</button><span></span><button data-z="+" aria-label="Zoom in">${ic('plus', 's')}</button></div><div id="vi"></div>`;
    viewer.className = info; viewer.hidden = false;
    viewCam = camera($('#vp'), {min: () => fitDoc().k * .8, max: 9, draw: c => { const w = $('#vw'); w.style.transform = `translate(${c.x}px,${c.y}px) scale(${c.k})`; w.style.setProperty('--k', 1 / c.k); $('#vz span').textContent = Math.round(c.k * 100) + '%'; }});
  }
  drawDoc(was);
}
function fitDoc() {
  const w = $('#vw'), nw = +w.dataset.w || 600, nh = +w.dataset.h || 800, W = innerWidth - (viewer.classList.contains('info') && !small() ? 440 : 0), H = small() && viewer.classList.contains('info') ? innerHeight * .44 - 81 : innerHeight - 198;
  const k = Math.min((W - (small() ? 24 : 150)) / nw, (H - 10) / nh, 2);
  return {k, x: (W - nw * k) / 2, y: (H - nh * k) / 2};
}
function drawDoc(first) {
  const d = doc(), w = $('#vw'), img = new Image();
  img.onload = () => {
    if (doc() !== d) return;
    w.dataset.w = img.naturalWidth; w.dataset.h = img.naturalHeight; w.style.width = img.naturalWidth + 'px'; img.alt = d.t; img.draggable = false;
    w.replaceChildren(img); w.insertAdjacentHTML('beforeend', (d.marks || []).map((m, i) => `<div class="mk" data-i="${i}" style="left:${m.x}%;top:${m.y}%;width:${m.w}%;height:${m.h}%"></div>`).join('') + (d.faces || []).map((f, i) => `<button class="fc${d.named[i + 1] ? ' ok' : ''}" data-f="${i + 1}" style="left:${f[0] + f[2] / 2}%;top:${f[1] + f[3]}%" aria-label="Face ${i + 1}">${i + 1}</button>`).join(''));
    const f = fitDoc(), r = first && V.from?.getBoundingClientRect?.();
    if (r?.width && !reduced) { viewCam.set({k: r.width / img.naturalWidth, x: r.left, y: r.top - 81}); viewCam.fly(f, 260); } else viewCam.set(f);
  };
  img.src = d.img;
  $('.vn').innerHTML = `${String(V.i + 1).padStart(4, '0')}<i>/</i>${String(V.list.length).padStart(4, '0')}`;
  $('#vc').innerHTML = `<h2>${esc(d.t)}</h2><p>${esc([d.k, d.y, d.cred].filter(Boolean).join(' · '))}</p>`;
  const out = $('#vout'); out.hidden = !d.u; if (d.u) out.href = d.u; else out.removeAttribute('href');
  drawPane();
}
function drawPane() {
  const d = doc(), pane = $('#vi');
  $('[data-info]', viewer).classList.toggle('on', viewer.classList.contains('info'));
  if (V.page === 'text') {
    pane.innerHTML = `<button class="t" data-back>${ic('left')}Back to artifact</button><h2>${esc(d.t)}</h2>${d.text ? `<div class="orig">${esc(d.text)}</div>` : ''}${d.en ? `<h3>${d.text ? 'In English' : 'What it says'}</h3><p>${esc(d.en)}</p>` : ''}`;
    pane.scrollTop = 0; return;
  }
  pane.innerHTML = `<div class="k">${esc([d.k, d.y].filter(Boolean).join(' · '))}</div><h2>${esc(d.t)}</h2><p>${esc(d.sum)}</p>${(d.marks || []).map((m, i) => `<button class="t${V.mark === i ? ' on' : ''}" data-m="${i}">${ic('aim')}<span>${esc(m.t)}${m.n ? `<small>${esc(m.n)}</small>` : ''}</span></button>`).join('')}
    ${d.text || d.en ? `<button class="t" data-read>${ic('text')}Read the text</button>` : ''}${d.who?.length ? `<h3>People</h3>${d.who.map(id => personRow(id)).join('')}` : ''}<h3>Source</h3>${(d.src || []).filter(s => S.has(s)).map(s => `<p>${esc(S.get(s).n)}${cite([s])}</p>`).join('')}${d.cred ? `<p>${esc(d.cred)}</p>` : ''}${d.u ? `<a href="${esc(d.u)}" target="_blank" rel="noopener noreferrer">Open the original ↗</a>` : ''}<h3>${d.faces ? 'Who is who?' : 'Comments'}</h3>${d.faces ? `<p>Click a number on the photo, then type the name. ${d.faces.length - Object.keys(d.named).length} of ${d.faces.length} still need one.</p>` : ''}<div id="acm"></div>`;
  mountComments($('#acm'), 'a.' + d.id, d.faces ? {f: d.faces, named: d.named} : null);
}
function markTo(i) {
  V.mark = V.mark === i ? -1 : i; $$('.mk', viewer).forEach((m, j) => m.classList.toggle('on', j === V.mark));
  $$('[data-m]', viewer).forEach((m, j) => m.classList.toggle('on', j === V.mark));
  if (V.mark < 0) return viewCam.fly(fitDoc());
  const m = doc().marks[i], w = $('#vw'), nw = +w.dataset.w, nh = +w.dataset.h, f = $('#vp'), W = f.clientWidth, H = f.clientHeight;
  const bw = nw * m.w / 100, bh = nh * m.h / 100, k = Math.min((W - 130) / bw, (H - 90) / bh, 3.200);
  viewCam.fly({k, x: W / 2 - (nw * m.x / 100 + bw / 2) * k, y: H / 2 - (nh * m.y / 100 + bh / 2) * k}, 380);
}
const step = n => { V.i = (V.i + n + V.list.length) % V.list.length; V.mark = -1; V.page = 'info'; history.replaceState(null, '', '#a=' + doc().id); drawDoc(false); };
function closeDoc() { if (viewer.hidden) return; viewer.hidden = true; viewer.innerHTML = ''; }
viewer.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if ('x' in b.dataset) go(V.back || document.body.dataset.view);
  if ('info' in b.dataset) { viewer.classList.toggle('info'); drawPane(); viewCam.fly(fitDoc(), 380); }
  if (b.id === 'vprev') step(-1); if (b.id === 'vnext') step(1);
  if (b.dataset.z) viewCam.zoom(b.dataset.z === '+' ? 1.500 : 1 / 1.500);
  if (b.dataset.m) markTo(+b.dataset.m);
  if (b.dataset.f) { if (!viewer.classList.contains('info') || V.page !== 'info') { V.page = 'info'; viewer.classList.add('info'); drawPane(); viewCam.fly(fitDoc(), 380); } $$('.fc', viewer).forEach(x => x.classList.toggle('on', x === b)); const f = $('#acm form'); f.face.value = b.dataset.f; f.elements.name.focus({preventScroll: true}); f.scrollIntoView({block: 'nearest'}); }
  if ('read' in b.dataset) { V.page = 'text'; drawPane(); } if ('back' in b.dataset) { V.page = 'info'; drawPane(); }
});
