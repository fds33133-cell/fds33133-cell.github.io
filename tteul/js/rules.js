// 뜰과 공방 — 규칙. 화면과 분리된 순수 로직이라 tools/test.mjs, tools/year.mjs 로 검사한다.
// 모든 동작은 { ok, msg } 를 돌려주고, 상태(state)를 직접 고친다. 시간은 state.clock(초)으로 흐르고, 날짜는 syncDay(s, now)로 맞춘다.
import {
  PLANTS, OFF_SEASON, STAGE_AT, STAGE_NAMES, CUT_STAGE, ITEMS, FACTORIES, FACTORY_GRADES, BUILDINGS, FURNITURE, SET_BONUS, WALLS, FLOORS, MAX_LEVEL, levelNeed,
  START, ROCK_STONE, TREE_LOG, WORLD, REGIONS, HOME, REGION_PRICE, SEASONS, SEASON_DAYS, ORDERS_PER_DAY, ORDER_BONUS, STREAK, BOOK_REWARDS, ACHIEVEMENTS, GEMS, DENSITY, FOOTPRINT,
  REMOVED, SKY_MAX,
} from './data.js';

const ok = (msg = '') => ({ ok: true, msg });
const no = (msg) => ({ ok: false, msg });
const key = (x, y) => `${x},${y}`;
const add = (bag, id, n) => { bag[id] = (bag[id] || 0) + n; if (bag[id] <= 0) delete bag[id]; };

