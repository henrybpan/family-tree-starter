// The full biography: a long article with contents, a fact box, pictures and numbered references.
const reader = $('#reader');
const artWords = a => [...a.lead, ...(a.sec || []).flatMap(s => s.p)].reduce((n, x) => n + (x.t || x.q || '').split(/\s+/).filter(Boolean).length, 0);
function openReader(id) {
  const p = P.get(id), a = p?.art; if (!a) return go('p=' + id);
  const refs = [], used = new Set([id]);
  const mark = src => (src || []).filter(s => S.has(s)).map(s => { if (!refs.includes(s)) refs.push(s); return `<sup><button data-cite="${s}" aria-label="Source: ${esc(S.get(s).n)}">${refs.indexOf(s) + 1}</button></sup>`; }).join('');
  const block = x => x.doc ? (A.has(x.doc) ? `<figure><button data-a="${x.doc}" aria-label="${esc(A.get(x.doc).t)}"><img src="${A.get(x.doc).img}" alt="${esc(A.get(x.doc).t)}" loading="lazy"></button><figcaption>${esc(x.c || A.get(x.doc).t)}</figcaption></figure>` : '')
    : x.q ? `<blockquote>“${esc(x.q)}”<footer>${esc(x.by || '')}${mark(x.src)}</footer></blockquote>` : `<p>${linkNames(x.t, used)}${mark(x.src)}</p>`;
  const sec = a.sec || [], lead = a.lead.map(block).join(''), body = sec.map((s, i) => `<h2 id="rs${i}">${esc(s.h)}</h2>${s.p.map(block).join('')}`).join('');
  const box = `<aside class="fb">${p.face ? `<img src="${p.face}" alt="${esc(p.n)}">` : ''}<b>${esc(p.n)}</b>${p.zh ? `<span>${esc(p.zh)}</span>` : ''}<dl>${(a.box || []).map(([k, v, s]) => `<dt>${esc(k)}</dt><dd>${esc(v)}${mark(s)}</dd>`).join('')}</dl></aside>`;
  reader.innerHTML = `<div class="rtop"><button class="pill" data-p="${id}">${ic('left')}Back to the tree</button><button class="pill round" data-rx aria-label="Close">${ic('x')}</button></div>
    <article><header><h1>${esc(p.n)}</h1><p>${esc([p.r, p.d].filter(Boolean).join(' · '))}</p></header>${box}<div class="lead">${lead}</div>
    ${sec.length > 2 ? `<nav class="toc" aria-label="Contents"><b>Contents</b>${sec.map((s, i) => `<button data-sec="${i}">${esc(s.h)}</button>`).join('')}</nav>` : ''}${body}
    ${a.open?.length ? `<h2>Still unknown</h2><ul>${a.open.map(o => `<li>${esc(o)}</li>`).join('')}</ul>` : ''}
    <h2>References</h2><ol class="refs">${refs.map(s => `<li><button data-cite="${s}">${esc(S.get(s).n)}</button><small>${esc(S.get(s).k)}</small></li>`).join('')}</ol>
    <h2>Family comments</h2><div id="rcm"></div></article>`;
  reader.dataset.id = id; reader.hidden = false; reader.scrollTop = 0; document.body.classList.add('reading');
  mountComments($('#rcm'), 'p.' + id); $('.rtop button').focus({preventScroll: true});
}
function closeReader() { if (reader.hidden) return; reader.hidden = true; reader.innerHTML = ''; delete reader.dataset.id; document.body.classList.remove('reading'); }
reader.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if ('rx' in b.dataset) go('p=' + reader.dataset.id);
  if (b.dataset.sec) $('#rs' + b.dataset.sec).scrollIntoView({behavior: reduced ? 'auto' : 'smooth'});
});
