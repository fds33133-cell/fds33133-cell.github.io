// 뜰과 공방 3D — 판(인벤토리·메뉴)·실내·누르기. 3D 월드는 world3d.js, 규칙은 rules.js, 자료는 data.js.
import * as R from './rules.js';
import { createWorld } from './world3d.js';
import { createRoom } from './room3d.js';
import { loadState } from './assets.js';
import { sfx, isMuted, setMuted } from './sound.js';
import * as T from './travel.js';
import * as DB from './store.js';
import * as BK from './backup.js';
import { createTravelUI } from './travel_ui.js';
import { PLANTS, ITEMS, FACTORIES, BUILDINGS, FURNITURE, WALLS, FLOORS, WORLD, REGIONS, SEASONS, ORDER_BONUS, BOOK_REWARDS, ACHIEVEMENTS, PALS } from './data.js';

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let S = R.newGame();                 // 번호를 넣기 전에는 빈 뜰을 보여 준다(저장하지 않는다)
let PID = null;                      // 들어온 번호(전화번호 뒷자리 네 자리). 저장은 번호마다 따로 한다(store.js)
let V = null;                        // 구경하는 섬(식물원·낚시터)의 상태. 없으면 내 뜰
const WS = () => V || S;             // 3D 월드에 보이는 상태
const ui = {
  inv: false, menu: false,
  invTab: 'seed', menuTab: 'order',
  hand: null,          // { kind: 'seed' | 'build' | 'furn' | 'shovel', id, sub }
  room: null,          // 들어가 있는 방 id
  sel: null,           // 고른 칸 { x, y }
};

const EXAMPLE = '0000';      // 모두가 보는 배치 예시: 모든 땅을 열고 화풍 가이드대로 꾸민 뜰(저장하지 않는다)
function save() { if (PID && PID !== EXAMPLE) DB.save(PID, R.serialize(S, Date.now())); }
/** 그 번호의 뜰을 불러온다. 처음 쓰는 번호면 새 뜰 */
function login(id) {
  save(); PID = id;
  if (id === EXAMPLE) {      // 예시 뜰은 매번 새로 만든다: 오늘이 봄 첫날
    import('../dev/showcase.js').then(({ build }) => {
      if (PID !== EXAMPLE) return;
      const { s } = build(0, true); s.day = R.dayOf(Date.now()); s.day0 = s.day; S = R.deserialize(R.serialize(s, Date.now()), Date.now()); S.loginGot = true; S.news = [];
      ui.hand = ui.room = ui.sel = null; ui.inv = ui.menu = false; setV(null, false); render(); sig = signature();
      toast('0000은 모두가 참고하는 배치 예시예요. 둘러보고 고쳐 봐도 저장되지 않아요.');
    }).catch(() => toast('배치 예시를 불러오지 못했어요.', true));
    return;
  }
  const t = DB.load(id); let fresh = !t;
  try { S = t ? R.deserialize(t, Date.now()) : R.newGame(); } catch { S = R.newGame(); fresh = true; }
  ui.hand = ui.room = ui.sel = null; ui.inv = ui.menu = false; setV(null, false);
  const day = R.syncDay(S, Date.now()); save(); render(); sig = signature();
  toast(fresh ? `${id}번으로 새 뜰을 시작합니다.` : `${id}번 뜰을 불러왔습니다.`);
  if (day || !S.loginGot) dailyModal();
}
/** 감상 모드를 켜고 끈다: 단추를 모두 숨기고 뜰 한 곳을 내려다본다 */
function setTour(on) { if (!W) return; if (on) { ui.inv = ui.menu = false; ui.hand = null; ui.sel = null; render(); } W.tour(on); document.body.classList.toggle('tour', W.touring); }
/** 구경하는 섬으로 가거나(v) 내 뜰로 돌아온다(null) */
function setV(v, draw = true) {
  V = v; document.body.classList.toggle('visiting', !!v); document.body.classList.toggle('fishing', v?.visit.kind === 'sea');
  if (W) { setTour(false); W.view(null); W.fishing(false); W.setPaused(false); W.reset(); }
  if (draw) render();
}