// ── 월드 ── 지형은 씨앗 값에서 계산한다(저장하지 않는다)
function hash(seed, x, y) { let h = (seed ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function noise(seed, x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sm = (t) => t * t * (3 - 2 * t);
  const a = hash(seed, xi, yi), b = hash(seed, xi + 1, yi), c = hash(seed, xi, yi + 1), d = hash(seed, xi + 1, yi + 1);
  return a + (b - a) * sm(fx) + (c - a) * sm(fy) + (a - b - c + d) * sm(fx) * sm(fy);
}
export const inWorld = (x, y) => x >= 0 && y >= 0 && x < WORLD.w && y < WORLD.h;
export const regionOf = (x, y) => Math.floor(y / WORLD.region) * WORLD.cols + Math.floor(x / WORLD.region);
export const regionBox = (i) => ({ x: (i % WORLD.cols) * WORLD.region, y: Math.floor(i / WORLD.cols) * WORLD.region, w: WORLD.region, h: WORLD.region });
const tcache = {};
/** 'water' | 'sand' | 'grass' */
export function terrain(seed, x, y) {
  const m = tcache[seed] || (tcache[seed] = {}), k = y * WORLD.w + x;
  if (m[k]) return m[k];
  const r = REGIONS[regionOf(x, y)], n = noise(seed, x / 9, y / 9);
  return (m[k] = n < r.water ? 'water' : n < r.water + 0.05 ? 'sand' : 'grass');
}

/** 그 칸의 지형. 판 연못(s.ponds)은 물이다 */
export const tile = (s, x, y) => s.ponds?.[key(x, y)] ? 'water' : terrain(s.seed, x, y);

/** 지형을 직접 정한다(식물원·낚시터 같은 구경용 섬). fn(x, y) → 'water' | 'sand' | 'grass' */
export function defineTerrain(seed, fn) { const m = (tcache[seed] = {}); for (let y = 0; y < WORLD.h; y++) for (let x = 0; x < WORLD.w; x++) m[y * WORLD.w + x] = fn(x, y); }

export function newGame(seed = WORLD.seed) {
  const s = {
    v: 4, seed, clock: 0, money: START.money, gems: START.gems, seeds: { ...START.seeds }, items: {}, furn: {}, cells: {}, ponds: {}, rooms: {}, level: 1, nextId: 1, speed: 1, owned: [HOME], pos: null,
    stars: 0, counts: { harvest: 0, craft: 0, order: 0, land: 1, days: 0, fish: 0, visit: 0 }, fish: {}, fishGot: 0, visited: {}, pots: [], book: { plant: {}, furn: {}, build: {} }, bookGot: 0, ach: {},
    day: null, day0: null, orders: [], ordersBonus: false, streak: 0, lastLogin: null, loginGot: true, news: [],
  };
  for (let y = 0; y < WORLD.h; y++) for (let x = 0; x < WORLD.w; x++) {
    if (terrain(seed, x, y) === 'water') continue;
    const r = REGIONS[regionOf(x, y)], h = hash(seed + 7, x, y);
    const tr = r.tree * DENSITY, ro = r.rock * DENSITY, wi = r.wild * DENSITY;
    if (h < tr) s.cells[key(x, y)] = { type: 'tree' };
    else if (h < tr + ro) s.cells[key(x, y)] = { type: 'rock' };
    else if (h < tr + ro + wi) s.cells[key(x, y)] = { type: 'wild' };
  }
  // 시작 자리: 집터 가운데에서 가장 가까운 땅. 둘레 두 칸은 비워 둔다
  const b = regionBox(HOME), cx = b.x + b.w / 2, cy = b.y + b.h / 2; let best = null;
  for (let y = b.y + 1; y < b.y + b.h - 1; y++) for (let x = b.x + 1; x < b.x + b.w - 1; x++) {
    if (terrain(seed, x, y) === 'water') continue;
    const d = (x - cx) ** 2 + (y - cy) ** 2; if (!best || d < best.d) best = { x, y, d };
  }
  s.pos = { x: best.x, y: best.y };
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) delete s.cells[key(best.x + dx, best.y + dy)];
  return s;
}

// ── 여러 칸 차지 ── 공장·건물은 왼쪽 위 칸(기준 칸)에 놓이고, 나머지 칸에는 { type: 'part', of: '기준 칸' } 이 들어간다
export const footprintOf = (kind) => FOOTPRINT[kind] || 1;
export const footprint = (c) => (c?.type === 'decor' && FURNITURE[c.id]?.big) || (c && FOOTPRINT[c.type]) || 1;      // 큰 꾸밈(아파트)은 big×big칸
/** 그 칸에 있는 것. 여러 칸짜리의 일부면 기준 칸과 그 물건을 돌려준다 */
export function at(s, x, y) {
  const c = s.cells[key(x, y)];
  if (c?.type === 'part') { const [ox, oy] = c.of.split(',').map(Number); return { x: ox, y: oy, c: s.cells[c.of] }; }
  return { x, y, c };
}
/** (x,y)를 왼쪽 위로 하는 n×n칸이 모두 비어 있고 가진 땅인가 */
export function canPlace(s, x, y, n) {
  for (let dy = 0; dy < n; dy++) for (let dx = 0; dx < n; dx++) if (!inLand(s, x + dx, y + dy) || s.cells[key(x + dx, y + dy)]) return false;
  return true;
}
/** 가진 땅에서 n×n칸이 비어 있는 첫 자리 [x, y]. 없으면 null */
export function findArea(s, n) {
  for (const r of s.owned) { const b = regionBox(r); for (let y = b.y; y <= b.y + b.h - n; y++) for (let x = b.x; x <= b.x + b.w - n; x++) if (canPlace(s, x, y, n)) return [x, y]; }
  return null;
}

export const owns = (s, x, y) => inWorld(x, y) && s.owned.includes(regionOf(x, y));
/** 심거나 지을 수 있는 땅인가(가진 땅이고 물이 아님) */
export const inLand = (s, x, y) => owns(s, x, y) && tile(s, x, y) !== 'water';
/** 걸어갈 수 있는 칸인가: 빈 땅, 식물, 들꽃 */
export function walkable(s, x, y) {
  const c = s.cells[key(x, y)];
  if (c?.type === 'decor' && FURNITURE[c.id].water) return owns(s, x, y) && !!FURNITURE[c.id].walk;      // 다리 · 징검돌은 물 위로 건넌다
  if (!inLand(s, x, y)) return false;
  return !c || c.type === 'plant' || c.type === 'wild' || (c.type === 'decor' && !!FURNITURE[c.id].walk);
}
/** from에서 (tx,ty)까지 가는 길. 그 칸에 설 수 없으면 바로 옆 칸까지. 길이 없으면 null. 돌려주는 값은 지나갈 칸들(출발 칸 빼고) */
export function path(s, from, tx, ty) {
  const goal = (x, y) => walkable(s, tx, ty) ? x === tx && y === ty : Math.abs(x - tx) + Math.abs(y - ty) === 1;
  if (goal(from.x, from.y)) return [];
  const prev = { [key(from.x, from.y)]: null }, q = [[from.x, from.y]];
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = key(nx, ny);
      if (k in prev || !walkable(s, nx, ny)) continue;
      prev[k] = [x, y]; q.push([nx, ny]);
      if (goal(nx, ny)) { const out = []; let c = [nx, ny]; while (c && !(c[0] === from.x && c[1] === from.y)) { out.unshift({ x: c[0], y: c[1] }); c = prev[key(c[0], c[1])]; } return out; }
    }
  }
  return null;
}
/** 살 수 있는 땅: 가진 땅과 맞닿은 곳 */
export function regionState(s, i) {
  if (s.owned.includes(i)) return 'owned';
  const c = i % WORLD.cols, r = Math.floor(i / WORLD.cols);
  const near = s.owned.some((o) => Math.abs(o % WORLD.cols - c) + Math.abs(Math.floor(o / WORLD.cols) - r) === 1);
  return near ? 'open' : 'far';
}
export const regionPrice = (s) => REGION_PRICE[s.owned.length - 1];
export function buyRegion(s, i) {
  if (!REGIONS[i]) return no('없는 땅입니다.');
  const st = regionState(s, i);
  if (st === 'owned') return no('이미 가진 땅입니다.');
  if (st === 'far') return no('가진 땅과 맞닿은 곳부터 살 수 있습니다.');
  const p = regionPrice(s);
  if (s.money < p) return no(`동전이 ${p - s.money}개 모자랍니다.`);
  s.money -= p; s.owned.push(i); s.counts.land = s.owned.length;
  return ok(`${REGIONS[i].name}을(를) 샀습니다.`);
}

