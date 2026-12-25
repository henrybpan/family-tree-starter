// Illustrated stories, or every event grouped by year.
const tl = $('#timeline');
let tlMode = 'stories';
const peopleLine = who => { const ids = who.filter(id => P.has(id)); return ids.length ? `<div class="pp"><span class="avs">${ids.slice(0, 4).map(id => av(P.get(id))).join('')}</span><span>${ids.slice(0, 3).map(id => `<button data-p="${id}">${esc(P.get(id).n)}</button>`).join(', ')}${ids.length > 3 ? ` and ${ids.length - 3} more` : ''}</span></div>` : ''; };
const yearHead = y => `<time${String(y).length > 5 ? ' class="long"' : ''}>${esc(y)}</time>`;
function drawTimeline() {
  const seen = new Set(), stories = D.events.filter(e => e.doc && !seen.has(e.doc) && seen.add(e.doc));
  if (!D.events.length) { tl.innerHTML = nothing('No events yet', 'Add births, weddings, moves and stories in data/events.json.'); return; }
  if (tlMode === 'stories' && !stories.length) { tl.innerHTML = nothing('No illustrated events yet', 'Give an event a “document” and it appears here. All events shows the rest.'); return; }
  if (tlMode === 'stories') {
    tl.innerHTML = `<div id="tl">${stories.map(e => { const d = A.get(e.doc); return `<article class="te">${yearHead(e.y)}<div class="st"><button class="tp" data-a="${d.id}" aria-label="${esc(d.t)}"><img src="${d.img}" alt="${esc(d.t)}" loading="lazy" style="transform:rotate(${(tilt(e.h) * .85).toFixed(2)}deg)"></button><div><h2>${esc(e.h)}</h2><p>${esc(e.t)}${cite(e.src)}</p>${peopleLine(e.who)}</div></div></article>`; }).join('')}</div>`;
    return;
  }
  const groups = D.events.reduce((m, e) => m.set(e.y, [...(m.get(e.y) || []), e]), new Map());
  tl.innerHTML = `<div id="tl">${[...groups].map(([y, es]) => `<article class="te all">${yearHead(y)}<div>${es.map(e => { const d = A.get(e.doc); return `<div class="ae">${d ? `<button data-a="${d.id}" aria-label="${esc(d.t)}"><img class="tile" src="${d.img}" alt="" loading="lazy"></button>` : `<span class="tile">${ic(e.ic)}</span>`}<div><h2>${esc(e.h)}</h2><p>${esc(e.t)}${cite(e.src)}</p><small>${esc([e.y, e.pl].filter(Boolean).join(' · '))}</small>${e.who.length ? `<div style="margin-top:10px">${peopleLine(e.who)}</div>` : ''}</div></div>`; }).join('')}</div></article>`).join('')}</div>`;
}