// ── 그림 ──
const sprite = (key, name, extra = '') => `<img class="spr" src="img/${key}.webp" alt="${esc(name)}" data-fb="${esc(name)}" draggable="false" ${extra}>`;
document.addEventListener('error', (e) => {           // 그림이 없으면 이름표로 대신한다
  const im = e.target; if (!(im instanceof HTMLImageElement) || !im.dataset.fb) return;
  const sp = document.createElement('span'); sp.className = 'fb'; sp.textContent = im.dataset.fb; im.replaceWith(sp);
}, true);
const ICON = {   // 수확물·재료 아이콘은 코드로 그린다
  flower: '<circle cx="12" cy="7" r="4" fill="#e8799a"/><circle cx="7" cy="12" r="4" fill="#ef93ad"/><circle cx="17" cy="12" r="4" fill="#ef93ad"/><circle cx="12" cy="17" r="4" fill="#e8799a"/><circle cx="12" cy="12" r="3" fill="#f4c542"/>',
  fodder: '<path d="M5 21 8 6l3 15zM10 21l3-17 3 17zM15 21l3-12 2 12z" fill="#7fb24a"/>',
  log: '<rect x="3" y="8" width="16" height="9" rx="4" fill="#9a6a3c"/><ellipse cx="19" cy="12.5" rx="3" ry="4.5" fill="#e3c08a"/><ellipse cx="19" cy="12.5" rx="1.2" ry="2" fill="#b98a55"/>',
  stone: '<path d="M4 17 7 8l7-3 6 6-2 7z" fill="#9aa0a6"/><path d="M7 8l7-3 1 6-6 2z" fill="#c3c8cd"/>',
  wood: '<rect x="3" y="5" width="18" height="4" rx="1" fill="#d9a865"/><rect x="3" y="10" width="18" height="4" rx="1" fill="#c9954f"/><rect x="3" y="15" width="18" height="4" rx="1" fill="#b98440"/>',
  leather: '<path d="M6 4h4l2 2 2-2h4l2 5-2 3 2 4-3 4h-3l-2-2-2 2H7l-3-4 2-4-2-3z" fill="#a8663a"/>',
  marble: '<rect x="4" y="5" width="16" height="14" rx="2" fill="#f1f1ee"/><path d="M5 9c4 2 6-2 10 1s3 5 5 4M7 18c2-3 5-2 7-5" stroke="#b9bcc4" stroke-width="1.2" fill="none"/>',
  berry: '<path d="M12 21c-5-2-8-6-7-10 1-3 4-3 7-1 3-2 6-2 7 1 1 4-2 8-7 10z" fill="#d9453d"/><path d="M8 8l4-4 4 4-4 1z" fill="#5f9a4a"/>',
  cotton: '<circle cx="9" cy="11" r="5" fill="#fff" stroke="#d8d4c8"/><circle cx="15" cy="11" r="5" fill="#fff" stroke="#d8d4c8"/><circle cx="12" cy="8" r="5" fill="#fff" stroke="#d8d4c8"/><path d="M8 16l4 5 4-5z" fill="#8a6742"/>',
  grain: '<path d="M12 22V8" stroke="#c9972a" stroke-width="2"/><ellipse cx="12" cy="5" rx="2.4" ry="3.4" fill="#e8bd4a"/><ellipse cx="8.5" cy="9" rx="2.2" ry="3.2" fill="#e8bd4a"/><ellipse cx="15.5" cy="9" rx="2.2" ry="3.2" fill="#e8bd4a"/><ellipse cx="8.5" cy="14.5" rx="2.2" ry="3.2" fill="#e8bd4a"/><ellipse cx="15.5" cy="14.5" rx="2.2" ry="3.2" fill="#e8bd4a"/>',
  pumpkin: '<ellipse cx="12" cy="14" rx="9" ry="7" fill="#e8853a"/><ellipse cx="12" cy="14" rx="4" ry="7" fill="#f09a4d"/><path d="M11 7c0-3 1-4 3-4v3z" fill="#5f9a4a"/>',
  fabric: '<rect x="4" y="6" width="16" height="12" rx="2" fill="#8fc3e8"/><path d="M4 10h16M4 14h16M9 6v12M15 6v12" stroke="#fff" stroke-width="1" opacity=".7"/>',
  dye: '<path d="M7 9h10l-1 11H8z" fill="#c9c2b0"/><ellipse cx="12" cy="9" rx="5" ry="2" fill="#d9453d"/><path d="M10 4h4v4h-4z" fill="#8a6742"/>',
  star: '<path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z" fill="#f0b429" stroke="#c9872a" stroke-width="1"/>',
  bag: '<path d="M5 9h14l1.5 11a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" fill="#fff"/><path d="M8 9V7a4 4 0 0 1 8 0v2" stroke="#fff" stroke-width="2.2" fill="none"/><rect x="9" y="13" width="6" height="4" rx="1" fill="#5f9a4a"/>',
  menu: '<rect x="3" y="3" width="8" height="8" rx="2" fill="#fff"/><rect x="13" y="3" width="8" height="8" rx="2" fill="#fff"/><rect x="3" y="13" width="8" height="8" rx="2" fill="#fff"/><rect x="13" y="13" width="8" height="8" rx="2" fill="#fff"/>',
  gear: '<circle cx="12" cy="12" r="8" fill="#8a8f96"/><circle cx="12" cy="12" r="3.2" fill="#fff"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4M4.2 4.2l2.8 2.8M17 17l2.8 2.8M4.2 19.8L7 17M17 7l2.8-2.8" stroke="#8a8f96" stroke-width="2.6"/>',
  gem: '<path d="M6 4h12l4 6-10 11L2 10z" fill="#5cc8e8"/><path d="M6 4l3 6h6l3-6M2 10h20M9 10l3 11 3-11" stroke="#fff" stroke-width="1" fill="none" opacity=".8"/>',
  pot: '<path d="M6 12h12l-1.6 9H7.6z" fill="#c9785f"/><rect x="5" y="10" width="14" height="3" rx="1" fill="#b5654d"/><circle cx="8.5" cy="6.5" r="3" fill="#e8799a"/><circle cx="15.5" cy="6.5" r="3" fill="#f4c542"/><circle cx="12" cy="4.5" r="3" fill="#a07bd6"/><path d="M12 7v4" stroke="#5f9a4a" stroke-width="1.6"/>',
  coin: '<circle cx="12" cy="12" r="9" fill="#f0c040"/><circle cx="12" cy="12" r="6" fill="none" stroke="#c9972a" stroke-width="1.5"/>',
};
const icon = (id) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICON[id] || ''}</svg>`;
const fmt = (sec) => { sec = Math.max(0, Math.ceil(sec)); const m = Math.floor(sec / 60), s = sec % 60; return m ? (s ? `${m}분 ${s}초` : `${m}분`) : `${s}초`; };
const costText = (cost) => Object.entries(cost).map(([k, n]) => `<span class="need ${(S.items[k] || 0) >= n ? '' : 'lack'}">${icon(k)}${ITEMS[k].name} ${n}</span>`).join(' ');

// ── 알림 ──
let toastT;
// ── 백업: 파일 · 코드로 내보내고 되살린다(서버 없음) ──
let bkPending = null;
const modal = (html) => { $('modal').innerHTML = `<div class="box bk">${html}</div>`; $('modal').hidden = false; };
async function backupOut(file) {
  const code = await BK.encode(R.serialize(S, Date.now())), day = new Date().toISOString().slice(0, 10);
  if (file) { BK.download(code, `뜰과공방_${PID || '뜰'}_${day}.txt`); toast('백업 파일을 내려받았어요. 다른 폰에서는 「백업 불러오기」로 고르면 됩니다.'); return; }
  modal(`<h2>백업 코드</h2><p>${PID}번 뜰 · ${day} · ${code.length.toLocaleString()}글자. 복사해서 카톡 · 메모에 붙여 두세요.</p><textarea id="bk-text" rows="5" readonly>${code}</textarea><p><button data-a="bk-copy">복사하기</button> <button data-a="close">닫기</button></p>`);
}
async function backupIn(code) {
  const text = await BK.decode(code); let s = null;
  try { s = text && R.deserialize(text, Date.now()); } catch { s = null; }
  if (!s) { toast('백업을 알아볼 수 없어요. 코드를 빠짐없이 붙여 넣었는지 확인해 주세요.', true); return; }
  bkPending = s;
  modal(`<h2>이 백업으로 바꿀까요?</h2><p>백업: ${s.level}단계 · 땅 ${s.owned.length}곳 · 동전 ${s.money.toLocaleString()}</p><p>지금 ${PID}번 뜰(${S.level}단계)은 이 백업으로 바뀝니다.</p><button data-a="bk-yes" class="danger">바꾸기</button> <button data-a="close">그만두기</button>`);
}
function toast(msg, bad) { const t = $('toast'); t.textContent = msg; t.className = 'on' + (bad ? ' bad' : ''); clearTimeout(toastT); toastT = setTimeout(() => { t.className = ''; }, 2200); }
// 진동: 휴대폰에서 눌렀다는 느낌을 준다. 설정에서 끌 수 있다
let vib = DB.pref.get('vib') !== '0';
const buzz = (p) => { if (vib) try { navigator.vibrate?.(p); } catch { /* 진동이 없는 기기 */ } };
function act(res, snd = 'place') { if (res.msg) toast(res.msg, !res.ok); sfx(res.ok ? snd : 'error'); buzz(res.ok ? 12 : [18, 40, 18]); if (res.ok) { const up = R.levelUp(S); save(); render(); if (up) levelModal(); } return res.ok; }

function levelModal() {
  sfx('level');
  const lv = S.level; ui.daily = false;
  const list = (obj, label) => Object.values(obj).filter((d) => d.lv === lv).map((d) => `${label} ${d.name}`);
  const news = [...PALS.filter((p) => p.lv === lv).map((p) => `정원 친구 ${p.name}이(가) 놀러 왔어요`), ...list(PLANTS, '씨앗'), ...list(FACTORIES, '공장'), ...list(BUILDINGS, '건물'), ...list(FURNITURE, '가구'), ...WALLS.filter((d) => d.lv === lv).map((d) => `벽 ${d.name}`), ...FLOORS.filter((d) => d.lv === lv).map((d) => `바닥 ${d.name}`)];
  $('modal').innerHTML = `<div class="box"><h2>${lv}단계가 되었습니다</h2><p>${news.length ? '새 것이 열렸습니다.' : '땅을 더 사고 건물을 늘려 더 꾸며 보세요.'}</p>${news.length ? `<p class="small">새로 열린 것</p><ul>${news.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}<button data-a="close">계속하기</button></div>`;
  $('modal').hidden = false;
}

// ── 윗줄 ──
function renderTop() {
  const sc = R.score(S), goal = R.nextGoal(S), sn = R.season(S);
  const pct = (v, need) => goal == null ? 100 : Math.max(0, Math.min(100, v / Math.max(1, need) * 100));
  $('top').innerHTML = `
    <h1>뜰과 공방</h1>
    <div class="stat" title="동전">${icon('coin')}<b id="money">${S.money}</b></div>
    <div class="stat" title="별: 오늘의 주문·도감·업적·출석에서 얻습니다">${icon('star')}<b>${S.stars}</b></div>
    <div class="stat" title="보석: 희귀 꽃과 희귀 가구에 씁니다. 하루 주문을 다 채우거나 단계가 오르면 얻습니다">${icon('gem')}<b>${S.gems}</b></div>
    <div class="chip season ${sn.id}" title="실제 7일마다 계절이 바뀝니다. 제철 식물은 빨리 자랍니다">${sn.name} ${R.seasonDay(S)}일</div>
    <div class="goal" title="꾸밈 점수와 별이 함께 차면 다음 단계가 열립니다">
      <span>${S.level}단계${goal == null ? ' · 끝 단계' : ` · 꾸밈 <b>${sc}</b>/${goal.score} · 별 <b>${S.stars}</b>/${goal.stars}`}</span>
      <div class="bar"><i style="width:${pct(sc, goal?.score)}%"></i></div><div class="bar gold"><i style="width:${pct(S.stars, goal?.stars)}%"></i></div>
    </div>
    <button class="chip ${S.speed > 1 ? 'on' : ''}" data-a="speed" title="시험용: 식물과 공장의 시간이 빨리 갑니다(날짜와 주문은 그대로)">빠르기 ${S.speed}배</button>`;
}