// ── 날짜와 계절 ──
/** 그 시각의 날짜 번호(그 사람의 시간대 기준) */
export const dayOf = (now, tzMin = new Date(now).getTimezoneOffset()) => Math.floor((now - tzMin * 60000) / 86400000);
/** 0 봄 · 1 여름 · 2 가을 · 3 겨울. 실제 SEASON_DAYS 일마다 바뀐다 */
export const seasonIndex = (s) => s.day == null ? 0 : Math.floor((s.day - s.day0) / SEASON_DAYS) % SEASONS.length;
export const season = (s) => SEASONS[seasonIndex(s)];
export const seasonDay = (s) => s.day == null ? 1 : (s.day - s.day0) % SEASON_DAYS + 1;
const inSeason = (s, def) => !def.season || def.season === season(s).id;

/** 날이 바뀌었으면 오늘의 주문과 출석을 새로 연다. 새 날이면 true */
export function syncDay(s, now, tzMin) {
  const d = dayOf(now, tzMin);
  if (s.day0 == null) s.day0 = d;
  if (s.day === d) return false;
  s.day = d; s.counts.days++;
  s.streak = s.lastLogin === d - 1 ? s.streak + 1 : 1; s.lastLogin = d; s.loginGot = false;
  s.orders = makeOrders(s); s.ordersBonus = false;
  return true;
}
/** 출석 상 받기 */
export function claimLogin(s) {
  if (s.loginGot) return no('오늘 출석 상은 이미 받았습니다.');
  const r = STREAK[(s.streak - 1) % STREAK.length]; s.loginGot = true; const got = [];
  if (r.money) { s.money += r.money; got.push(`동전 ${r.money}`); }
  if (r.stars) { s.stars += r.stars; got.push(`별 ${r.stars}`); }
  if (r.gems) { s.gems += r.gems; got.push(`보석 ${r.gems}`); }
  if (r.seeds) { const ids = Object.keys(PLANTS).filter((id) => !PLANTS[id].rare && PLANTS[id].lv <= s.level && inSeason(s, PLANTS[id])), id = ids[(s.day + s.streak) % ids.length]; add(s.seeds, id, r.seeds); got.push(`${PLANTS[id].name} 씨앗 ${r.seeds}`); }
  return ok(`연속 ${s.streak}일째 출석: ${got.join(', ')}`);
}

// ── 오늘의 주문 ── 날짜와 단계에서 정해진다(같은 날 다시 열어도 같다)
function makeOrders(s) {
  const rnd = (i, k) => hash(s.seed + 31, s.day * 7 + i, k), out = [], used = {};
  const crops = [...new Set(Object.values(PLANTS).filter((p) => !p.rare && p.lv <= s.level).map((p) => p.crop)), 'stone'];
  const mats = Object.values(FACTORIES).filter((f) => f.lv <= s.level).map((f) => f.output);
  const furn = Object.keys(FURNITURE).filter((id) => !FURNITURE[id].rare && FURNITURE[id].lv <= s.level && inSeason(s, FURNITURE[id]));
  for (let i = 0; i < ORDERS_PER_DAY; i++) {
    for (let t = 0; t < 6; t++) {        // 같은 물건이 겹치면 다시 고른다
      const r = rnd(i, t), kind = !mats.length || r < 0.4 ? 'crop' : r < 0.7 || !furn.length ? 'mat' : 'furn';
      const pool = kind === 'crop' ? crops : kind === 'mat' ? mats : furn, id = pool[Math.floor(rnd(i, t + 10) * pool.length)];
      if (used[id] && t < 5) continue;
      used[id] = 1;
      if (kind === 'furn') { const f = FURNITURE[id]; out.push({ kind: 'furn', id, n: 1, money: 20 + f.deco * 6, stars: f.deco >= 10 ? 3 : 2, done: false }); }
      else { const n = kind === 'crop' ? 4 + Math.floor(rnd(i, t + 20) * 7) : 2 + Math.floor(rnd(i, t + 20) * 4); out.push({ kind: 'item', id, n, money: Math.round(ITEMS[id].sell * n * 1.6), stars: kind === 'crop' ? 1 : 2, done: false }); }
      break;
    }
  }
  return out;
}
export const orderName = (o) => o.kind === 'furn' ? FURNITURE[o.id].name : ITEMS[o.id].name;
export const canDeliver = (s, o) => !o.done && ((o.kind === 'furn' ? s.furn[o.id] : s.items[o.id]) || 0) >= o.n;
export function deliver(s, i) {
  const o = s.orders[i];
  if (!o) return no('없는 주문입니다.');
  if (o.done) return no('이미 채운 주문입니다.');
  if (!canDeliver(s, o)) return no(`${orderName(o)}이(가) 모자랍니다.`);
  add(o.kind === 'furn' ? s.furn : s.items, o.id, -o.n); o.done = true; s.money += o.money; s.stars += o.stars; s.counts.order++;
  let msg = `주문을 채웠습니다. 동전 ${o.money}, 별 ${o.stars}`;
  if (!s.ordersBonus && s.orders.every((x) => x.done)) { s.ordersBonus = true; s.money += ORDER_BONUS.money; s.stars += ORDER_BONUS.stars; s.gems += GEMS.orders; msg += ` · 오늘 주문을 다 채워 덤으로 동전 ${ORDER_BONUS.money}, 별 ${ORDER_BONUS.stars}, 보석 ${GEMS.orders}`; }
  return ok(msg);
}

