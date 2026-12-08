// 뜰과 공방 3D — 점검용: 다 꾸민 집터 한 칸의 예시(게임에는 쓰지 않는다).
// 지금 게임에 들어 있는 것(식물 · 뜰 꾸밈 · 가구 · 건물 · 공장 · 화분 모둠)만으로 집터를 꾸민 상태를 만든다.
//   브라우저: (await import('/dev/showcase.js')).install('0001')  → 번호 0001 로 들어가면 예시 뜰
//   node:     node tools/showcase_check.mjs                       → 놓인 것 수와 지도
import * as R from '../js/rules.js';
import { PLANTS, FURNITURE, BUILDINGS, FACTORIES, HOME, WALLS, FLOORS, SEASON_DAYS, REGIONS } from '../js/data.js';

/** season: 0 봄 · 1 여름 · 2 가을 · 3 겨울. all: 모든 땅을 연 배치 예시(0000) */
export function build(season = 0, all = false) {
  const s = R.newGame(), b = R.regionBox(HOME), k = (x, y) => `${x},${y}`;
  Object.assign(s, { level: 30, money: 99999, gems: 99, stars: 9999, clock: 1e7, day0: 0, day: season * SEASON_DAYS, loginGot: true, fishHelp: 1 });
  for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) delete s.cells[k(x, y)];      // 집터의 나무 · 바위 · 들꽃은 치우고 새로 놓는다
  const free = (x, y) => R.inLand(s, x, y) && !s.cells[k(x, y)], skipped = [];
  const put = (x, y, cell, what) => { if (free(x, y)) { s.cells[k(x, y)] = cell; return true; } skipped.push(`${what}@${x},${y}`); return false; };
  const plant = (x, y, id) => { if (!PLANTS[id]) throw new Error('없는 식물 ' + id); if (put(x, y, { type: 'plant', id, t: 0, cut: false, ...(PLANTS[id].rare ? { bloom: true } : {}) }, id)) s.book.plant[id] = 1; };
  const decor = (x, y, id) => { if (!FURNITURE[id]) throw new Error('없는 꾸밈 ' + id); if (put(x, y, { type: 'decor', id }, id)) s.book.furn[id] = 1; };
  const each = (x0, y0, x1, y1, fn) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fn(x, y); };
  const row = (x0, y0, x1, y1, id, kind = plant) => each(x0, y0, x1, y1, (x, y) => kind(x, y, id));
  const path = (x0, y0, x1, y1, id = 'path') => row(x0, y0, x1, y1, id, decor);      // id: path 밝은 돌 · gravel 흰 자갈 · deck 나무 데크
  const pond = (x0, y0, x1, y1) => each(x0, y0, x1, y1, (x, y) => { if (free(x, y)) { s.ponds[k(x, y)] = 1; s.book.furn.pond = 1; } else skipped.push(`pond@${x},${y}`); });
  const wet = (x, y, id) => { if (!FURNITURE[id]?.water) throw new Error('물 꾸밈이 아님 ' + id); if (R.owns(s, x, y) && R.tile(s, x, y) === 'water' && !s.cells[k(x, y)]) { s.cells[k(x, y)] = { type: 'decor', id }; s.book.furn[id] = 1; } else skipped.push(`${id}@${x},${y}`); };
  const pot = (x, y, style, ids) => { for (const id of ids) if (!PLANTS[id]) throw new Error('없는 식물 ' + id); return put(x, y, { type: 'pot', mix: { pot: style, ids, deco: ids.length * 3 } }, 'pot'); };
  const many = (n, x0, y0, w, h, kind, id) => each(x0, y0, x0 + w - 1, y0 + h - 1, (x, y) => kind(x, y, id));
  function building(x, y, id, wall, floor, items = []) {
    const def = BUILDINGS[id]; if (!WALLS.some((d) => d.id === wall) || !FLOORS.some((d) => d.id === floor)) throw new Error(`없는 벽 · 바닥 ${wall} ${floor}`);
    for (const [fid] of items) if (!FURNITURE[fid]) throw new Error('없는 가구 ' + fid);
    if (!R.canPlace(s, x, y, 3)) { skipped.push(`${id}@${x},${y}`); return; }
    const room = 'r' + (s.nextId++);
    s.rooms[room] = { w: def.room[0], h: def.room[1], wall, floor, items: items.filter(([fid, fx, fy]) => FURNITURE[fid] && fx < def.room[0] && fy < def.room[1]).map(([fid, fx, fy, flip]) => ({ id: fid, x: fx, y: fy, flip: !!flip })) };
    for (const [fid] of items) s.book.furn[fid] = 1;
    s.cells[k(x, y)] = { type: 'building', id, room }; s.book.build[id] = 1;
    each(0, 0, 2, 2, (dx, dy) => { if (dx || dy) s.cells[k(x + dx, y + dy)] = { type: 'part', of: k(x, y) }; });
  }
  function factory(x, y, id, g = 2) {
    if (!R.canPlace(s, x, y, 2)) { skipped.push(`${id}@${x},${y}`); return; }
    s.cells[k(x, y)] = { type: 'factory', id, queue: 0, done: 0, t: s.clock, g };
    each(0, 0, 1, 1, (dx, dy) => { if (dx || dy) s.cells[k(x + dx, y + dy)] = { type: 'part', of: k(x, y) }; });
  }

  // ── 북쪽 큰길(y=27)과 건물 네 채 ──
  building(33, 24, 'tower', 'navy', 'marble', [['globe', 1, 1], ['desk', 2, 0], ['chair', 2, 1], ['books', 0, 0], ['hourglass', 3, 0], ['easel', 4, 2], ['bench', 2, 4]]);
  building(37, 24, 'library', 'forest', 'carpet', [['shelf', 0, 0], ['shelf', 1, 0], ['shelf', 2, 0], ['shelf', 3, 0], ['desk', 1, 2], ['chair', 1, 3], ['fsofa', 4, 2], ['pot', 5, 2], ['books', 2, 2], ['globe', 5, 0], ['rug', 3, 3], ['clock', 4, 0]]);
  building(41, 24, 'gallery', 'cream', 'marble', [['easel', 0, 0], ['easel', 2, 0], ['easel', 4, 0], ['statue', 1, 2], ['statue', 3, 2], ['vase', 5, 0], ['bench', 2, 3], ['musicbox', 0, 3], ['mirror', 5, 2]]);
  building(45, 24, 'villa', 'rosy', 'carpet', [
    ['shelf', 3, 0], ['clock', 5, 0], ['cupboard', 0, 0], ['piano', 6, 0], ['fsofa', 3, 2], ['rug', 3, 3], ['ttable', 3, 4], ['chair', 2, 4], ['chair', 4, 4, true], ['statue', 4, 0],
    ['harp', 7, 2], ['aquarium', 0, 2], ['bathtub', 7, 4], ['quilt', 0, 4], ['wardrobe', 1, 0], ['teddy', 1, 4], ['blossomvase', 2, 0], ['musicbox', 6, 3], ['birdcage', 0, 3], ['globe', 7, 0],
  ]);
  path(32, 27, 47, 27);
  for (const x of [32, 36, 40, 44]) decor(x, 26, 'flowerbed');
  // ── 분수 마당(큰길 남쪽, y=28~31) ──
  decor(40, 29, 'fountain');
  for (const [x, y] of [[39, 28], [41, 28], [39, 30], [41, 30]]) plant(x, y, 'bluerose');
  plant(39, 29, 'peony'); plant(41, 29, 'peony'); plant(40, 28, 'peony'); plant(40, 30, 'peony');
  for (const [x, y] of [[38, 28], [42, 28], [38, 30], [42, 30]]) decor(x, y, 'flowerbed');
  decor(37, 29, 'bench'); decor(43, 29, 'bench'); decor(37, 28, 'statue'); decor(43, 28, 'statue');
  pot(37, 30, 'white', ['rose', 'lavender', 'mum', 'camellia']); pot(43, 30, 'blue', ['camellia', 'mum', 'rose']);
  row(32, 28, 35, 28, 'lavender'); row(32, 29, 35, 29, 'rose'); row(32, 30, 34, 30, 'lavender'); row(33, 31, 35, 31, 'rose');      // 호숫가 쪽 꽃밭
  row(44, 28, 47, 28, 'camellia'); row(44, 29, 47, 29, 'mum'); row(44, 30, 47, 30, 'sunflower'); decor(45, 31, 'flowerbed'); decor(47, 31, 'flowerbed');
  path(36, 31, 44, 31, 'gravel');      // 분수 마당 아래 산책길
  // ── 가운데 길(x=42)과 동쪽 띠(y=32~39) ──
  path(42, 32, 42, 47);
  for (const y of [32, 34, 36, 38]) plant(38, y, 'cherry');                     // 호숫가 벚나무 길
  for (const y of [33, 37]) decor(39, y, 'bench'); decor(39, 35, 'picnic');
  for (const y of [33, 36, 39]) decor(41, y, 'flowerbed');
  plant(40, 34, 'camellia'); plant(40, 36, 'camellia'); decor(40, 35, 'mushroom');
  row(44, 32, 47, 33, 'strawberry'); row(44, 34, 47, 34, 'rose');
  pond(44, 35, 47, 37); for (let y = 35; y <= 37; y++) wet(46, y, 'sbridge'); wet(45, 36, 'jet');      // 동쪽 꽃밭 사이의 연못: 돌다리로 건너고 가운데에 물줄기
  row(44, 38, 47, 38, 'mum');
  row(43, 32, 43, 38, 'fence', decor);
  // ── 가로 큰길(y=40) ──
  path(24, 40, 47, 40);
  for (const x of [26, 30, 38, 46]) decor(x, 39, 'flowerbed');
  // ── 남동: 찻집과 텃밭 ──
  building(38, 42, 'cafe', 'butter', 'tile', [['ttable', 1, 1], ['chair', 0, 1], ['chair', 2, 1, true], ['ttable', 4, 1], ['stool', 3, 1], ['stool', 5, 1], ['stove', 0, 0], ['cupboard', 2, 0], ['blossomvase', 5, 0], ['vase', 4, 0], ['ttable', 1, 3], ['stool', 0, 3], ['stool', 2, 3], ['bench', 4, 3], ['pot', 6, 0], ['pot', 6, 4]]);
  decor(38, 41, 'parasol'); decor(39, 41, 'table'); decor(40, 41, 'chair'); decor(41, 41, 'pot');
  decor(38, 45, 'ttable'); decor(39, 45, 'stool'); decor(40, 45, 'jackolantern'); decor(41, 45, 'pot');
  row(38, 46, 41, 46, 'sunflower'); row(38, 47, 41, 47, 'cotton');
  row(43, 41, 47, 41, 'fence', decor);
  row(43, 42, 47, 42, 'cabbage'); row(43, 43, 47, 43, 'tomato'); row(43, 44, 47, 44, 'eggplant'); row(43, 45, 47, 45, 'corn'); row(43, 46, 47, 46, 'pumpkin'); row(43, 47, 47, 47, 'wheat');
  // ── 모래 띠(x=35~37): 물가 쉼터 ──
  decor(36, 42, 'parasol'); decor(35, 42, 'picnic'); decor(37, 43, 'jar'); decor(36, 44, 'bench'); decor(37, 46, 'jar'); decor(36, 47, 'xmastree');
  // ── 남서: 오두막 · 가게 · 온실, 공방 다섯 ──
  building(24, 41, 'cottage', 'sage', 'plank', [['bed', 0, 0], ['wardrobe', 1, 0], ['table', 3, 1], ['chair', 2, 1], ['chair', 4, 1, true], ['rug', 3, 2], ['shelf', 4, 0], ['pot', 0, 3], ['teddy', 4, 3], ['books', 3, 0]]);
  building(28, 41, 'shop', 'sky', 'tile', [['shelf', 0, 0], ['shelf', 1, 0], ['shelf', 2, 0], ['desk', 3, 2], ['stool', 3, 3], ['jar', 0, 2], ['jar', 1, 2], ['toychest', 4, 0], ['vase', 4, 3], ['bench', 2, 3]]);
  building(32, 41, 'greenhouse', 'cream', 'tile', [['pot', 0, 0], ['pot', 1, 0], ['pot', 2, 0], ['pot', 3, 0], ['vase', 4, 0], ['blossomvase', 0, 2], ['bench', 2, 2], ['birdcage', 4, 2], ['fountain', 2, 3]]);
  path(24, 44, 34, 44, 'deck');      // 공방 앞 나무 데크
  for (const x of [27, 31]) decor(x, 42, 'flowerbed'); decor(27, 41, 'pot'); decor(31, 41, 'pot'); decor(27, 43, 'mushroom'); decor(31, 43, 'mushroom');
  ['sawmill', 'tannery', 'marbleworks', 'loom', 'dyeworks'].forEach((id, i) => factory(24 + i * 2, 46, id));
  row(24, 45, 33, 45, 'grass'); plant(34, 45, 'pine'); plant(34, 46, 'pine'); plant(34, 47, 'pine');
  // ── 호수 남쪽 물가(y=39)와 서쪽 끝 ──
  for (let x = 25; x <= 36; x++) wet(x, 35, 'bridge');      // 호수를 가로지르는 나무 다리
  for (const x of [34, 35, 36]) wet(x, 34, 'stepstone'); wet(33, 33, 'boat'); wet(30, 32, 'boat'); wet(29, 37, 'jet');      // 징검돌 끝의 나룻배, 호수의 물줄기
  decor(28, 39, 'bench'); decor(32, 39, 'bench'); plant(27, 39, 'pine'); plant(33, 39, 'pine'); plant(24, 39, 'oak'); plant(25, 39, 'oak');
  for (const y of [32, 34, 36, 38]) plant(24, y, 'oak');
  row(24, 24, 30, 24, 'pine'); plant(31, 24, 'oak'); plant(32, 24, 'oak');
  pot(36, 28, 'clay', ['sunflower', 'camellia', 'rose', 'lavender', 'mum']); pot(36, 30, 'basket', ['strawberry', 'rose', 'sunflower']);

  // ── 조경과 쉬는 곳(기획안 ③, 12종) ──
  decor(36, 24, 'bloomtree'); decor(40, 24, 'maple'); decor(44, 24, 'bloomtree');      // 건물 사이 꾸밈 나무
  for (const x of [36, 40, 44]) decor(x, 25, 'shrub');
  for (const y of [33, 35, 37]) decor(24, y, 'fir');                                 // 서쪽 참나무 사이 구상나무
  decor(25, 38, 'treehouse');
  for (const x of [38, 42]) decor(x, 29, 'brick'); decor(36, 29, 'brick');           // 분수 마당 둘레 벽돌
  for (const x of [39, 40, 41]) decor(x, 32, 'pergola');                             // 벚나무 길 끝의 파고라
  for (const [x, y] of [[40, 37], [41, 37], [39, 38], [40, 38], [41, 38]]) decor(x, y, 'tile');      // 쉼터 무늬 타일
  for (const [x, y] of [[37, 32], [40, 39], [47, 39]]) decor(x, y, 'streetlight');
  for (const x of [43, 44, 45]) decor(x, 39, 'hedge');
  decor(35, 45, 'swing'); decor(37, 44, 'slide');                                    // 모래 띠 놀이터

  // ── 도시(기획안 ④): 동쪽 꽃들판(땅 6)을 사서 단지로 꾸민다 ──
  { const E = 6, eb = R.regionBox(E); if (!s.owned.includes(E)) s.owned.push(E);
    for (let y = eb.y; y < eb.y + eb.h; y++) for (let x = eb.x; x < eb.x + eb.w; x++) delete s.cells[k(x, y)];
    const big = (x, y, id) => { if (!R.canPlace(s, x, y, FURNITURE[id].big)) { skipped.push(`${id}@${x},${y}`); return; } s.cells[k(x, y)] = { type: 'decor', id }; s.book.furn[id] = 1; each(0, 0, 2, 2, (dx, dy) => { if (dx || dy) s.cells[k(x + dx, y + dy)] = { type: 'part', of: k(x, y) }; }); };
    [[48, 'apt5'], [52, 'highrise'], [56, 'apt5'], [60, 'highrise'], [64, 'apt5'], [68, 'apt5']].forEach(([x, id]) => big(x, 24, id));      // 큰길 북쪽 아파트 줄
    row(48, 27, 71, 27, 'road', decor);                                                         // 집터 큰길에서 이어지는 도로
    each(48, 29, 58, 33, (x, y) => { if (x === 48 || x === 58 || y === 29 || y === 33) decor(x, y, 'monorail'); });      // 모노레일 고리
    big(50, 30, 'highrise'); big(54, 30, 'apt5'); decor(57, 31, 'station');                        // 고리 안의 단지와 높은 역
    row(66, 28, 66, 33, 'road', decor); row(66, 34, 66, 46, 'overpass', decor); row(60, 47, 71, 47, 'road', decor);      // 남쪽으로 오르내리는 고가도로
    each(67, 36, 71, 46, (x, y) => { if (x === 67 || x === 71 || y === 36 || y === 46) decor(x, y, 'rail'); });          // 전철 고리
    decor(68, 41, 'station');
    for (const x of [60, 64]) decor(x, 28, 'streetlight'); for (const x of [62, 70]) decor(x, 28, 'shrub');
    // 하늘과 놀이공원(기획안 ⑤): 호수 서쪽 물가에 작은 놀이공원, 하늘 물건 셋
    const bigAt = (x, y, id) => { const n = FURNITURE[id].big; if (!R.canPlace(s, x, y, n)) { skipped.push(`${id}@${x},${y}`); return; } s.cells[k(x, y)] = { type: 'decor', id }; s.book.furn[id] = 1; each(0, 0, n - 1, n - 1, (dx, dy) => { if (dx || dy) s.cells[k(x + dx, y + dy)] = { type: 'part', of: k(x, y) }; }); };
    bigAt(48, 35, 'ferris'); bigAt(48, 40, 'carousel'); decor(51, 41, 'ticket');
    decor(59, 28, 'adballoon'); decor(49, 44, 'hotair'); decor(51, 46, 'plane');
  }


  // ── 배치 예시 0000(모든 땅): 화풍 가이드의 배치 규칙 — 비움(길 · 물 · 문 앞) → 큰 것(건물 · 나무는 가장자리와 뒤) → 덤불(모서리) → 꽃(길가에 3 · 5 홀수 무리) → 소품.
  //    땅마다 성격 하나: 숲 · 언덕은 초록 유사(차분), 도시는 중간, 놀이공원은 대비(강조)
  if (all) {
    s.owned = REGIONS.map((_, i) => i); s.counts.land = s.owned.length - 1;
    const nat = (x, y) => { const c = s.cells[k(x, y)]; if (c && ['tree', 'rock', 'wild'].includes(c.type)) delete s.cells[k(x, y)]; };
    const clr = (x0, y0, x1, y1) => each(x0, y0, x1, y1, nat);
    const clrRegion = (i) => { const b = R.regionBox(i); clr(b.x, b.y, b.x + b.w - 1, b.y + b.h - 1); };
    const D = (x, y, id) => { nat(x, y); decor(x, y, id); };
    const Pl = (x, y, id) => { nat(x, y); plant(x, y, id); };
    const P = (x0, y0, x1, y1, id = 'path') => { clr(x0, y0, x1, y1); path(x0, y0, x1, y1, id); };
    const B = (x, y, id, wall, floor, items) => { clr(x, y, x + 2, y + 2); building(x, y, id, wall, floor, items); };
    const F = (x, y, id) => { clr(x, y, x + 1, y + 1); factory(x, y, id); };
    const G = (x, y, id) => { const n = FURNITURE[id].big; clr(x, y, x + n - 1, y + n - 1); if (!R.canPlace(s, x, y, n)) { skipped.push(`${id}@${x},${y}`); return; } s.cells[k(x, y)] = { type: 'decor', id }; s.book.furn[id] = 1; each(0, 0, n - 1, n - 1, (dx, dy) => { if (dx || dy) s.cells[k(x + dx, y + dy)] = { type: 'part', of: k(x, y) }; }); };
    const grp = (pts, id) => pts.forEach(([x, y]) => (PLANTS[id] ? Pl : D)(x, y, id));      // 꽃 · 나무 무리
    const line = (x0, y0, x1, y1, id) => each(x0, y0, x1, y1, (x, y) => (PLANTS[id] ? Pl : D)(x, y, id));

    // 0 깊은 숲 — 숲속 오두막(초록 유사, 강도 1): 야생 나무는 두고, 길과 문 앞만 비운다
    B(14, 4, 'cottage', 'sage', 'plank', [['bed', 0, 0], ['table', 2, 1], ['chair', 1, 1], ['rug', 2, 2], ['shelf', 4, 0], ['pot', 0, 3]]);
    P(15, 7, 15, 11); P(8, 12, 23, 12); P(17, 13, 17, 16, 'deck');
    D(13, 6, 'shrub'); D(17, 6, 'shrub'); grp([[11, 2], [12, 3], [13, 2]], 'fir');
    grp([[16, 9], [16, 10], [16, 11]], 'camellia'); line(19, 13, 23, 13, 'lavender'); line(11, 13, 13, 13, 'mum');
    D(14, 13, 'streetlight'); D(10, 14, 'bench'); D(6, 14, 'treehouse'); D(9, 16, 'mushroom'); D(12, 17, 'mushroom'); wet(19, 19, 'boat');

    // 1 바람 언덕 — 호수를 내려다보는 전망탑(강도 2): 탑은 뒤쪽, 길은 남쪽 집터에서 올라온다
    B(40, 9, 'tower', 'navy', 'marble', [['globe', 1, 1], ['desk', 2, 0], ['chair', 2, 1], ['books', 0, 0], ['easel', 4, 2]]);
    P(41, 12, 43, 12); P(43, 13, 43, 23);
    D(39, 11, 'shrub'); D(43, 11, 'shrub'); grp([[30, 2], [36, 1], [46, 2]], 'bloomtree');
    line(44, 14, 44, 18, 'lavender'); line(42, 17, 42, 19, 'sunflower'); line(38, 13, 40, 13, 'rose');
    D(38, 15, 'bench'); D(39, 16, 'picnic'); D(38, 17, 'pergola'); D(38, 18, 'pergola'); D(46, 20, 'swing'); D(44, 21, 'flowerbed'); D(42, 21, 'flowerbed');

    // 2 채석장 — 돌 광장과 전시관(강도 2): 바위는 채석장 느낌으로 남기고 광장만 비운다
    B(58, 8, 'gallery', 'cream', 'marble', [['easel', 0, 0], ['easel', 3, 0], ['statue', 1, 2], ['vase', 6, 0], ['bench', 3, 3]]);
    D(59, 13, 'fountain'); P(56, 11, 62, 14, 'tile'); P(59, 15, 59, 23, 'gravel');
    for (const [x, y] of [[55, 12], [63, 12], [55, 14], [63, 14]]) D(x, y, 'statue');
    line(56, 15, 58, 15, 'brick'); line(60, 15, 62, 15, 'brick'); line(56, 7, 62, 7, 'hedge');
    F(51, 5, 'marbleworks'); grp([[67, 15], [68, 16], [67, 17]], 'pine');
    line(60, 17, 60, 19, 'camellia'); line(58, 17, 58, 21, 'mum'); D(57, 23, 'streetlight'); D(61, 23, 'streetlight');

    // 3 돌무지 고개 — 바위 정원 위의 도서관(강도 1~2): 자갈길이 굽어 오르고 바위 사이에 침엽수 무리
    B(84, 9, 'library', 'forest', 'carpet', [['shelf', 0, 0], ['shelf', 1, 0], ['desk', 2, 2], ['chair', 2, 3], ['books', 4, 0], ['globe', 6, 0], ['fsofa', 5, 2]]);
    clr(80, 12, 90, 16); P(85, 12, 85, 23, 'gravel'); P(76, 16, 84, 16, 'gravel');
    D(83, 11, 'shrub'); D(87, 11, 'shrub');
    grp([[74, 3], [75, 4], [76, 3]], 'fir'); grp([[92, 4], [93, 5], [94, 4]], 'fir'); grp([[78, 21], [79, 20], [80, 21]], 'pine');
    line(86, 13, 86, 15, 'camellia'); line(84, 17, 84, 21, 'mum'); D(75, 16, 'bench'); D(77, 15, 'streetlight'); D(87, 17, 'streetlight');

    // 4 호숫가 — 물가 찻집과 나무 데크, 호수로 나간 잔교(강도 2)
    B(17, 34, 'cafe', 'butter', 'tile', [['ttable', 1, 1], ['chair', 0, 1], ['stool', 2, 1], ['stove', 0, 0], ['cupboard', 2, 0], ['vase', 4, 0], ['blossomvase', 5, 0]]);
    P(18, 37, 22, 37, 'deck'); P(14, 37, 17, 37, 'deck'); for (let x = 8; x <= 13; x++) wet(x, 37, 'bridge');
    wet(10, 35, 'boat'); wet(6, 40, 'boat'); wet(5, 30, 'jet');
    D(16, 34, 'shrub'); D(20, 34, 'shrub'); Pl(16, 32, 'cherry'); Pl(20, 32, 'cherry'); Pl(22, 41, 'cherry');
    line(19, 38, 21, 38, 'rose'); D(21, 40, 'parasol'); D(20, 40, 'picnic'); D(22, 36, 'streetlight'); grp([[0, 44], [1, 46], [2, 44]], 'fir');

    // 7 너른 들 — 농가 · 온실과 울타리 친 밭(강도 1): 작물은 한 줄에 한 가지, 사이사이 자갈 일길
    clrRegion(7);
    B(76, 26, 'cottage', 'cream', 'plank', [['bed', 0, 0], ['table', 2, 1], ['chair', 1, 1], ['pot', 4, 3]]);
    B(82, 26, 'greenhouse', 'cream', 'tile', [['pot', 0, 0], ['pot', 1, 0], ['pot', 2, 0], ['bench', 2, 2], ['vase', 4, 0]]);
    P(77, 29, 77, 30); P(83, 29, 83, 30); P(72, 31, 95, 31); P(80, 32, 80, 33);
    D(75, 28, 'shrub'); D(81, 28, 'shrub'); D(87, 28, 'shrub'); grp([[73, 25], [88, 25], [92, 25]], 'bloomtree');
    line(74, 33, 79, 33, 'fence'); line(81, 33, 86, 33, 'fence'); line(74, 45, 86, 45, 'fence'); line(74, 34, 74, 44, 'fence'); line(86, 34, 86, 44, 'fence');
    [['cabbage', 34], ['tomato', 35], ['corn', 37], ['wheat', 38], ['pumpkin', 40], ['strawberry', 41], ['eggplant', 43], ['cotton', 44]].forEach(([id, y]) => line(75, y, 85, y, id));
    for (const y of [36, 39, 42]) P(75, y, 85, y, 'gravel');
    line(73, 32, 75, 32, 'sunflower'); line(89, 32, 93, 32, 'sunflower'); D(94, 38, 'bench'); grp([[94, 42], [95, 43], [94, 44]], 'fir'); D(93, 36, 'streetlight');

    // 8 갈대 늪 — 물 위 나무 다리와 징검돌로 건너는 늪가 가게(강도 1~2)
    B(19, 60, 'shop', 'sky', 'tile', [['shelf', 0, 0], ['shelf', 1, 0], ['desk', 3, 2], ['jar', 0, 2], ['toychest', 4, 0]]);
    P(20, 63, 20, 71, 'deck'); P(21, 66, 23, 66, 'deck');
    for (let x = 8; x <= 15; x++) wet(x, 58, 'bridge'); for (const [x, y] of [[7, 58], [6, 59], [5, 60], [4, 61]]) wet(x, y, 'stepstone');
    wet(10, 52, 'boat'); wet(4, 65, 'boat'); wet(12, 62, 'jet');
    grp([[22, 57], [23, 58], [22, 59]], 'fir'); grp([[17, 68], [18, 69], [16, 70]], 'pine');
    line(19, 64, 19, 66, 'camellia'); line(21, 67, 21, 71, 'lavender'); D(16, 57, 'bench'); D(21, 63, 'streetlight'); D(18, 62, 'shrub'); D(22, 62, 'shrub');

    // 9 남쪽 숲 — 숲속 저택과 개울 건너 놀이터(강도 2)
    B(41, 50, 'villa', 'rosy', 'carpet', [['piano', 0, 0], ['fsofa', 3, 2], ['rug', 3, 3], ['ttable', 3, 4], ['chair', 2, 4], ['clock', 5, 0], ['harp', 7, 2]]);
    P(42, 53, 42, 60); P(24, 60, 34, 60); for (let x = 35; x <= 37; x++) wet(x, 60, 'bridge'); P(38, 60, 41, 60);
    D(40, 52, 'shrub'); D(44, 52, 'shrub'); grp([[45, 56], [46, 57], [45, 58]], 'maple'); grp([[30, 52], [32, 53], [31, 51]], 'bloomtree');
    D(28, 57, 'swing'); D(30, 57, 'slide'); D(26, 55, 'treehouse'); D(29, 62, 'picnic'); D(31, 62, 'bench');
    line(43, 55, 43, 57, 'rose'); line(25, 61, 29, 61, 'lavender'); D(40, 59, 'streetlight'); D(33, 59, 'streetlight'); wet(44, 70, 'boat');

    // 10 모래톱 — 바닷가 놀이공원(강도 3~4): 관람차 · 회전목마가 주인공, 파라솔 줄로 리듬
    clrRegion(10);
    G(60, 51, 'ferris'); G(54, 52, 'carousel'); D(58, 56, 'ticket');
    P(48, 58, 71, 58, 'deck'); P(58, 57, 58, 57, 'deck');
    for (const x of [56, 60, 64]) { D(x, 64, 'parasol'); D(x + 1, 64, 'picnic'); }
    D(52, 66, 'swing'); D(68, 62, 'slide'); wet(48, 66, 'boat'); wet(64, 70, 'boat'); wet(66, 71, 'jet');
    D(52, 57, 'streetlight'); D(66, 57, 'streetlight'); line(52, 50, 58, 50, 'hedge');
    line(49, 59, 53, 59, 'sunflower'); line(66, 59, 68, 59, 'mum'); D(53, 55, 'shrub'); D(64, 55, 'shrub');

    line(58, 62, 62, 62, 'sunflower'); grp([[66, 61], [67, 62], [66, 63]], 'bloomtree'); D(64, 66, 'bench'); D(60, 66, 'bench');
    // 11 끝 마을 터 — 새 동네(강도 2~3): 큰길 둘, 아파트 줄, 전철 고리와 역
    clrRegion(11);
    line(72, 50, 95, 50, 'road'); line(83, 51, 83, 66, 'road'); line(72, 67, 95, 67, 'road');
    [[73, 'apt5'], [77, 'highrise'], [87, 'highrise'], [91, 'apt5']].forEach(([x, id]) => G(x, 52, id));
    [[73, 'apt5'], [77, 'apt5'], [87, 'apt5'], [91, 'highrise']].forEach(([x, id]) => G(x, 57, id));
    each(73, 61, 81, 65, (x, y) => { if (x === 73 || x === 81 || y === 61 || y === 65) D(x, y, 'rail'); }); D(77, 60, 'station');
    for (const x of [75, 85, 93]) D(x, 51, 'streetlight'); for (const x of [80, 90]) D(x, 56, 'shrub');
    grp([[88, 62], [90, 61], [92, 62]], 'bloomtree'); D(90, 63, 'picnic'); D(88, 64, 'bench'); line(86, 66, 88, 66, 'rose'); line(90, 66, 94, 66, 'lavender');
  }

  s.pos = { x: 42, y: 34 };
  s.counts.land = s.owned.length - 1;
  return { s, skipped };
}
/** 번호 pin 의 뜰로 저장한다(브라우저). 그 번호로 들어가면 예시 뜰이 열린다 */
export function install(pin = '0001', season = 0) {
  const { s, skipped } = build(season);
  s.day = R.dayOf(Date.now()); s.day0 = s.day - season * SEASON_DAYS;      // 오늘이 그 계절의 첫날이 되게 한다
  localStorage.setItem(`tteul-gongbang-3d-v4:p:${pin}`, R.serialize(s, Date.now()));
  return { pin, cells: Object.keys(s.cells).length, skipped };
}
