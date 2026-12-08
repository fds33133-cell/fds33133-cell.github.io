// 블럭 맞추기(낚시 미니게임)의 규칙. 화면과 분리된 순수 로직이라 tools/test.mjs 로 검사한다.
// 판: { w, h, kinds, cells[], items[], locks[] } — 칸 번호는 y * w + x (y 는 위에서 아래로).
//   cells[i]  블럭 종류(0 … kinds-1)
//   items[i]  아이템 블럭(0 없음 · ITEM 의 값). 아이템 블럭은 제 종류(cells[i])를 그대로 지닌다
//   locks[i]  잠금 배경(null 또는 { c: 빛깔 번호, left: 더 터뜨려야 하는 횟수 }). 블럭이 떨어져도 배경은 제자리에 있다
//
// 맞는 모양: 가로나 세로로 셋 이상, 또는 2×2 네모. 모양에 따라 옮긴 자리에 아이템 블럭이 생긴다.
//   넷 한 줄  → 줄 블럭(H 가로줄 · V 세로줄): 누르거나 옮기면 그 줄을 모두 깬다. 다른 블럭과 함께 깨지면 십자(가로줄 + 세로줄)로 깬다
//   T · ㄱ 꼴 → 종류 블럭(T): 옮기면 바꾼 상대와 같은 종류를, 누르거나 함께 깨지면 제 종류를 판에서 모두 없앤다
//   2×2 네모 → 네모 블럭(SQ): 둘레 3×3 칸을 깬다
//   다섯 한 줄 → 무지개 블럭(FIVE): 누르면 제 종류를, 옮기면 제 종류와 바꾼 상대의 종류를 모두 없앤다
// 터지는 칸에 든 아이템 블럭은 따라 터진다.

export const ITEM = { H: 1, V: 2, T: 3, SQ: 4, FIVE: 5 };