// ── 식물과 공장 ──
/** 식물이 얼마나 자랐나 0~1 */
export function growth(s, c) {
  const p = PLANTS[c.id], need = (c.cut ? p.regrow : p.grow) * (inSeason(s, p) ? 1 : OFF_SEASON);
  if (c.bloom) return 1;                 // 희귀 꽃은 한번 피면 계속 피어 있다
  return Math.min(1, (s.clock - c.t) / need);
}
/** 식물의 자람 단계. i: 0 씨앗 · 1 새싹 · 2 풀잎 · 3 꽃봉오리 · 4 개화 · 5 만개, g: 모습에 쓰는 자람 비율(거둔 뒤에는 풀잎 단계에서 시작), name: 단계 이름 */
export function stage(s, c) {
  const p = PLANTS[c.id], raw = growth(s, c), g = c.cut ? STAGE_AT[CUT_STAGE] + (1 - STAGE_AT[CUT_STAGE]) * raw : raw;
  let i = 0; while (i < STAGE_AT.length - 1 && g >= STAGE_AT[i + 1] - 1e-9) i++;
  const names = STAGE_NAMES[p.crop === 'log' ? 'tree' : p.crop === 'fodder' || p.crop === 'grain' ? 'grain' : 'flower'];
  return { i, g, name: names[i] };
}
export const grade = (c) => FACTORY_GRADES[c.g || 0];
export const factoryTime = (c) => FACTORIES[c.id].time / grade(c).speed;
/** 공장: 지난 시간만큼 재료를 만든다 */
function runFactory(s, c) {
  const t = factoryTime(c);
  while (c.queue > 0 && s.clock - c.t >= t) { c.queue--; c.done++; c.t += t; }
  if (c.queue === 0) c.t = s.clock;
}
export function tick(s, dt) {
  s.clock += dt * (s.speed || 1);
  for (const c of Object.values(s.cells)) { if (c.type === 'factory') runFactory(s, c); else if (c.type === 'plant' && !c.bloom && PLANTS[c.id].rare && growth(s, c) >= 1) c.bloom = true; }
  return levelUp(s);
}

// ── 꾸밈 점수, 단계, 도감, 업적 ──
export function roomScore(room) {
  let sc = 0; const mats = {};
  for (const it of room.items) { const f = FURNITURE[it.id]; sc += f.deco; if (f.mat) mats[f.mat] = (mats[f.mat] || 0) + 1; }
  const bonus = Object.values(mats).filter((n) => n >= 3).length * SET_BONUS;
  return { score: sc + bonus, bonus };
}
export function score(s) {
  let sc = 0;
  for (const c of Object.values(s.cells)) {
    if (c.type === 'plant' && growth(s, c) >= 1) sc += PLANTS[c.id].deco;
    else if (c.type === 'decor') sc += FURNITURE[c.id].deco;
    else if (c.type === 'pot') sc += c.mix.deco;
    else if (c.type === 'factory') sc += FACTORIES[c.id].deco;
    else if (c.type === 'building') sc += BUILDINGS[c.id].deco + roomScore(s.rooms[c.room]).score;
  }
  return sc + Object.keys(s.ponds || {}).length * FURNITURE.pond.deco;
}
const BOOK_TOTAL = Object.keys(PLANTS).length + Object.keys(FURNITURE).length + Object.keys(BUILDINGS).length;
export const bookCount = (s) => Object.keys(s.book.plant).length + Object.keys(s.book.furn).length + Object.keys(s.book.build).length;
export const bookProgress = (s) => bookCount(s) / BOOK_TOTAL;
export const bookTotal = () => BOOK_TOTAL;
/** 도감 상과 업적을 준다. 받은 것은 s.news 에 쌓인다(화면이 꺼내 보여 준다) */
export function grant(s) {
  while (s.bookGot < BOOK_REWARDS.length && bookProgress(s) >= BOOK_REWARDS[s.bookGot].at - 1e-9) { const r = BOOK_REWARDS[s.bookGot++]; s.stars += r.stars; s.money += r.money; s.gems += GEMS.book; s.news.push(`도감 ${Math.round(r.at * 100)}% — 별 ${r.stars}, 동전 ${r.money}, 보석 ${GEMS.book}`); }
  for (const a of ACHIEVEMENTS) if (!s.ach[a.id] && s.counts[a.count] >= a.need) { s.ach[a.id] = 1; s.stars += a.stars; s.gems += GEMS.achievement; s.news.push(`업적 「${a.name}」 — 별 ${a.stars}, 보석 ${GEMS.achievement}`); }
}
/** 단계는 한 번 오르면 내려가지 않는다(꽃을 거둬 점수가 잠깐 줄어도). 꾸밈 점수와 별이 함께 차야 오른다 */
export function levelUp(s) {
  grant(s);
  const sc = score(s); let up = false;
  while (s.level < MAX_LEVEL) { const n = levelNeed(s.level + 1); if (sc < n.score || s.stars < n.stars) break; s.level++; s.gems += GEMS.level; up = true; }
  return up;
}
/** 다음 단계에 필요한 것. 끝 단계면 null */
export const nextGoal = (s) => s.level < MAX_LEVEL ? levelNeed(s.level + 1) : null;

