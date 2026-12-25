// 뜰과 공방 — 큰 탭(정보수집 · 게임)과 세계 소식 지도. 게임 규칙·저장과는 따로 돈다: 게임이 안 떠도 이 화면은 열린다.
// 소식은 세 갈래이고 화면에서 따로 보여 준다.
//   ① 자동으로 모은 소식  tools/world_news.py 가 3시간마다 만들어 world-news 가지에 올린 world.json
//   ② 골라 둔 소식        news/picked.json (사람이 한 번 모아 넣은 것. 저절로 바뀌지 않는다)
//   ④ 세계정세 자료      날마다 아침에 골라 나라·흐름·키워드로 이은 graph.json (world-graph 가지). 지도와 그래프 보기가 함께 쓴다
//   ③ 지금 지구           지진(미국 지질조사국) · 태풍과 화산과 홍수(나사). 탭을 열 때 이 기기가 바로 받아 온다
import { LAND } from './mapdata.js';
import { makeGraph, KIND, COLOR, NEW } from './worldgraph.js';
import { makeSurge } from './surge.js';

const AUTO = 'https://raw.githubusercontent.com/fds33133-cell/fds33133-cell.github.io/refs/heads/world-news/world.json';
const GRAPH = 'https://raw.githubusercontent.com/fds33133-cell/fds33133-cell.github.io/refs/heads/world-graph/graph.json';
const QUAKES = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson';
const EVENTS = 'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&days=7&category=severeStorms,volcanoes,floods';
const PREF = 'tteul-gongbang-3d-v4:tab', FRESH = 10 * 60e3, STALE = 12 * 3600e3;
// 지역마다 지도에 보일 네모: [서쪽, 동쪽, 남쪽, 북쪽]. 지도는 한국이 가운데 오게 서경 30°부터 동쪽으로 한 바퀴 돈다
const REGIONS = {
  all: ['전체', -30, 330, -58, 80], asia: ['아시아', 62, 148, -12, 54], europe: ['유럽', -13, 47, 34, 70], mideast: ['중동', 24, 64, 11, 43],
  africa: ['아프리카', -20, 54, -36, 38], namerica: ['북미', 190, 310, 22, 74], samerica: ['중남미', 240, 328, -56, 34], oceania: ['오세아니아', 110, 192, -48, 0],
};
const EVENT_KIND = { severeStorms: '태풍·폭풍', volcanoes: '화산', floods: '홍수' };

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const wrapLon = (lon) => (lon < -30 ? lon + 360 : lon);
const D = { countries: {}, graph: null, graphBad: false, auto: null, picked: null, live: [], liveAt: 0, liveBad: [], autoBad: false };
let region = 'all', picked = null, loadedAt = 0, loading = false, box = null, mode = 'map', node = null, onlyNew = false;      // picked: 고른 나라 번호, 또는 여럿이 겹친 핀이면 번호 묶음

// ── 탭 ──
const panel = $('news'), remember = (v) => { try { localStorage.setItem(PREF, v); } catch { /* 저장 못 해도 된다 */ } };
function show(tab) {
  const on = tab === 'news';
  panel.hidden = !on; document.body.classList.toggle('newsmode', on);
  $('tab-news').setAttribute('aria-selected', on); $('tab-game').setAttribute('aria-selected', !on);
  $('tab-news').tabIndex = on ? 0 : -1; $('tab-game').tabIndex = on ? -1 : 0;
  for (const id of ['top', 'wrap', 'map', 'login', 'modal']) $(id).inert = on;      // 가려진 게임 단추가 자판으로 눌리지 않게
  remember(tab);
  if (on) { window.dispatchEvent(new Event('blur')); build(); load(); draw(); }      // blur: 누르고 있던 걷기 단추를 놓게 한다
}
$('tab-news').onclick = () => show('news');
$('tab-game').onclick = () => show('game');
$('maintabs').addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  const to = document.body.classList.contains('newsmode') ? 'game' : 'news'; show(to); $('tab-' + to).focus(); e.preventDefault(); e.stopPropagation();
});
// 정보수집 탭에 있는 동안 게임이 자판을 받지 않게 막는다
for (const t of ['keydown', 'keyup']) document.addEventListener(t, (e) => { if (document.body.classList.contains('newsmode')) e.stopImmediatePropagation(); });

