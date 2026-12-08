// 뜰과 공방 3D — 도시 꾸밈(기획안 ④, 2026-12-08). 5층 아파트 · 고층 아파트 · 도로 · 고가도로(교각 포함) · 전철 선로 · 모노레일 선로 · 역, 그리고 선로 위를 도는 열차.
// 모두 three.js 도형으로 그린다(내려받은 모델 없음). 특정 게임 · 실제 단지의 모양을 본뜨지 않는다.
// 돌려주는 물체의 원점은 차지한 칸들의 가운데 바닥, 한 칸 = 1. x 는 칸의 x, z 는 칸의 y.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const mats = {};
const M = (c, o = {}) => mats[c + JSON.stringify(o)] ||= new THREE.MeshLambertMaterial({ color: c, ...o });
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (rt, rb, h, x, y, z, n = 10) => new THREE.CylinderGeometry(rt, rb, h, n).translate(x, y, z);
const mesh = (geos, color, o) => new THREE.Mesh(mergeGeometries(geos.filter(Boolean)), M(color, o));
const own = (geos, color) => new THREE.Mesh(mergeGeometries(geos.filter(Boolean)), new THREE.MeshLambertMaterial({ color }));      // 반투명이 될 수 있는 높은 건물은 재질을 따로 쓴다
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export const FLOOR_H = 0.48;                  // 한 층 높이
export const APT_FLOORS = 5, TOWER_FLOORS = 15;
export const OVER_H = 1.5;                    // 고가도로 윗면 높이
export const MONO_Y = 1.72;                   // 모노레일 보 윗면 높이
/** 이웃 칸과 이어지는 도시 꾸밈. 값: 이어 주는 이웃 꾸밈들 */
export const CITY_LINK = { road: ['road', 'overpass'], overpass: ['overpass', 'road'], rail: ['rail'], monorail: ['monorail'] };

/**
 * id: 꾸밈 이름. at(dx, dy): 그 방향 이웃 칸에 놓인 꾸밈 이름(없으면 undefined). seed: 모양을 조금씩 다르게.
 * userData.h: 높이, userData.blob: 바닥 그림자 반지름, userData.tall: 주인공을 가리면 반투명이 되는 높은 건물(userData.fade(a) 로 투명도를 바꾼다)
 */
