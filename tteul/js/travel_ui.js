// 뜰과 공방 — 세계 여행 화면: 번호 넣기, 세계지도 카드, 식물원 구경, 낚시(블럭 맞추기), 원예(화분 모둠), 물고기 도감.
// 규칙은 travel.js · match3.js, 지도는 map3d.js, 화분 미리 보기는 pot3d.js. app.js 가 만들어 쓰고, 여기서는 app.js 의 것(c)을 받아 쓴다.
import * as R from './rules.js';
import * as T from './travel.js';
import * as DB from './store.js';
import { createMap } from './map3d.js';
import { createPotView } from './pot3d.js';
import { findMove, adjacent, ITEM } from './match3.js';
import { PLANTS, FURNITURE, BUILDINGS, ITEMS } from './data.js';

// 낚시 판의 블럭 그림(코드로 그린다): 조개 · 불가사리 · 물고기 · 해초 · 찌 · 진주
const TILE_ART = [
  '<path d="M20 31C9 31 5 22 6 15c2-6 8-9 14-9s12 3 14 9c1 7-3 16-14 16z" fill="#fff"/><path d="M20 31V8M20 31 11 10M20 31 29 10M20 31 7 17M20 31l13-14" stroke="#f29bb4" stroke-width="2" fill="none"/><path d="M15 31h10v3H15z" fill="#fff"/>',
  '<path d="M20 5l4.4 9.6 10.4 1.1-7.8 7 2.3 10.3L20 27.6 10.7 33l2.3-10.3-7.8-7 10.4-1.1z" fill="#fff" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><circle cx="20" cy="19" r="2" fill="#f4a340"/><circle cx="15" cy="17" r="1.3" fill="#f4a340"/><circle cx="25" cy="17" r="1.3" fill="#f4a340"/><circle cx="17" cy="24" r="1.3" fill="#f4a340"/><circle cx="23" cy="24" r="1.3" fill="#f4a340"/>',
  '<path d="M5 20c5-8 13-10 20-6l8-6v24l-8-6c-7 4-15 2-20-6z" fill="#fff"/><circle cx="12" cy="18" r="2.2" fill="#2f6fb0"/><path d="M19 15c2 3 2 7 0 10" stroke="#4f9fe0" stroke-width="2" fill="none"/>',
  '<path d="M12 35c-3-9 4-11 0-19 5 3 7 9 5 19zM20 35c-3-12 5-15 0-29 7 6 9 17 5 29zM28 35c-2-8 4-10 1-17 5 4 6 10 4 17z" fill="#fff"/>',
  '<rect x="18.5" y="3" width="3" height="10" rx="1.5" fill="#fff"/><circle cx="20" cy="23" r="11" fill="#fff"/><path d="M9 23a11 11 0 0 0 22 0z" fill="#b8302a"/><circle cx="16" cy="18" r="2.5" fill="#ffd9d4"/>',
  '<path d="M5 22c0 8 7 13 15 13s15-5 15-13z" fill="#fff"/><path d="M5 22c1-4 3-6 5-7l2 4 3-6 3 5 2-6 2 6 3-5 3 6 2-4c2 1 4 3 5 7z" fill="#e9dcff"/><circle cx="20" cy="20" r="6.5" fill="#fff" stroke="#c9b4f2" stroke-width="1.5"/><circle cx="18" cy="18" r="2" fill="#f3ecff"/>',
];
const tileSvg = (k) => `<svg viewBox="0 0 40 40" aria-hidden="true">${TILE_ART[k]}</svg>`;
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const stars5 = (d) => '★'.repeat(d) + '☆'.repeat(5 - d);

