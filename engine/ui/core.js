// Shared data, small helpers, menus, popovers and the pan/zoom camera.
const D = JSON.parse(document.getElementById('data').textContent);
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const ic = (n, s = '') => `<svg class="ic ${s}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const index = rows => new Map(rows.map(r => [r.id, r]));
const P = index(D.people), S = index(D.sources), A = index(D.docs), L = new Map(D.places.map(p => [p.n, p]));
const kid = k => typeof k === 'string' ? {id: k} : k;
const yearOf = s => { const m = String(s ?? '').match(/\b(1[0-9]{3}|20[0-9]{2})\b/); return m ? +m[1] : null; };
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = () => innerWidth <= 700;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const nothing = (title, text) => `<div class="none"><h1>${title}</h1><p>${text}</p></div>`;
const plural = (n, w, many = w + 's') => `${n} ${n === 1 ? w : many}`;
const store = {
  get(k) { try { return localStorage.getItem(k) || ''; } catch { return ''; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
};

/* family links */
const rel = new Map(D.people.map(p => [p.id, {parents: [], partners: [], kids: [], q: new Set()}]));
for (const u of D.unions) {
  if (u.b) { rel.get(u.a).partners.push({id: u.b, w: u.w}); rel.get(u.b).partners.push({id: u.a, w: u.w}); }
  for (const k of (u.kids || []).map(kid)) for (const x of [u.a, u.b].filter(Boolean)) {
    rel.get(x).kids.push(k.id); rel.get(k.id).parents.push(x);
    if (k.q || u.q) { rel.get(k.id).q.add(x); rel.get(x).q.add(k.id); }
  }
}
const siblings = id => {
  const all = rel.get(id).parents.flatMap(p => rel.get(p).kids).filter(x => x !== id);
  const said = [P.get(id).sibs || []].flat().filter(x => P.has(x));
  return [...new Set([...all, ...said, ...D.people.filter(p => [p.sibs || []].flat().includes(id)).map(p => p.id)])];
};

/* names and pictures */
const initials = n => { const w = n.replace(/\(.*?\)|Dr\.\s/g, '').trim().split(/\s+/); return (w[0][0] + (w.length > 1 ? w.at(-1)[0] : '')).toUpperCase(); };
const face = p => p.face ? `<img src="${p.face}" alt="" draggable="false">` : `<i>${initials(p.n)}</i>`;
const av = p => `<span class="av ${p.c}">${p.face ? face(p) : initials(p.n)}</span>`;
const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ’'-]/g, '').toLowerCase();
const tilt = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 997; return ((h % 40) - 20) / 11; };
const cite = src => (src || []).filter(s => S.has(s)).map(s => `<sup><button data-cite="${s}" aria-label="Source: ${esc(S.get(s).n)}">${D.sources.indexOf(S.get(s)) + 1}</button></sup>`).join('');
const personRow = (id, note) => { const p = P.get(id); return `<button class="row" data-p="${id}">${av(p)}<span><b>${esc(p.n)}</b><small>${esc(note ?? [relation(p), p.d].filter(Boolean).join(' · '))}</small></span>${ic('right')}</button>`; };
const docRow = d => `<button class="row" data-a="${d.id}"><img class="th" src="${d.img}" alt="" loading="lazy"><span><b>${esc(d.t)}</b><small>${esc(d.k)} · ${esc(d.y)}</small></span>${ic('right')}</button>`;
const srcRow = s => `<button class="row" data-cite="${s.id}"><span class="th f">${ic('file')}</span><span><b>${esc(s.n)}</b><small>${esc(s.k)}</small></span>${ic('right')}</button>`;
const eventsOf = id => D.events.filter(e => e.who.includes(id));
const docsOf = id => D.docs.filter(d => (d.who || []).includes(id));

/* floating menu */
const menu = $('#menu');
let menuFor = null;
function closeMenu() { if (menu.hidden) return; menu.hidden = true; menuFor?.setAttribute('aria-expanded', 'false'); menuFor = null; }
function openMenu(btn, html, pick) {
  if (menuFor === btn) return closeMenu();
  closeMenu(); menuFor = btn; btn.setAttribute('aria-expanded', 'true');
  menu.innerHTML = html; menu.hidden = false;
  const b = btn.getBoundingClientRect(), w = menu.offsetWidth, h = menu.offsetHeight;
  menu.style.left = clamp(b.left + w > innerWidth - 12 ? b.right - w : b.left, 12, innerWidth - w - 12) + 'px';
  menu.style.top = (b.bottom + h + 14 < innerHeight ? b.bottom + 9 : b.top - h - 9) + 'px';
  menu.onclick = e => { const x = e.target.closest('[data-v]'); if (x) { const keep = pick(x.dataset.v); if (!keep) closeMenu(); } };
  $('button', menu)?.focus({preventScroll: true});
}
const item = (v, label, icon, on) => `<button role="menuitem" data-v="${v}">${icon ? ic(icon) : ''}<span>${label}</span>${on ? ic('check') : ''}</button>`;

/* source popover and tooltip */
const pop = $('#pop'), tip = $('#tip');
function showSource(id, at) {
  const s = S.get(id), b = at.getBoundingClientRect();
  pop.innerHTML = `<small>${esc(s.k)}</small><b>${esc(s.n)}</b>${s.q ? `<q>“${esc(s.q)}”</q>` : ''}${s.en ? `<p style="margin:0 0 8px">${esc(s.en)}</p>` : ''}${s.u ? `<a href="${esc(s.u)}" target="_blank" rel="noopener noreferrer">Open the source ↗</a>` : '<small>Not online</small>'}`;
  pop.hidden = false;
  pop.style.left = clamp(b.left + b.width / 2 - pop.offsetWidth / 2, 14, innerWidth - pop.offsetWidth - 14) + 'px';
  pop.style.top = clamp(b.bottom + pop.offsetHeight + 16 < innerHeight ? b.bottom + 8 : b.top - pop.offsetHeight - 8, 14, innerHeight - pop.offsetHeight - 14) + 'px';
}
const showTip = (text, x, y) => { tip.textContent = text; tip.hidden = false; tip.style.left = clamp(x, 90, innerWidth - 90) + 'px'; tip.style.top = y + 'px'; };
const hideTip = () => { tip.hidden = true; };

/* pan and zoom: k is the scale, (x, y) the screen position of the world origin */
function camera(el, {min, max, draw, free = () => true}) {
  const cam = {k: 1, x: 0, y: 0, moved: false}, fingers = new Map();
  let raf = 0, last = null, start = null;
  const paint = () => draw(cam);
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  const limit = k => clamp(k, typeof min === 'function' ? min() : min, max);
  cam.set = v => { stop(); Object.assign(cam, v, {k: limit(v.k ?? cam.k)}); paint(); };
  cam.fly = (v, ms = 320) => {
    stop(); const a = {k: cam.k, x: cam.x, y: cam.y}, b = {...a, ...v}; b.k = limit(b.k);
    if (reduced || ms === 0 || el.offsetWidth === 0) return cam.set(b);
    const t0 = performance.now(), wx = (el.clientWidth / 2 - b.x) / b.k, wy = (el.clientHeight / 2 - b.y) / b.k;
    const ax = a.x + wx * a.k, ay = a.y + wy * a.k, ex = b.x + wx * b.k, ey = b.y + wy * b.k;
    const step = now => {
      const t = clamp((now - t0) / ms, 0, 1), s = 1 - (1 - t) ** 3.4, k = a.k * (b.k / a.k) ** s;
      Object.assign(cam, {k, x: ax + (ex - ax) * s - wx * k, y: ay + (ey - ay) * s - wy * k}); paint();
      raf = t < 1 ? requestAnimationFrame(step) : 0;
    };
    raf = requestAnimationFrame(step);
  };
  const around = (k, px, py) => { k = limit(k); return {k, x: px - (px - cam.x) * k / cam.k, y: py - (py - cam.y) * k / cam.k}; };
  cam.zoom = f => cam.fly(around(cam.k * f, el.clientWidth / 2, el.clientHeight / 2), 240);
  cam.zoomAt = (f, px, py) => cam.set(around(cam.k * f, px, py));
  const local = e => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  el.addEventListener('wheel', e => { e.preventDefault(); hideTip(); cam.zoomAt(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 16 : 1), -90, 90) * (e.ctrlKey ? .011 : .0035)), ...local(e)); }, {passive: false});
  el.addEventListener('pointerdown', e => { if (e.button || !free(e)) return; fingers.set(e.pointerId, local(e)); stop(); cam.moved = false; start = local(e); last = null; });
  addEventListener('pointermove', e => {
    if (!fingers.has(e.pointerId)) return;
    const was = [...fingers.values()], p = local(e), old = fingers.get(e.pointerId); fingers.set(e.pointerId, p);
    if (!cam.moved && Math.hypot(p[0] - start[0], p[1] - start[1]) < 5) return;
    cam.moved = true; hideTip();
    if (fingers.size === 1) { last ??= start; cam.set({x: cam.x + p[0] - last[0], y: cam.y + p[1] - last[1]}); last = p; return; }
    const now = [...fingers.values()], gap = q => Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]) || 1;
    cam.set({x: cam.x + (p[0] - old[0]) / 2, y: cam.y + (p[1] - old[1]) / 2});
    cam.zoomAt(gap(now) / gap(was), (now[0][0] + now[1][0]) / 2, (now[0][1] + now[1][1]) / 2);
  });
  const up = e => { if (fingers.delete(e.pointerId)) { last = [...fingers.values()][0] || null; start = last || start; } };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  el.addEventListener('click', e => { if (cam.moved) { e.stopPropagation(); e.preventDefault(); cam.moved = false; } }, true);
  return cam;
}