export function makeCityItem(id, at = () => undefined, seed = 1) {
  const g = new THREE.Group(); let h = 0.3, blob = 0;
  const link = (dx, dy) => (CITY_LINK[id] || []).includes(at(dx, dy));
  if (id === 'apt5' || id === 'highrise') {
    const tall = id === 'highrise', F = tall ? TOWER_FLOORS : APT_FLOORS, W = tall ? 1.7 : 2.5, D = tall ? 1.7 : 1.35, top = F * FLOOR_H + 0.12;
    const wall = tall ? 0xdfe3e6 : 0xefe6d6, trim = tall ? 0x9fb3c2 : 0xc9b8a0, glass = tall ? 0x4d6f8c : 0x55697a;
    const body = [box(W, top, D, 0, top / 2, 0)], band = [], win = [], roof = [];
    for (let f = 0; f < F; f++) {
      const y = 0.12 + f * FLOOR_H;
      if (tall) {
        band.push(box(W + 0.03, 0.2, D + 0.03, 0, y + 0.26, 0));                                        // 고층: 층마다 유리 띠
        band.push(box(W + 0.05, 0.04, D + 0.05, 0, y + 0.02, 0));
      } else {
        const n = 6, step = W / n;
        for (let i = 0; i < n; i++) for (const s of [-1, 1]) win.push(box(step * 0.55, 0.22, 0.03, -W / 2 + step * (i + 0.5), y + 0.24, s * (D / 2 + 0.012)));      // 앞뒤 창
        for (const s of [-1, 1]) win.push(box(0.03, 0.22, D * 0.35, s * (W / 2 + 0.012), y + 0.24, 0));                                                           // 옆 창
        if (f) band.push(box(W * 0.94, 0.05, 0.16, 0, y + 0.02, D / 2 + 0.08));                                                                                 // 앞 발코니 턱
      }
    }
    roof.push(box(W + 0.06, 0.08, D + 0.06, 0, top + 0.04, 0));                                          // 지붕 갓
    if (tall) roof.push(box(0.6, 0.35, 0.6, 0.3, top + 0.25, -0.2), box(0.08, 0.7, 0.08, -0.45, top + 0.43, 0.4));      // 옥상 기계실 · 안테나
    else roof.push(box(0.4, 0.25, 0.3, -0.7, top + 0.2, 0), box(0.4, 0.25, 0.3, 0.7, top + 0.2, 0));                    // 계단실 둘
    const door = [box(0.36, 0.34, 0.05, 0, 0.17, D / 2 + 0.02)], step0 = [box(0.6, 0.06, 0.3, 0, 0.03, D / 2 + 0.15)];
    const parts = [own(body, wall), own(band, tall ? glass : 0xf7f3ec), own(roof, trim), own(door, 0x6b5440), own(step0, 0xcfc8bb)];
    if (win.length) parts.push(own(win, glass));
    g.add(...parts);
    const lawn = mesh([box(2.9, 0.03, 2.9, 0, 0.015, 0)], 0x86b866); g.add(lawn);                       // 단지 잔디
    const sh = []; for (const [x, z] of tall ? [[-1.15, 1.15], [1.15, 1.15], [-1.15, -1.15], [1.15, -1.15]] : [[-1.25, 1.1], [1.25, 1.1], [-1.25, -1.1], [1.25, -1.1]]) sh.push(new THREE.IcosahedronGeometry(0.2, 0).translate(x, 0.2, z));
    g.add(mesh(sh, 0x5f9a48, { flatShading: true }));
    h = top + (tall ? 0.8 : 0.4); blob = 0;
    g.userData.tall = { r: tall ? 1.4 : 1.6, h };
    g.userData.fade = (a) => { for (const m of parts) { m.material.transparent = a < 0.99; m.material.opacity = a; m.material.depthWrite = a > 0.6; } };
  } else if (id === 'road') {                       // 도로: 검은 바닥, 이어진 쪽으로 가운데 점선, 끊긴 쪽에 보도 턱
    const n = DIRS.map(([dx, dy]) => link(dx, dy)), cnt = n.filter(Boolean).length;
    g.add(mesh([box(0.996, 0.04, 0.996, 0, 0.02, 0)], 0x55585e));      // 보도 턱과 옆면이 겹쳐 깜빡이지 않게 조금 좁게
    const curb = [], line = [];
    DIRS.forEach(([dx, dy], i) => { if (!n[i]) curb.push(box(dx ? 0.14 : 1, 0.07, dy ? 0.14 : 1, dx * 0.43, 0.035, dy * 0.43)); });
    if (cnt <= 2) DIRS.forEach(([dx, dy], i) => { if (n[i] || cnt === 0 && i < 2) line.push(box(dx || !dy ? 0.22 : 0.04, 0.045, dy ? 0.22 : 0.04, dx * 0.3 || (cnt ? 0 : 0), 0.025, dy * 0.3)); });
    else for (let i = 0; i < 4; i++) line.push(box(0.6, 0.045, 0.06, 0, 0.025, -0.3 + i * 0.2));        // 갈림길에는 건널목
    g.add(mesh(curb, 0xd8d3c6)); if (line.length) g.add(mesh(line, cnt > 2 ? 0xf2f0ea : 0xf2c14e));
    h = 0.1;
  } else if (id === 'overpass') {                   // 고가도로: 교각 위의 도로. 도로와 이어진 끝은 땅에서 오르는 비탈이 된다
    const lv = overpassLevel(at), axisX = link(1, 0) || link(-1, 0) || !(link(0, 1) || link(0, -1));
    const sideA = axisX ? [-1, 0] : [0, -1], sideB = axisX ? [1, 0] : [0, 1];
    let ya = OVER_H, yb = OVER_H;
    if (lv.d < 3) {                                  // 비탈: 낮은 쪽(도로 쪽)에서 높은 쪽으로 세 칸에 걸쳐 오른다
      const lowA = lv.low[0] === sideA[0] && lv.low[1] === sideA[1];
      const lo = lv.d * OVER_H / 3, hi = (lv.d + 1) * OVER_H / 3; ya = lowA ? lo : hi; yb = lowA ? hi : lo;
    }
    const len = Math.hypot(1, yb - ya), ang = Math.atan2(yb - ya, 1), mid = (ya + yb) / 2, deck = new THREE.Group();
    deck.add(mesh([box(len, 0.14, 0.86, 0, -0.07, 0)], 0xb4b5b9), mesh([box(len, 0.02, 0.78, 0, 0.01, 0)], 0x55585e), mesh([box(0.22, 0.025, 0.04, -0.25, 0.02, 0), box(0.22, 0.025, 0.04, 0.25, 0.02, 0)], 0xf2c14e));
    const par = []; for (const s of [-1, 1]) par.push(box(len, 0.16, 0.06, 0, 0.08, s * 0.41)); deck.add(mesh(par, 0xdedcd5));
    deck.rotation.z = ang; deck.position.y = mid; if (!axisX) deck.rotation.y = -Math.PI / 2;
    if (!axisX) { deck.rotation.order = 'YZX'; }
    g.add(deck);
    if (mid > 0.55) g.add(mesh([box(0.26, mid - 0.14, 0.5, 0, (mid - 0.14) / 2, 0), box(0.4, 0.1, 0.8, 0, mid - 0.19, 0)], 0xc9c6bd));      // 교각
    h = mid + 0.2; blob = 0.3;
  } else if (id === 'rail') {                       // 전철 선로: 자갈 바닥 · 침목 · 레일 두 줄. 이어진 쪽으로 팔을 뻗는다
    const arms = DIRS.filter(([dx, dy]) => link(dx, dy)); if (!arms.length) arms.push([1, 0], [-1, 0]);
    const bal = [box(0.62, 0.06, 0.62, 0, 0.03, 0)], sl = [], rl = [];
    for (const [dx, dy] of arms) {
      bal.push(box(dx ? 0.5 : 0.62, 0.06, dy ? 0.5 : 0.62, dx * 0.25, 0.03, dy * 0.25));
      for (let i = 0; i < 3; i++) { const o = 0.08 + i * 0.16; sl.push(box(dx ? 0.08 : 0.56, 0.04, dy ? 0.08 : 0.56, dx * o, 0.08, dy * o)); }
      for (const s of [-0.17, 0.17]) rl.push(box(dx ? 0.62 : 0.04, 0.05, dy ? 0.62 : 0.04, dx * 0.19 + (dy ? s : 0), 0.115, dy * 0.19 + (dx ? s : 0)));
    }
    g.add(mesh(bal, 0xa39d92), mesh(sl, 0x7a5537), mesh(rl, 0x8a8f96)); h = 0.15;
  } else if (id === 'monorail') {                   // 모노레일 선로: 칸마다 기둥 하나, 그 위의 보
    const arms = DIRS.filter(([dx, dy]) => link(dx, dy)); if (!arms.length) arms.push([1, 0], [-1, 0]);
    const col = [cyl(0.1, 0.13, MONO_Y - 0.2, 0, (MONO_Y - 0.2) / 2, 0, 10), box(0.36, 0.1, 0.36, 0, MONO_Y - 0.17, 0)], beam = [box(0.2, 0.24, 0.2, 0, MONO_Y - 0.12, 0)];
    for (const [dx, dy] of arms) beam.push(box(dx ? 0.5 : 0.2, 0.24, dy ? 0.5 : 0.2, dx * 0.25, MONO_Y - 0.12, dy * 0.25));
    g.add(mesh(col, 0xc9c6bd), mesh(beam, 0xe6e3dc)); h = MONO_Y + 0.1; blob = 0.25;
  } else if (id === 'station') {                    // 역: 승강장과 지붕. 모노레일 옆이면 높은 승강장과 계단
    const high = DIRS.some(([dx, dy]) => at(dx, dy) === 'monorail'), Y = high ? MONO_Y - 0.25 : 0.22;
    const pl = [box(0.94, 0.12, 0.7, 0, Y - 0.06, 0)], posts = [], roof = [box(1.0, 0.06, 0.8, 0, Y + 0.86, 0)], sign = [box(0.42, 0.14, 0.03, 0, Y + 0.68, 0.33)];
    if (high) { for (const [x, z] of [[-0.4, -0.28], [0.4, -0.28], [-0.4, 0.28], [0.4, 0.28]]) posts.push(box(0.08, Y - 0.12, 0.08, x, (Y - 0.12) / 2, z)); for (let i = 0; i < 6; i++) pl.push(box(0.3, 0.06, 0.12, -0.25, (i + 0.5) * (Y - 0.1) / 6, 0.42 + (5 - i) * 0.0)); }
    else pl.push(box(0.94, Y - 0.12, 0.7, 0, (Y - 0.12) / 2, 0));
    for (const x of [-0.38, 0.38]) posts.push(box(0.06, 0.86, 0.06, x, Y + 0.43, -0.25));
    for (const x of [-0.15, 0.15]) posts.push(box(0.02, 0.12, 0.02, x, Y + 0.79, 0.33));      // 이름판을 지붕에 매단 줄
    g.add(mesh(pl, 0xd9d2c3), mesh(posts, 0x3f5a6b), mesh(roof, 0x4f8fc9), mesh(sign, 0xf7f3ec), mesh([box(0.9, 0.02, 0.06, 0, Y + 0.005, 0.3)], 0xf2c14e));
    h = Y + 0.95; blob = 0.4;
  }
  g.userData.h = h; g.userData.blob = blob;
  return g;
}

