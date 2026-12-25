// 뜰과 공방 — 큰 탭(정보수집 · 게임)과 세계 소식 지도. 게임 규칙·저장과는 따로 돈다: 게임이 안 떠도 이 화면은 열린다.
// 소식은 세 갈래이고 화면에서 따로 보여 준다.
//   ① 자동으로 모은 소식  tools/world_news.py 가 3시간마다 만들어 world-news 가지에 올린 world.json
//   ② 골라 둔 소식        news/picked.json (사람이 한 번 모아 넣은 것. 저절로 바뀌지 않는다)
//   ③ 지금 지구           지진(미국 지질조사국) · 태풍과 화산과 홍수(나사). 탭을 열 때 이 기기가 바로 받아 온다
import { LAND } from './mapdata.js';

const AUTO = 'https://raw.githubusercontent.com/fds33133-cell/fds33133-cell.github.io/refs/heads/world-news/world.json';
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
const D = { countries: {}, auto: null, picked: null, live: [], liveAt: 0, liveBad: [], autoBad: false };
let region = 'all', picked = null, loadedAt = 0, loading = false, box = null;      // picked: 고른 나라 번호, 또는 여럿이 겹친 핀이면 번호 묶음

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
  const head = el('div', 'nhead'), regs = el('div', 'nregs'); head.append(el('h2', '', '세계 소식'), regs);
  for (const [id, [name]] of Object.entries(REGIONS)) { const b = el('button', '', name); b.dataset.r = id; b.onclick = () => { region = id; picked = null; draw(); list.scrollTop = 0; }; regs.append(b); }
  const map = el('div', 'nmap'), pins = el('div'), key = el('div', 'nkey'), list = el('div', 'nlist'); list.tabIndex = 0; list.setAttribute('aria-label', '소식 목록');
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
  let d = ''; for (const p of LAND) { for (let i = 0; i < p.length; i += 2) d += (i ? 'L' : 'M') + p[i] + ' ' + -p[i + 1]; d += 'Z'; }
  path.setAttribute('d', d); path.setAttribute('class', 'ld'); svg.setAttribute('aria-hidden', 'true'); svg.append(path);
  for (const [c, t] of [['', '소식'], ['kquake', '지진'], ['kstorm', '태풍·화산·홍수']]) key.append(el('span', c, t));
  map.append(svg, pins, key); panel.append(head, map, list); box = { regs, map, svg, pins, list };
  new ResizeObserver(drawMap).observe(map);
}
const all = () => [...(D.auto?.items || []).map((x) => ({ ...x, auto: true })), ...(D.picked?.items || []).map((x) => ({ ...x, r: D.countries[x.c]?.region }))];
const inBox = (o, [, w, e, s, n]) => { const x = wrapLon(o.lon); return x >= w && x <= e && o.lat >= s && o.lat <= n; };
const hit = (x) => (picked ? picked.includes(x.c) : region === 'all' || x.r === region);

/** 지역 네모가 화면에 꽉 차지 않고 다 들어오게 맞춘 보기: 경위도 → 화면 점 */
function view() {
  const [, w, e, s, n] = REGIONS[region], W = box.map.clientWidth || 1, H = box.map.clientHeight || 1, k = Math.min(W / (e - w), H / (n - s)), cx = (w + e) / 2, cy = (s + n) / 2;
  return { W, H, k, x0: cx - W / k / 2, y0: -cy - H / k / 2, at: (o) => [(wrapLon(o.lon) - (cx - W / k / 2)) * k, (-o.lat - (-cy - H / k / 2)) * k] };
}
function drawMap() {
  if (!box || panel.hidden) return;
  const v = view(); box.svg.setAttribute('viewBox', `${v.x0} ${v.y0} ${v.W / v.k} ${v.H / v.k}`); box.svg.setAttribute('preserveAspectRatio', 'none');
  const n = {}; for (const x of all()) if (x.c && D.countries[x.c]) n[x.c] = (n[x.c] || 0) + 1;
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
    const b = el('button', 'npin' + (one ? '' : ' many'), v.W < 500 ? String(g.cnt) : one ? `${names[0]} ${g.cnt}` : `${names[0]} 외 ${names.length - 1}곳`);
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
  m.append(el('b', '', x.kind ? x.where : D.countries[x.c]?.name || REGIONS[x.r]?.[0] || '세계'), el('span', '', x.src), el('span', '', x.date ? day(x.date) : ago(x.kind ? x.t : x.t * 1000)));
  e.append(m, el('h4', '', x.title)); if (x.sum) e.append(el('p', '', x.sum));
  if (safe) { const r = el('div', 'm'); r.append(link(x.url, '원문 보기')); if (x.lang === 'en') r.append(link('https://translate.google.com/translate?sl=en&tl=ko&u=' + encodeURIComponent(x.url), '우리말로 옮겨 보기')); e.append(r); }
  return e;
}
function section(name, how, items, none) {
  const f = document.createDocumentFragment(); f.append(el('h3', '', name), el('p', 'how', how)); if (items.length) f.append(...items.map(card)); else if (none) f.append(el('p', 'nitem', none)); return f;
}
function draw() {
  if (!box || panel.hidden) return;
  for (const b of box.regs.children) b.setAttribute('aria-pressed', b.dataset.r === region);
  drawMap();
  const L = box.list, keep = L.scrollTop; L.replaceChildren();
  if (picked) { const h = el('div', 'nsel'), b = el('button', '', '모두 보기'); b.onclick = () => { picked = null; draw(); }; h.append(el('h3', '', picked.map((c) => D.countries[c].name).join(' · ')), b); L.append(h); }
  const items = all().filter(hit), auto = items.filter((x) => x.auto), hand = items.filter((x) => !x.auto), none = '이 지역에는 아직 소식이 없어요.';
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
if (location.hash === '#news') first = 'news';
show(first);