// ── 뜰 ──
export function plant(s, x, y, id) {
  const p = PLANTS[id];
  if (!p) return no('없는 씨앗입니다.');
  if (!inLand(s, x, y)) return no(owns(s, x, y) ? '물 위에는 놓을 수 없습니다.' : '아직 사지 않은 땅입니다.');
  if (s.cells[key(x, y)]) return no('이미 무언가 있는 자리입니다.');
  if (!(s.seeds[id] > 0)) return no(`${p.name} 씨앗이 없습니다.`);
  add(s.seeds, id, -1);
  s.cells[key(x, y)] = { type: 'plant', id, t: s.clock, cut: false };
  if (p.rare) s.book.plant[id] = 1;
  return ok(`${p.name}을(를) 심었습니다.${p.rare ? ' 피면 계속 피어 있습니다.' : inSeason(s, p) ? '' : ' 제철이 아니라 천천히 자랍니다.'}`);
}
export function harvest(s, x, y) {
  const c = s.cells[key(x, y)];
  if (!c || c.type !== 'plant') return no('거둘 식물이 없습니다.');
  if (PLANTS[c.id].rare) return no('꾸밈 꽃이라 거두지 않습니다.');
  if (growth(s, c) < 1) return no('아직 덜 자랐습니다.');
  const p = PLANTS[c.id];
  add(s.items, p.crop, p.n); c.t = s.clock; c.cut = true; s.counts.harvest++; s.book.plant[c.id] = 1;
  return ok(`${ITEMS[p.crop].name} ${p.n}개를 거뒀습니다.`);
}
/** 식물·공장을 치운다. 건물은 안에 가구가 없을 때만. 식물은 씨앗으로 돌아오지 않는다. */
export function remove(s, x, y) {
  const a = at(s, x, y); x = a.x; y = a.y; const c = a.c;
  if (!c && s.ponds?.[key(x, y)] && owns(s, x, y)) { delete s.ponds[key(x, y)]; add(s.furn, 'pond', 1); return ok('연못을 메웠습니다. 연못은 인벤토리로 돌아왔습니다.'); }
  if (!c) return no('빈 자리입니다.');
  if (!owns(s, x, y)) return no('아직 사지 않은 땅입니다.');
  if (c.type === 'tree') { delete s.cells[key(x, y)]; add(s.items, 'log', TREE_LOG); return ok(`나무를 베어 통나무 ${TREE_LOG}개를 얻었습니다.`); }
  if (c.type === 'wild') { delete s.cells[key(x, y)]; add(s.items, 'flower', 1); return ok('들꽃을 꺾어 꽃 1개를 얻었습니다.'); }
  if (c.type === 'rock') { delete s.cells[key(x, y)]; add(s.items, 'stone', ROCK_STONE); return ok(`바위를 치워 돌 ${ROCK_STONE}개를 얻었습니다.`); }
  if (c.type === 'pot') { delete s.cells[key(x, y)]; s.pots.push(c.mix); return ok('화분 모둠을 거뒀습니다.'); }
  if (c.type === 'decor') { const n = footprint(c), k0 = key(x, y); for (let dy = 0; dy < n; dy++) for (let dx = 0; dx < n; dx++) { const k = key(x + dx, y + dy); if (k === k0 || s.cells[k]?.of === k0) delete s.cells[k]; } add(s.furn, c.id, 1); return ok(`${FURNITURE[c.id].name}을(를) 거뒀습니다.`); }
  if (c.type === 'plant') { delete s.cells[key(x, y)]; add(s.seeds, c.id, 1); return ok(PLANTS[c.id].rare ? `${PLANTS[c.id].name}을(를) 캐서 씨앗으로 돌려놓았습니다.` : `땅을 되돌리고 ${PLANTS[c.id].name} 씨앗 1개를 돌려받았습니다.`); }      // 심은 것을 치우면 씨앗이 돌아온다
  if (c.type === 'factory') { if (c.queue || c.done) return no('공장 안의 것을 먼저 꺼내세요.'); s.money += Math.floor(FACTORIES[c.id].cost / 2); }
  if (c.type === 'building') { if (s.rooms[c.room].items.length) return no('안의 가구를 먼저 치우세요.'); delete s.rooms[c.room]; s.money += Math.floor(BUILDINGS[c.id].cost / 2); }
  const n = footprint(c), k0 = key(x, y);
  for (let dy = 0; dy < n; dy++) for (let dx = 0; dx < n; dx++) { const k = key(x + dx, y + dy); if (k === k0 || s.cells[k]?.of === k0) delete s.cells[k]; }
  return ok('치웠습니다.');
}
export function build(s, x, y, kind, id) {
  const def = (kind === 'factory' ? FACTORIES : BUILDINGS)[id];
  if (!def) return no('없는 건물입니다.');
  const n = footprintOf(kind);
  if (!canPlace(s, x, y, n)) { if (!inLand(s, x, y)) return no(owns(s, x, y) ? '물 위에는 놓을 수 없습니다.' : '아직 사지 않은 땅입니다.'); return no(n > 1 ? `${n}×${n}칸이 비어 있어야 합니다.` : '이미 무언가 있는 자리입니다.'); }
  if (def.lv > s.level) return no(`${def.lv}단계에 열립니다.`);
  if (s.money < def.cost) return no(`동전이 ${def.cost - s.money}개 모자랍니다.`);
  s.money -= def.cost;
  if (kind === 'factory') s.cells[key(x, y)] = { type: 'factory', id, queue: 0, done: 0, t: s.clock, g: 0 };
  else {
    const room = 'r' + (s.nextId++);
    s.rooms[room] = { w: def.room[0], h: def.room[1], wall: WALLS[0].id, floor: FLOORS[0].id, items: [] };
    s.cells[key(x, y)] = { type: 'building', id, room }; s.book.build[id] = 1;
  }
  for (let dy = 0; dy < n; dy++) for (let dx = 0; dx < n; dx++) if (dx || dy) s.cells[key(x + dx, y + dy)] = { type: 'part', of: key(x, y) };
  return ok(`${def.name}을(를) 지었습니다.`);
}