/** 고가도로 칸이 도로에서 몇 칸째인가(d) 와 낮은 쪽 방향(low). 도로와 이어진 끝이 없으면 d = 9(모두 높음) */
function overpassLevel(at) {
  const key = (x, y) => x + ',' + y, dist = { [key(0, 0)]: 0 }, q = [[0, 0]], entry = [];
  for (let i = 0; i < q.length && q.length < 40; i++) {
    const [x, y] = q[i];
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy, id = at(nx, ny);
      if (id === 'road') entry.push([x, y]);
      if (id === 'overpass' && !(key(nx, ny) in dist)) { dist[key(nx, ny)] = dist[key(x, y)] + 1; q.push([nx, ny]); }
    }
  }
  if (!entry.length) return { d: 9, low: [0, 0] };
  // 각 칸의 「도로까지 거리」를 다시 잰다(도로와 맞닿은 칸이 0)
  const dd = {}, q2 = []; for (const [x, y] of entry) if (!(key(x, y) in dd)) { dd[key(x, y)] = 0; q2.push([x, y]); }
  for (let i = 0; i < q2.length; i++) { const [x, y] = q2[i]; for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy; if (key(nx, ny) in dist && !(key(nx, ny) in dd)) { dd[key(nx, ny)] = dd[key(x, y)] + 1; q2.push([nx, ny]); } } }
  const d = dd[key(0, 0)] ?? 9;
  if (d >= 3) return { d, low: [0, 0] };
  let low = [0, 0];
  for (const [dx, dy] of DIRS) { const id = at(dx, dy); if (d === 0 && id === 'road' || d > 0 && dd[key(dx, dy)] === d - 1) { low = [dx, dy]; break; } }
  return { d, low };
}