// ── 오늘의 주문 · 도감 ──
const seasonName = (id) => SEASONS.find((x) => x.id === id).name;
function ordersHTML() {
  const done = S.orders.filter((o) => o.done).length;
  const login = S.loginGot ? `<div class="row"><span class="nm">출석<small>연속 ${S.streak}일째 · 오늘 상은 받았습니다</small></span><span class="lock">받음</span></div>`
    : `<div class="row held"><span class="nm">출석 상<small>연속 ${S.streak}일째</small></span><button class="mini buy" data-a="login">받기</button></div>`;
  const rows = S.orders.map((o, i) => {
    const have = (o.kind === 'furn' ? S.furn[o.id] : S.items[o.id]) || 0, th = o.kind === 'furn' ? sprite(o.id, FURNITURE[o.id].name) : icon(o.id);
    return `<div class="row ${o.done ? 'locked' : ''}"><span class="th">${th}</span><span class="nm">${R.orderName(o)} ${o.n}개<small>가진 것 ${have} · ${icon('coin')}${o.money} ${icon('star')}${o.stars}</small></span>${o.done ? '<span class="lock">채움</span>' : `<button class="mini buy" data-a="deliver" data-i="${i}" ${R.canDeliver(S, o) ? '' : 'disabled'}>내기</button>`}</div>`;
  }).join('');
  return `<p class="sec">${R.season(S).name} ${R.seasonDay(S)}일 · 오늘의 주문 ${done}/${S.orders.length}</p>${login}${rows}
    <p class="hint">${S.ordersBonus ? '오늘 주문을 다 채웠습니다. 내일 새 주문이 옵니다.' : `다 채우면 덤으로 동전 ${ORDER_BONUS.money}, 별 ${ORDER_BONUS.stars}. 주문은 날마다 새로 옵니다.`}</p>`;
}
function bookHTML() {
  const tab = ui.bookTab, head = `<div class="subtabs">${[['plant', '식물 도감'], ['fish', '물고기 도감'], ['etc', '수집']].map(([k, n]) => `<button class="${tab === k ? 'on' : ''}" data-a="booktab" data-id="${k}">${n}</button>`).join('')}</div>`;
  if (tab === 'plant') return head + TU.plantBookHTML();
  if (tab === 'fish') return head + TU.fishBookHTML();
  const cell = (key, name, got) => `<span class="bk ${got ? 'got' : ''}" title="${got ? esc(name) : '아직 없음'}">${got ? sprite(key, name) : '?'}</span>`;
  const next = BOOK_REWARDS[S.bookGot], n = R.bookCount(S), tot = R.bookTotal();
  const grid = (title, defs, got) => `<p class="sec">${title} ${Object.keys(got).length}/${Object.keys(defs).length}</p><div class="bkgrid">${Object.entries(defs).map(([id, d]) => cell(id, d.name, got[id])).join('')}</div>`;
  const ach = ACHIEVEMENTS.map((a) => `<div class="row ${S.ach[a.id] ? '' : 'locked'}"><span class="nm">${a.name}<small>${Math.min(S.counts[a.count], a.need)}/${a.need} · ${icon('star')}${a.stars}</small></span>${S.ach[a.id] ? '<span class="lock">이룸</span>' : ''}</div>`).join('');
  return head + `<p class="sec">모은 것 ${n}/${tot}${next ? ` · 다음 상 ${Math.ceil(next.at * tot)}개에서 ${icon('star')}${next.stars}` : ' · 다 모았습니다'}</p><div class="bar"><i style="width:${n / tot * 100}%"></i></div>
    ${grid('거둔 식물', PLANTS, S.book.plant)}${grid('지은 건물', BUILDINGS, S.book.build)}${grid('만든 가구', FURNITURE, S.book.furn)}
    ${TU.stampsHTML()}<p class="sec">업적 ${Object.keys(S.ach).length}/${ACHIEVEMENTS.length}</p>${ach}`;
}
/** 새 날이 되면 띄운다 */
function dailyModal() {
  const sn = R.season(S), first = R.seasonDay(S) === 1 && S.counts.days > 1;
  const seasonal = Object.values(PLANTS).filter((p) => p.season === sn.id && p.lv <= S.level).map((p) => p.name);
  $('modal').innerHTML = `<div class="box"><h2>${sn.name} ${R.seasonDay(S)}일</h2>
    ${first ? `<p><b>${sn.name}</b>이 왔습니다.</p>` : ''}
    <p>연속 <b>${S.streak}일째</b> 출석입니다. 오늘의 주문 ${S.orders.length}개가 새로 왔습니다.</p>
    ${seasonal.length ? `<p class="small">제철 식물: ${seasonal.join(', ')}</p>` : ''}
    ${S.counts.days <= 1 && S.clock < 30 ? '<ol class="small howto"><li>왼쪽 위 <b>인벤토리</b>에서 씨앗을 고릅니다.</li><li><b>빈 땅을 누르면</b> 그 자리에 심습니다. 걷기는 조이스틱으로 합니다.</li><li>꽃이 피면 거두고, 꽃 세 송이로 <b>꽃 화단</b>을 만들어 뜰을 꾸밉니다.</li></ol>' : ''}
    <button data-a="login-close">출석 상 받기</button></div>`;
  $('modal').hidden = false;
}

// ── 떠 있는 단추와 큰 판 ──
// 닫혀 있을 때는 화면 위에 큰 단추 하나만 떠 있다. 누르면 그 안의 갈래가 단추로 펼쳐지고, 고른 갈래의 내용이 큰 판에 나온다.
const CAT_ICON = {
  seed: () => sprite('rose', ''), item: () => icon('log'), furn: () => sprite('chair', ''),
  order: () => icon('star'), shop: () => icon('coin'), build: () => sprite('cottage', ''), craft: () => icon('wood'), pot: () => icon('pot'), book: () => sprite('books', ''), etc: () => icon('gear'),
};
function panelHTML(p, label, glyph, badge, tabs, cur, body) {
  const open = ui[p], title = tabs.find(([k]) => k === cur)?.[1] || label;
  return `<button class="fab" data-a="toggle" data-p="${p}" aria-expanded="${open}" aria-label="${label} ${open ? '닫기' : '열기'}">${open ? '<span class="x">✕</span>' : icon(glyph)}<em>${open ? '닫기' : label}</em>${!open && badge ? `<i class="badge">${badge}</i>` : ''}</button>
    <div class="cats">${tabs.map(([k, n]) => `<button class="${cur === k ? 'on' : ''}" data-a="tab" data-p="${p}" data-id="${k}"><span class="ci">${CAT_ICON[k]()}</span>${n}</button>`).join('')}</div>
    <section class="sheet" aria-label="${label}"><h2>${title}<button data-a="toggle" data-p="${p}" aria-label="닫기">✕</button></h2><div class="list">${body}</div></section>`;
}

// ── 왼쪽: 인벤토리 ──
function renderInv() {
  const el = $('inv'); el.classList.toggle('open', ui.inv);
  const tabs = [['seed', '씨앗'], ['item', '수확물·재료'], ['furn', '가구']];
  let body = '';
  if (ui.invTab === 'seed') {
    const rows = Object.entries(S.seeds).map(([id, n]) => `<button class="row ${ui.hand?.kind === 'seed' && ui.hand.id === id ? 'held' : ''}" data-a="hold" data-kind="seed" data-id="${id}"><span class="th">${sprite(id, PLANTS[id].name)}</span><span class="nm">${PLANTS[id].name} 씨앗<small>${PLANTS[id].rare ? `희귀 · ${fmt(PLANTS[id].grow)} 뒤 피어 계속 핌 · 꾸밈 +${PLANTS[id].deco}` : `${fmt(PLANTS[id].grow)} 뒤 ${ITEMS[PLANTS[id].crop].name} ${PLANTS[id].n}`}</small></span><b>${n}</b></button>`);
    body = rows.join('') || '<p class="empty">씨앗이 없습니다. 오른쪽 메뉴의 가게에서 삽니다.</p>';
    body += '<p class="hint">씨앗을 누른 다음 빈 땅을 누르면 심습니다.</p>';
  } else if (ui.invTab === 'item') {
    const rows = Object.entries(S.items).map(([id, n]) => `<div class="row"><span class="th">${icon(id)}</span><span class="nm">${ITEMS[id].name}<small>하나에 ${ITEMS[id].sell}동전</small></span><b>${n}</b><button class="mini" data-a="sell" data-id="${id}" data-n="1">팔기</button><button class="mini" data-a="sell" data-id="${id}" data-n="${n}">모두</button></div>`);
    body = rows.join('') || '<p class="empty">아직 거둔 것이 없습니다.</p>';
  } else {
    const rows = Object.entries(S.furn).map(([id, n]) => `<button class="row ${ui.hand?.kind === 'furn' && ui.hand.id === id ? 'held' : ''}" data-a="hold" data-kind="furn" data-id="${id}"><span class="th">${sprite(id, FURNITURE[id].name)}</span><span class="nm">${FURNITURE[id].name}<small>꾸밈 +${FURNITURE[id].deco}</small></span><b>${n}</b></button>`);
    body = rows.join('') || '<p class="empty">만든 가구가 없습니다. 오른쪽 메뉴의 공방에서 만듭니다.</p>';
    body += '<p class="hint">가구를 누른 다음 건물 안의 빈 바닥이나 밖의 빈 땅을 누르면 놓습니다. 화단·돌 길·울타리는 밖에만 놓습니다.</p>';
  }
  const total = Object.values(S.seeds).reduce((a, b) => a + b, 0) + Object.values(S.items).reduce((a, b) => a + b, 0) + Object.values(S.furn).reduce((a, b) => a + b, 0);
  el.innerHTML = panelHTML('inv', '인벤토리', 'bag', total, tabs, ui.invTab, body);
}