// ── 옮기기 ── 공장 · 건물 · 꾸밈 · 화분 모둠을 다른 자리로. 안의 것(공장 진행, 방 가구)은 그대로 따라간다
export const MOVABLE = { factory: 1, building: 1, decor: 1, pot: 1 };
/** (fx,fy)의 것을 (tx,ty)를 왼쪽 위로 해서 놓을 수 있는가. 자기 자신이 차지한 칸은 비어 있는 것으로 본다 */
export function canMoveTo(s, fx, fy, tx, ty) {
  const a = at(s, fx, fy), c = a.c; if (!c || !MOVABLE[c.type]) return false;
  const k0 = key(a.x, a.y), n = footprint(c), f = c.type === 'decor' ? FURNITURE[c.id] : null;
  for (let dy = 0; dy < n; dy++) for (let dx = 0; dx < n; dx++) {
    const x = tx + dx, y = ty + dy, k = key(x, y), o = s.cells[k];
    if (!owns(s, x, y)) return false;
    if (o && k !== k0 && o.of !== k0) return false;
    const wet = tile(s, x, y) === 'water';
    if (f?.water ? !wet : wet) return false;
  }
  return true;
}
export function move(s, fx, fy, tx, ty) {
  const a = at(s, fx, fy), c = a.c;
  if (!c) return no('옮길 것이 없습니다.');
  if (!MOVABLE[c.type]) return no('이것은 옮길 수 없습니다.');
  if (!owns(s, tx, ty)) return no('아직 사지 않은 땅입니다.');
  const n = footprint(c), k0 = key(a.x, a.y);
  if (a.x === tx && a.y === ty) return no('같은 자리입니다.');
  if (!canMoveTo(s, a.x, a.y, tx, ty)) { const f = c.type === 'decor' && FURNITURE[c.id]; return no(f?.water ? `${f.name}은(는) 물 위에만 놓습니다.` : n > 1 ? `${n}×${n}칸이 빈 땅이어야 합니다.` : '빈 땅에만 옮길 수 있습니다.'); }
  for (let dy = 0; dy < n; dy++) for (let dx = 0; dx < n; dx++) { const k = key(a.x + dx, a.y + dy); if (k === k0 || s.cells[k]?.of === k0) delete s.cells[k]; }
  const k1 = key(tx, ty); s.cells[k1] = c;
  for (let dy = 0; dy < n; dy++) for (let dx = 0; dx < n; dx++) if (dx || dy) s.cells[key(tx + dx, ty + dy)] = { type: 'part', of: k1 };
  const name = c.type === 'factory' ? FACTORIES[c.id].name : c.type === 'building' ? BUILDINGS[c.id].name : c.type === 'decor' ? FURNITURE[c.id].name : '화분 모둠';
  return ok(`${name}을(를) 옮겼습니다.`);
}

// ── 공장 ──
export function feed(s, x, y) {
  const c = at(s, x, y).c;
  if (!c || c.type !== 'factory') return no('공장이 아닙니다.');
  const f = FACTORIES[c.id];
  runFactory(s, c);
  if (c.queue + c.done >= grade(c).slots) return no('공장이 꽉 찼습니다. 만든 것을 먼저 꺼내세요.');
  if (!((s.items[f.input] || 0) >= f.need)) return no(`${ITEMS[f.input].name}이(가) ${f.need}개 필요합니다.`);
  add(s.items, f.input, -f.need);
  if (c.queue === 0) c.t = s.clock;
  c.queue++;
  return ok(`${ITEMS[f.input].name}을(를) 넣었습니다.`);
}
export function collect(s, x, y) {
  const c = at(s, x, y).c;
  if (!c || c.type !== 'factory') return no('공장이 아닙니다.');
  runFactory(s, c);
  if (!c.done) return no('아직 만든 것이 없습니다.');
  const f = FACTORIES[c.id], n = c.done;
  add(s.items, f.output, n); c.done = 0;
  return ok(`${ITEMS[f.output].name} ${n}개를 꺼냈습니다.`);
}
/** 다음 등급으로 올리는 값. 끝 등급이면 null */
export const upgradeCost = (c) => { const g = FACTORY_GRADES[(c.g || 0) + 1]; return g ? FACTORIES[c.id].cost * g.cost : null; };
export function upgrade(s, x, y) {
  const c = at(s, x, y).c;
  if (!c || c.type !== 'factory') return no('공장이 아닙니다.');
  const cost = upgradeCost(c);
  if (cost == null) return no('더 올릴 수 없습니다.');
  if (s.money < cost) return no(`동전이 ${cost - s.money}개 모자랍니다.`);
  runFactory(s, c); s.money -= cost; c.g = (c.g || 0) + 1;
  return ok(`${FACTORIES[c.id].name}을(를) ${c.g + 1}등급으로 올렸습니다.`);
}

