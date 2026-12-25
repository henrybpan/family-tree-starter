// The fan chart (direct ancestors) and the tree (everyone).
const tree = $('#tree'), fan = $('#fan'), stage = $('#stage');
const FAN = {sweep: 208, hole: 92, wide: 196, ring: 150, far: 118};
const HOME = D.site.home;
const T = {mode: 'tree', root: me || HOME, gens: small() ? 4 : 6, label: 'r', branch: 'all', sel: null};
const TINT = Object.fromEntries(D.site.branches.map(b => [b.c, b.hsl]));
const dimmed = p => T.branch !== 'all' && p.c !== T.branch;
const ALLGEN = 99;
const depth = id => Math.max(0, ...rel.get(id).parents.map(p => 1 + depth(p)));

/* fan layout: father on the left, mother on the right; a lone known parent keeps the whole slot */
const inner = g => g <= 1 ? FAN.hole : g <= 3 ? FAN.hole + FAN.wide * (g - 1) : g <= 8 ? FAN.hole + FAN.wide * 2 + FAN.ring * (g - 3) : FAN.hole + FAN.wide * 2 + FAN.ring * 5 + FAN.far * (g - 8);
function fanCells(max) {
  const out = [], walk = (id, g, a, b, q) => {
    if (g) out.push({id, g, a, b, q});
    if (g >= max) return;
    const ps = id ? rel.get(id).parents : [], m = (a + b) / 2;
    if (id && !ps.length && g <= 1) { walk(null, g + 1, a, m); walk(null, g + 1, m, b); return; }
    if (!g && ps.length === 1) { const man = P.get(ps[0]).sex !== 'f'; walk(ps[0], 1, man ? a : m, man ? m : b, rel.get(id).q.has(ps[0])); walk(null, 1, man ? m : a, man ? b : m); return; }
    if (ps.length === 1) return walk(ps[0], g + 1, a, b, rel.get(id).q.has(ps[0]));
    for (const p of ps) { const left = P.get(p).sex === 'm' || ps.some(x => P.get(x).sex === 'f' && x !== p); walk(p, g + 1, left ? a : m, left ? m : b, rel.get(id).q.has(p)); }
  };
  walk(T.root, 0, -FAN.sweep / 2, FAN.sweep / 2);
  return out;
}
const at = (r, deg) => { const t = (deg - 90) * Math.PI / 180; return [r * Math.cos(t), r * Math.sin(t)]; };
function sector(r0, r1, a, b) {
  const f = n => n.toFixed(1), big = b - a > 180 ? 1 : 0, p = [at(r0, a), at(r1, a), at(r1, b), at(r0, b)].map(q => q.map(f).join(' '));
  return `M${p[0]}L${p[1]}A${r1} ${r1} 0 ${big} 1 ${p[2]}L${p[3]}A${r0} ${r0} 0 ${big} 0 ${p[0]}Z`;
}
const ruler = document.createElement('canvas').getContext('2d');
const widthOf = (text, size) => { ruler.font = `${size}px Newsreader, Georgia, serif`; return ruler.measureText(text).width; };
const shorter = p => { const n = p.n.replace(/^Dr\. /, '').replace(/\s*\(.*?\)/, ''), w = n.split(' '); return [p.n, n, w.length > 2 ? w[0] + ' ' + w.at(-1) : n]; };
function fanLabel(c, p) {
  const r0 = inner(c.g), r1 = inner(c.g + 1), room = r1 - r0 - 26, mid = (c.a + c.b) / 2, arc = (c.b - c.a) * Math.PI / 180 * (r0 + r1) / 2;
  let size = clamp(arc * .5, 7, c.g <= 2 ? 24 : 18.500), text = shorter(p).find(t => widthOf(t, size * .84) <= room) || shorter(p).at(-1);
  if (widthOf(text, size) > room) { size = Math.max(7, size * room / widthOf(text, size)); }
  const date = p.d && arc > size * 2.300 ? p.d.replace(/^née.*?· /, '') : '', small = Math.min(size * .66, room / Math.max(1, date.length) * 1.900);
  const [x, y] = at((r0 + r1) / 2, mid), turn = mid < 0 ? mid + 90 : mid - 90;
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(2)})"><text class="nm" font-size="${size.toFixed(1)}" y="${date ? 0 : (size * .32).toFixed(1)}">${esc(text)}</text>${date ? `<text class="dt" font-size="${small.toFixed(1)}" y="${(small * 1.500).toFixed(1)}">${esc(date)}</text>` : ''}</g>`;
}
function drawFan() {
  const cells = fanCells(T.gens).map(c => {
    const p = P.get(c.id), d = sector(inner(c.g), inner(c.g + 1), c.a, c.b);
    if (!p) return `<path class="c no" d="${d}" data-gap tabindex="0" role="button" aria-label="A parent whose name is not known"/>`;
    const [h, s, l] = TINT[p.c], fill = `hsl(${h} ${Math.max(9, s - c.g * 1.100)}% ${Math.min(94, l + (c.g - 1) * .85)}%)`;
    return `<g class="${dimmed(p) ? 'dim' : ''}"><path class="c${T.sel === p.id ? ' sel' : ''}" style="fill:${fill}" d="${d}" data-p="${p.id}" data-tip="${esc(p.n)}${c.q ? ' (link not proven)' : ''}" tabindex="0" role="button" aria-label="${esc(p.n)}, ${esc(relation(p))}"/>${fanLabel(c, p)}</g>`;
  }).join('');
  const root = P.get(T.root);
  const pic = root.face ? `<image href="${root.face}" x="-35" y="-40" width="70" height="80" preserveAspectRatio="xMidYMid slice"/>` : `<text class="nm" y="10" font-size="28">${initials(root.n)}</text>`, name = plain(root.n);
  fan.innerHTML = `<g id="fg">${cells}<g data-p="${root.id}" data-tip="${esc(root.n)}" style="cursor:pointer" tabindex="0" role="button" aria-label="${esc(root.n)}"><g transform="translate(0 -14) rotate(-1.500)"><rect x="-38" y="-43" width="76" height="86" rx="4" fill="#fff" style="filter:drop-shadow(0 2px 6px #0003)"/>${pic}</g><text class="nm" y="48" font-size="${Math.min(15, 15 * 150 / widthOf(name, 15)).toFixed(1)}">${esc(name)}</text></g></g>`;
}