// ── 오른쪽: 메뉴 ──
function lockTag(lv) { return lv > S.level ? `<span class="lock">${lv}단계</span>` : ''; }
function renderMenu() {
  const el = $('menu'); el.classList.toggle('open', ui.menu);
  const todo = (!S.loginGot ? 1 : 0) + S.orders.filter((o) => R.canDeliver(S, o)).length;
  const tabs = [['order', '주문'], ['shop', '가게'], ['build', '짓기'], ['craft', '공방'], ['pot', '원예'], ['book', '도감'], ['etc', '설정']];
  let body = '';
  if (ui.menuTab === 'shop') {
    const seedRow = (([id, p]) => `<div class="row ${p.lv > S.level ? 'locked' : ''}"><span class="th">${sprite(id, p.name)}</span><span class="nm">${p.name} 씨앗${p.season ? ` <em class="${p.season === R.season(S).id ? '' : 'off'}">${seasonName(p.season)}${p.season === R.season(S).id ? ' 제철' : ''}</em>` : ''}<small>${p.rare ? `${fmt(p.grow)} 뒤 피어 계속 핌 · 꾸밈 +${p.deco}` : `${fmt(p.grow)} · ${ITEMS[p.crop].name} ${p.n} · 꾸밈 +${p.deco}`}</small></span>${lockTag(p.lv) || `<button class="mini buy" data-a="buyseed" data-id="${id}" ${(p.rare ? S.gems < p.gems : S.money < p.seed) ? 'disabled' : ''}>${p.rare ? icon('gem') + p.gems : icon('coin') + p.seed}</button>`}</div>`);
    const all = Object.entries(PLANTS);
    body = '<p class="sec">희귀 꽃 (보석)</p>' + all.filter(([, p]) => p.rare).map(seedRow).join('') + '<p class="sec">씨앗</p>' + all.filter(([, p]) => !p.rare).map(seedRow).join('');
    body += `<div class="row"><span class="th">${icon('stone')}</span><span class="nm">돌<small>대리석 공장의 재료</small></span><button class="mini buy" data-a="buyitem" data-id="stone" ${S.money < ITEMS.stone.buy ? 'disabled' : ''}>${icon('coin')}${ITEMS.stone.buy}</button></div>`;
  } else if (ui.menuTab === 'build') {
    const row = (kind, id, d, desc) => `<button class="row ${d.lv > S.level ? 'locked' : ''} ${ui.hand?.kind === 'build' && ui.hand.id === id ? 'held' : ''}" data-a="hold" data-kind="build" data-sub="${kind}" data-id="${id}" ${d.lv > S.level ? 'disabled' : ''}><span class="th">${sprite(id, d.name)}</span><span class="nm">${d.name}<small>${desc}</small></span>${lockTag(d.lv) || `<span class="price ${S.money < d.cost ? 'lack' : ''}">${icon('coin')}${d.cost}</span>`}</button>`;
    body = '<p class="sec">공장</p>' + Object.entries(FACTORIES).map(([id, f]) => row('factory', id, f, `${ITEMS[f.input].name} ${f.need} → ${ITEMS[f.output].name} 1 · ${fmt(f.time)}`)).join('')
      + '<p class="sec">건물</p>' + Object.entries(BUILDINGS).map(([id, b]) => row('building', id, b, `방 ${b.room[0]}×${b.room[1]}칸 · 꾸밈 +${b.deco}`)).join('')
      + `<p class="sec">도구</p><button class="row ${ui.hand?.kind === 'shovel' ? 'held' : ''}" data-a="hold" data-kind="shovel" data-id="shovel"><span class="th tool">삽</span><span class="nm">치우기<small>식물·빈 공장·빈 건물을 치웁니다</small></span></button>`
      + '<p class="hint">고른 다음 빈 땅을 누르면 짓습니다.</p>';
  } else if (ui.menuTab === 'craft') {
    body = Object.entries(FURNITURE).map(([id, f]) => `<div class="row ${f.lv > S.level ? 'locked' : ''}"><span class="th">${sprite(id, f.name)}</span><span class="nm">${f.name} <em>+${f.deco}</em><small>${costText(f.cost)}${f.gems ? ` <span class="need ${S.gems >= f.gems ? '' : 'lack'}">${icon('gem')}보석 ${f.gems}</span>` : ''}${f.garden ? ' · 밖에 놓음' : ''}</small></span>${lockTag(f.lv) || (f.season && f.season !== R.season(S).id ? `<span class="lock">${seasonName(f.season)}에만</span>` : `<button class="mini" data-a="craft" data-id="${id}" ${R.canCraft(S, id) ? '' : 'disabled'}>만들기</button>`)}</div>`).join('')
      + '<p class="hint">같은 재료 가구를 한 방에 3개 넘게 놓으면 꾸밈 +5.</p>';
  } else if (ui.menuTab === 'pot') { body = TU.potHTML(); } else if (ui.menuTab === 'order') { body = ordersHTML(); } else if (ui.menuTab === 'book') { body = bookHTML(); } else {
    body = `<div class="help"><p><b>하는 법</b></p><ol><li><b>걷기는 조이스틱</b>(PC는 방향키), <b>일은 땅을 눌러서</b> 합니다. 씨앗을 들고 빈 땅을 누르면 심고, 다 자란 것을 누르면 거두고, 심은 것을 누른 뒤 「땅 되돌리고 씨앗 받기」를 누르면 빈 땅으로 돌아가고 씨앗이 돌아옵니다. 화면을 끌면 돌려 봅니다.</li><li>씨앗을 심고 기다렸다가 거둡니다.</li><li>공장에 넣어 목재·가죽·대리석을 만듭니다.</li><li>공방에서 가구를 만들어 건물 안에 놓습니다.</li><li>날마다 오는 주문 5개를 채우면 동전과 별을 받습니다. 꾸밈 점수와 별이 함께 차면 단계가 오르고 새 것이 열립니다.</li><li>실제 7일마다 계절이 바뀝니다. 제철 식물은 빨리 자라고, 계절 가구는 그 계절에만 만듭니다.</li><li>뜰도 꾸밉니다. 꽃 화단·돌 길·울타리는 처음부터 만들 수 있고, 가구도 밖에 놓을 수 있습니다. 보석으로 사는 희귀 꽃은 한번 피면 계속 피어 있습니다.</li><li>안개 낀 땅은 동전으로 삽니다.</li><li>작은 지도 아래 「세계」를 누르면 세계지도가 열립니다. 나라를 골라 식물원을 구경하고, 바다를 골라 블럭 맞추기 낚시를 합니다(낚시 화면의 「?」를 누르면 아이템 블럭과 잠금 배경 설명이 나옵니다).</li><li>「원예」에서 길러 본 식물을 한 화분에 섞어 보고, 마음에 들면 만들어 뜰에 놓습니다.</li><li>조이스틱·방향키(WASD)로 걷고 「하기」(스페이스)로 앞 칸에 일합니다. 땅을 누르면 걸어가서 일하고, 이어 누르면 차례로 합니다. 화면을 끌거나 Q·E로 돌려 보고 휠로 당깁니다.</li></ol><p class="small">게임은 이 브라우저에 저장됩니다(폰을 바꿀 때는 아래 「백업」). 닫아 둔 동안에도 식물과 공장은 하루치까지 진행됩니다.</p></div>
      <button class="row" data-a="speed"><span class="nm">빠르기 바꾸기<small>지금 ${S.speed}배 (1 → 10 → 60배)</small></span></button>
      <button class="row" data-a="vib"><span class="nm">진동 ${vib ? '끄기' : '켜기'}<small>지금 ${vib ? '켜짐' : '꺼짐'} · 휴대폰에서 눌렀을 때 짧게 떱니다</small></span></button>
      ${installEvt ? '<button class="row held" data-a="install"><span class="nm">홈 화면에 설치<small>앱처럼 전체 화면으로 열립니다</small></span></button>' : ''}
      <button class="row" data-a="mute"><span class="nm">소리 ${isMuted() ? '켜기' : '끄기'}<small>지금 ${isMuted() ? '꺼짐' : '켜짐'}</small></span></button>
      <p class="sec">백업 (폰을 바꿔도 이어 하기)</p>
      <button class="row" data-a="bk-file"><span class="nm">파일로 내보내기<small>뜰을 파일 하나로 이 폰에 내려받습니다(다운로드 · 파일 앱)</small></span></button>
      <button class="row" data-a="bk-code"><span class="nm">코드로 복사하기<small>긴 글자 코드를 복사해 카톡 · 메모에 붙여 둡니다</small></span></button>
      <button class="row" data-a="bk-open"><span class="nm">백업 불러오기<small>파일이나 코드로 지금 번호(${PID || '-'}번)의 뜰을 되살립니다</small></span></button>
      <p class="small">아이폰 Safari는 7일 넘게 안 열면 저장을 지울 수 있어요. 홈 화면에 추가해 두거나 가끔 백업해 두세요.</p>
      <button class="row" data-a="relogin"><span class="nm">다른 번호로 바꾸기<small>지금 ${PID || '-'}번 · 전화번호 뒷자리마다 뜰이 따로 저장됩니다</small></span></button>
      <button class="row danger" data-a="reset"><span class="nm">처음부터 다시<small>저장된 뜰을 지웁니다</small></span></button>`;
  }
  el.innerHTML = panelHTML('menu', '메뉴', 'menu', todo, tabs, ui.menuTab, body);
}