/**
 * 선로(전철 · 모노레일)마다 이어진 칸을 따라 열차를 굴린다. cells: 상태의 칸들, groundY(x, y): 그 칸의 땅 높이.
 * 고리로 이어졌으면 한 방향으로 돌고, 끝이 있으면 오갔다 한다. 선로 옆에 역이 있으면 그 앞에서 잠깐 선다.
 * 돌려주는 Group 의 userData.tick(t초) 를 매 장면 부른다. 열차가 없으면 null.
 */
export function makeTrains(cells, groundY = () => 0) {
  const root = new THREE.Group(), runs = [], key = (x, y) => x + ',' + y;
  for (const kind of ['rail', 'monorail']) {
    const set = new Set(Object.entries(cells).filter(([, c]) => c.type === 'decor' && c.id === kind).map(([k]) => k)), seen = new Set();
    const nbs = (k) => { const [x, y] = k.split(',').map(Number); return DIRS.map(([dx, dy]) => key(x + dx, y + dy)).filter((n) => set.has(n)); };
    for (const s0 of set) {
      if (seen.has(s0)) continue;
      const comp = []; const st = [s0]; seen.add(s0); while (st.length) { const k = st.pop(); comp.push(k); for (const n of nbs(k)) if (!seen.has(n)) { seen.add(n); st.push(n); } }
      if (comp.length < 3) continue;
      const loop = comp.every((k) => nbs(k).length === 2);
      let start = loop ? comp[0] : comp.find((k) => nbs(k).length === 1) || comp[0];
      const order = [start], used = new Set([start]);
      for (;;) {
        const cur = order[order.length - 1], prev = order[order.length - 2], next = nbs(cur).filter((n) => !used.has(n));
        if (!next.length) break;
        let pick = next[0];
        if (prev && next.length > 1) { const [px, py] = prev.split(',').map(Number), [cx, cy] = cur.split(',').map(Number); const straight = key(cx * 2 - px, cy * 2 - py); if (next.includes(straight)) pick = straight; }
        order.push(pick); used.add(pick);
      }
      const closed = loop && order.length === comp.length && order.length >= 4;
      const yOf = (x, y) => groundY(x, y) + (kind === 'rail' ? 0.14 : MONO_Y);
      const pts = order.map((k) => { const [x, y] = k.split(',').map(Number); return new THREE.Vector3(x + 0.5, yOf(x, y), y + 0.5); });
      const curve = new THREE.CatmullRomCurve3(pts, closed, 'centripetal', 0.3), L = curve.getLength();
      const stops = [];
      order.forEach((k, i) => { const [x, y] = k.split(',').map(Number); if (DIRS.some(([dx, dy]) => cells[key(x + dx, y + dy)]?.id === 'station')) stops.push(closed ? i / order.length * L : i / (order.length - 1) * L); });
      const sp = kind === 'rail' ? 0.86 : 0.8, n = Math.max(1, Math.min(kind === 'rail' ? 3 : 2, Math.floor((L - 0.4) / sp)));
      const cars = []; for (let i = 0; i < n; i++) { const c = makeCar(kind, i === 0 || i === n - 1); root.add(c); cars.push(c); }
      runs.push({ curve, L, closed, stops, cars, sp, pos: closed ? 0 : 0, dir: 1, wait: 0, lastStop: -1 });
    }
  }
  if (!runs.length) return null;
  let last = null;
  root.userData.tick = (t) => {
    const dt = last === null ? 0 : Math.min(0.1, Math.max(0, t - last)); last = t;
    for (const r of runs) {
      const span = (r.cars.length - 1) * r.sp, V = 1.1;
      if (r.wait > 0) r.wait -= dt;
      else {
        const before = r.pos;
        if (r.closed) r.pos = (r.pos + V * dt) % r.L;
        else { r.pos += V * dt * r.dir; const max = r.L - span; if (r.pos > max) { r.pos = max; r.dir = -1; } if (r.pos < 0) { r.pos = 0; r.dir = 1; } }
        const mid = (p) => r.closed ? p : p + span / 2;
        for (let i = 0; i < r.stops.length; i++) {
          const s = r.stops[i], a = mid(before), b = mid(r.pos);
          const crossed = r.closed ? (a <= s && b >= s) || (b < a && (s >= a || s <= b)) : (Math.min(a, b) <= s && Math.max(a, b) >= s);
          if (crossed && r.lastStop !== i) { r.wait = 2.5; r.lastStop = i; r.pos = r.closed ? s : Math.max(0, Math.min(r.L - span, s - span / 2)); break; }
          if (!crossed && r.lastStop === i && Math.abs(b - s) > 0.6) r.lastStop = -1;
        }
      }
      r.cars.forEach((c, i) => {
        let u = r.closed ? r.pos - i * r.sp : r.pos + i * r.sp; if (r.closed) u = ((u % r.L) + r.L) % r.L; u = Math.max(0, Math.min(r.L, u));
        const p = r.curve.getPointAt(u / r.L), tg = r.curve.getTangentAt(u / r.L);
        c.position.copy(p); c.rotation.y = Math.atan2(-tg.z, tg.x);
      });
    }
  };
  return root;
}

function makeCar(kind, end) {
  const g = new THREE.Group();
  if (kind === 'rail') {
    g.add(mesh([box(0.78, 0.3, 0.36, 0, 0.21, 0)], 0xf4efe3), mesh([box(0.79, 0.05, 0.37, 0, 0.13, 0)], 0x3f8f6b), mesh([box(0.7, 0.1, 0.37, 0, 0.27, 0)], 0x3e4f5c), mesh([box(0.74, 0.04, 0.32, 0, 0.38, 0)], 0xc9cdd2));
    g.add(mesh([box(0.7, 0.06, 0.3, 0, 0.04, 0)], 0x3b3b3b));
  } else {
    g.add(mesh([box(0.74, 0.26, 0.3, 0, 0.2, 0)], 0xfbfbf8), mesh([box(0.75, 0.05, 0.31, 0, 0.12, 0)], 0x4f8fc9), mesh([box(0.66, 0.09, 0.31, 0, 0.25, 0)], 0x3e4f5c));
    g.add(mesh([box(0.6, 0.1, 0.16, 0, 0.03, 0)], 0x8a8f96));      // 보를 감싸는 아래 부분
  }
  return g;
}
