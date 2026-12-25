// 뜰과 공방 — 정보수집 탭의 '급등 루트'. 1900년부터 석 달 안에 크게 오른 분야를 시간 순서로 보여 준다.
// 자료는 tools/surge_build.py 가 만든 news/surge.json. 지난 기록을 보는 화면이고 매매를 권하지 않는다
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const sv = (tag, at, text) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(at)) e.setAttribute(k, v); if (text != null) e.textContent = text; return e; };
const SHORT = ['철도·운송', '에너지', '금·광산', '철강·건설', '차·항공', '반도체·전기', 'SW·통신', '바이오·화학', '소비·유통', '금융', '식량·고무', '코인', '인버스', '보안'];
const HUE = ['#8a5a34', '#4d5a66', '#b98500', '#a4502f', '#2f6f8f', '#6a4fa3', '#2a8577', '#5b8a2c', '#c2557a', '#54659c', '#7a6a1e', '#c4641a', '#a3283c', '#1f4e8c'];
const ORDER = [0, 1, 2, 3, 4, 5, 6, 13, 7, 8, 9, 10, 11, 12];      // 위에서 아래로 놓는 순서. 보안은 소프트웨어 바로 아래
const KIND = { s: '주식', m: '원자재', c: '코인', i: '인버스' };
const LAND = { all: '전체 나라', us: '미국', kr: '한국', ca: '캐나다', au: '호주', hk: '홍콩', jp: '일본', in: '인도', w: '원자재·코인' }, FROM = 1900, TO = 2030;
const year = (ym) => +ym.slice(0, 4) + (+ym.slice(5, 7) - .5) / 12, when = (ym) => `${+ym.slice(0, 4)}년 ${+ym.slice(5, 7)}월`, ten = (ym) => Math.floor(+ym.slice(0, 4) / 10) * 10;
const mid = (e) => Math.floor((year(e.b) + year(e.e)) / 20) * 10, many = (e) => `${(e.x < 100 ? e.x : Math.round(e.x)).toLocaleString('ko')}배${e.o ? ' 이상' : ''}`, span = (e) => { const m = Math.round((year(e.e) - year(e.b)) * 12); return m % 12 ? `${Math.floor(m / 12)}년 ${m % 12}달` : `${m / 12}년`; };
const HOW = { s: '꾸준히 오름', f: '뒤에 크게 떨어짐' }, SORT = { co: '종목', av: '업종 평균', etc: '원자재·코인' }, sortOf = (e) => e.k ? 'etc' : e.q ? 'av' : 'co';
const pct = (v) => `+${v.toLocaleString('ko')}%`;

/** 자산 종류마다 다른 모양: 주식 동그라미, 원자재 네모, 코인 마름모, 인버스 아래 세모 */
function mark(k, x, y, r, at) {
  if (!k) return sv('circle', { cx: x, cy: y, r, ...at });
  const a = r * (k === 'm' ? .88 : 1.15), p = { m: [[-a, -a], [a, -a], [a, a], [-a, a]], c: [[0, -a], [a, 0], [0, a], [-a, 0]], i: [[-a, -a * .8], [a, -a * .8], [0, a]] }[k];
  return sv('polygon', { points: p.map(([u, v]) => `${x + u},${y + v}`).join(' '), ...at });
}