/* tree layout */
const COL = 158, ROW = 226, MIDY = 43;
const px = p => p.x * COL, py = p => p.g * ROW;
const under = p => T.label === 'd' ? p.d : T.label === 'zh' ? p.zh : relation(p) || p.d;
function elbow(x0, y0, bus, x1, y1) {
  if (Math.abs(x0 - x1) < 2) return `M${x0} ${y0}V${y1}`;
  const s = Math.sign(x1 - x0), r = Math.min(13, Math.abs(x1 - x0) / 2);
  return `M${x0} ${y0}V${bus - r}Q${x0} ${bus} ${x0 + s * r} ${bus}H${x1 - s * r}Q${x1} ${bus} ${x1} ${bus + r}V${y1}`;
}
function drawTree() {
  const people = D.people, here = new Set(people.map(p => p.id)), lines = [], rings = [];
  const line = (d, q, dim) => lines.push(`<path d="${d}"${q ? ' stroke-dasharray="4 5"' : ''}${dim ? ' opacity=".25"' : ''}/>`);
  for (const u of D.unions) {
    if (!here.has(u.a)) continue;
    const a = P.get(u.a), b = P.get(u.b), dim = dimmed(a) && (!b || dimmed(b));
    const [l, r] = b && px(b) < px(a) ? [b, a] : [a, b], x = b ? (px(l) + px(r)) / 2 : px(a), y = py(a) + MIDY;
    if (b) { line(`M${px(l) + 46} ${y}H${px(r) - 46}`, u.q, dim); rings.push(`<div class="ring${dim ? ' dim' : ''}" style="left:${x}px;top:${y}px" title="${esc(u.w || 'Married')}">${ic('rings')}</div>`); }
    const top = b ? y + 12 : py(a) + 158;
    for (const k of (u.kids || []).map(kid)) { const c = P.get(k.id); if (here.has(k.id)) line(elbow(x, top, py(c) - 24 - (u.lane || 0) * 13, px(c), py(c) - 5), k.q || u.q, dim); }
  }
  const xs = people.map(px), ys = people.map(py), box = {x: Math.min(...xs) - 90, y: -60, w: Math.max(...xs) - Math.min(...xs) + 180, h: Math.max(...ys) + 240};
  const cards = people.map(p => `<div class="card ${p.c}${p.q ? ' q' : ''}${dimmed(p) ? ' dim' : ''}${T.sel === p.id ? ' sel' : ''}" data-p="${p.id}" tabindex="0" role="button" aria-label="${esc(p.n)}, ${esc(relation(p))}" style="left:${px(p)}px;top:${py(p)}px"><span class="pol" style="transform:rotate(${tilt(p.id).toFixed(2)}deg)">${face(p)}</span><b>${esc(p.n)}</b><small>${esc(under(p) || '')}</small></div>`).join('');
  stage.innerHTML = `<svg style="position:absolute;left:${box.x}px;top:${box.y}px;overflow:visible" width="${box.w}" height="${box.h}" viewBox="${box.x} ${box.y} ${box.w} ${box.h}" fill="none" stroke="#c9c5b9" stroke-width="1.500">${lines.join('')}</svg>${rings.join('')}${cards}`;
  stage.dataset.box = JSON.stringify(box);
}