// ── 받아 오기 ──
async function getJSON(url, ms = 12000) {
  const c = new AbortController(), timer = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(timer); }
}
async function load(force = false) {
  if (loading || (!force && Date.now() - loadedAt < FRESH)) return;
  loading = true; draw();
  const live = [], bad = [];
  const jobs = [
    Object.keys(D.countries).length ? null : getJSON('news/countries.json').then((d) => { D.countries = d; }),
    D.picked ? null : getJSON('news/picked.json').then((d) => { D.picked = d; }),
    getJSON(AUTO).then((d) => { if (!Array.isArray(d.items)) throw new Error('형식'); D.auto = d; D.autoBad = false; }).catch(() => { D.autoBad = true; }),
    getJSON(GRAPH).then((d) => { if (!Array.isArray(d.nodes) || !Array.isArray(d.items)) throw new Error('형식'); for (const x of d.items) { x.c ||= []; x.k ||= []; x.f ||= []; x.fresh = x.added === d.date; } D.graph = d; D.graphBad = false; }).catch(() => { D.graphBad = true; }),
    getJSON(QUAKES).then((d) => { for (const f of d.features) live.push({ kind: 'quake', lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], title: `규모 ${Number(f.properties.mag).toFixed(1)} 지진`, where: String(f.properties.place || ''), t: f.properties.time, url: f.properties.url, src: '미국 지질조사국' }); }).catch(() => bad.push('지진')),
    getJSON(EVENTS).then((d) => { for (const v of d.events) { const g = v.geometry?.at(-1); if (g?.type !== 'Point' || Date.now() - Date.parse(g.date) > 4 * 86400e3) continue; live.push({ kind: 'storm', lon: g.coordinates[0], lat: g.coordinates[1], title: EVENT_KIND[v.categories?.[0]?.id] || '자연 현상', where: String(v.title || ''), t: Date.parse(g.date), url: v.sources?.[0]?.url, src: '나사 EONET' }); } }).catch(() => bad.push('태풍·화산·홍수')),
  ];
  await Promise.allSettled(jobs);
  if (bad.length < 2) { D.live = live.sort((a, b) => b.t - a.t).slice(0, 40); D.liveAt = Date.now(); }
  D.liveBad = bad; loadedAt = Date.now(); loading = false; draw();
}
setInterval(() => { if (document.body.classList.contains('newsmode') && !document.hidden) load(); }, 60e3);