export function createTravelUI(c) {
  const { $, esc, sprite, icon, toast, sfx, buzz, act, render, ui } = c;
  const S = () => c.S(), V = () => c.V(), W = () => c.W();
  ui.pot = { pot: 'clay', ids: [] }; ui.bookTab = 'plant'; ui.vsel = null;
  const fishImg = (id, known, name = '') => `<img class="spr fishimg ${known ? '' : 'shade'}" src="img/fish_${id}.webp" alt="${known ? esc(name) : '아직 못 낚은 물고기'}" data-fb="${known ? esc(name) : '?'}" draggable="false">`;

  // ── 번호 넣기 ── 전화번호 뒷자리 네 자리로 그 번호의 뜰을 불러온다
  let pin = '';
  function drawLogin() {
    const last = DB.lastId(), full = pin.length === 4, known = full && DB.has(pin);
    $('login').innerHTML = `<div class="lgbox"><img src="icons/icon-192.png" alt="" width="64" height="64"><h2>뜰과 공방</h2>
      <p>전화번호 <b>뒷자리 네 자리</b>를 누르면 그 번호의 뜰을 불러옵니다.</p>
      <div class="digits" aria-label="누른 번호">${[0, 1, 2, 3].map((i) => `<i class="${pin[i] ? 'on' : ''}">${pin[i] || ''}</i>`).join('')}</div>
      <p class="pinmsg">${full ? (known ? '저장된 뜰이 있습니다.' : '처음 쓰는 번호입니다. 새 뜰로 시작합니다.') : '&nbsp;'}</p>
      <div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-a="pin" data-k="${n}">${n}</button>`).join('')}<button data-a="pin" data-k="del" aria-label="지우기">←</button><button data-a="pin" data-k="0">0</button><button class="go" data-a="pin" data-k="ok" ${full ? '' : 'disabled'}>들어가기</button></div>
      ${last ? `<button class="cont" data-a="pin-last" data-id="${last}">${last}번 뜰 이어하기</button>` : ''}
      <p class="small">지금은 이 기기에만 저장됩니다. 다른 사람과 같은 기기를 쓰면 번호마다 뜰이 따로 저장됩니다.</p></div>`;
  }
  function showLogin() { pin = ''; drawLogin(); $('login').hidden = false; }
  function pinKey(k) {
    if (k === 'del') pin = pin.slice(0, -1);
    else if (k === 'ok') { if (pin.length === 4) { $('login').hidden = true; c.login(pin); } return; }
    else if (pin.length < 4 && /^\d$/.test(k)) pin += k;
    sfx('place'); drawLogin();
  }

  // ── 세계지도 ──
  let map = null, msel = null;
  function openMap() {
    if (V()) leave(false);
    if (!map) map = createMap($('map'), { countries: T.COUNTRIES, seas: T.SEAS, seaLevel: T.SEA_LEVEL, state: () => S(), pick: pickMap });
    ui.inv = ui.menu = false; ui.hand = null; $('modal').hidden = true; $('map').hidden = false; W()?.setPaused(true); render();
    map.open(); map.select(msel?.kind, msel?.id); drawCard();
  }
  function closeMap() { if ($('map').hidden) return; $('map').hidden = true; map?.close(); if (!ui.room) W()?.setPaused(false); }
  function pickMap(kind, id) { msel = kind ? { kind, id } : null; map.select(kind, id); if (kind) sfx('place'); drawCard(); }
  function drawCard() {
    const el = $('mapcard'), s = S();
    if (!msel) { el.innerHTML = `<p class="quiet">나라를 누르면 그 나라의 식물원을, 배를 누르면 낚시터를 고릅니다. · 식물원 ${Object.keys(s.visited).length}/${T.COUNTRIES.length}곳 · 물고기 ${T.fishCount(s)}/${T.fishTotal()}종</p>`; return; }
    if (msel.kind === 'country') {
      const d = T.countryOf(msel.id), seen = s.visited[d.id];
      el.innerHTML = `<div class="mc"><h3>${d.name} 식물원 <em>${d.kind}</em>${seen ? '<i class="stamp">다녀옴</i>' : ''}</h3><p>${d.title}</p>
        <p class="small">${seen ? '몇 번이든 다시 구경할 수 있습니다.' : '처음 가면 별 1개와 도장을 받습니다.'} 걸어 다니며 보고, 쓰인 식물과 꾸밈을 내 뜰에 옮겨 보세요.</p>
        <button class="big" data-a="visit" data-id="${d.id}">구경하기</button></div>`;
      return;
    }
    const d = T.seaOf(msel.id), need = T.SEA_LEVEL[d.d], lock = s.level < need, fee = T.SEA_FEE[d.d];
    const fish = d.fish.map(([f, g]) => { const rec = s.fish[f]; return `<span class="mf ${rec ? 'got' : ''}" style="--c:${T.GRADE[g].color}" title="${T.GRADE[g].name} · ${rec ? esc(T.FISH[f].name) : '아직 못 낚음'}">${fishImg(f, rec, T.FISH[f].name)}<small>${rec ? esc(T.FISH[f].name) : T.GRADE[g].name}</small></span>`; }).join('');
    el.innerHTML = `<div class="mc"><h3>${d.name} <em class="diff">${stars5(d.d)}</em></h3><div class="mfish">${fish}</div>
      <p class="small">${lock ? `${need}단계에 갈 수 있습니다(지금 ${s.level}단계).` : `목표 블럭을 채우면 1단계 물고기가, 빛깔 배경을 풀면 그 빛깔의 물고기가 바로 낚입니다(이 바다는 ${T.seaTop(d)}단계까지). 한 번 던지는 값 ${fee ? `동전 ${fee}` : '없음'}.`}</p>
      <button class="big" data-a="fish" data-id="${d.id}" ${lock || s.money < fee ? 'disabled' : ''}>${lock ? `${need}단계에 열림` : s.money < fee ? `동전 ${fee}개가 필요` : `낚시하기${fee ? ` (동전 ${fee})` : ''}`}</button></div>`;
  }

  // ── 식물원 구경 ── 다 꾸며 놓은 남의 뜰을 걸어 다니며 본다(고칠 수는 없다)
  function enter(state) { ui.hand = ui.sel = ui.room = ui.vsel = null; ui.inv = ui.menu = false; closeMap(); c.setV(state); }
  function leave(draw = true) { sess = null; clearHint(); ui.room = ui.vsel = null; $('modal').hidden = true; c.setV(null, draw); }
  function visit(id) { enter(T.makeGarden(id, FURNITURE)); const r = T.visit(S(), id); if (r.msg) act(r, 'level'); else sfx('build'); }
  function visitBar() {
    const v = V(); if (!v || v.visit.kind !== 'garden') return '';
    const d = T.countryOf(v.visit.id);
    return `<div class="vbar"><span class="vname"><b>${d.name} 식물원</b><em>${d.kind}</em></span><button data-a="uses">쓰인 것</button><button data-a="map">지도</button><button class="homeb" data-a="home">내 뜰로</button></div>`;
  }
  const canUse = (lv) => (lv <= S().level ? '<em class="okk">내 뜰에 쓸 수 있음</em>' : `<em class="off">${lv}단계에 열림</em>`);
  function visitInfo() {
    const v = V(); if (!v || v.visit.kind !== 'garden') return '';
    const d = T.countryOf(v.visit.id), cell = ui.vsel && v.cells[`${ui.vsel.x},${ui.vsel.y}`];
    if (cell?.type === 'plant') { const p = PLANTS[cell.id]; return `<div class="info"><b>${p.name}</b> <span>${p.rare ? `희귀 꽃 · 씨앗 보석 ${p.gems}` : `씨앗 동전 ${p.seed}`} · 꾸밈 +${p.deco} · ${canUse(p.lv)}</span></div>`; }
    if (cell?.type === 'decor') { const f = FURNITURE[cell.id]; return `<div class="info"><b>${f.name}</b> <span>꾸밈 +${f.deco} · 재료 ${Object.entries(f.cost).map(([k, n]) => `${ITEMS[k].name} ${n}`).join(', ')}${f.gems ? ` · 보석 ${f.gems}` : ''} · ${canUse(f.lv)}</span></div>`; }
    return `<div class="info quiet"><b>${d.title}</b> · 식물이나 꾸밈 앞에서 「살피기」를 누르면 내 뜰에 쓸 수 있는지 알려 줍니다. 건물에는 들어가 볼 수 있습니다.</div>`;
  }
  function visitCell(x, y) {
    const v = V(); if (v.visit.kind !== 'garden') return;
    ({ x, y } = R.at(v, x, y)); const cell = v.cells[`${x},${y}`];
    if (cell?.type === 'building') { sfx('place'); ui.room = cell.room; ui.sel = ui.vsel = null; render(); return; }
    ui.vsel = cell && (cell.type === 'plant' || cell.type === 'decor') ? { x, y } : null; if (ui.vsel) sfx('place'); render();
  }
  function usesModal() {
    const v = V(), d = T.countryOf(v.visit.id), list = T.gardenUses(v, FURNITURE);
    const row = (u) => { const def = (u.kind === 'plant' ? PLANTS : u.kind === 'decor' ? FURNITURE : BUILDINGS)[u.id]; return `<div class="row"><span class="th">${sprite(u.id, u.name)}</span><span class="nm">${u.name} <em>× ${u.n}</em><small>${u.kind === 'plant' ? '식물' : u.kind === 'decor' ? '꾸밈' : '건물'} · ${canUse(def.lv)}</small></span></div>`; };
    $('modal').innerHTML = `<div class="box wide"><h2>${d.name} 식물원에 쓰인 것</h2><p class="small">${d.title}. 같은 것을 내 뜰에 놓아 비슷하게 꾸밀 수 있습니다.</p><div class="list uses">${list.map(row).join('')}</div><button data-a="close">닫기</button></div>`;
    $('modal').hidden = false;
  }
  let usedIn = null;      // 식물 → 그 식물을 쓴 식물원 이름들(식물 도감에 적는다)
  function gardensOf(id) {
    if (!usedIn) { usedIn = {}; for (const d of T.COUNTRIES) for (const u of T.gardenUses(T.makeGarden(d.id, FURNITURE), FURNITURE)) if (u.kind === 'plant') (usedIn[u.id] = usedIn[u.id] || []).push(d.name); }
    return usedIn[id] || [];
  }

  // ── 낚시 ── 블럭을 터뜨릴 때마다 챔질. 목표 블럭을 채우면 1단계, 잠금 배경을 풀면 그 빛깔의 단계 물고기가 바로 낚인다. 횟수를 다 쓰면 판이 끝난다
  let sess = null, els = [], lockEls = {}, creel = [], busy = false, picked = null, hintT = 0, down = null;
  const BW = T.BOARD.w, BH = T.BOARD.h, board = () => $('fboard');
  const place = (el, i) => { el.style.setProperty('--x', i % BW); el.style.setProperty('--y', Math.floor(i / BW)); };
  const setItem = (el, type) => { if (!el) return; el.querySelector('.it')?.remove(); el.classList.toggle('item', !!type); if (type) { const b = document.createElement('b'); b.className = `it it${type}`; el.append(b); } };
  const tile = (k, item = 0) => { const el = document.createElement('i'); el.className = `tile k${k}`; el.style.setProperty('--c', T.TILES[k].color); el.innerHTML = tileSvg(k); setItem(el, item); return el; };
  const gradeChip = (g) => `<em class="gr" style="--c:${T.GRADE[g].color}">${T.GRADE[g].name}</em>`;
  /** 잠금 배경 한 칸: 아래에 깔리는 빛깔(.lock)과 블럭 위에 얹는 테두리·남은 횟수(.lockn) */
  function addLock(i, fresh = false) {
    const l = sess.board.locks[i]; if (!l || lockEls[i]) return;
    const bg = document.createElement('u'), top = document.createElement('u'), col = T.GRADE[T.lockGrade(l.c)].color;
    bg.className = 'lock'; top.className = `lockn ${fresh ? 'fresh' : ''}`; top.innerHTML = `<b>${l.left}</b>`;
    for (const el of [bg, top]) { el.style.setProperty('--c', col); place(el, i); board().append(el); }
    lockEls[i] = [bg, top];
  }
  function hitLock(i, left) { const e = lockEls[i]; if (!e) return; e[1].firstChild.textContent = left; e[1].classList.remove('hit', 'fresh'); void e[1].offsetWidth; e[1].classList.add('hit'); }
  function openLock(i) { const e = lockEls[i]; if (!e) return; delete lockEls[i]; e[1].firstChild.textContent = ''; for (const el of e) el.classList.add('open'); setTimeout(() => e.forEach((el) => el.remove()), 520); }
  function fill() {
    const b = board(), bd = sess.board; for (const el of els) el?.remove();
    els = bd.cells.map((k, i) => { const el = tile(k, bd.items[i]); place(el, i); b.append(el); return el; }); picked = null;
  }
  function drawHead() {
    const sea = T.seaOf(sess.sea);
    $('fhead').innerHTML = `<b>${sea.name}</b><span class="strike" id="fstrike">챔질 ${sess.strikes}</span><span class="moves ${sess.left <= 3 ? 'low' : ''}">남은 수 <b>${sess.left}</b></span><button data-a="fish-help" aria-label="블럭 설명">?</button><button data-a="fish-quit">${creel.length && !sess.done ? '그만 낚기' : '그만하기'}</button>`;
  }
  function drawGoals(goals = sess.goals) {
    const last = creel.slice(-5).map((r) => `<i style="--c:${T.GRADE[r.g].color}">${fishImg(r.fish, true, T.FISH[r.fish].name)}</i>`).join('');
    $('fgoals').innerHTML = `<span class="glabel">1단계<br>입질</span>` + goals.map((g) => `<span class="goalt ${g.got >= g.need ? 'done' : ''}" style="--c:${T.TILES[g.k].color}"><i class="tile">${tileSvg(g.k)}</i><b>${g.got}</b>/${g.need}</span>`).join('')
      + `<span class="creel" id="fcreel"><b>${creel.length}</b>마리${last}</span>`;
  }
  function clearHint() { clearTimeout(hintT); for (const el of els) el?.classList.remove('hint'); }
  function armHint() { clearHint(); hintT = setTimeout(() => { if (!sess || busy || sess.done) return; const mv = findMove(sess.board); if (mv) for (const i of mv) els[i]?.classList.add('hint'); }, 6000); }
  function startFishing(seaId) {
    const r = T.cast(S(), seaId); if (!r.ok) { toast(r.msg, true); sfx('error'); return; }
    $('modal').hidden = true; sess = r.sess; creel = []; busy = false;
    if (!(V()?.visit.kind === 'sea' && V().visit.id === seaId)) enter(T.makeSpot(seaId)); else render();
    const first = !S().fishHelp; S().fishHelp = 1;
    c.save(); const w = W(); w.view({ yaw: 2.45, dist: 7.6, face: 0 }); w.fishing(true); sfx('place');
    const b = board(); b.innerHTML = ''; els = []; lockEls = {}; $('fcards').innerHTML = '';
    drawHead(); drawGoals(); fill(); sess.board.locks.forEach((l, i) => addLock(i)); armHint();
    if (first) fishHelp();
  }
  /** 아이템 블럭이 터지는 모습: 줄은 빛줄기, 네모는 네모 번쩍, 종류·무지개는 블럭마다 번쩍 */
  function blastFx(f) {
    const b = board(), x = f.at % BW, y = Math.floor(f.at / BW), col = T.TILES[f.kind]?.color || '#fff';
    const add = (cls, l, t, w, h) => { const el = document.createElement('s'); el.className = `beam ${cls}`; el.style.cssText = `left:${l / BW * 100}%;top:${t / BH * 100}%;width:${w / BW * 100}%;height:${h / BH * 100}%;--c:${col}`; b.append(el); setTimeout(() => el.remove(), 420); };
    if (f.type === ITEM.H || f.type === ITEM.V) { if (f.cross || f.type === ITEM.H) add('row', 0, y, BW, 1); if (f.cross || f.type === ITEM.V) add('col', x, 0, 1, BH); }
    else if (f.type === ITEM.SQ) { const x0 = Math.max(0, x - 1), y0 = Math.max(0, y - 1); add('sq', x0, y0, Math.min(BW - 1, x + 1) - x0 + 1, Math.min(BH - 1, y + 1) - y0 + 1); }
    else for (const i of f.cells) add(f.type === ITEM.FIVE ? 'dot rb' : 'dot', i % BW, Math.floor(i / BW), 1, 1);
  }
  /** 물고기 한 마리가 낚인 것을 알린다: 3D 에서는 물고기가 올라오고, 판 위쪽에 이름 카드가 잠깐 뜬다 */
  function showCatch(r) {
    creel.push(r); const def = T.FISH[r.fish], g = T.GRADE[r.g], el = document.createElement('div');
    el.className = `fcard ${r.first ? 'new' : ''}`; el.style.setProperty('--c', g.color);
    el.innerHTML = `${fishImg(r.fish, true, def.name)}<span><b>${esc(def.name)}</b> ${r.size}cm${r.first ? ' <em>새 물고기</em>' : r.best ? ' <em>내 최고 기록</em>' : ''}<small>${r.lock >= 0 ? `${g.lock} 잠금 · ` : ''}${g.name} · 동전 +${r.money}${r.stars ? ` · 별 +${r.stars}` : ''}${r.gems ? ` · 보석 +${r.gems}` : ''}</small></span>`;
    const box = $('fcards'); box.append(el); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => el.remove(), 3000);
    W()?.land('fish_' + r.fish, true); sfx(r.first || r.g > 1 ? 'level' : 'coin'); buzz([30, 40, 60]);
  }
  /** 한 수: i 와 j 를 바꾼다. i === j 면 아이템 블럭을 누른 것 */
  async function tryMove(i, j) {
    if (busy || !sess || sess.done || !els[i] || !els[j] || (i !== j && !adjacent(sess.board, i, j))) return;
    busy = true; clearHint(); picked?.classList.remove('sel'); picked = null;
    const a = els[i], b = els[j], mine = sess; if (i !== j) { place(a, j); place(b, i); }      // 먼저 바꾸는 모습을 보여 준다
    const res = T.play(sess, i, j); if (i !== j) await sleep(170); if (sess !== mine) return;
    if (!res) { place(a, i); place(b, j); board().classList.add('nope'); sfx('error'); buzz([18, 40, 18]); await sleep(190); board().classList.remove('nope'); busy = false; armHint(); return; }
    els[i] = b; els[j] = a;
    const landed = res.catches.length ? T.land(S(), sess).list : []; if (landed.length) c.save();
    drawHead();
    for (let n = 0; n < res.steps.length; n++) {
      const st = res.steps[n]; if (sess !== mine) return;
      if (st.shuffle) { toast('맞출 곳이 없어 판을 섞습니다.'); await sleep(260); fill(); await sleep(260); continue; }
      for (const f of st.fx) blastFx(f);
      if (st.fx.length) { sfx('build'); buzz(30); await sleep(110); }
      for (const idx of st.cleared) els[idx]?.classList.add('pop');
      for (const [cell, left] of st.hits) hitLock(cell, left);
      for (const [cell] of st.broke) openLock(cell);
      for (const r of landed) if (r.step === n) showCatch(r);
      drawGoals(st.goals); W()?.strike(st.runs); sfx('harvest'); buzz(15); $('fstrike')?.classList.add('bump');
      await sleep(st.fx.length ? 250 : 190);
      for (const idx of st.cleared) { els[idx]?.remove(); els[idx] = null; }
      for (const [at, type] of st.made) { setItem(els[at], type); els[at]?.classList.add('born'); }
      const mv = st.falls.map(([f, t]) => [els[f], f, t]); for (const [, f] of mv) els[f] = null; for (const [el, , t] of mv) { els[t] = el; if (el) place(el, t); }
      for (const [t, k, m] of st.spawns) { const el = tile(k); el.style.setProperty('--x', t % BW); el.style.setProperty('--y', -1 - m); board().append(el); els[t] = el; void el.offsetWidth; place(el, t); }
      if (st.next) drawGoals(st.next);
      await sleep(240);
    }
    if (sess !== mine) return;
    if (res.relock.length) { for (const [cell] of res.relock) addLock(cell, true); toast('잠금 배경을 모두 풀어 새로 깔렸습니다.'); }
    busy = false; drawHead(); drawGoals();
    if (res.done) finish(); else armHint();
  }
  /** 판이 끝남: 이번에 낚은 물고기를 모아 보여 준다 */
  async function finish(quit = false) {
    const mine = sess, sea = T.seaOf(sess.sea), fee = T.SEA_FEE[sea.d], list = sess.caught; busy = true; sess.done = true; clearHint(); drawHead();
    const again = `<button data-a="fish-again" ${S().money < fee ? 'disabled' : ''}>또 던지기${fee ? ` (동전 ${fee})` : ''}</button> <button data-a="map">지도</button> <button data-a="home">내 뜰로</button>`;
    if (!list.length) W()?.miss();
    if (!quit) { await sleep(list.length ? 1100 : 700); if (sess !== mine) return; }
    render();
    if (list.length) {
      const sum = (k) => list.reduce((n, r) => n + r[k], 0), news = list.filter((r) => r.first).length, top = Math.max(...list.map((r) => r.g));
      const cards = [...list].sort((p, q) => q.g - p.g).map((r) => { const def = T.FISH[r.fish]; return `<span class="cfish ${r.first ? 'new' : ''}" style="--c:${T.GRADE[r.g].color}">${fishImg(r.fish, true, def.name)}<b>${esc(def.name)}</b><small>${T.GRADE[r.g].name} · ${r.size}cm</small>${r.first ? '<em>새</em>' : ''}</span>`; }).join('');
      sfx('level');
      $('modal').innerHTML = `<div class="box catch wide"><h2>${sea.name}에서 ${list.length}마리를 낚았습니다</h2><div class="cgrid">${cards}</div>
        <p class="small">가장 높은 단계 ${T.GRADE[top].name}${news ? ` · 새 물고기 ${news}종` : ''} · 동전 +${sum('money')}${sum('stars') ? ` · 별 +${sum('stars')}` : ''}${sum('gems') ? ` · 보석 +${sum('gems')}` : ''} · 챔질 ${sess.strikes}번</p>${again}</div>`;
    } else {
      sfx('error');
      $('modal').innerHTML = `<div class="box catch"><h2>빈손입니다</h2><p>이번에는 한 마리도 낚지 못했습니다. 위쪽의 목표 블럭을 채우면 1단계 물고기가, 빛깔 배경이 깔린 칸의 블럭을 여러 번 터뜨리면 그 빛깔의 물고기가 낚입니다.</p>${again}</div>`;
    }
    $('modal').hidden = false;
  }
  /** 블럭과 잠금 배경 설명 */
  function fishHelp() {
    const t = (k, item) => `<i class="tile ${item ? 'item' : ''}" style="--c:${T.TILES[k].color}">${tileSvg(k)}${item ? `<b class="it it${item}"></b>` : ''}</i>`;
    const locks = [2, 3, 4, 5, 6, 7, 8].map((g) => `<i class="lk" style="--c:${T.GRADE[g].color}"><b>${g}</b>${T.GRADE[g].lock[0]}</i>`).join('');
    $('modal').innerHTML = `<div class="box wide fhelp"><h2>낚시 블럭</h2><div class="list">
      <p>같은 블럭을 <b>셋 이상 한 줄</b>이나 <b>네모(2×2)</b>로 맞추면 터지고 챔질합니다. 위쪽 <b>목표 블럭</b>을 다 채우면 1단계 물고기가 낚입니다.</p>
      <p class="sec">아이템 블럭 <small>— 아래 모양으로 맞추면 옮긴 자리에 생깁니다. 누르거나 옆으로 옮기면 터집니다.</small></p>
      <div class="hrow">${t(2, 1)}<span><b>줄 블럭</b> · 넷을 한 줄로<small>그 줄을 모두 깹니다(가로로 맞추면 가로줄, 세로면 세로줄). 다른 블럭과 함께 깨지면 십자로 깹니다.</small></span></div>
      <div class="hrow">${t(0, 3)}<span><b>종류 블럭</b> · T · ㄱ 꼴로<small>옮기면 바꾼 블럭과 같은 종류를 판에서 모두 없앱니다. 누르면 제 종류를 없앱니다.</small></span></div>
      <div class="hrow">${t(3, 4)}<span><b>네모 블럭</b> · 네모(2×2)로<small>둘레 3×3 칸을 깹니다.</small></span></div>
      <div class="hrow">${t(5, 5)}<span><b>무지개 블럭</b> · 다섯을 한 줄로<small>누르면 제 종류를 모두 없앱니다. 옮기면 바꾼 블럭의 종류까지 두 종류를 없앱니다.</small></span></div>
      <p class="small">아이템 블럭은 처음 블럭의 모양 그대로라서, 같은 블럭과 맞춰 깨도 제 효과가 다시 터집니다.</p>
      <p class="sec">잠금 배경 <small>— 빛깔이 깔린 칸의 블럭을 적힌 횟수만큼 터뜨리면 풀립니다.</small></p>
      <div class="lks">${locks}</div>
      <p>풀리는 바로 그때 그 빛깔의 물고기가 낚입니다: <b>빨강 2단계</b>, 주황 3단계, 노랑 4단계, 초록 5단계, 파랑 6단계, 남색 7단계, <b>보라 8단계</b>. 먼 바다일수록 높은 빛깔이 깔립니다.</p>
      </div><button data-a="close">닫기</button></div>`;
    $('modal').hidden = false;
  }
  function boardDown(e) {
    const el = e.target.closest?.('.tile'); if (!el || busy || !sess) return; const i = els.indexOf(el); if (i < 0) return;
    down = { i, x: e.clientX, y: e.clientY }; clearHint(); e.preventDefault();
  }
  function boardMove(e) {
    if (!down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; if (Math.hypot(dx, dy) < 16) return;
    const i = down.i, x = i % BW, y = Math.floor(i / BW); down = null;      // 끈 쪽의 옆 칸과 바꾼다
    const [nx, ny] = Math.abs(dx) > Math.abs(dy) ? [x + Math.sign(dx), y] : [x, y + Math.sign(dy)];
    if (nx >= 0 && ny >= 0 && nx < BW && ny < BH) tryMove(i, ny * BW + nx);
  }
  function boardUp() {
    if (!down) return; const i = down.i, el = els[i]; down = null; if (!el || !sess) return;      // 톡 누르기: 하나 고르고 옆 칸을 누르면 바꾼다. 아이템 블럭은 누르면 바로 터진다
    if (picked && picked !== el) { const j = els.indexOf(picked); if (adjacent(sess.board, i, j)) { tryMove(j, i); return; } picked.classList.remove('sel'); picked = null; }
    if (sess.board.items[i]) { tryMove(i, i); return; }
    if (picked === el) { el.classList.remove('sel'); picked = null; } else { picked = el; el.classList.add('sel'); }
    armHint();
  }
  const fb = $('fboard'); fb.addEventListener('pointerdown', boardDown); window.addEventListener('pointermove', boardMove); window.addEventListener('pointerup', boardUp); window.addEventListener('pointercancel', () => { down = null; });

  // ── 원예: 화분 모둠 ── 길러 본 식물을 한 화분에 섞어 보고(값 없음), 마음에 들면 꽃과 돌로 만들어 뜰에 놓는다
  let potView = null;
  function potHTML() {
    const s = S(), d = ui.pot, can = T.potPlants(s), cost = T.potCost(d.ids), have = (k) => s.items[k] || 0, ok = d.ids.length > 0 && have('flower') >= cost.flower && have('stone') >= cost.stone;
    d.ids = d.ids.filter((id) => can.includes(id));
    const styles = T.POTS.map((p) => `<button class="potpick ${d.pot === p.id ? 'on' : ''}" data-a="pot-style" data-id="${p.id}"><i style="background:#${p.color.toString(16).padStart(6, '0')}"></i>${p.name}</button>`).join('');
    const plants = can.map((id) => `<button class="potplant" data-a="pot-add" data-id="${id}" ${d.ids.length >= T.POT_SLOTS ? 'disabled' : ''} title="${PLANTS[id].name}">${sprite(id, PLANTS[id].name)}<small>${PLANTS[id].name}</small></button>`).join('');
    const chosen = d.ids.map((id, i) => `<button class="chip" data-a="pot-del" data-i="${i}">${PLANTS[id].name} ✕</button>`).join('');
    const made = s.pots.map((p, i) => `<div class="row ${ui.hand?.kind === 'pot' && +ui.hand.id === i ? 'held' : ''}"><span class="th potth"><i style="background:#${(T.POTS.find((q) => q.id === p.pot) || T.POTS[0]).color.toString(16).padStart(6, '0')}"></i></span><span class="nm">${(T.POTS.find((q) => q.id === p.pot) || T.POTS[0]).name} 모둠 <em>+${p.deco}</em><small>${p.ids.map((id) => PLANTS[id]?.name || id).join(' · ')}</small></span><button class="mini" data-a="pot-show" data-i="${i}">보기</button><button class="mini buy" data-a="pot-hold" data-i="${i}">놓기</button></div>`).join('');
    return `<div id="potview"></div><div class="potpicks">${styles}</div>
      <p class="sec">섞어 볼 식물 ${d.ids.length}/${T.POT_SLOTS} <small>— 누르면 화분에 들어갑니다. 섞어 보는 데는 값이 들지 않습니다.</small></p>
      ${can.length ? `<div class="potplants">${plants}</div>` : '<p class="empty">아직 길러 본 식물이 없습니다. 씨앗을 사거나 식물을 거두면 여기에서 섞어 볼 수 있습니다.</p>'}
      <div class="potchosen">${chosen || '<span class="quiet">화분이 비어 있습니다.</span>'}${d.ids.length ? '<button class="chip" data-a="pot-clear">모두 빼기</button>' : ''}</div>
      <div class="row"><span class="nm">이 모둠을 만들어 뜰에 놓기 <em>+${d.ids.length ? T.potDeco(d.ids) : 0}</em><small><span class="need ${have('flower') >= cost.flower ? '' : 'lack'}">${icon('flower')}꽃 ${cost.flower}</span> <span class="need ${have('stone') >= cost.stone ? '' : 'lack'}">${icon('stone')}돌 ${cost.stone}</span> · 식물이 여러 가지일수록 꾸밈이 큽니다</small></span><button class="mini buy" data-a="pot-make" ${ok ? '' : 'disabled'}>만들기</button></div>
      <p class="sec">만들어 둔 화분 모둠 ${s.pots.length}</p>${made || '<p class="empty">아직 없습니다.</p>'}`;
  }
  function afterRender() {
    const host = document.getElementById('potview');
    if (host && ui.menu && ui.menuTab === 'pot') { if (!potView) potView = createPotView(); if (potView.el.parentNode !== host) host.append(potView.el); potView.show(ui.pot); potView.setActive(true); }
    else potView?.setActive(false);
    $('fishpane').hidden = !(sess && V()?.visit.kind === 'sea');
  }

  // ── 도감 ──
  function fishBookHTML() {
    const s = S(), n = T.fishCount(s), tot = T.fishTotal(), next = (s.fishGot + 1) * T.FISH_STEP;
    let h = `<p class="sec">물고기 도감 ${n}/${tot}${next <= tot ? ` · ${next}종을 모으면 ${icon('gem')}${T.FISH_GEMS}` : ''}</p><div class="bar"><i style="width:${n / tot * 100}%"></i></div>`;
    for (const sea of T.SEAS) {
      h += `<p class="sec">${sea.name} <span class="diff">${stars5(sea.d)}</span> ${sea.fish.filter(([f]) => s.fish[f]).length}/${sea.fish.length}${s.level < T.SEA_LEVEL[sea.d] ? ` · ${T.SEA_LEVEL[sea.d]}단계에 열림` : ''}</p>`;
      h += sea.fish.map(([f, g]) => { const rec = s.fish[f], def = T.FISH[f]; return `<div class="row fishrow ${rec ? '' : 'locked'}"><span class="th">${fishImg(f, rec, def.name)}</span><span class="nm">${rec ? def.name : '???'} ${gradeChip(g)}<small>${rec ? `${def.size[0]}~${def.size[1]}cm · 내 기록 ${rec.best}cm · ${rec.n}마리${def.note ? ` · ${def.note}` : ''}` : '아직 못 낚았습니다'}</small></span></div>`; }).join('');
    }
    return h + '<p class="hint">세계지도에서 바다를 골라 낚습니다. 1단계는 목표 블럭을 채우면, 2~8단계는 빨주노초파남보 잠금 배경을 풀면 낚입니다. 처음 낚은 물고기는 별을 줍니다.</p>';
  }
  function plantBookHTML() {
    const s = S(), got = Object.keys(s.book.plant).length, tot = Object.keys(PLANTS).length;
    const rows = Object.entries(PLANTS).map(([id, p]) => {
      const have = s.book.plant[id], where = gardensOf(id);
      return `<div class="row ${have ? '' : 'locked'}"><span class="th">${have ? sprite(id, p.name) : '<b class="q">?</b>'}</span><span class="nm">${have ? p.name : '???'}${have && p.season ? ` <em>${c.seasonName(p.season)} 제철</em>` : ''}<small>${have ? `${p.rare ? `희귀 꽃 · ${c.fmt(p.grow)} 뒤 피어 계속 핌` : `${c.fmt(p.grow)} · ${ITEMS[p.crop].name} ${p.n}`} · 꾸밈 +${p.deco}${where.length ? ` · 식물원: ${where.join(', ')}` : ''}` : (p.lv > s.level ? `${p.lv}단계에 씨앗이 열립니다` : p.rare ? '희귀 꽃을 피워 보세요' : '길러서 거두면 적힙니다')}</small></span></div>`;
    }).join('');
    return `<p class="sec">식물 도감 ${got}/${tot}</p><div class="bar"><i style="width:${got / tot * 100}%"></i></div>${rows}`;
  }
  function stampsHTML() {
    const s = S();
    return `<p class="sec">세계 식물원 도장 ${Object.keys(s.visited).length}/${T.COUNTRIES.length}</p><div class="stamps">${T.COUNTRIES.map((d) => `<span class="stampc ${s.visited[d.id] ? 'got' : ''}" title="${d.title}">${d.name}<small>${d.kind}</small></span>`).join('')}</div>`;
  }

  /** 누른 것 처리. 여기서 맡은 것이면 true */
  function click(d) {
    const s = S(), p = ui.pot;
    switch (d.a) {
      case 'pin': pinKey(d.k); break;
      case 'pin-last': $('login').hidden = true; c.login(d.id); break;
      case 'relogin': ui.menu = false; render(); showLogin(); break;
      case 'map': openMap(); break;
      case 'map-close': closeMap(); render(); break;
      case 'map-home': map?.home(); break;
      case 'map-zoom': map?.zoom(+d.d); break;
      case 'mappick': pickMap(d.kind, d.id); break;
      case 'visit': visit(d.id); break;
      case 'fish': case 'fish-again': startFishing(d.id || sess?.sea); break;
      case 'fish-quit': if (sess && !sess.done && sess.caught.length) finish(true); else { leave(false); openMap(); } break;
      case 'fish-help': fishHelp(); break;
      case 'home': leave(); break;
      case 'uses': usesModal(); break;
      case 'booktab': ui.bookTab = d.id; render(); break;
      case 'pot-style': p.pot = d.id; render(); break;
      case 'pot-add': if (p.ids.length < T.POT_SLOTS) { p.ids.push(d.id); sfx('plant'); } render(); break;
      case 'pot-del': p.ids.splice(+d.i, 1); render(); break;
      case 'pot-clear': p.ids = []; render(); break;
      case 'pot-show': ui.pot = { pot: s.pots[+d.i].pot, ids: [...s.pots[+d.i].ids] }; render(); break;
      case 'pot-make': act(T.makePot(s, p.pot, p.ids), 'craft'); break;
      case 'pot-hold': ui.hand = ui.hand?.kind === 'pot' && +ui.hand.id === +d.i ? null : { kind: 'pot', id: +d.i }; ui.sel = null; if (ui.hand) ui.inv = ui.menu = false; render(); break;
      default: return false;
    }
    return true;
  }
  /** 자판: 번호 넣는 화면에서는 숫자·지우기·엔터 */
  function key(e) {
    if ($('login').hidden) return false;
    if (/^\d$/.test(e.key)) pinKey(e.key); else if (e.key === 'Backspace') pinKey('del'); else if (e.key === 'Enter') pinKey('ok'); else return false;
    e.preventDefault(); return true;
  }
  return {
    showLogin, openMap, closeMap, visitBar, visitInfo, visitCell, potHTML, afterRender, fishBookHTML, plantBookHTML, stampsHTML, click, key, startFishing, visit, leave,
    get fishing() { return sess; }, get map() { return map; }, get potView() { return potView; },
    /** 시험·점검용: 낚시 판에서 한 수를 둔다(i === j 면 아이템 블럭 누르기) */
    move: tryMove, fishHelp,
  };
}