// ── 가게와 공방 ──
export function buySeed(s, id) {
  const p = PLANTS[id];
  if (!p) return no('없는 씨앗입니다.');
  if (p.lv > s.level) return no(`${p.lv}단계에 열립니다.`);
  if (p.rare) { if (s.gems < p.gems) return no(`보석이 ${p.gems - s.gems}개 모자랍니다.`); s.gems -= p.gems; add(s.seeds, id, 1); return ok(`${p.name} 씨앗을 샀습니다.`); }
  if (s.money < p.seed) return no('동전이 모자랍니다.');
  s.money -= p.seed; add(s.seeds, id, 1);
  return ok(`${p.name} 씨앗을 샀습니다.`);
}
export function buyItem(s, id) {
  const it = ITEMS[id];
  if (!it || !it.buy) return no('팔지 않는 물건입니다.');
  if (s.money < it.buy) return no('동전이 모자랍니다.');
  s.money -= it.buy; add(s.items, id, 1);
  return ok(`${it.name}을(를) 샀습니다.`);
}
export function sell(s, id, n = 1) {
  if (!((s.items[id] || 0) >= n)) return no('팔 것이 없습니다.');
  add(s.items, id, -n); s.money += ITEMS[id].sell * n;
  return ok(`${ITEMS[id].name} ${n}개를 팔았습니다.`);
}
export const canCraft = (s, id) => inSeason(s, FURNITURE[id]) && s.gems >= (FURNITURE[id].gems || 0) && Object.entries(FURNITURE[id].cost).every(([k, n]) => (s.items[k] || 0) >= n);
export function craft(s, id) {
  const f = FURNITURE[id];
  if (!f) return no('없는 가구입니다.');
  if (f.lv > s.level) return no(`${f.lv}단계에 열립니다.`);
  if (!inSeason(s, f)) return no(`${SEASONS.find((x) => x.id === f.season).name}에만 만들 수 있습니다.`);
  if (!canCraft(s, id)) return no(f.gems && s.gems < f.gems ? `보석이 ${f.gems - s.gems}개 모자랍니다.` : '재료가 모자랍니다.');
  for (const [k, n] of Object.entries(f.cost)) add(s.items, k, -n);
  if (f.gems) s.gems -= f.gems;
  add(s.furn, id, 1); s.counts.craft++; s.book.furn[id] = 1;
  return ok(`${f.name}을(를) 만들었습니다.`);
}

// ── 실내 ──
export function placeFurniture(s, room, x, y, id) {
  const r = s.rooms[room];
  if (!r) return no('없는 방입니다.');
  if (x < 0 || y < 0 || x >= r.w || y >= r.h) return no('방 밖입니다.');
  if (r.items.some((it) => it.x === x && it.y === y)) return no('이미 가구가 있는 자리입니다.');
  if (!(s.furn[id] > 0)) return no('그 가구가 없습니다.');
  if (FURNITURE[id].garden) return no('정원 꾸밈은 밖에 놓습니다.');
  add(s.furn, id, -1); r.items.push({ id, x, y, flip: false });
  return ok(`${FURNITURE[id].name}을(를) 놓았습니다.`);
}
/** 가구나 정원 꾸밈을 밖의 빈 땅에 놓는다(꾸밈 점수에 든다). 치우면 인벤토리로 돌아온다 */
/** 뜰에 놓인 하늘 물건 수 */
export const skyCount = (s) => Object.values(s.cells).filter((c) => c.type === 'decor' && FURNITURE[c.id]?.sky).length;
export function placeOut(s, x, y, id) {
  const f = FURNITURE[id];
  if (!f) return no('없는 물건입니다.');
  if (id === 'rug') return no('깔개는 건물 안에 놓습니다.');
  if (!owns(s, x, y)) return no('아직 사지 않은 땅입니다.');
  const wet = tile(s, x, y) === 'water';
  if (f.water && !wet) return no(`${f.name}은(는) 물 위에 놓습니다.`);
  if (!f.water && wet) return no('물 위에는 놓을 수 없습니다.');
  if (s.cells[key(x, y)]) return no('이미 무언가 있는 자리입니다.');
  if (f.big && !canPlace(s, x, y, f.big)) return no(`${f.big}×${f.big}칸이 비어 있어야 합니다.`);
  if (f.sky && skyCount(s) >= SKY_MAX) return no(`하늘 물건(애드벌룬 · 열기구 · 비행기)은 뜰마다 ${SKY_MAX}개까지입니다.`);
  if (!(s.furn[id] > 0)) return no('그 물건이 없습니다.');
  if (f.pond) { add(s.furn, id, -1); (s.ponds ||= {})[key(x, y)] = 1; return ok('연못을 팠습니다. 붙여 파면 한 연못으로 이어집니다.'); }
  add(s.furn, id, -1); s.cells[key(x, y)] = { type: 'decor', id };
  if (f.big) for (let dy = 0; dy < f.big; dy++) for (let dx = 0; dx < f.big; dx++) if (dx || dy) s.cells[key(x + dx, y + dy)] = { type: 'part', of: key(x, y) };
  return ok(`${f.name}을(를) 놓았습니다.`);
}
export function takeFurniture(s, room, x, y) {
  const r = s.rooms[room]; const i = r ? r.items.findIndex((it) => it.x === x && it.y === y) : -1;
  if (i < 0) return no('가구가 없습니다.');
  const [it] = r.items.splice(i, 1); add(s.furn, it.id, 1);
  return ok(`${FURNITURE[it.id].name}을(를) 치웠습니다.`);
}
export function flipFurniture(s, room, x, y) {
  const it = s.rooms[room]?.items.find((i) => i.x === x && i.y === y);
  if (!it) return no('가구가 없습니다.');
  it.flip = !it.flip; return ok('돌렸습니다.');
}
export function setStyle(s, room, kind, id) {
  const r = s.rooms[room], def = (kind === 'wall' ? WALLS : FLOORS).find((d) => d.id === id);
  if (!r || !def) return no('없는 것입니다.');
  if (def.lv > s.level) return no(`${def.lv}단계에 열립니다.`);
  r[kind] = id; return ok(`${def.name}(으)로 바꿨습니다.`);
}