// ── 그리기 ──
function build() {
  if (box) return;
  const head = el('div', 'nhead'), regs = el('div', 'nregs'); const views = el('div', 'nviews'); head.append(el('h2', '', '세계 소식'), views, regs);
  for (const [id, t] of [['map', '지도'], ['graph', '그래프 보기'], ['surge', '급등 루트']]) { const b = el('button', '', t); b.dataset.v = id; b.onclick = () => { mode = id; draw(); list.scrollTop = 0; }; views.append(b); }
  const cregs = el('div', 'nregs'); cregs.hidden = true; head.append(cregs);
  for (const [id, [name]] of Object.entries(REGIONS)) { const b = el('button', '', name); b.dataset.r = id; b.onclick = () => { region = id; picked = null; node = null; draw(); list.scrollTop = 0; }; regs.append(b); }
  const map = el('div', 'nmap'), pins = el('div'), key = el('div', 'nkey'), list = el('div', 'nlist'); list.tabIndex = 0; list.setAttribute('aria-label', '소식 목록');
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
  let d = ''; for (const p of LAND) { for (let i = 0; i < p.length; i += 2) d += (i ? 'L' : 'M') + p[i] + ' ' + -p[i + 1]; d += 'Z'; }
  path.setAttribute('d', d); path.setAttribute('class', 'ld'); svg.setAttribute('aria-hidden', 'true'); svg.append(path);
  for (const [c, t] of [['', '소식'], ['kfresh', '오늘 새로 들어온 자료'], ['kquake', '지진'], ['kstorm', '태풍·화산·홍수']]) key.append(el('span', c, t));
  map.append(svg, pins, key); const net = el('div', 'ngraph'), nkey = el('div', 'nkey'), tools = el('div', 'ntools'); net.hidden = true;
  for (const t of ['c', 'k', 'f', 'i']) { const q = el('span', '', KIND[t]); q.style.setProperty('--dot', COLOR[t]); nkey.append(q); } { const q = el('span', '', '새로 들어온 것'); q.style.setProperty('--dot', NEW); nkey.prepend(q); }
  const web = makeGraph(net, (c) => D.countries[c]?.name || c, (n) => { node = n && { t: n.t, id: n.id }; draw(); list.scrollTop = 0; });
  for (const [t, a, f] of [['+', '크게', () => web.zoom(1.35)], ['−', '작게', () => web.zoom(.74)], ['맞춤', '화면에 맞추기', () => web.fit()]]) { const b = el('button', '', t); b.setAttribute('aria-label', a); b.onclick = f; tools.append(b); }
  net.append(nkey, tools); const rise = el('div', 'nsurge'); rise.hidden = true; panel.append(head, map, net, rise, list); box = { cregs, rise, surge: makeSurge(rise, cregs, list, () => getJSON('news/surge.json')), regs, views, map, net, web, svg, pins, list };
  new ResizeObserver(drawMap).observe(map);
}
const gitems = () => D.graph?.items || [];
const inPlace = (x) => (picked ? x.c.some((c) => picked.includes(c)) : region === 'all' || x.c.some((c) => D.countries[c]?.region === region));      // 세계정세 자료는 나라가 여럿일 수 있다
const all = () => [...(D.auto?.items || []).map((x) => ({ ...x, auto: true })), ...(D.picked?.items || []).map((x) => ({ ...x, r: D.countries[x.c]?.region }))];
const inBox = (o, [, w, e, s, n]) => { const x = wrapLon(o.lon); return x >= w && x <= e && o.lat >= s && o.lat <= n; };
const hit = (x) => (picked ? picked.includes(x.c) : region === 'all' || x.r === region);