// ── 가운데: 3D 월드 ── (그리기와 조작은 world3d.js)
function handBar() {
  const h = ui.hand; if (!h) return '';
  const name = h.kind === 'seed' ? `${PLANTS[h.id].name} 씨앗 (${S.seeds[h.id] || 0})` : h.kind === 'furn' ? `${FURNITURE[h.id].name} (${S.furn[h.id] || 0})` : h.kind === 'shovel' ? '삽' : h.kind === 'move' ? `옮길 것: ${h.name}` : h.kind === 'pot' ? '화분 모둠' : (h.sub === 'factory' ? FACTORIES : BUILDINGS)[h.id].name;
  const tip = h.kind === 'furn' ? (ui.room ? '빈 바닥을 누르세요' : FURNITURE[h.id].pond ? '연못을 팔 빈 땅을 누르세요(삽으로 메웁니다)' : FURNITURE[h.id].water ? '물 위를 누르세요' : FURNITURE[h.id].garden ? '밖의 빈 땅을 누르세요' : '밖의 빈 땅을 누르거나, 건물에 들어가 놓으세요') : h.kind === 'shovel' ? '치울 것을 누르세요' : h.kind === 'move' ? '옮길 자리를 누르세요(안의 것은 그대로 따라갑니다)' : (ui.room ? '밖으로 나가서 쓰세요' : '빈 땅을 누르세요');
  return `<div class="hand">손에 든 것: <b>${esc(name)}</b> — ${tip} <button class="mini" data-a="drop">내려놓기</button></div>`;
}
function selInfo() {
  if (!ui.sel) return '';
  const { x, y } = ui.sel, c = S.cells[`${x},${y}`]; if (!c) return '';
  if (c.type === 'pot') { const pd = T.POTS.find((q) => q.id === c.mix.pot) || T.POTS[0]; return `<div class="info"><b>${pd.name} 모둠</b> <span>${c.mix.ids.map((id) => PLANTS[id]?.name || id).join(' · ')} · 꾸밈 +${c.mix.deco}</span><span class="btns"><button data-a="move">옮기기</button><button data-a="takeout">거두기</button></span></div>`; }
  if (c.type === 'decor') { const f = FURNITURE[c.id]; return `<div class="info"><b>${f.name}</b> <span>꾸밈 +${f.deco}</span><span class="btns"><button data-a="move">옮기기</button><button data-a="takeout">거두기</button></span></div>`; }
  if (c.type === 'plant' && PLANTS[c.id].rare) { const p = PLANTS[c.id], g = R.growth(S, c); return `<div class="info"><b>${p.name}</b> <span>희귀 꽃 · <em class="stage">${R.stage(S, c).name}</em> ${g >= 1 ? `피어 있습니다 · 꾸밈 +${p.deco}` : `${fmt(p.grow * (1 - g) / (S.speed || 1))} 뒤에 핍니다`}</span><span class="btns"><button data-a="takeout">캐서 옮기기</button></span></div>`; }
  if (c.type === 'plant') { const p = PLANTS[c.id], g = R.growth(S, c), need = c.cut ? p.regrow : p.grow; return `<div class="info"><b>${p.name}</b> <span><em class="stage">${R.stage(S, c).name}</em> ${g >= 1 ? '다 자랐습니다' : `${fmt(need * (1 - g) / (S.speed || 1))} 남음`} · 거두면 ${ITEMS[p.crop].name} ${p.n} · 다 자라면 꾸밈 +${p.deco}</span><span class="btns"><button data-a="takeout">땅 되돌리고 씨앗 받기</button></span></div>`; }
  if (c.type === 'factory') {
    const f = FACTORIES[c.id], have = S.items[f.input] || 0;
    return `<div class="info"><b>${f.name}</b> <span>${ITEMS[f.input].name} ${f.need} → ${ITEMS[f.output].name} 1 (${fmt(R.factoryTime(c))}) · 만드는 중 ${c.queue} · 다 된 것 ${c.done} · 자리 ${c.queue + c.done}/${R.grade(c).slots} · ${(c.g || 0) + 1}등급</span>
      <span class="btns"><button data-a="feed" ${have < f.need || c.queue + c.done >= R.grade(c).slots ? 'disabled' : ''}>넣기 (${ITEMS[f.input].name} ${have})</button><button data-a="feedall" ${have < f.need || c.queue + c.done >= R.grade(c).slots ? 'disabled' : ''}>가득 넣기</button><button data-a="collect" ${c.done ? '' : 'disabled'}>꺼내기</button>${R.upgradeCost(c) != null ? `<button data-a="upgrade" ${S.money < R.upgradeCost(c) ? 'disabled' : ''}>강화 ${R.upgradeCost(c)}동전</button>` : ''}<button data-a="move">옮기기</button></span></div>`;
  }
  return '';
}
const MINI = { tree: '#3f7433', rock: '#8d9399', wild: '#e8799a', plant: '#b9905c', factory: '#7a4b2a', building: '#b5483a', decor: '#e0a92e', part: '#a0503f', pot: '#d98a5f' };
const MGROUND = { grass: '#86bd63', sand: '#e6d7a3', water: '#6fb6d9' };
function drawMini() {
  const cv = $('mini'), g = cv.getContext('2d'), P = cv.width / WORLD.w, s = WS();
  for (let y = 0; y < WORLD.h; y++) for (let x = 0; x < WORLD.w; x++) {
    const c = s.cells[`${x},${y}`];
    g.fillStyle = c ? MINI[c.type] : MGROUND[R.tile(s, x, y)]; g.fillRect(x * P, y * P, P, P);
    if (!R.owns(s, x, y)) { g.fillStyle = '#2b3a4a99'; g.fillRect(x * P, y * P, P, P); }
  }
  g.fillStyle = '#fff'; g.fillRect(s.pos.x * P - 1, s.pos.y * P - 1, P + 2, P + 2); g.fillStyle = '#d7263d'; g.fillRect(s.pos.x * P, s.pos.y * P, P, P);
}
let W = null, RV = null;
function renderWorld() {
  $('room').hidden = true; $('w3d').hidden = false; if (RV) RV.setPaused(true);
  if (!W) W = createWorld($('w3d'), { state: () => WS(), arrive: doCell, toast });
  W.setPaused(false); W.sync(); drawMini();
  $('handbar').innerHTML = handBar(); $('w3d').classList.toggle('holding', !!ui.hand);
  $('visitbar').innerHTML = TU.visitBar();
  $('infobar').innerHTML = V ? TU.visitInfo() : selInfo() || `<div class="info quiet">${REGIONS[R.regionOf(S.pos.x, S.pos.y)].name} · 땅 ${S.owned.length}/${REGIONS.length}곳 · <b>다음:</b> ${hint()}</div>`;
}