/** box: 그림 자리, bar: 나라 단추 자리, list: 옆 목록, get: 자료를 받아 오는 함수 */
export function makeSurge(box, bar, list, get) {
  let D = null, bad = false, busy = false, land = 'all', sure = true, lane = -1, kind = '', open = 2020, zoom = 1, ten10 = false, sort10 = '', first = true, seen = '';
  const names = el('div', 'snames'), roll = el('div', 'sroll'), tools = el('span', 'szoom'); names.setAttribute('aria-hidden', 'true'); roll.tabIndex = 0; roll.setAttribute('aria-label', '연도별 급등 그림. 옆으로 밀어 봅니다. 같은 내용이 옆 목록에 글로 있습니다.');
  const tip = el('div', 'stip'); tip.hidden = true; tip.setAttribute('aria-hidden', 'true');
  box.append(names, roll, tip);
  let pts = [], held = null;      // 그림에 찍은 구슬들과 지금 툴팁을 띄운 구슬
  const drop = () => { tip.hidden = true; held?.c.classList.remove('hot'); held = null; };
  const near = (ev) => { const b = roll.getBoundingClientRect(), x = ev.clientX - b.left + roll.scrollLeft, y = ev.clientY - b.top; if (ten10) return pts.find((p) => x >= p.x - p.w / 2 && x <= p.x + p.w / 2 && Math.abs(y - p.y) <= p.r + 1) || null; let hit = null, least = 9; for (const p of pts) { const d = Math.hypot(p.x - x, p.y - y) - p.r; if (d < least && (d > 0 || !hit || Math.hypot(p.x - x, p.y - y) < Math.hypot(hit.x - x, hit.y - y))) { hit = p; least = Math.max(d, 1); } } return hit; };
  /** 구슬 하나의 종목을 보여 준다. 그 구슬과 닿아 있는 구슬의 종목도 함께 넣는다 */
  function show(ev) {
    const p = near(ev); if (!p) { drop(); return null; }
    if (p !== held) {
      drop(); held = p; p.c.classList.add('hot');
      const all = ten10 ? p.all : pts.filter((q) => Math.hypot(q.x - p.x, q.y - p.y) < q.r + p.r).sort((a, b) => (b === p) - (a === p) || Math.abs(a.x - p.x) - Math.abs(b.x - p.x)).flatMap((q) => [...q.all].sort((a, b) => b.v - a.v)), most = box.clientWidth < 560 ? 6 : 10, when2 = (e) => ten10 ? `${when(e.b)} ~ ${when(e.e)}` : when(e.ym);
      tip.replaceChildren(); let last = '';
      for (const e of all.slice(0, most)) {
        const at = `${when2(e)} · ${e.c === 'w' ? '세계 시세' : LAND[e.c]}`; if (at !== last) tip.append(el('b', '', last = at));
        const row = el('p'); row.style.setProperty('--c', HUE[e.g]); row.append(el('span', '', (ten10 ? e.q : e.a === 1 || !e.a) ? `${e.f} 업종 평균` : e.f), el('strong', '', ten10 ? many(e) : pct(e.v))); tip.append(row);
      }
      if (all.length > most) tip.append(el('small', '', `외 ${all.length - most}건은 누르면 목록에서 볼 수 있어요`));
      tip.hidden = false;
    }
    const b = roll.getBoundingClientRect(), x = b.left + p.x - roll.scrollLeft, y = b.top + p.y, w = tip.offsetWidth, t = tip.offsetHeight, over = y - p.r - t - 10;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + 'px'; tip.style.top = Math.max(8, over > b.top - 40 ? over : Math.min(innerHeight - t - 8, y + p.r + 10)) + 'px';
    return p;
  }
  roll.addEventListener('pointermove', (ev) => { if (ev.pointerType !== 'touch') { show(ev); roll.style.cursor = held ? 'pointer' : ''; } });
  roll.addEventListener('pointerleave', (ev) => { if (ev.pointerType !== 'touch') drop(); });
  roll.addEventListener('click', (ev) => { const p = show(ev); if (p) go(ten10 ? mid(p.all[0]) : ten(p.all[0].ym)); });
  for (const t of [roll, box]) t.addEventListener('scroll', drop, { passive: true });
  document.addEventListener('pointerdown', (ev) => { if (!roll.contains(ev.target)) drop(); });
  const which = el('span', 'swhich'); which.setAttribute('role', 'group'); which.setAttribute('aria-label', '보기 고르기'); bar.append(which);
  for (const [on, t] of [[false, '석 달에 2배'], [true, '텐배거 (10년에 10배)']]) { const b = el('button', '', t); b.onclick = () => { if (ten10 === on) return; ten10 = on; land = 'all'; lane = -1; open = 2020; first = true; box.scrollTop = 0; draw(); list.scrollTop = 0; }; which.append(b); }
  for (const [k, t] of Object.entries(LAND)) { const b = el('button', '', t); b.dataset.k = k; b.onclick = () => { land = k; draw(); }; bar.append(b); }
  const only = el('button', '', '확인 전 업종도 보기'); only.onclick = () => { sure = !sure; draw(); }; bar.append(only);
  for (const [t, a, f] of [['+', '크게', 1.5], ['−', '작게', 1 / 1.5]]) { const b = el('button', '', t); b.setAttribute('aria-label', a); b.onclick = () => { const mid = (roll.scrollLeft + roll.clientWidth / 2) / roll.scrollWidth; zoom = Math.max(1, Math.min(6, zoom * f)); paint(); roll.scrollLeft = mid * roll.scrollWidth - roll.clientWidth / 2; }; tools.append(b); }
  bar.append(tools);
  const fits = (e) => (land === 'all' || e.c === land) && (!sure || e.a > 0) && (!kind || (e.k || 's') === kind);
  const main = () => D.route.filter((r) => !sure || r.v >= 100);      // 확인된 것만 볼 때는 줄기도 2배가 넘은 것만
  const trunk = () => (land === 'all' || land === 'us') && (!kind || kind === 's');
  const cover = () => D.cover[land === 'all' ? 'us' : land] || [];
  const state = (y) => { const c = cover().filter(([a, b]) => a < y + 10 && b > y); return land === 'w' ? '가격으로 계산' : !c.length ? '종목 자료 없음' : c.every((x) => x[2] === 'all') ? '전 종목 계산' : '찾아낸 사례만'; };
  const go = (y) => { open = y; words(); list.querySelector(`[data-y="${y}"]`)?.scrollIntoView({ block: 'start' }); };

  const fits10 = (e) => (land === 'all' || e.c === land) && (!sort10 || sortOf(e) === sort10);
  /** 텐배거: 시작부터 끝까지를 가로 막대로 그린다. 시기·나라·분야가 같은 종목은 한 막대에 모은다 */
  function paint10() {
    const small = box.clientWidth < 560, side = small ? 74 : 132, top = 26, A = 1890, bh = 20, step = 24, W = Math.max(roll.clientWidth || 1, small ? 1200 : 1560) * zoom, X = (y) => (y - A) / (TO - A) * (W - 16) + 8;
    const by = new Map(); for (const e of D.ten) if (fits10(e)) { const k = [e.g, e.b, e.e, e.c, sortOf(e) === 'co' ? '' : e.f].join(); by.has(k) ? by.get(k).push(e) : by.set(k, [e]); }
    const rows = D.lanes.map(() => []); for (const all of by.values()) { all.sort((a, b) => b.x - a.x); const g = rows[all[0].g], a = year(all[0].b); let t = g.findIndex((q) => q.end <= a + .05); if (t < 0) t = g.push({ all: [] }) - 1; g[t].end = year(all[0].e); g[t].all.push(all); }
    const tall = D.lanes.map((_, g) => Math.max(30, rows[g].length * step + 8)), at = []; let y = top; for (const g of ORDER) { at[g] = y; y += tall[g]; } const H = Math.max(y + 24, box.clientHeight);
    box.style.setProperty('--side', side + 'px'); const s = sv('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
    ORDER.forEach((g, i) => s.append(sv('rect', { x: 0, y: at[g], width: W, height: tall[g], class: 'sl' + (i % 2 ? ' o' : '') + (lane === g ? ' on' : '') })));
    for (let d = A; d < TO; d += 10) { s.append(sv('line', { x1: X(d), x2: X(d), y1: top, y2: y, class: 'sg' })); for (const ty of [17, y + 17]) { const t = sv('text', { x: X(d) + 5, y: ty, class: 'sy' + (d === open ? ' on' : '') }, String(d)); t.onclick = () => go(d); s.append(t); } }
    drop(); pts = [];
    ORDER.forEach((g) => rows[g].forEach((row, i) => { for (const all of row.all) {
      const e = all[0], a = X(year(e.b)) + 1, b = X(year(e.e)) - 1, cy = at[g] + 4 + i * step + bh / 2, avg = !!e.q, c = sv('rect', { x: a, y: cy - bh / 2, width: b - a, height: bh, rx: 5, class: 'sd' + (avg ? '' : ' sure'), style: `--c:${HUE[g]}`, opacity: lane >= 0 && lane !== g ? .15 : 1 }); s.append(c);
      const fell = all.some((q) => q.p === 'f'), good = all.some((q) => q.p === 's'), room = b - a - 10 - (fell || good ? 15 : 0), more = all.length > 1 ? ` 외 ${all.length - 1}` : ''; let n = e.f.replace(/\(.*\)/, ''); const wide = (t) => [...t].reduce((v, q) => v + (q > '\u1000' ? 11.6 : 6.8), 0); const whole = n; while (n && wide(n + (n === whole ? '' : '…') + more) > room) n = n.slice(0, -1); const few = n !== whole && [...n].length < 2 && all.length > 1 ? `${all.length}곳` : '';
      if (n || few) s.append(sv('text', { x: a + 6, y: cy + 4.5, class: 'sbar', fill: avg ? HUE[g] : '#fff', opacity: lane >= 0 && lane !== g ? .15 : 1 }, few || n + (n === whole ? '' : '…') + more));
      if (fell || good) { const x = b - 10; s.append(fell ? sv('polygon', { points: `${x - 5},${cy - 4} ${x + 5},${cy - 4} ${x},${cy + 5}`, class: 'smark' }) : sv('circle', { cx: x, cy, r: 4.5, class: 'smark good' })); }
      if (lane < 0 || lane === g) pts.push({ x: (a + b) / 2, y: cy, w: b - a, r: bh / 2, c, all });
    } }));
    const was = roll.scrollLeft; roll.replaceChildren(s); roll.scrollLeft = first ? W : was; first = false;
    names.replaceChildren(); names.style.height = H + 'px';
    for (const g of ORDER) { const b = el('button', '', small ? SHORT[g] : D.lanes[g]); b.tabIndex = -1; b.style.cssText = `top:${at[g]}px;height:${tall[g]}px;color:${HUE[g]}`; b.onclick = () => { lane = lane === g ? -1 : g; draw(); }; names.append(b); }
  }

  function words10() {
    list.append(el('h3', '', '텐배거: 10년 안에 10배 오른 것'), el('p', 'how', '막대는 오르기 시작한 때부터 끝까지예요. 시기와 분야가 같은 종목은 한 막대에 모았고, 마우스를 올리거나 손가락으로 누르면 모두 보여요.'));
    const key = el('div', 'skey'); for (const [c, t] of [['tbar', '종목·원자재·코인'], ['tbar out', '업종 평균 (배당을 넣어 직접 계산)'], ['good', '꾸준히 오름: 10년 가운데 9년 이상 올랐고, 뒤에 반 토막 나지 않음'], ['fell', '뒤에 크게 떨어짐: 3년 안에 반 토막이 났거나 회사가 무너짐'], ['none', '표시가 없으면 중간이거나 과정을 확인하지 못한 것']]) key.append(el('span', c, t)); list.append(key);
    const pick = el('div', 'nbar'); for (const [label, opts, val, set] of [['분야 고르기', [[-1, '모든 분야'], ...ORDER.map((g) => [g, D.lanes[g]])], lane, (v) => { lane = +v; }], ['종류 고르기', [['', '모두 보기'], ...Object.entries(SORT)], sort10, (v) => { sort10 = v; }]]) { const q = el('select'); q.setAttribute('aria-label', label); for (const [v, n] of opts) { const o = el('option', '', n); o.value = v; q.append(o); } q.value = val; q.onchange = () => { set(q.value); draw(); }; pick.append(q); } list.append(pick);
    for (let y = TO - 10; y >= 1890; y -= 10) {
      const got = D.ten.filter((e) => mid(e) === y && fits10(e) && (lane < 0 || e.g === lane)), d = el('details', 'sten'), m = el('summary'); d.dataset.y = y; d.open = y === open; d.ontoggle = () => { if (d.open) open = y; }; m.append(el('b', '', `${y}년대`), el('span', '', got.length ? `${got.length}건` : '찾은 기록 없음')); d.append(m); list.append(d);
      if (!got.length) d.append(el('p', 'how', '이 조건에 맞는 기록을 찾지 못했어요. 10배 오른 종목이 없었다는 뜻은 아니에요.'));
      const by = new Map(); for (const e of got) { const k = [e.b, e.e, e.c, e.s].join(); by.has(k) ? by.get(k).push(e) : by.set(k, [e]); }
      for (const es of [...by.values()].sort((a, b) => b[0].e.localeCompare(a[0].e) || b[0].x - a[0].x)) {
        const row = el('div', 'srow'), tags = el('div', 'stags'); row.append(el('h4', '', `${when(es[0].b)} ~ ${when(es[0].e)} (${span(es[0])}) · ${es[0].c === 'w' ? '세계 시세' : LAND[es[0].c]}`), tags); d.append(row);
        const said = new Map(); for (const e of es) { const t = el('span', e.q ? '' : 'sure', `${e.f}${e.q ? ' 업종' : ''} ${many(e)}${e.p ? ' · ' + HOW[e.p] : ''}`); t.style.setProperty('--c', HUE[e.g]); tags.append(t); if (e.t) said.set(e.t, [...(said.get(e.t) || []), e.f]); }
        for (const [t, f] of said) row.append(el('p', '', es.length > 1 && f.length < 2 ? `${f[0]}: ${t}` : t));
        const m2 = el('div', 'm'); for (const k of new Set(es.flatMap((e) => e.s2 ? [e.s, e.s2] : [e.s]))) { const a = el('a', '', D.sources[k][0]); a.href = D.sources[k][1]; a.target = '_blank'; a.rel = 'noopener noreferrer'; m2.append(a); } row.append(m2);
      }
    }
    const foot = el('div', 'nfoot'); for (const t of ['살아남은 회사 위주예요. 10년 최고 종목 목록은 대개 끝까지 거래된 회사만 세기 때문에, 중간에 사라진 회사는 보이지 않아요. 실제로는 10배가 이보다 훨씬 드물어요.', '종목은 기사와 조사에 나온 시작·끝 시점과 상승률을 배수로 바꾼 값이에요. 모든 종목을 살펴본 것이 아니고, 기사마다 살펴본 범위와 배당을 넣었는지가 달라서 서로 순위를 매길 수 없어요.', '1925년까지의 뉴욕 종목은 월 주가로 직접 계산했어요. 회사 재편이나 주식 교환으로 앞뒤 주가를 견줄 수 없는 종목은 뺐어요.', '업종 평균은 1926년부터의 월 수익률로 계산해, 10배가 된 10년 가운데 가장 많이 오른 때를 골랐어요. 끝난 때가 최근이면 그 뒤 3년을 아직 다 볼 수 없어요.', '연대는 막대의 가운데 해를 기준으로 나눴어요.', '지난 기록이에요. 앞으로의 수익을 알려 주지 않고, 매매를 권하지 않아요.']) foot.append(el('p', '', t)); list.append(foot);
  }

  function paint() {
    if (!D || box.hidden || !box.clientWidth) return;
    if (ten10) { paint10(); return; }
    const small = box.clientWidth < 560, side = small ? 74 : 132, low = 20 * D.back.length + 8, top = 26, H = Math.max(box.clientHeight, small ? 420 : 500), W = Math.max(roll.clientWidth || 1, small ? 860 : 700) * zoom, h = (H - top - low - 6) / D.lanes.length;
    box.style.setProperty('--side', side + 'px'); const X = (y) => (y - FROM) / (TO - FROM) * (W - 16) + 8, Y = (g) => top + h * (ORDER.indexOf(g) + .5);
    const s = sv('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
    ORDER.forEach((g, i) => { const r = sv('rect', { x: 0, y: top + h * i, width: W, height: h, class: 'sl' + (i % 2 ? ' o' : '') + (lane === g ? ' on' : '') }); s.append(r); });
    const defs = sv('defs', {}), pat = sv('pattern', { id: 'snodata', width: 8, height: 8, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }); pat.append(sv('rect', { width: 2.5, height: 8, class: 'sh' })); defs.append(pat); s.append(defs);
    let end = FROM; for (const [a, b] of [...cover(), [2027, TO, '']]) {      // 자료 없는 해는 빗금. 급등이 없었다는 뜻이 아니다
      if (a > end) { const q = sv('rect', { x: X(end), y: top, width: X(a) - X(end), height: h * D.lanes.length, fill: 'url(#snodata)' }); q.append(sv('title', {}, `${end}~${a - 1}년: 종목 자료 없음`)); s.append(q); if (X(a) - X(end) > 84) s.append(sv('text', { x: (X(a) + X(end)) / 2, y: top + h * 5, class: 'sn', 'text-anchor': 'middle' }, '종목 자료 없음')); }
      end = Math.max(end, b);
    }
    for (let y = FROM; y < TO; y += 10) {
      s.append(sv('line', { x1: X(y), x2: X(y), y1: top, y2: H, class: 'sg' }));
      const t = sv('text', { x: X(y) + 5, y: 17, class: 'sy' + (y === open ? ' on' : '') }, String(y)); t.onclick = () => go(y); s.append(t);
    }
    if (trunk()) {      // 큰 줄기: 10년마다 가장 크게 오른 미국 분야를 잇는다
      const R = main(), P = R.map((r) => [X(year(r.ym)), Y(r.g)]); let d = `M${P[0]}`; for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [x, y] = P[i], m = (a + x) / 2; d += ten(R[i].ym) - ten(R[i - 1].ym) > 10 ? `M${x} ${y}` : `C${m} ${b} ${m} ${y} ${x} ${y}`; }
      s.append(sv('path', { d, class: 'sr0' }), sv('path', { d, class: 'sr' }));
    }
    drop(); pts = []; const dots = new Map();
    for (const e of D.events) {
      if (!fits(e)) continue;
      if (e.a < 0) { const r = sv('rect', { x: X(year(e.ym)), y: Y(e.g) - 7, width: X(year(e.to)) - X(year(e.ym)), height: 14, rx: 7, class: 'sb', stroke: HUE[e.g] }); r.append(sv('title', {}, `${e.f} · ${when(e.ym)}부터`)); r.onclick = () => go(ten(e.ym)); s.append(r); continue; }
      const k = e.ym + e.g + (e.a > 0) + (e.k || ''), o = dots.get(k); if (o) { o.all.push(e); if (e.v > o.e.v) o.e = e; } else dots.set(k, { e, all: [e] });
    }
    for (const { e, all } of [...dots.values()].sort((a, b) => a.e.a - b.e.a || b.e.v - a.e.v)) {
      const r = Math.min(h * .46, 3 + Math.sqrt(Math.min(e.v, 400)) * .42), c = mark(e.k, X(year(e.ym)), Y(e.g), r, { class: 'sd' + (e.a > 0 ? ' sure' : ''), style: `--c:${HUE[e.g]}`, opacity: lane >= 0 && lane !== e.g ? .15 : 1 });
      if (lane < 0 || lane === e.g) pts.push({ x: X(year(e.ym)), y: Y(e.g), r, c, all }); s.append(c);
    }
    D.back.forEach((b, i) => { const y = H - low + 14 + i * 20; for (const [ym, v] of b.e) { const a = 3 + Math.min(12, v / b.least * 4), r = sv('rect', { x: X(year(ym)) - 1.5, y: y - a / 2 - 1, width: 4, height: a, rx: 1.5, class: 'sk' + (b.n === '달러' ? ' d' : '') }); r.append(sv('title', {}, `${b.n} · ${when(ym)}까지 석 달 ${pct(v)}`)); s.append(r); } });
    s.append(sv('line', { x1: 0, x2: W, y1: H - low, y2: H - low, class: 'sg' }));
    const at = roll.scrollLeft; roll.replaceChildren(s); roll.scrollLeft = first ? W : at; first = false;
    names.replaceChildren(); names.style.height = H + 'px';
    ORDER.forEach((g, i) => { const b = el('button', '', small ? SHORT[g] : D.lanes[g]); b.tabIndex = -1; b.style.cssText = `top:${top + h * i}px;height:${h}px;color:${HUE[g]}`; b.onclick = () => { lane = lane === g ? -1 : g; draw(); }; names.append(b); });
    D.back.forEach((b, i) => { const q = el('span', '', b.n); q.style.top = H - low + 4 + i * 20 + 'px'; names.append(q); });
  }

  function words() {
    list.replaceChildren();
    if (!D) { list.append(el('h3', '', '급등 루트'), el('p', 'how', bad ? '자료를 받아 오지 못했어요. 인터넷을 확인하고 다시 열어 주세요.' : '불러오는 중이에요.')); return; }
    if (ten10) { words10(); return; }
    list.append(el('h3', '', '석 달 안에 크게 오른 분야'), el('p', 'how', '1900년부터 지금까지의 기록이에요. 표시가 클수록 많이 올랐고, 모양은 자산 종류예요. 구슬에 마우스를 올리거나 손가락으로 누르면 종목이 떠요.'));
    const key = el('div', 'skey'); for (const [c, t] of [['a', '주식 (채운 색은 2배 확인)'], ['m', '원자재 (석유·가스·금·식량)'], ['v', '코인'], ['i', '인버스 (시장이나 업종이 떨어질 때 오르게 만든 상품)'], ['b', '업종 평균 40~99% (2배 종목은 확인 전)'], ['c', '기사 속 주도 업종 (석 달 수치 없음)'], ['n', '종목 자료 없음 (급등이 없었다는 뜻이 아니에요)'], ['r', '10년마다 가장 크게 오른 미국 분야']].filter(([c]) => !sure || 'amvirn'.includes(c))) key.append(el('span', c, t)); list.append(key);
    const pick = el('div', 'nbar'), sel = el('select'); sel.setAttribute('aria-label', '분야 고르기'); for (const g of [-1, ...ORDER]) { const o = el('option', '', g < 0 ? '모든 분야' : D.lanes[g]); o.value = g; sel.append(o); } sel.value = lane; sel.onchange = () => { lane = +sel.value; draw(); }; pick.append(sel);
    const sort = el('select'); sort.setAttribute('aria-label', '자산 종류 고르기'); for (const [v, n] of [['', '모든 자산'], ...Object.entries(KIND)]) { const o = el('option', '', n); o.value = v; sort.append(o); } sort.value = kind; sort.onchange = () => { kind = sort.value; draw(); }; pick.append(sort); list.append(pick);
    for (let y = TO - 10; y >= FROM; y -= 10) {
      const got = D.events.filter((e) => ten(e.ym) === y && fits(e) && (lane < 0 || e.g === lane)), r = main().find((q) => ten(q.ym) === y);
      const d = el('details', 'sten'), m = el('summary'); d.dataset.y = y; d.open = y === open; d.ontoggle = () => { if (d.open) open = y; }; m.append(el('b', '', `${y}년대`), el('span', '', `${got.length ? got.length + '건 · ' : ''}${state(y)}`)); d.append(m); list.append(d);
      if (r && lane < 0 && trunk()) { const p = el('p', 'stop'); p.append(y < 1926 ? '가장 크게 오른 미국 종목: ' : '업종 평균이 가장 크게 오른 미국 분야: ', el('b', '', r.f), ` ${pct(r.v)} (${when(r.ym)})`); d.append(p); }
      if (!got.length) { const more = sure && (!kind || kind === 's') ? D.events.filter((e) => ten(e.ym) === y && !e.k && (land === 'all' || e.c === land) && (lane < 0 || e.g === lane)).length : 0; d.append(el('p', 'how', more ? `2배 종목을 아직 확인하지 못했어요. 확인 전 업종 기록은 ${more}건 있어요.` : '이 조건에 맞는 기록이 없어요. 자료가 없어서 비어 있을 수도 있어요.')); }
      const by = new Map(); for (const e of got) { const k = e.ym + e.c; by.has(k) ? by.get(k).push(e) : by.set(k, [e]); }
      for (const es of [...by.values()].reverse()) {
        const row = el('div', 'srow'), tags = el('div', 'stags'); row.append(el('h4', '', `${when(es[0].ym)} · ${es[0].c === 'w' ? '세계 시세' : LAND[es[0].c]}`), tags); d.append(row);
        for (const e of es.sort((a, b) => b.a - a.a || b.v - a.v)) {
          const t = el('span', e.a > 0 ? 'sure' : e.a < 0 ? 'say' : '', e.v ? `${e.f} ${pct(e.v)}` : e.f); t.style.setProperty('--c', HUE[e.g]); tags.append(t);
          if (e.t) row.append(el('p', '', es.length > 1 ? `${e.f}: ${e.t}` : e.t));
        }
        if (es.some((e) => e.q)) row.append(el('p', '', `${es.filter((e) => e.q).map((e) => e.f).join(', ')}: 업종 안의 회사를 같은 비중으로 평균한 값이에요. 작은 회사의 급등이 잘 드러나요.`));
        const m2 = el('div', 'm'); for (const s of new Set(es.map((e) => e.s))) { const a = el('a', '', D.sources[s][0]); a.href = D.sources[s][1]; a.target = '_blank'; a.rel = 'noopener noreferrer'; m2.append(a); } row.append(m2);
      }
    }
    const foot = el('div', 'nfoot'); for (const t of ['2배 확인: 1925년까지는 뉴욕 증시 종목의 월 주가로 직접 계산했어요. 이 시기의 빈칸은 뉴욕 증시에서 2배 종목을 찾지 못했다는 뜻이에요.', '1926년부터는 업종 평균이 2배를 넘은 경우와, 기사·논문·공시에서 상승률이나 두 시점의 가격을 확인한 종목이에요. 석 달이 넘는 기간은 따로 적었고, 그 안의 석 달에 2배를 넘은 것이 분명한 경우만 넣었어요. 모든 종목을 살펴본 것이 아니라서 빈칸이 급등이 없었다는 뜻은 아니에요.', '원자재와 코인은 미국 연준이 공개한 가격에서 92일 안에 2배가 된 때를 계산했고, 금·은·쌀과 초기 비트코인은 기사와 기록에서 확인했어요. 1973~74년 석유처럼 오래된 가격은 한 달에 한 값이에요.', '인버스는 시장이나 업종이 떨어질 때 오르게 만든 상품이에요. 이 그림에서 인버스가 뜬 때는 그 업종의 주가가 크게 떨어진 때예요.', '1944~1952년은 주식에서 석 달에 2배 오른 사례를 아직 찾지 못했고, 원자재인 소기름(비누 원료)만 확인했어요. 미국 업종 평균과 석유·고무·양모·주석은 계산했지만 2배가 된 때가 없었어요. 1946년 소기름은 전쟁 때 묶인 가격이 풀리며 오른 것이라 따로 적었어요.', '보안 줄에는 정보 보안과 공항 보안 회사를 모았어요. 안랩은 보안 산업이 뜬 때와 정치 테마로 오른 때를 이름 옆에 구별해 적었어요.', '「공모가 대비」는 새로 상장한 회사의 공모가와 거래 가격을 견준 것이에요.', '지수와 달러는 석 달 동안 많이 오른 때만 아래 줄에 표시했어요(지수 20~25% 이상, 달러 5% 이상). 상하이 지수는 1992년 5월만 확인했어요.', '지난 기록이에요. 앞으로의 수익을 알려 주지 않고, 매매를 권하지 않아요.']) foot.append(el('p', '', t)); const link = el('p', '', '지수 자료: '); ['fred', 'sh92'].forEach((k, i) => { const u = el('a', '', D.sources[k][0]); u.href = D.sources[k][1]; u.target = '_blank'; u.rel = 'noopener noreferrer'; link.append(i ? ', ' : '', u); }); foot.append(link); list.append(foot);
  }

  function draw() {
    if (!D && !busy) { busy = true; bad = false; get().then((d) => { if (!Array.isArray(d.events) || !Array.isArray(d.ten)) throw new Error('형식'); D = d; }).catch(() => { bad = true; }).finally(() => { busy = bad; if (!box.hidden) draw(); }); }
    const has = D && new Set((ten10 ? D.ten : D.events).map((e) => e.c)); for (const b of bar.querySelectorAll(':scope > button')) b.hidden = b === only ? ten10 : !!has && b.dataset.k !== 'all' && !has.has(b.dataset.k);
    [...which.children].forEach((b, i) => b.setAttribute('aria-pressed', !!i === ten10));
    for (const b of bar.querySelectorAll(':scope > button')) b.setAttribute('aria-pressed', b === only ? !sure : b.dataset.k === land);
    paint(); const now = [!!D, bad, land, sure, lane, kind, ten10, sort10].join(); if (now !== seen || !list.querySelector('.sten')) { seen = now; words(); }
  }
  new ResizeObserver(paint).observe(box);
  return { draw };
}
