// The map: drawn on a canvas from Natural Earth outlines, with grouped markers on top.
const WORLD = 100000, placesView = $('#places'), canvas = $('#map'), pins = $('#pins');
const ERAS = {all: ['All years', -1e4, 1e4], a: ['Before 1900', -1e4, 1899], b: ['1900 to 1949', 1900, 1949], c: ['1950 to 1979', 1950, 1979], d: ['1980 to today', 1980, 1e4]};
const M = {era: 'all', sel: null, paths: null, fitted: false};
const mx = lon => (lon + 180) / 360 * WORLD, my = lat => (Math.PI - Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))) / (2 * Math.PI) * WORLD;
const country = p => p.reg.split(', ').at(-1);
const eventsAt = n => D.events.filter(e => e.pl === n);
const POINTS = D.places.map(p => ({...p, wx: mx(p.lon), wy: my(p.lat), count: new Set([...(p.who || []), ...eventsAt(p.n).flatMap(e => e.who)]).size}));
const visible = () => { const [, a, b] = ERAS[M.era]; return POINTS.filter(p => p.y0 <= b && p.y1 >= a); };
function decode(text, close) {
  const path = new Path2D();
  for (const row of text.split('|')) {
    const n = row.split(' ').map(Number); let x = n[0], y = n[1]; path.moveTo(x, y);
    for (let i = 2; i < n.length; i += 2) { x += n[i]; y += n[i + 1]; path.lineTo(x, y); }
    if (close) path.closePath();
  }
  return path;
}
function loadMap() {
  if (M.paths) return;
  M.paths = {}; const s = document.createElement('script'); s.src = 'map.js';
  s.onload = () => { const d = window.MAPDATA; M.paths = {land: decode(d.land, true), lakes: decode(d.lakes, true), borders: decode(d.borders), states: decode(d.states), rivers: decode(d.rivers)}; mapCam.set({}); };
  s.onerror = () => { $('#credit').textContent = 'The map outlines did not load. The places still work.'; };
  document.head.append(s);
}
function drawMap(c) {
  const w = placesView.clientWidth, h = placesView.clientHeight, dpr = Math.min(2, devicePixelRatio || 1); if (!w) return;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  const g = canvas.getContext('2d'), p = M.paths || {}; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height);
  if (p.land) for (let o = Math.floor(-c.x / c.k / WORLD); o <= Math.floor((w - c.x) / c.k / WORLD); o++) {
    g.setTransform(c.k * dpr, 0, 0, c.k * dpr, (c.x + o * WORLD * c.k) * dpr, c.y * dpr);
    const line = (path, color, px) => { g.strokeStyle = color; g.lineWidth = px / c.k; g.stroke(path); };
    g.fillStyle = '#faf9f6'; g.fill(p.land, 'evenodd'); line(p.land, '#c6d0d3', .8);
    if (c.k > .012) { line(p.rivers, '#d3e0e5', 1); line(p.states, '#e8e6e0', .8); }
    g.fillStyle = '#dde6ea'; g.fill(p.lakes, 'evenodd'); line(p.borders, '#d6d3ca', 1);
  }
  drawPins(c); const z = $('#ctl .zoom span'); if (z && document.body.dataset.view === 'places') z.textContent = Math.round(c.k * WORLD / Math.max(w, 700) * 100) + '%';
}
function groupName(list) {
  const lands = [...new Set(list.map(country))], whole = lands.length === 1 && visible().filter(p => country(p) === lands[0]).length === list.length;
  return whole ? lands[0] : `${list[0].n} and ${list.length - 1} more`;
}
function drawPins(c) {
  const groups = [], near = small() ? 34 : 42;
  for (const p of [...visible()].sort((a, b) => b.count - a.count)) {
    const x = c.x + p.wx * c.k, y = c.y + p.wy * c.k, g = groups.find(q => Math.hypot(q.x - x, q.y - y) < near);
    if (g) g.list.push(p); else groups.push({x, y, list: [p]});
  }
  const taken = [];
  pins.innerHTML = groups.map(g => {
    const one = g.list.length === 1, label = one ? g.list[0].n : groupName(g.list);
    const n = one ? g.list[0].count : new Set(g.list.flatMap(p => [...(p.who || []), ...eventsAt(p.n).flatMap(e => e.who)])).size;
    const ox = Math.round(g.x);
    const half = label.length * 3.300 + 4, box = [g.x - half, g.x + half, g.y + 14], clash = taken.some(t => box[0] < t[1] && box[1] > t[0] && Math.abs(box[2] - t[2]) < 17); if (!clash) taken.push(box);
    return `<button class="pin${n < 2 ? ' one' : ''}${g.list.some(p => p.n === M.sel) ? ' sel' : ''}" data-l="${esc(g.list.map(p => p.n).join('|'))}" style="left:${ox}px;top:${Math.round(g.y)}px" aria-label="${esc(label)}, ${plural(n, 'person', 'people')}">${n < 2 ? '' : n}${clash ? '' : `<span>${esc(label)}</span>`}</button>`;
  }).join('');
}
const mapCam = camera(placesView, {min: () => placesView.clientWidth / WORLD * .75, max: .45, draw: drawMap});
function fitPlaces(list = visible(), ms = 460) {
  if (!list.length) return mapCam.set({k: placesView.clientWidth / WORLD, x: 0, y: placesView.clientHeight / 2 - my(25) * placesView.clientWidth / WORLD});
  const w = innerWidth - drawerSpace(), h = innerHeight, xs = list.map(p => p.wx), ys = list.map(p => p.wy), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const k = Math.min((w - (small() ? 90 : 260)) / Math.max(x1 - x0, 1), (h - 330) / Math.max(y1 - y0, 1), .11);
  mapCam.fly({k, x: w / 2 - (x0 + x1) / 2 * k, y: h / 2 - (y0 + y1) / 2 * k}, ms);
}
function placeSel(n) { if (M.sel === n) return; M.sel = n; if (document.body.dataset.view === 'places') mapCam.set({}); }
function placePeople(p, q = '') {
  const ev = eventsAt(p.n), ids = [...new Set([...(p.who || []), ...ev.flatMap(e => e.who)])], t = q.toLowerCase();
  const rows = ids.map(id => ({id, ev: ev.filter(e => e.who.includes(id))})).filter(r => !t || (P.get(r.id).n + r.ev.map(e => e.h + e.y).join(' ')).toLowerCase().includes(t));
  return rows.map(r => `<div class="pe">${personRow(r.id, relation(P.get(r.id)))}${r.ev.map(e => `<div class="li">${esc(e.h)}<small>${esc(e.y)}</small></div>`).join('')}</div>`).join('') || '<p class="hint">No match.</p>';
}
function openPlace(n) {
  const p = POINTS.find(q => q.n === n); if (!p) return go('places');
  if (document.body.dataset.view !== 'places') setView('places');
  sheet = {kind: 'l', id: n}; const docs = p.docs.map(id => A.get(id));
  openSheet(`<div class="mini"><b>${esc(n)}</b></div><div class="dtop"><button class="rb" data-close aria-label="Close">${ic('x')}</button></div><div id="dscroll"><div class="who" style="padding-bottom:6px"><div><h2>${esc(n)}</h2><p>${esc(p.reg)}<br>${p.y0 === -9999 ? (p.y1 === 9999 ? '' : `Until ${p.y1} · `) : p.y0 === p.y1 ? p.y0 + ' · ' : `${p.y0} to ${p.y1 === 9999 ? 'today' : p.y1} · `}${plural(p.count, 'person', 'people')} · ${plural(eventsAt(n).length, 'event')}</p></div></div><div class="prose"><p>${esc(p.t)}${cite(p.src)}</p></div>${strip(docs, 'Images')}<div class="dh"><h3>People and events</h3></div><label class="fil">${ic('search')}<input id="pf" placeholder="Filter" aria-label="Filter people and events"></label><div id="pl">${placePeople(p)}</div></div>`, n);
  $('#pf').oninput = e => { $('#pl').innerHTML = placePeople(p, e.target.value); };
  M.sel = n; const k = clamp(mapCam.k, .035, .12), w = innerWidth - drawerSpace();
  mapCam.fly({k, x: w / 2 - p.wx * k, y: innerHeight * (small() ? .2 : .5) - p.wy * k}, 420);
}
pins.addEventListener('click', e => {
  const b = e.target.closest('[data-l]'); if (!b) return; e.stopPropagation();
  const names = b.dataset.l.split('|'), list = POINTS.filter(p => names.includes(p.n));
  if (list.length === 1) return go('l=' + encodeURIComponent(names[0]));
  fitPlaces(list);
});
placesView.addEventListener('click', () => { if (sheet) go('places'); });