/** 씨앗 값으로 만드는 난수(같은 씨앗이면 같은 순서) */
export function rng32(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** 처음부터 맞아 있는 모양(줄 · 네모)이 없고, 움직일 수가 하나는 있는 판 */
export function newBoard(w, h, kinds, rnd) {
  for (;;) {
    const b = { w, h, kinds, cells: new Array(w * h), items: new Array(w * h).fill(0), locks: new Array(w * h).fill(null) };
    for (let i = 0; i < w * h; i++) {
      const x = i % w, y = (i / w) | 0, c = b.cells; let k;
      do k = Math.floor(rnd() * kinds); while ((x >= 2 && c[i - 1] === k && c[i - 2] === k) || (y >= 2 && c[i - w] === k && c[i - 2 * w] === k) || (x >= 1 && y >= 1 && c[i - 1] === k && c[i - w] === k && c[i - w - 1] === k));
      b.cells[i] = k;
    }
    if (findMove(b)) return b;
  }
}
/** 판을 베낀다(수를 미리 두어 볼 때) */
export const clone = (b) => ({ ...b, cells: b.cells.slice(), items: b.items.slice(), locks: b.locks.map((l) => l && { ...l }) });

/**
 * 맞은 모양들. { set: 칸 번호들, runs: 덩이 수, groups: [{ kind, cells, shape, cross }] }
 * 덩이: 맞은 칸 가운데 같은 종류끼리 붙은 것. shape: 그 덩이로 생길 아이템(0 이면 없음), cross: 가로줄과 세로줄이 만나는 칸(없으면 -1)
 */
export function matches(b) {
  const { w, h, cells } = b, n = w * h, hr = new Uint8Array(n), vr = new Uint8Array(n), sq = new Uint8Array(n), mark = new Uint8Array(n);
  for (let y = 0; y < h; y++) for (let x = 1, s = 0; x <= w; x++) if (x === w || cells[y * w + x] !== cells[y * w + s]) { if (x - s >= 3 && cells[y * w + s] >= 0) for (let j = s; j < x; j++) { hr[y * w + j] = x - s; mark[y * w + j] = 1; } s = x; }
  for (let x = 0; x < w; x++) for (let y = 1, s = 0; y <= h; y++) if (y === h || cells[y * w + x] !== cells[s * w + x]) { if (y - s >= 3 && cells[s * w + x] >= 0) for (let j = s; j < y; j++) { vr[j * w + x] = y - s; mark[j * w + x] = 1; } s = y; }
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) { const i = y * w + x, k = cells[i]; if (k >= 0 && cells[i + 1] === k && cells[i + w] === k && cells[i + w + 1] === k) for (const j of [i, i + 1, i + w, i + w + 1]) { sq[j] = 1; mark[j] = 1; } }
  const set = new Set(), groups = [], seen = new Uint8Array(n);
  for (let i0 = 0; i0 < n; i0++) {
    if (!mark[i0] || seen[i0]) continue;
    const kind = cells[i0], comp = [i0]; seen[i0] = 1;
    for (let q = 0; q < comp.length; q++) { const i = comp[q], x = i % w; for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && mark[j] && !seen[j] && cells[j] === kind) { seen[j] = 1; comp.push(j); } }
    comp.sort((p, q) => p - q);
    let mh = 0, mv = 0, square = false, cross = -1;
    for (const i of comp) { set.add(i); if (hr[i] > mh) mh = hr[i]; if (vr[i] > mv) mv = vr[i]; if (sq[i]) square = true; if (hr[i] && vr[i]) cross = i; }
    const shape = Math.max(mh, mv) >= 5 ? ITEM.FIVE : mh >= 3 && mv >= 3 ? ITEM.T : mh === 4 ? ITEM.H : mv === 4 ? ITEM.V : square ? ITEM.SQ : 0;
    groups.push({ kind, cells: comp, shape, cross });
  }
  return { set, runs: groups.length, groups };
}
export const adjacent = (b, i, j) => { const d = Math.abs(i - j); return (d === 1 && ((i / b.w) | 0) === ((j / b.w) | 0)) || d === b.w; };
const flip = (b, i, j) => { let t = b.cells[i]; b.cells[i] = b.cells[j]; b.cells[j] = t; if (b.items) { t = b.items[i]; b.items[i] = b.items[j]; b.items[j] = t; } };
/** 두 칸을 바꿀 수 있나: 맞는 모양이 생기거나, 둘 중 하나가 아이템 블럭이다(아이템 블럭은 어디로 옮겨도 터진다) */
export function wouldMatch(b, i, j) {
  if (!adjacent(b, i, j)) return false;
  if (b.items && (b.items[i] || b.items[j])) return true;
  flip(b, i, j); const ok = matches(b).set.size > 0; flip(b, i, j); return ok;
}
/** 둘 수 있는 수들 [[i, j]]. i === j 는 아이템 블럭을 누르는 수 */
export function moves(b) {
  const out = [];
  for (let i = 0; i < b.cells.length; i++) { if (b.items && b.items[i]) out.push([i, i]); for (const j of [i + 1, i + b.w]) if (j < b.cells.length && wouldMatch(b, i, j)) out.push([i, j]); }
  return out;
}
/** 움직일 수 하나 [i, j]. 없으면 null. score(i, j) 를 주면 점수가 가장 높은 수를 고른다(봇·도움말용). i === j 는 아이템 블럭 누르기 */
export function findMove(b, score) {
  let best = null, bs = -Infinity;
  for (let i = 0; i < b.cells.length; i++) for (const j of [i + 1, i + b.w, i]) {
    if (j === i ? !(b.items && b.items[i]) : (j >= b.cells.length || !wouldMatch(b, i, j))) continue;
    if (!score) return [i, j];
    const s = score(i, j); if (s > bs) { bs = s; best = [i, j]; }
  }
  return best;
}

/** 아이템 블럭 하나가 깨는 칸들. direct: 누르거나 옮겨서 터뜨렸나(아니면 다른 블럭과 함께 깨진 것), other: 옮길 때 바꾼 상대의 종류(-1 없음) */
function blast(b, i, direct, other) {
  const { w, h, cells } = b, x = i % w, y = (i / w) | 0, type = b.items[i], out = new Set([i]);
  const row = () => { for (let a = 0; a < w; a++) out.add(y * w + a); }, col = () => { for (let a = 0; a < h; a++) out.add(a * w + x); };
  const all = (k) => { for (let j = 0; j < cells.length; j++) if (cells[j] === k) out.add(j); };
  if (type === ITEM.H || type === ITEM.V) { if (!direct) { row(); col(); } else if (type === ITEM.H) row(); else col(); }
  else if (type === ITEM.SQ) { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (x + dx >= 0 && x + dx < w && y + dy >= 0 && y + dy < h) out.add(i + dy * w + dx); }
  else if (type === ITEM.T) all(direct && other >= 0 ? other : cells[i]);
  else if (type === ITEM.FIVE) { all(cells[i]); if (direct && other >= 0) all(other); }
  return [...out].sort((p, q) => p - q);
}
/**
 * 한 번의 터짐: 맞은 모양과 터뜨린 아이템(acts)을 지우고, 위의 블럭을 떨어뜨리고, 빈 자리를 새 블럭으로 채운다. 터질 것이 없으면 null.
 * 돌려주는 값 { cleared: 사라진 칸, byKind: 종류별 터진 수, runs: 터진 덩이·아이템 수, falls: [[from, to]], spawns: [[to, kind, 위에서 몇 번째]],
 *   fx: [{ at, type, kind, cross, cells }] 터진 아이템, made: [[칸, 아이템, 종류]] 새로 생긴 아이템, hits: [[칸, 남은 횟수]] 맞은 잠금, broke: [[칸, 빛깔]] 풀린 잠금 }
 */