// ── 가운데: 실내 ──
function renderRoom() {
  const r = WS().rooms[ui.room], cell = Object.values(WS().cells).find((c) => c.room === ui.room), b = BUILDINGS[cell.id];
  const wall = WALLS.find((d) => d.id === r.wall), rs = R.roomScore(r); let cells = '';
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
    const it = r.items.find((i) => i.x === x && i.y === y), sel = ui.sel && ui.sel.x === x && ui.sel.y === y;
    cells += `<button class="tile ${it ? '' : 'free'} ${sel ? 'sel' : ''}" data-a="tile" data-x="${x}" data-y="${y}">${it ? sprite(it.id, FURNITURE[it.id].name, it.flip ? 'style="transform:scaleX(-1)"' : '') : ''}</button>`;
  }
  const picks = (list, kind, cur) => list.map((d) => `<button class="pick ${d.id === cur ? 'on' : ''} ${d.lv > S.level ? 'locked' : ''}" data-a="style" data-kind="${kind}" data-id="${d.id}" ${d.lv > S.level ? 'disabled' : ''} title="${d.lv > S.level ? d.lv + '단계에 열립니다' : ''}">${kind === 'wall' ? `<i style="background:${d.color}"></i>` : `<i class="floor-${d.id}"></i>`}${d.name}</button>`).join('');
  const selIt = ui.sel && r.items.find((i) => i.x === ui.sel.x && i.y === ui.sel.y);
  $('w3d').hidden = true; $('room').hidden = false; if (W) W.setPaused(true);
  if (!RV) RV = createRoom($('room3d'), { tile: onTile });
  RV.show(r, ui.sel);
  $('roomtop').innerHTML = `${handBar()}
    <div class="roomhead"><button data-a="leave">${V ? '← 식물원으로' : '← 뜰로'}</button><b>${b.name} 안</b>${V ? '' : '<button data-a="moveroom">건물 옮기기</button>'}<span>방 꾸밈 ${rs.score}${rs.bonus ? ` (세트 덤 +${rs.bonus})` : ''} · 가구 ${r.items.length}/${r.w * r.h}</span></div>`;
  $('roombot').innerHTML = V ? '<div class="info quiet">식물원의 건물 안입니다. 구경만 할 수 있습니다. 마음에 드는 가구는 공방에서 만들어 내 건물에 놓아 보세요.</div>' : `${selIt ? `<div class="info"><b>${FURNITURE[selIt.id].name}</b> <span>꾸밈 +${FURNITURE[selIt.id].deco}</span><span class="btns"><button data-a="flip">돌리기</button><button data-a="take">치우기</button></span></div>` : '<div class="info quiet">인벤토리의 가구를 고른 다음 방의 빈 바닥을 누르세요. 놓인 가구를 누르면 돌리거나 치울 수 있습니다.</div>'}
    <div class="styles"><p>벽</p><div>${picks(WALLS, 'wall', r.wall)}</div><p>바닥</p><div>${picks(FLOORS, 'floor', r.floor)}</div></div>`;
}

function render() { if (ui.room && !WS().rooms[ui.room]) ui.room = null; renderTop(); renderInv(); renderMenu(); if (ui.room) renderRoom(); else renderWorld(); TU.afterRender(); }