/** 화분 모둠의 꾸밈: 포기 수 + 종류 수 */
export const potDeco = (ids) => 2 + ids.length + new Set(ids).size;
/** 뺀 아이템(data.js 의 REMOVED)이 저장된 뜰에 남아 있으면 돌려준다. 돌려준 개수를 돌려준다.
 *  튤립은 장미로 바꾸고(심은 것 · 씨앗 · 화분), 다른 식물은 씨앗 값(희귀 꽃은 보석), 가구는 만든 재료(희귀 가구는 보석)로 준다. 바닥은 나무 마루가 된다 */
export function dropRemoved(s) {
  const P = REMOVED.plants, F = REMOVED.furn; let n = 0;
  const plantBack = (id, k) => { const r = P[id]; n += k; if (r.gems) s.gems += r.gems * k; else if (r.money) s.money += r.money * k; return r.to; };
  const furnBack = (id, k) => { const r = F[id]; n += k; if (r.gems) s.gems += r.gems * k; for (const [it, m] of Object.entries(r.cost || {})) add(s.items, it, m * k); };
  const pot = (m) => { if (!m.ids.some((id) => P[id])) return; n++; m.ids = m.ids.map((id) => P[id] ? P[id].to || 'rose' : id); m.deco = potDeco(m.ids); };
  for (const id of Object.keys(s.seeds)) if (P[id]) { const k = s.seeds[id] || 0, to = k > 0 ? plantBack(id, k) : null; delete s.seeds[id]; if (to) add(s.seeds, to, k); }
  for (const id of Object.keys(s.furn)) if (F[id]) { if (s.furn[id] > 0) furnBack(id, s.furn[id]); delete s.furn[id]; }
  for (const [k, c] of Object.entries(s.cells)) {
    if (c.type === 'plant' && P[c.id]) { const to = plantBack(c.id, 1); if (to) { c.id = to; delete c.bloom; } else delete s.cells[k]; }
    else if (c.type === 'decor' && F[c.id]) { furnBack(c.id, 1); delete s.cells[k]; }
    else if (c.type === 'pot') pot(c.mix);
  }
  for (const r of Object.values(s.rooms)) { r.items = r.items.filter((it) => !F[it.id] || (furnBack(it.id, 1), false)); if (REMOVED.floors.includes(r.floor)) r.floor = 'plank'; }
  for (const m of s.pots || []) pot(m);
  for (const id of Object.keys(P)) delete s.book.plant[id];
  for (const id of Object.keys(F)) delete s.book.furn[id];
  return n;
}

// ── 저장 ──
export const serialize = (s, now) => JSON.stringify({ ...s, news: [], savedAt: now });
/** 불러올 때 닫아 둔 시간만큼 흐르게 한다(빠르기 설정과 상관없이 1배). 하루를 넘는 시간은 하루로 친다. */
export function deserialize(text, now) {
  const s = JSON.parse(text);
  if (!s || s.v !== 4 || !s.cells || !s.pos || !s.counts) return null;
  s.news = []; s.gems = s.gems || 0; s.ponds = s.ponds || {};
  s.fish = s.fish || {}; s.fishGot = s.fishGot || 0; s.visited = s.visited || {}; s.pots = s.pots || []; s.counts.fish = s.counts.fish || 0; s.counts.visit = s.counts.visit || 0;      // 세계 여행이 생기기 전의 저장
  const back = dropRemoved(s); if (back) s.news.push(`빠진 아이템 ${back}개를 재료 · 동전 · 보석으로 돌려드렸습니다(튤립은 장미로).`);
  const away = Math.max(0, Math.min(86400, (now - (s.savedAt || now)) / 1000));
  const sp = s.speed; s.speed = 1; tick(s, away); s.speed = sp || 1; delete s.savedAt;
  return s;
}