function burst(b, rnd, acts, pref) {
  const { w, h, cells, items, locks } = b, m = matches(b); if (!m.set.size && !acts.length) return null;
  const clear = new Set(m.set), fired = new Set(), fx = [], made = [];
  const fire = (i, direct, other) => { if (fired.has(i) || !items[i]) return; fired.add(i); const cs = blast(b, i, direct, other); fx.push({ at: i, type: items[i], kind: cells[i], cross: !direct && (items[i] === ITEM.H || items[i] === ITEM.V), cells: cs }); for (const c of cs) clear.add(c); };
  for (const a of acts) fire(a.i, true, a.other);
  for (let grew = true; grew;) { grew = false; for (const c of [...clear]) if (items[c] && !fired.has(c)) { fire(c, false, -1); grew = true; } }
  for (const g of m.groups) if (g.shape) made.push([pref.find((p) => g.cells.includes(p)) ?? (g.shape === ITEM.T && g.cross >= 0 ? g.cross : g.cells[g.cells.length >> 1]), g.shape, g.kind]);
  const keep = new Set(made.map((x) => x[0])), byKind = {}, hits = [], broke = [], falls = [], spawns = [];
  for (const i of clear) {
    byKind[cells[i]] = (byKind[cells[i]] || 0) + 1;
    if (locks[i]) { if (--locks[i].left <= 0) { broke.push([i, locks[i].c]); locks[i] = null; } else hits.push([i, locks[i].left]); }
  }
  const cleared = [...clear].filter((i) => !keep.has(i)).sort((p, q) => p - q);
  for (const i of cleared) { cells[i] = -1; items[i] = 0; }
  for (const [at, type] of made) items[at] = type;
  for (let x = 0; x < w; x++) {
    let to = h - 1;
    for (let y = h - 1; y >= 0; y--) { const i = y * w + x; if (cells[i] < 0) continue; const t = to * w + x; if (t !== i) { cells[t] = cells[i]; items[t] = items[i]; cells[i] = -1; items[i] = 0; falls.push([i, t]); } to--; }
    for (let n = 0; to >= 0; to--, n++) { const k = Math.floor(rnd() * b.kinds); cells[to * w + x] = k; items[to * w + x] = 0; spawns.push([to * w + x, k, n]); }
  }
  return { cleared, byKind, runs: m.groups.length + fx.length, falls, spawns, fx, made, hits, broke };
}
function run(b, rnd, acts, pref) {
  const steps = [];
  for (let s; (s = burst(b, rnd, acts, pref)); acts = [], pref = []) steps.push(s);
  if (!findMove(b)) { const nb = newBoard(b.w, b.h, b.kinds, rnd); b.cells = nb.cells; b.items = nb.items; steps.push({ shuffle: [...b.cells] }); }      // 잠금 배경은 그대로 둔다
  return steps;
}
/** 아이템 블럭을 눌러 터뜨린다. 아이템이 아니면 null */
export function tap(b, i, rnd) { return b.items[i] ? run(b, rnd, [{ i, other: -1 }], []) : null; }
/**
 * 두 칸을 바꾼다(i === j 면 누르기). 맞는 모양이 안 생기고 아이템도 아니면 null(판은 그대로). 생기면 이어서 터지는 것까지 모두 처리하고 차례대로 돌려준다.
 * 옮긴 아이템 블럭은 옮겨 간 자리에서 터진다. 마지막에 움직일 수가 없으면 판을 섞고 { shuffle: 새 cells } 를 덧붙인다.
 */
export function swap(b, i, j, rnd) {
  if (i === j) return tap(b, i, rnd);
  if (!wouldMatch(b, i, j)) return null;
  flip(b, i, j); const acts = [];
  if (b.items[j]) acts.push({ i: j, other: b.cells[i] }); if (b.items[i]) acts.push({ i, other: b.cells[j] });
  return run(b, rnd, acts, [j, i]);
}
