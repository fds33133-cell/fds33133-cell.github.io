// 뜰과 공방 — 정보수집 탭의 '그래프 보기'. 옵시디언처럼 자료를 점으로, 이어짐을 선으로 그린다.
// 자료는 날마다 아침에 새로 만든 graph.json(깃허브 world-graph 가지). 주황색 = 가장 최근 수집에서 새로 들어온 것
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const COLOR = { f: '#3a4a34', c: '#2f6d95', k: '#7a5ea8', i: '#a9a48f' }, NEW = '#f07818';
const KIND = { f: '흐름', c: '나라', k: '키워드', i: '자료' };

/** box: 그림이 들어갈 자리, name: 나라 번호 → 이름, onpick(점 또는 null): 점을 눌렀을 때 */
export function makeGraph(box, name, onpick) {
  const cv = el('canvas'), g = cv.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)');
  cv.setAttribute('role', 'img'); box.append(cv);
  let P = [], L = [], near = [], heat = 0, raf = 0, W = 1, H = 1, k = 1, ox = 0, oy = 0, sel = -1, over = -1, moved = false, fitted = true, on = false;
  const label = (n) => (n.t === 'c' ? name(n.id) : n.t === 'i' ? n.title : n.id);

  function set(data, keep) {      // keep(점) 이 참인 점만 그린다. 자리는 이어서 쓴다
    const old = new Map(P.map((n) => [n.t + n.id, n])), title = new Map(data.items.map((x) => [x.id, x.title])), map = new Map(), was = sel >= 0 ? P[sel] : null;
    P = []; data.nodes.forEach((n, i) => {
      if (!keep(n, i)) return; const o = old.get(n.t + n.id), a = i * 2.399963, r = 14 * Math.sqrt(i + 1);
      map.set(i, P.length); P.push({ ...n, title: title.get(n.id), x: o ? o.x : Math.cos(a) * r, y: o ? o.y : Math.sin(a) * r, vx: 0, vy: 0, d: 0 });
    });
    L = data.links.filter(([a, b]) => map.has(a) && map.has(b)).map(([a, b, n]) => [map.get(a), map.get(b), n]);
    near = P.map(() => new Set()); for (const [a, b] of L) { P[a].d++; P[b].d++; near[a].add(b); near[b].add(a); }
    for (const n of P) n.r = n.t === 'f' ? 13 : n.t === 'i' ? 4 : Math.min(12, 4.5 + Math.sqrt(n.d) * 1.5);
    sel = was ? P.findIndex((n) => n.t === was.t && n.id === was.id) : -1; over = -1; heat = 1; fitted = true;
    for (let i = 0; i < (still.matches ? 400 : 160) && heat > .02; i++) step();
    cv.setAttribute('aria-label', `자료 연결 그림. 점 ${P.length}개, 새로 들어온 자료 ${P.filter((n) => n.t === 'i' && n.new).length}건. 같은 내용이 옆 목록에 글로 있습니다.`);
    fit(); run();
  }
  function step() {
    for (let i = 0; i < P.length; i++) {
      const a = P[i]; a.vx -= a.x * .012 * heat; a.vy -= a.y * .012 * heat;
      for (let j = i + 1; j < P.length; j++) {
        const b = P[j]; let dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy; if (d2 > 90000) continue; if (d2 < 1) { dx = .5 - (i % 2); dy = .5; d2 = 1; }
        const m = (a.t === 'i' && b.t === 'i' ? 260 : 620) * heat / d2, gap = a.r + b.r + 5, push = d2 < gap * gap ? (gap / Math.sqrt(d2) - 1) * .25 : 0;
        a.vx += dx * (m / 9 + push); a.vy += dy * (m / 9 + push); b.vx -= dx * (m / 9 + push); b.vy -= dy * (m / 9 + push);
      }
    }
    for (const [i, j] of L) {
      const a = P[i], b = P[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, f = (d - (a.t === 'f' && b.t === 'f' ? 150 : 52)) / d * .16 * heat / Math.sqrt(Math.min(a.d, b.d) || 1);
      const s = a.d / (a.d + b.d); a.vx += dx * f * (1 - s) * 2; a.vy += dy * f * (1 - s) * 2; b.vx -= dx * f * s * 2; b.vy -= dy * f * s * 2;
    }
    for (const n of P) { if (n.hold) { n.vx = n.vy = 0; continue; } n.vx *= .6; n.vy *= .6; const v = Math.hypot(n.vx, n.vy), c = v > 18 ? 18 / v : 1; n.x += n.vx * c; n.y += n.vy * c; }
    heat *= .985;
  }
  function fit() {
    if (!P.length) return; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const n of P) { a = Math.min(a, n.x); b = Math.min(b, n.y); c = Math.max(c, n.x); d = Math.max(d, n.y); }
    k = Math.min(2.2, (W - 70) / (c - a + 1), (H - 90) / (d - b + 1)); ox = W / 2 - (a + c) / 2 * k; oy = (H - 26) / 2 - (b + d) / 2 * k;
  }
  function paint() {
    const dpr = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const hot = over >= 0 ? over : sel, lit = (i) => hot < 0 || i === hot || near[hot].has(i), X = (n) => n.x * k + ox, Y = (n) => n.y * k + oy, z = Math.max(.6, Math.min(1.5, Math.sqrt(k)));
    for (const [a, b, n] of L) {
      const v = hot < 0 || a === hot || b === hot; g.globalAlpha = v ? (n ? .75 : .38) : .07; g.strokeStyle = n ? NEW : '#8d8a78'; g.lineWidth = hot >= 0 && v ? 1.8 : 1;
      g.beginPath(); g.moveTo(X(P[a]), Y(P[a])); g.lineTo(X(P[b]), Y(P[b])); g.stroke();
    }
    P.forEach((n, i) => {
      g.globalAlpha = lit(i) ? 1 : .16; g.fillStyle = n.new ? NEW : COLOR[n.t]; g.beginPath(); const r = n.r * z;
      if (n.t === 'f') g.roundRect(X(n) - r, Y(n) - r * .8, r * 2, r * 1.6, 5); else g.arc(X(n), Y(n), r, 0, 7); g.fill();
      g.lineWidth = i === sel ? 3 : 1.5; g.strokeStyle = i === sel ? '#1d2a18' : '#fffaf0'; g.stroke();
    });
    // 이름표: 중요한 것부터 놓고, 겹치면 뺀다
    const put = [], order = P.map((n, i) => i).filter((i) => lit(i) && (P[i].t !== 'i' || i === hot || (hot >= 0 && P[hot].t !== 'f' && near[hot].size < 14) || k > 1.7)).sort((a, b) => (b === hot) - (a === hot) || (P[b].t === 'f') - (P[a].t === 'f') || (P[a].t === 'i') - (P[b].t === 'i') || P[b].d - P[a].d);
    g.textAlign = 'center'; g.textBaseline = 'top'; g.lineJoin = 'round';
    for (const i of order) {
      const n = P[i], s = label(n) || '', most = W < 500 && n.t === 'f' && i !== hot ? 12 : 22, t = s.length > most ? s.slice(0, most - 1) + '…' : s; g.font = `${n.t === 'i' ? 500 : 700} ${n.t === 'f' ? 14 : 12.5}px system-ui, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
      const w = g.measureText(t).width + 6, x = Math.max(w / 2 + 2, Math.min(W - w / 2 - 2, X(n))), free = (y) => !put.some((o) => x - w / 2 < o[2] && x + w / 2 > o[0] && y < o[3] && y + 16 > o[1]);
      let y = Y(n) + n.r * z + 2; if (!free(y) && free(Y(n) - n.r * z - 18)) y = Y(n) - n.r * z - 18; else if (!free(y) && i !== hot) continue;      // 아래가 막히면 위에 쓴다
      const q = [x - w / 2, y, x + w / 2, y + 16];
      put.push(q); g.globalAlpha = 1; g.lineWidth = 4; g.strokeStyle = '#fbf5e6'; g.strokeText(t, x, y); g.fillStyle = n.new ? '#a84a00' : '#2b3326'; g.fillText(t, x, y);
    }
    g.globalAlpha = 1;
  }
  function run() { if (!raf && on) raf = requestAnimationFrame(tick); }
  function tick() { raf = 0; if (!on) return; if (heat > .02 && !still.matches) { step(); if (fitted) fit(); run(); } paint(); }
  const at = (e) => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const find = (x, y, pad) => { let best = -1, bd = 1e9; P.forEach((n, i) => { const d = Math.hypot(n.x * k + ox - x, n.y * k + oy - y) - n.r; if (d < pad && d < bd) { bd = d; best = i; } }); return best; };
  const zoom = (f, x, y) => { const n = Math.max(.25, Math.min(5, k * f)); ox = x - (x - ox) * n / k; oy = y - (y - oy) * n / k; k = n; fitted = false; run(); };

  const fingers = new Map(); let grab = -1, gap = 0;
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); fingers.set(e.pointerId, at(e)); if (fingers.size === 1) { moved = false; grab = find(...at(e), e.pointerType === 'mouse' ? 6 : 14); } else { moved = true; if (grab >= 0) P[grab].hold = false; grab = -1; const [a, b] = [...fingers.values()]; gap = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  cv.addEventListener('pointermove', (e) => {
    const p = at(e), o = fingers.get(e.pointerId);
    if (!o) { const h = find(...p, 6); if (h !== over) { over = h; cv.style.cursor = h >= 0 ? 'pointer' : 'grab'; run(); } return; }
    if (fingers.size === 2) { fingers.set(e.pointerId, p); const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoom(d / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gap = d; return; }
    if (!moved && Math.hypot(p[0] - o[0], p[1] - o[1]) < 5) return; moved = true; fitted = false; fingers.set(e.pointerId, p);
    if (grab >= 0) { const n = P[grab]; n.hold = true; n.x = (p[0] - ox) / k; n.y = (p[1] - oy) / k; heat = Math.max(heat, .25); } else { ox += p[0] - o[0]; oy += p[1] - o[1]; } run();
  });
  const up = (e) => { if (!fingers.delete(e.pointerId)) return; if (grab >= 0) P[grab].hold = false; if (!moved && e.type === 'pointerup') { sel = grab === sel ? -1 : grab; over = -1; onpick(sel < 0 ? null : P[sel]); } grab = -1; run(); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => { if (over >= 0) { over = -1; run(); } });
  cv.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .0015), ...at(e)); }, { passive: false });
  new ResizeObserver(() => { W = box.clientWidth || 1; H = box.clientHeight || 1; if (fitted) fit(); run(); }).observe(box);
  return { set, fit() { fitted = true; fit(); run(); }, zoom: (f) => zoom(f, W / 2, H / 2), show(v) { on = v; if (v) { W = box.clientWidth || 1; H = box.clientHeight || 1; if (fitted) fit(); run(); } },
    pick(t, id) { sel = t ? P.findIndex((n) => n.t === t && n.id === id) : -1; run(); }, spot(i) { const n = P[i]; return [n.x * k + ox, n.y * k + oy]; }, get points() { return P; } };
}
export { KIND, COLOR, NEW };
