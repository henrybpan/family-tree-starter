// The family story as a long read, with a printable version.
const sum = $('#summary');
// Full names become links. So does a first name, when only one person has it.
const firstOf = p => plain(p.n).split(' ')[0];
const ALIASES = [...D.people.map(p => [plain(p.n), p.id]), ...D.people.filter(p => firstOf(p).length > 2 && D.people.filter(q => firstOf(q) === firstOf(p)).length === 1).map(p => [firstOf(p), p.id])];
function linkNames(text, used, names = ALIASES) {
  let rest = text, out = '';
  while (rest) {
    const hits = names.filter(([, id]) => !used.has(id)).map(([n, id]) => ({n, id, at: rest.search(new RegExp(`(^|[^\\p{L}])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}-])`, 'u'))})).filter(h => h.at >= 0).map(h => ({...h, at: rest.indexOf(h.n, h.at)})).sort((a, b) => a.at - b.at || b.n.length - a.n.length);
    if (!hits.length) break;
    const h = hits[0]; used.add(h.id); out += esc(rest.slice(0, h.at)) + `<button class="pn" data-p="${h.id}">${esc(h.n)}</button>`; rest = rest.slice(h.at + h.n.length);
  }
  return out + esc(rest);
}
function drawSummary() {
  const parts = D.story.parts;
  if (!parts.length) { sum.innerHTML = nothing('No story yet', 'Write the first chapter in data/story.json.'); return; }
  sum.innerHTML = `<div id="sm"><h1>${esc(D.story.title || D.site.title)}</h1><hr class="rule">${parts.map((c, i) => {
    const used = new Set();
    return `${i ? '<hr class="rule">' : ''}<div class="ch" id="ch${i}">${esc(c.y || 'Chapter ' + (i + 1))}</div><h2>${esc(c.h)}</h2>${c.p.map(b => b.doc ? `<figure><button data-a="${b.doc}" aria-label="${esc(A.get(b.doc).t)}"><img src="${A.get(b.doc).img}" alt="${esc(A.get(b.doc).t)}" loading="lazy"></button><figcaption>${esc(b.c)}${b.n ? `<br>${esc(b.n)}` : ''}</figcaption></figure>` : b.q ? `<blockquote>“${esc(b.q)}”<footer>${esc(b.by || '')}${cite(b.src)}</footer></blockquote>` : `<p>${linkNames(b.t, used)}${cite(b.src)}</p>`).join('')}`;
  }).join('')}</div>`;
  const ticks = document.createElement('div'); ticks.id = 'ticks';
  ticks.innerHTML = parts.map((c, i) => `<button data-ch="${i}" data-tip="${esc(c.h)}" aria-label="${esc(c.h)}"></button>`).join(''); document.body.append(ticks);
  ticks.onclick = e => { const b = e.target.closest('[data-ch]'); if (b) $('#ch' + b.dataset.ch).scrollIntoView({behavior: reduced ? 'auto' : 'smooth'}); };
  ticks.onpointerover = e => { const b = e.target.closest('[data-ch]'); if (b) { const r = b.getBoundingClientRect(); showTip(b.dataset.tip, r.left + 110, r.top + 34); } }; ticks.onpointerleave = hideTip;
  const heads = $$('.ch', sum), mark = () => { const n = heads.filter(h => h.getBoundingClientRect().top < innerHeight * .4).length - 1; $$('button', ticks).forEach((b, i) => b.classList.toggle('on', i === Math.max(0, n))); };
  sum.addEventListener('scroll', mark, {passive: true}); mark();
}