const treeCam = camera(tree, {min: .06, max: 3.500, draw: c => {
  $('#fg')?.setAttribute('transform', `translate(${c.x.toFixed(1)} ${c.y.toFixed(1)}) scale(${c.k.toFixed(4)})`);
  stage.style.transform = `translate(${c.x}px,${c.y}px) scale(${c.k})`;
  const z = $('#ctl .zoom span'); if (z && document.body.dataset.view === 'tree') z.textContent = Math.round(c.k * 100) + '%';
}});
const drawerSpace = () => document.body.classList.contains('open') && !small() ? 540 : 0;
function fitTree(ms = 420) {
  const w = innerWidth - drawerSpace(), h = innerHeight, side = small() ? 12 : 54, top = small() ? 76 : 64, bot = small() ? 150 : 74;
  if (T.mode === 'fan') {
    const pts = fanCells(T.gens).flatMap(c => [c.a, (c.a + c.b) / 2, c.b].map(a => at(inner(c.g + 1), a))).concat([[0, 60], [0, 0]]);
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const k = Math.min((w - side * 2) / (x1 - x0), (h - top - bot) / (y1 - y0));
    return treeCam.fly({k, x: w / 2 - (x0 + x1) / 2 * k, y: (top + h - bot) / 2 - (y0 + y1) / 2 * k}, ms);
  }
  const b = JSON.parse(stage.dataset.box), k = Math.min((w - side * 2) / b.w, (h - top - bot - 40) / b.h, 1.150);
  treeCam.fly({k, x: w / 2 - (b.x + b.w / 2) * k, y: (top + 20 + h - bot) / 2 - (b.y + b.h / 2) * k}, ms);
}
// A phone is too narrow to read the whole fan, so it starts closer in.
// A tree too wide to read at once opens on the starting person.
const firstLook = () => {
  if (T.mode === 'fan') return small() ? treeCam.set({k: .54, x: innerWidth * .6, y: innerHeight * .62}) : fitTree(0);
  if (me) { treeCam.set({k: small() ? .62 : .86}); return lookAt(me, 0); }
  fitTree(0);
  if (treeCam.k < (small() ? .4 : .5)) { treeCam.set({k: small() ? .5 : .7}); lookAt(HOME, 0); }
};
function lookAt(id, ms = 420) {
  const p = P.get(id), w = innerWidth - drawerSpace();
  if (T.mode === 'fan') {
    const c = fanCells(T.gens).find(q => q.id === id); if (!c) return;
    const [x, y] = at((inner(c.g) + inner(c.g + 1)) / 2, (c.a + c.b) / 2), k = Math.max(treeCam.k, .72);
    return treeCam.fly({k, x: w / 2 - x * k, y: innerHeight * .46 - y * k}, ms);
  }
  const k = clamp(treeCam.k, small() ? .62 : .8, 1.400);
  treeCam.fly({k, x: w / 2 - px(p) * k, y: innerHeight * .44 - (py(p) + 70) * k}, ms);
}
function drawBoth() { tree.dataset.mode = T.mode; drawFan(); drawTree(); treeCam.set({}); }
function setMode(m, focus) {
  T.mode = m; drawBoth(); drawControls();
  if (m === 'fan' || !focus) firstLook(); else { treeCam.set({k: small() ? .62 : .86}); lookAt(focus, 0); }
}
function showInTree(id) {
  const p = P.get(id), inFan = fanCells(T.gens).some(c => c.id === id) || id === T.root;
  T.sel = id;
  if (T.mode === 'fan' && !inFan) setMode('tree', id); else { drawBoth(); lookAt(id); }
}
tree.addEventListener('click', e => {
  if (e.target.closest('[data-gap]')) return openGaps();
  if (!e.target.closest('[data-p]')) go(document.body.dataset.view);
});
tree.addEventListener('pointermove', e => { const c = e.pointerType === 'mouse' && !e.buttons && e.target.closest('[data-tip],[data-gap]'); c ? showTip(c.dataset.tip || 'Name not known yet', e.clientX, e.clientY) : hideTip(); });
tree.addEventListener('pointerleave', hideTip);