// ── 누르기 ──
function doCell(x, y) {      // 주인공이 그 자리에 닿은 뒤에 하는 일. 잘되면 소리와 함께 그 자리에 글자가 떠오른다
  if (V) { TU.visitCell(x, y); return; }          // 구경하는 섬에서는 보기만 한다
  ({ x, y } = R.at(S, x, y));                    // 공장·건물의 나머지 칸을 눌렀으면 기준 칸으로
  const k = `${x},${y}`, c = S.cells[k], h = ui.hand;
  const go = (res, snd, text) => { const good = act(res, snd); if (good && W) { W.swing(); if (text) W.pop(x, y, text); } return good; };
  if (h?.kind === 'move') { const o = pickMoveOrigin(x, y, h); if (go(R.move(S, h.x, h.y, o.x, o.y), 'build', '옮김')) { ui.hand = null; ui.sel = null; W?.preview(null); render(); } return; }
  if (c && c.type === 'rock') { go(R.remove(S, x, y), 'chop', '+2 돌'); return; }
  if (c && c.type === 'tree') { go(R.remove(S, x, y), 'chop', '+2 통나무'); return; }
  if (c && c.type === 'wild') { go(R.remove(S, x, y), 'harvest', '+1 꽃'); return; }
  if (h?.kind === 'shovel') { if (c || S.ponds?.[k]) go(R.remove(S, x, y), 'chop', c ? '치움' : '메움'); ui.sel = null; render(); return; }
  if (!c) {
    if (h?.kind === 'seed') { go(R.plant(S, x, y, h.id), 'plant', '심음'); if (!(S.seeds[h.id] > 0)) { ui.hand = null; render(); } return; }
    if (h?.kind === 'furn' && FURNITURE[h.id].pond && W && W.standing.x === x && W.standing.y === y) { act({ ok: false, msg: '서 있는 칸은 팔 수 없습니다. 한 칸 비켜서 파세요.' }); return; }
    if (h?.kind === 'furn' && FURNITURE[h.id].big) { const o = pickOrigin(x, y, FURNITURE[h.id].big); if (go(R.placeOut(S, o.x, o.y, h.id), 'place', `꾸밈 +${FURNITURE[h.id].deco}`) && !(S.furn[h.id] > 0)) { ui.hand = null; W?.preview(null); render(); } return; }
    if (h?.kind === 'furn') { go(R.placeOut(S, x, y, h.id), 'place', `꾸밈 +${FURNITURE[h.id].deco}`); if (!(S.furn[h.id] > 0)) { ui.hand = null; render(); } return; }
    if (h?.kind === 'pot') { const deco = S.pots[h.id]?.deco; if (go(T.placePot(S, x, y, h.id), 'place', `꾸밈 +${deco}`)) { ui.hand = null; render(); } return; }
    if (h?.kind === 'build') { const o = pickOrigin(x, y, R.footprintOf(h.sub)); if (go(R.build(S, o.x, o.y, h.sub, h.id), 'build', '완성')) { ui.hand = null; W?.preview(null); render(); } return; }
    ui.sel = null; render(); return;
  }
  if (c.type === 'decor' || c.type === 'pot' || (c.type === 'plant' && PLANTS[c.id].rare)) { ui.sel = { x, y }; render(); return; }
  if (c.type === 'plant') { const p = PLANTS[c.id]; if (R.growth(S, c) >= 1) go(R.harvest(S, x, y), 'harvest', `+${p.n} ${ITEMS[p.crop].name}`); ui.sel = { x, y }; render(); return; }
  if (c.type === 'factory') { const f = FACTORIES[c.id], n = c.done; if (n) go(R.collect(S, x, y), 'harvest', `+${n} ${ITEMS[f.output].name}`); ui.sel = { x, y }; render(); return; }
  if (c.type === 'building') { sfx('place'); ui.room = c.room; ui.sel = null; if (h && h.kind !== 'furn') ui.hand = null; ui.inv = false; ui.invTab = 'furn'; render(); }
}
/** 「하기」 단추에 적을 말: 앞 칸에 무엇이 있고 손에 무엇을 들었는지에 따라 달라진다 */
function actLabel() {
  if (!W) return '하기';
  const t = W.target, c = R.at(WS(), t.x, t.y).c, h = ui.hand;
  if (V) return c?.type === 'building' ? '들어가기' : c && (c.type === 'plant' || c.type === 'decor') ? '살피기' : '구경';
  if (h?.kind === 'move') return '옮기기';
  if (!c) return h?.kind === 'shovel' && S.ponds?.[`${t.x},${t.y}`] ? '메우기' : h?.kind === 'furn' && FURNITURE[h.id].pond ? '파기' : h?.kind === 'seed' ? '심기' : h?.kind === 'build' ? '짓기' : h?.kind === 'furn' || h?.kind === 'pot' ? '놓기' : '하기';
  if (c.type === 'rock') return '치우기'; if (c.type === 'tree') return '베기'; if (c.type === 'wild') return '꺾기';
  if (h?.kind === 'shovel') return '치우기';
  if (c.type === 'plant') return !PLANTS[c.id].rare && R.growth(S, c) >= 1 ? '거두기' : '살피기';
  if (c.type === 'factory') return c.done ? '꺼내기' : '살피기';
  if (c.type === 'building') return '들어가기';
  return '살피기';
}
/** 지을 자리: (x,y)를 품는 n×n 가운데, 캐릭터가 서 있는 칸을 피하고 캐릭터에서 먼 쪽으로 뻗는 자리. 놓을 수 있는 자리를 먼저 고른다 */
function pickOrigin(x, y, n) {
  if (n <= 1) return { x, y, ok: R.canPlace(S, x, y, 1) };
  const px = S.pos.x, py = S.pos.y, cand = [];
  for (let oy = y - n + 1; oy <= y; oy++) for (let ox = x - n + 1; ox <= x; ox++) {
    if (px >= ox && px < ox + n && py >= oy && py < oy + n) continue;
    cand.push({ x: ox, y: oy, ok: R.canPlace(S, ox, oy, n), d: Math.hypot(ox + n / 2 - px - 0.5, oy + n / 2 - py - 0.5) });
  }
  cand.sort((a, b) => (b.ok - a.ok) || (b.d - a.d));
  return cand[0] || { x, y, ok: false };
}
/** 옮길 자리: 누른 칸을 품는 n×n 가운데 옮길 수 있는 자리, 그중 누른 칸이 가운데에 가까운 자리 */
function pickMoveOrigin(x, y, h) {
  const n = h.n, px = S.pos.x, py = S.pos.y, cand = [];
  for (let oy = y - n + 1; oy <= y; oy++) for (let ox = x - n + 1; ox <= x; ox++) {
    const onMe = px >= ox && px < ox + n && py >= oy && py < oy + n;
    cand.push({ x: ox, y: oy, ok: R.canMoveTo(S, h.x, h.y, ox, oy) && !onMe, d: Math.abs(ox + (n - 1) / 2 - x) + Math.abs(oy + (n - 1) / 2 - y) });
  }
  cand.sort((a, b) => (b.ok - a.ok) || (a.d - b.d));
  return cand[0] || { x, y, ok: false };
}
/** 옮기기를 손에 든다 */
function holdMove(x, y) {
  const a = R.at(S, x, y), c = a.c; if (!c || !R.MOVABLE[c.type]) return;
  const name = c.type === 'factory' ? FACTORIES[c.id].name : c.type === 'building' ? BUILDINGS[c.id].name : c.type === 'decor' ? FURNITURE[c.id].name : '화분 모둠';
  ui.hand = { kind: 'move', id: 'move', x: a.x, y: a.y, n: R.footprint(c), name }; ui.sel = null; ui.room = null; ui.inv = ui.menu = false;
  toast(`${name}을(를) 들었어요. 옮길 자리를 누르세요.`); render();
}
setInterval(() => {      // 지을 것을 들고 있으면 차지할 칸을 땅에 보여 준다(빨강: 놓을 수 없음)
  if (!W) return; const h = ui.hand;
  const big = h?.kind === 'furn' && FURNITURE[h.id]?.big;      // 아파트처럼 여러 칸 차지하는 꾸밈도 차지할 칸을 보여 준다
  if (h?.kind === 'move' && !ui.room) { const o = pickMoveOrigin(W.target.x, W.target.y, h); W.preview({ ...o, n: h.n }); }
  else if ((h?.kind === 'build' || big) && !ui.room) { const n = big || R.footprintOf(h.sub), o = pickOrigin(W.target.x, W.target.y, n); W.preview({ ...o, n }); } else W.preview(null);
}, 150);
setInterval(() => { const b = $('dobtn'), t = actLabel(); if (b && b.textContent !== t) { b.textContent = t; b.classList.toggle('go', t !== '하기' && t !== '살피기'); } }, 200);