/** 지역 네모가 화면에 꽉 차지 않고 다 들어오게 맞춘 보기: 경위도 → 화면 점 */
function view() {
  const [, w, e, s, n] = REGIONS[region], W = box.map.clientWidth || 1, H = box.map.clientHeight || 1, k = Math.min(W / (e - w), H / (n - s)), cx = (w + e) / 2, cy = (s + n) / 2;
  return { W, H, k, x0: cx - W / k / 2, y0: -cy - H / k / 2, at: (o) => [(wrapLon(o.lon) - (cx - W / k / 2)) * k, (-o.lat - (-cy - H / k / 2)) * k] };
}
function drawMap() {
  if (!box || panel.hidden || mode !== 'map') return;
  const v = view(); box.svg.setAttribute('viewBox', `${v.x0} ${v.y0} ${v.W / v.k} ${v.H / v.k}`); box.svg.setAttribute('preserveAspectRatio', 'none');
  const n = {}; for (const x of all()) if (x.c && D.countries[x.c]) n[x.c] = (n[x.c] || 0) + 1;
  const fresh = new Set(); for (const x of gitems()) for (const c of x.c) if (D.countries[c]) { n[c] = (n[c] || 0) + 1; if (x.fresh) fresh.add(c); }
  // 가까이 붙은 나라는 핀 하나로 묶는다(누르면 묶인 나라 소식을 함께 보여 준다)
  const groups = [];
  for (const [c, cnt] of Object.entries(n).sort((a, b) => b[1] - a[1])) {
    const [x, y] = v.at(D.countries[c]); if (x < 0 || y < 0 || x > v.W || y > v.H) continue;
    const g = groups.find((q) => Math.abs(q.x - x) < (v.W < 500 ? 34 : 84) && Math.abs(q.y - y) < 32);
    if (g) { g.ids.push(c); g.cnt += cnt; } else groups.push({ ids: [c], cnt, x, y });
  }
  box.pins.replaceChildren();
  for (const o of D.live) {
    const [x, y] = v.at(o); if (x < 0 || y < 0 || x > v.W || y > v.H) continue;
    const b = el('button', `nev ${o.kind}`); b.append(el('i')); b.style.left = x + 'px'; b.style.top = y + 'px'; b.title = `${o.title} · ${o.where}`; b.setAttribute('aria-label', b.title);
    b.onclick = () => { picked = null; draw(); const t = box.list.querySelector(`[data-u="${CSS.escape(o.url || o.where)}"]`); t?.scrollIntoView({ block: 'center' }); };
    box.pins.append(b);
  }
  for (const g of groups) {
    const names = g.ids.map((c) => D.countries[c].name), one = g.ids.length === 1, on = !!picked && g.ids.every((c) => picked.includes(c));
    const b = el('button', 'npin' + (one ? '' : ' many') + (g.ids.some((c) => fresh.has(c)) ? ' fresh' : ''), v.W < 500 ? String(g.cnt) : one ? `${names[0]} ${g.cnt}` : `${names[0]} 외 ${names.length - 1}곳`);
    const half = b.textContent.length * 6 + 12; b.style.left = Math.max(half, Math.min(v.W - half, g.x)) + 'px'; b.style.top = Math.max(18, Math.min(v.H - 18, g.y)) + 'px';
    b.title = names.join(' · '); b.setAttribute('aria-label', `${names.join(', ')} 소식 ${g.cnt}건`); b.setAttribute('aria-pressed', on);
    b.onclick = () => { picked = on ? null : g.ids; draw(); box.list.scrollTop = 0; }; box.pins.append(b);
  }
}
const ago = (t) => { const m = Math.max(0, Math.round((Date.now() - t) / 60e3)); return m < 1 ? '방금' : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.round(m / 60)}시간 전` : `${Math.round(m / 1440)}일 전`; };
const day = (s) => { const [, m, d] = s.split('-'); return `${+m}월 ${+d}일`; };
function link(url, text) { const a = el('a', '', text); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; }
function card(x) {
  const e = el('article', 'nitem ' + (x.kind || '')), m = el('div', 'm'), safe = /^https:\/\//.test(x.url || '');
  e.dataset.u = x.url || x.where || '';
  m.append(el('b', '', Array.isArray(x.c) ? x.c.map((c) => D.countries[c]?.name).filter(Boolean).join(' · ') || '세계' : x.kind ? x.where : D.countries[x.c]?.name || REGIONS[x.r]?.[0] || '세계'), el('span', '', x.src), el('span', '', x.date ? day(x.date) : ago(x.kind ? x.t : x.t * 1000)));
  if (x.fresh) m.prepend(el('i', 'nnew', '새 자료')); e.append(m, el('h4', '', x.title)); if (x.sum) e.append(el('p', '', x.sum));
  if (safe) { const r = el('div', 'm'); r.append(link(x.url, '원문 보기')); if (x.lang === 'en') r.append(link('https://translate.google.com/translate?sl=en&tl=ko&u=' + encodeURIComponent(x.url), '우리말로 옮겨 보기')); e.append(r); }
  return e;
}
function section(name, how, items, none) {
  const f = document.createDocumentFragment(); f.append(el('h3', '', name), el('p', 'how', how)); if (items.length) f.append(...items.map(card)); else if (none) f.append(el('p', 'nitem', none)); return f;
}
/** 세계정세 자료 한 장: 이어진 키워드와 흐름을 누르면 그래프에서 그 점을 보여 준다 */
function gcard(x) {
  const e = card({ ...x, sum: x.say }), t = el('div', 'ntags');
  for (const [k, vs] of [['f', x.f], ['k', x.k]]) for (const v of vs) { const b = el('button', k, v); b.onclick = () => goto(k, v); t.append(b); }
  if (t.children.length) e.append(t); return e;
}
const goto = (t, id) => { mode = 'graph'; node = { t, id }; onlyNew = false; if (!inView().some((x) => (t === 'c' ? x.c : t === 'k' ? x.k : x.f).includes(id))) { region = 'all'; picked = null; } draw(); box.list.scrollTop = 0; };
const inView = () => gitems().filter((x) => inPlace(x) && (!onlyNew || x.fresh));
const byNew = (a, b) => b.fresh - a.fresh || b.date.localeCompare(a.date);
const when = () => `날마다 아침 6시 40분에 모아요 · 마지막 ${day(D.graph.date)}`;
const missing = () => (loading ? '불러오는 중이에요.' : D.graphBad ? '지금은 받아 오지 못했어요. 인터넷을 확인해 주세요.' : '');

function econ(cs) {      // 고른 나라의 경제 급변
  const f = document.createDocumentFragment();
  for (const c of cs) {
    const e = D.graph?.econ?.c?.[c]; if (!e) continue; const h = el('h3', '', `${D.countries[c].name} 경제 급변`), s = el('span', 'nsev'); s.setAttribute('aria-label', `긴급도 5에서 ${e.sev}`);
    for (let i = 1; i < 6; i++) s.append(el('i', i <= e.sev ? 'on' : '')); h.append(s); f.append(h, el('p', 'how', `「세계 경제 급변 지도」 ${day(e.date)} 판에서 옮겼어요 · 동그라미는 긴급도`));
    for (const x of e.flows) f.append(card({ c: [c], src: x.src || x.cat, date: x.date, title: x.h, sum: x.d, url: x.url }));
  }
  return f;
}
function drawGraph() {
  const L = box.list, G = D.graph; if (!G) { L.append(el('h3', '', '그래프 보기'), el('p', 'how', missing())); return; }
  const items = inView(), key = [G.date, region, picked, onlyNew].join('|');
  if (box.key !== key) {
    const ids = new Set(items.map((x) => x.id)), c = new Set(items.flatMap((x) => x.c)), k = new Set(items.flatMap((x) => x.k)), f = new Set(items.flatMap((x) => x.f)), whole = region === 'all' && !picked && !onlyNew;
    box.web.set(G, (n) => (n.t === 'i' ? ids : n.t === 'c' ? c : n.t === 'k' ? k : whole ? new Set([n.id]) : f).has(n.id)); box.key = key;
  }
  if (node && !box.web.points.some((n) => n.t === node.t && n.id === node.id)) node = null;
  box.web.pick(node?.t, node?.id);
  const bar = el('div', 'nbar'), pick = el('select'), tog = el('button', '', '새 자료만 보기'); pick.setAttribute('aria-label', '나라 고르기');
  pick.append(new Option('모든 나라', '')); for (const c of [...new Set(gitems().flatMap((x) => x.c))].sort((a, b) => D.countries[a].name.localeCompare(D.countries[b].name, 'ko'))) pick.append(new Option(D.countries[c].name, c));
  pick.value = picked?.length === 1 ? picked[0] : ''; pick.onchange = () => { picked = pick.value ? [pick.value] : null; region = 'all'; node = null; draw(); };
  tog.setAttribute('aria-pressed', onlyNew); tog.onclick = () => { onlyNew = !onlyNew; node = null; draw(); }; bar.append(pick, tog); L.append(bar);
  const fresh = items.filter((x) => x.fresh);
  if (node) {
    const f = node.t === 'f' && G.flows.find((x) => x.name === node.id), mine = items.filter((x) => (node.t === 'i' ? x.id === node.id : (node.t === 'c' ? x.c : node.t === 'k' ? x.k : x.f).includes(node.id))).sort(byNew);
    const h = el('div', 'nsel'), b = el('button', '', '전체로'); b.onclick = () => { node = null; draw(); }; h.append(el('h3', '', node.t === 'i' ? '자료' : `${KIND[node.t]} · ${node.t === 'c' ? D.countries[node.id].name : node.id}`), b); L.append(h);
    if (f) L.append(flow(f)); if (node.t === 'i') {
      const kin = items.filter((x) => x.id !== node.id && mine[0] && x.k.some((k) => mine[0].k.includes(k))).sort((a, b) => b.k.filter((k) => mine[0].k.includes(k)).length - a.k.filter((k) => mine[0].k.includes(k)).length || byNew(a, b)).slice(0, 8);
      L.append(...mine.map(gcard)); if (kin.length) L.append(el('h3', '', '같은 키워드로 이어진 자료'), ...kin.map(gcard));
    } else L.append(el('p', 'how', `자료 ${mine.length}건 · 새로 들어온 자료 ${mine.filter((x) => x.fresh).length}건`), ...(node.t === 'c' ? [econ([node.id])] : []), ...mine.map(gcard));
    return;
  }
  const whole = region === 'all' && !picked; L.append(el('h3', '', whole ? '지금 세계 정세의 중심 키워드' : `${picked ? picked.map((c) => D.countries[c].name).join(' · ') : REGIONS[region][0]}의 중심 키워드`));
  L.append(el('p', 'how', `${when()} · ${whole && !onlyNew ? '최근 7일 자료에 나온 횟수' : '지금 보이는 자료에 나온 횟수'}, 주황색은 새로 들어온 몫`));
  let ws = G.words; if (!whole || onlyNew) { const m = {}; for (const x of items) for (const k of x.k) { m[k] ||= { k, n: 0, new: 0 }; m[k].n++; m[k].new += x.fresh; } ws = Object.values(m).sort((a, b) => b.n - a.n || b.new - a.new); }
  ws = ws.filter((w) => w.n).slice(0, 10); const top = ws[0]?.n || 1, ul = el('div', 'nwords');
  for (const w of ws) { const b = el('button'), r = el('span', 'b'), i = el('i'), j = el('i', 'n'), nw = Math.min(w.new, w.n); i.style.width = (w.n - nw) / top * 100 + '%'; j.style.width = nw / top * 100 + '%'; r.append(j, i); b.append(el('span', '', w.k), r, el('span', 'c', `${w.n}건`)); b.title = `새로 들어온 자료 ${nw}건${w.p == null ? '' : `, 그 앞 7일 ${w.p}건`}`; b.onclick = () => goto('k', w.k); ul.append(b); }
  L.append(ul.children.length ? ul : el('p', 'nitem', '이 자리에는 아직 이어진 자료가 없어요.'));
  if (whole && G.read) L.append(el('p', 'nread', G.read));
  if (whole && !onlyNew) { L.append(el('h3', '', '큰 흐름 4가지'), el('p', 'how', '작동은 지금 실제로 움직이는 것, 아직은 지켜보는 것이에요. Claude가 고른 후보예요.')); for (const f of G.flows) { const d = el('details', 'nflow'), s = el('summary', '', f.name); s.append(el('em', f.state === '작동' ? 'on' : '', f.state === '작동' ? '작동' : '아직')); d.append(s, flow(f)); const b = el('button', 'nlink', '그래프에서 보기'); b.onclick = () => goto('f', f.name); d.append(b); L.append(d); } }
  if (picked) L.append(econ(picked));
  L.append(el('h3', '', `새로 들어온 자료 ${fresh.length}건`), ...fresh.sort(byNew).map(gcard)); if (!whole && !onlyNew) { const old = items.filter((x) => !x.fresh).sort(byNew); if (old.length) L.append(el('h3', '', `이전 자료 ${old.length}건`), ...old.map(gcard)); }
}
function flow(f) { const e = el('div'); e.append(el('p', 'nread', f.read)); for (const b of f.branches) { const p = el('p', 'nbranch'); p.append(el('em', b.state === '작동' ? 'on' : '', b.state === '작동' ? '작동' : '아직'), el('b', '', b.name), ' ' + b.say); e.append(p); } return e; }

function draw() {
  if (!box || panel.hidden) return;
  const G = mode === 'graph', S = mode === 'surge'; box.map.hidden = G || S; box.net.hidden = !G; box.rise.hidden = !S; box.regs.hidden = S; box.cregs.hidden = !S; panel.classList.toggle('surge', S); panel.classList.toggle('graph', G); for (const b of box.views.children) b.setAttribute('aria-pressed', b.dataset.v === mode);
  for (const b of box.regs.children) b.setAttribute('aria-pressed', b.dataset.r === region);
  drawMap();
  const L = box.list, keep = L.scrollTop; L.replaceChildren();
  box.web.show(G); if (S) { box.surge.draw(); L.scrollTop = keep; return; } if (G) { drawGraph(); L.scrollTop = keep; return; }
  if (picked) { const h = el('div', 'nsel'), b = el('button', '', '모두 보기'), w = el('button', '', '그래프로 보기'); b.onclick = () => { picked = null; draw(); }; w.onclick = () => { mode = 'graph'; node = null; onlyNew = false; draw(); L.scrollTop = 0; }; h.append(el('h3', '', picked.map((c) => D.countries[c].name).join(' · ')), w, b); L.append(h); }
  const items = all().filter(hit), auto = items.filter((x) => x.auto), hand = items.filter((x) => !x.auto), none = '이 지역에는 아직 소식이 없어요.';
  if (D.graph) { const gs = gitems().filter(inPlace).sort(byNew), few = picked ? gs : gs.filter((x) => x.fresh).slice(0, 6), more = gs.length - few.length; L.append(el('h3', '', '세계정세 자료'), el('p', 'how', when()), ...(few.length ? few.map(gcard) : [el('p', 'nitem', none)])); if (more > 0) { const b = el('button', 'nlink', `그래프 보기에서 ${gs.length}건 모두 보기`); b.onclick = () => { mode = 'graph'; draw(); L.scrollTop = 0; }; L.append(b); } if (picked) L.append(econ(picked)); }
  else L.append(el('h3', '', '세계정세 자료'), el('p', 'how', missing()));
  if (D.auto) { const at = D.auto.updated * 1000, old = Date.now() - at > STALE; L.append(section('자동으로 모은 소식', `3시간마다 새로 모아요 · 마지막 ${ago(at)}${old ? ' (자동 수집이 늦어지고 있어요)' : ''}`, auto, none)); }
  else L.append(section('자동으로 모은 소식', loading ? '불러오는 중이에요.' : D.autoBad ? '아직 모인 소식이 없거나 인터넷이 끊겼어요.' : '', []));
  if (!picked) {
    const live = D.live.filter((o) => region === 'all' || inBox(o, REGIONS[region]));
    const how = D.liveAt ? `이 화면을 열 때 바로 받아요 · ${ago(D.liveAt)} 확인${D.liveBad.length ? ` · ${D.liveBad.join(', ')} 자료는 못 받았어요` : ''}` : loading ? '불러오는 중이에요.' : '지금은 받아 오지 못했어요. 인터넷을 확인해 주세요.';
    L.append(section('지금 지구', how, live, D.liveAt ? '이 지역에는 하루 안에 큰 지진이나 태풍이 없어요.' : ''));
  }
  if (D.picked) L.append(section('골라 둔 소식', `${day(D.picked.made)}에 한 번 골라 넣은 소식이에요 · 저절로 바뀌지 않아요`, hand, none));
  const foot = el('div', 'nfoot'), again = el('button', '', loading ? '받는 중' : '새로 받기'); again.disabled = loading; again.onclick = () => load(true);
  foot.append(el('p', '', '제목과 출처만 모았어요. 자세한 내용은 원문에서 확인하세요. 나라는 제목에 나온 이름으로 짐작해 표시해서 틀릴 수 있어요.'), again); L.append(foot);
  L.scrollTop = keep;
}

let first = 'game'; try { first = localStorage.getItem(PREF) === 'news' ? 'news' : 'game'; } catch { /* 처음이면 게임 */ }
if (location.hash === '#graph') mode = 'graph'; if (location.hash === '#surge') mode = 'surge';
if (location.hash === '#news' || mode !== 'map') first = 'news';
show(first);