/** 지금 하면 좋은 일 한 줄 */
function hint() {
  const cells = Object.values(S.cells), has = (t, id) => cells.some((c) => c.type === t && (!id || c.id === id));
  if (!S.loginGot) return '오늘 출석 상을 받으세요(오른쪽 메뉴 → 주문).';
  if (S.orders.some((o) => R.canDeliver(S, o))) return '낼 수 있는 주문이 있습니다(오른쪽 메뉴 → 주문).';
  if (cells.some((c) => c.type === 'factory' && c.done)) return '공장에 다 된 재료가 있습니다. 가서 꺼내세요.';
  if (cells.some((c) => c.type === 'plant' && !PLANTS[c.id].rare && R.growth(S, c) >= 1)) return '다 자란 식물이 있습니다(금색 보석). 가서 거두세요.';
  if (!has('decor') && !S.furn.flowerbed && (S.items.flower || 0) >= 3) return '꽃 3송이로 꽃 화단을 만들어 뜰에 놓아 보세요(오른쪽 메뉴 → 공방).';
  if (S.furn.flowerbed || S.furn.path || S.furn.fence) return '만든 정원 꾸밈을 인벤토리(가구)에서 골라 빈 땅에 놓으세요.';
  if (!has('plant') && Object.keys(S.seeds).length) return '왼쪽 인벤토리에서 씨앗을 골라 빈 땅에 심으세요.';
  if (!has('factory', 'sawmill')) return S.money >= FACTORIES.sawmill.cost ? '오른쪽 메뉴 → 짓기에서 나무 공장을 지으세요.' : '수확물을 팔아 동전 40개를 모으면 나무 공장을 지을 수 있습니다.';
  if ((S.items.log || 0) > 0 && cells.some((c) => c.type === 'factory' && c.id === 'sawmill' && c.queue + c.done < R.grade(c).slots)) return '나무 공장에 통나무를 넣으세요(공장 앞에서 하기 → 넣기).';
  if (!has('building')) return S.money >= BUILDINGS.cottage.cost ? '오른쪽 메뉴 → 짓기에서 오두막을 지으세요.' : '동전 50개를 모으면 오두막을 지을 수 있습니다.';
  if (Object.keys(S.furn).length) return '건물 앞에서 하기를 눌러 들어가 가구를 놓으세요.';
  if (Object.keys(FURNITURE).some((id) => FURNITURE[id].lv <= S.level && R.canCraft(S, id))) return '오른쪽 메뉴 → 공방에서 가구를 만들 수 있습니다.';
  if (S.owned.length < REGIONS.length && S.money >= R.regionPrice(S)) return '안개 낀 이웃 땅을 살 수 있습니다.';
  if (!(S.items.log > 0) && !cells.some((c) => c.type === 'plant' && (c.id === 'oak' || c.id === 'pine'))) return '통나무가 필요합니다. 나무를 베거나 참나무를 심으세요.';
  return '식물이 자라는 동안 나무를 베거나 들꽃을 꺾어 보세요.';
}
function onTile(x, y) {
  if (V) { const it0 = V.rooms[ui.room]?.items.find((i) => i.x === x && i.y === y); if (it0) toast(`${FURNITURE[it0.id].name} · 꾸밈 +${FURNITURE[it0.id].deco}`); return; }
  const r = S.rooms[ui.room], it = r.items.find((i) => i.x === x && i.y === y), h = ui.hand;
  if (it) { ui.sel = { x, y }; render(); return; }
  ui.sel = null;
  if (h?.kind === 'furn') { act(R.placeFurniture(S, ui.room, x, y, h.id)); if (!(S.furn[h.id] > 0)) { ui.hand = null; render(); } }
  else { toast('인벤토리에서 가구를 먼저 고르세요.', true); render(); }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
  const d = b.dataset, x = +d.x, y = +d.y;
  switch (d.a) {
    case 'toggle': ui[d.p] = !ui[d.p]; if (ui[d.p]) ui[d.p === 'inv' ? 'menu' : 'inv'] = false; render(); break;
    case 'tab': ui[d.p + 'Tab'] = d.id; render(); break;
    case 'hold': ui.hand = ui.hand && ui.hand.kind === d.kind && ui.hand.id === d.id ? null : { kind: d.kind, id: d.id, sub: d.sub }; ui.sel = null; if (ui.hand) ui.inv = ui.menu = false; render(); break;
    case 'drop': ui.hand = null; render(); break;
    case 'buyland': act(R.buyRegion(S, +d.id), 'build'); break;
    case 'zoom': W.zoom(+d.d); break;
    case 'tour': setTour(!W.touring); break;
    case 'turn': W.turn(+d.d); break;
    case 'do': W.act(); break;
    case 'tile': onTile(x, y); break;
    case 'leave': ui.room = null; ui.sel = null; if (ui.hand?.kind === 'furn') ui.hand = null; render(); break;
    case 'feed': act(R.feed(S, ui.sel.x, ui.sel.y)); break;
    case 'feedall': { let n = 0; while (R.feed(S, ui.sel.x, ui.sel.y).ok) n++; act({ ok: true, msg: `${n}번 넣었습니다.` }); break; }
    case 'collect': act(R.collect(S, ui.sel.x, ui.sel.y), 'harvest'); break;
    case 'move': if (ui.sel) holdMove(ui.sel.x, ui.sel.y); break;
    case 'moveroom': { const k = Object.keys(S.cells).find((kk) => S.cells[kk].room === ui.room); if (k) holdMove(...k.split(',').map(Number)); break; }
    case 'takeout': act(R.remove(S, ui.sel.x, ui.sel.y), 'place'); ui.sel = null; render(); break;
    case 'flip': act(R.flipFurniture(S, ui.room, ui.sel.x, ui.sel.y)); break;
    case 'take': act(R.takeFurniture(S, ui.room, ui.sel.x, ui.sel.y)); ui.sel = null; render(); break;
    case 'style': act(R.setStyle(S, ui.room, d.kind, d.id)); break;
    case 'sell': act(R.sell(S, d.id, +d.n), 'coin'); break;
    case 'buyseed': act(R.buySeed(S, d.id), 'coin'); break;
    case 'buyitem': act(R.buyItem(S, d.id), 'coin'); break;
    case 'craft': act(R.craft(S, d.id), 'craft'); break;
    case 'speed': S.speed = S.speed === 1 ? 10 : S.speed === 10 ? 60 : 1; save(); render(); break;
    case 'reset': $('modal').innerHTML = '<div class="box"><h2>처음부터 다시 할까요?</h2><p>지금 뜰과 가구가 모두 사라집니다.</p><button data-a="reset-yes" class="danger">다시 시작</button> <button data-a="close">그만두기</button></div>'; $('modal').hidden = false; break;
    case 'reset-yes': S = R.newGame(); R.syncDay(S, Date.now()); ui.hand = ui.room = ui.sel = null; $('modal').hidden = true; save(); render(); W.reset(); break;
    case 'deliver': act(R.deliver(S, +d.i), 'coin'); break;
    case 'login': act(R.claimLogin(S), 'coin'); break;
    case 'login-close': $('modal').hidden = true; act(R.claimLogin(S), 'coin'); break;
    case 'upgrade': act(R.upgrade(S, ui.sel.x, ui.sel.y), 'build'); break;
    case 'mute': setMuted(!isMuted()); render(); break;
    case 'vib': vib = !vib; DB.pref.set('vib', vib ? '1' : '0'); buzz(20); render(); break;
    case 'install': installEvt?.prompt(); installEvt = null; render(); break;
    case 'close': $('modal').hidden = true; break;
    case 'bk-file': case 'bk-code': backupOut(d.a === 'bk-file'); break;
    case 'bk-copy': { const ta = $('bk-text'); ta.select(); (navigator.clipboard?.writeText(ta.value) || Promise.reject()).then(() => toast('코드를 복사했어요. 카톡 · 메모에 붙여 두세요.'), () => { document.execCommand?.('copy'); toast('코드를 길게 눌러 복사해 주세요.'); }); break; }
    case 'bk-open': if (PID === EXAMPLE) { toast('0000은 예시라 불러올 수 없어요. 내 번호로 들어가서 불러오세요.', true); break; }
      modal(`<h2>백업 불러오기</h2><p>복사해 둔 코드를 붙여 넣거나, 내보낸 파일을 고르세요.</p><textarea id="bk-text" rows="5" placeholder="TTEUL1. 으로 시작하는 코드"></textarea><p><button data-a="bk-paste">코드로 불러오기</button> <button data-a="bk-pick">파일 고르기</button> <button data-a="close">그만두기</button></p>`); break;
    case 'bk-paste': backupIn($('bk-text').value); break;
    case 'bk-pick': BK.pickFile().then((t) => t != null && backupIn(t)); break;
    case 'bk-yes': if (bkPending) { S = bkPending; bkPending = null; R.syncDay(S, Date.now()); ui.hand = ui.room = ui.sel = null; $('modal').hidden = true; save(); render(); W?.reset(); toast(`${PID}번 뜰을 백업으로 되살렸어요.`); } break;
    default: TU.click(d);
  }
});
document.addEventListener('keydown', (e) => {
  if (TU.key(e)) return;
  if (e.key === 'Escape' && !$('map').hidden) { TU.closeMap(); render(); return; }
  if (e.key === 'Escape') { if (!$('modal').hidden) $('modal').hidden = true; else if (ui.hand) { ui.hand = null; render(); } else if (ui.room) { ui.room = null; ui.sel = null; render(); } }
});

// ── 시간 ── (화면이 가려져도 돌도록 setInterval. 지난 시간은 실제 시계로 잰다)
let last = Date.now(), sig = '';
const signature = () => S.level + '|' + Object.entries(S.cells).map(([k, c]) => c.type === 'plant' ? (R.growth(S, c) >= 1 ? 'R' : 'g') : c.type === 'factory' ? `${c.queue}.${c.done}` : '').join(',');
setInterval(() => {
  const now = Date.now(), dt = Math.min(3600, (now - last) / 1000); last = now;
  if (!PID) return;                 // 번호를 넣기 전에는 시간이 가지 않는다
  const day = R.syncDay(S, now), up = R.tick(S, dt), s2 = signature();
  if (S.news.length && $('modal').hidden) { toast(S.news.shift()); sfx('level'); renderTop(); }      // 도감 상·업적 소식을 하나씩
  if (up) { save(); render(); levelModal(); }
  else if (day) { save(); render(); dailyModal(); }
  else if (s2 !== sig) render();            // 다 자랐거나 공장이 하나 만들었을 때만 통째로 다시 그린다
  else if (!ui.room) { drawMini(); if (ui.sel && S.cells[`${ui.sel.x},${ui.sel.y}`]?.type === 'plant') $('infobar').innerHTML = selInfo(); }
  sig = s2;
}, 500);
setInterval(save, 5000);
window.addEventListener('pagehide', save);
const TU = createTravelUI({ $, esc, sprite, icon, fmt, toast, sfx, buzz, act, render, save, ui, login, setV, seasonName, S: () => S, V: () => V, W: () => W });

render(); sig = signature();
let installEvt = null;                 // 홈 화면에 설치할 수 있을 때 브라우저가 건네주는 것
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { /* 서비스 워커가 없어도 게임은 된다 */ });
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
document.addEventListener('gesturestart', (e) => e.preventDefault());      // 사파리의 화면 확대 막기
const loadedAt = Date.now();
const loadTimer = setInterval(() => {
  const { total, done } = loadState, waited = Date.now() - loadedAt, pct = total > 0 ? done / total * 100 : 0;
  $('loadbar').style.width = pct + '%'; $('loadtext').textContent = total > 0 ? `모델 불러오는 중 ${done}/${total}` : '불러오는 중';
  if ((total >= 0 && done >= total) || waited > 15000) {
    clearInterval(loadTimer); $('loading').classList.add('off'); setTimeout(() => $('loading').remove(), 500);
    TU.showLogin();                  // 모델을 다 읽으면 번호를 묻는다
  }
}, 120);
window.__game = { get state() { return S; }, get visit() { return V; }, get pid() { return PID; }, R, T, TU, login, get W() { return W; }, get RV() { return RV; } };   // 시험·점검용
