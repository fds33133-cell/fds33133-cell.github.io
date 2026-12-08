// 뜰과 공방 — 세계 여행: 나라별 식물원 구경, 바다 낚시, 화분 모둠. 화면과 분리된 자료와 규칙(tools/test.mjs 로 검사).
// 나라·바다의 자리는 경도·위도(지도 map3d.js 가 쓴다). 물고기가 사는 바다와 크기는 널리 알려진 내용을 옮긴 것으로, 도감용 참고 자료다.
import * as R from './rules.js';
import { PLANTS, BUILDINGS, WALLS, FLOORS, HOME, SEASON_DAYS } from './data.js';
import { newBoard, swap, rng32 } from './match3.js';

const ok = (msg = '', more = {}) => ({ ok: true, msg, ...more });
const no = (msg) => ({ ok: false, msg });
const add = (bag, id, n) => { bag[id] = (bag[id] || 0) + n; if (bag[id] <= 0) delete bag[id]; };

// ── 블럭 ── 낚시 판에 나오는 블럭 여섯 가지
export const TILES = [
  { id: 'shell', name: '조개', color: '#f29bb4' }, { id: 'star', name: '불가사리', color: '#f4a340' }, { id: 'fish', name: '물고기', color: '#4f9fe0' },
  { id: 'weed', name: '해초', color: '#5fb86a' }, { id: 'float', name: '찌', color: '#e8604a' }, { id: 'pearl', name: '진주', color: '#a58be0' },
];

// ── 물고기 ── size: 잡히는 크기(cm). 137종(2026-12-07 에 68종에서 늘림)
export const FISH = {
  // 동해
  sandfish: { name: '도루묵', size: [15, 26] }, pherring: { name: '청어', size: [20, 38] }, saury: { name: '꽁치', size: [25, 40] }, sandlance: { name: '까나리(양미리)', size: [10, 25] }, flounder: { name: '참가자미', size: [20, 45] },
  greenling: { name: '쥐노래미', size: [20, 50] }, lumpsucker: { name: '뚝지(도치)', size: [20, 40] }, yellowtail: { name: '방어', size: [50, 110] }, pollock: { name: '명태', size: [35, 75] }, sunfish: { name: '개복치', size: [100, 300], note: '뼈가 단단한 물고기 가운데 가장 무겁습니다.' },
  // 서해
  shad: { name: '전어', size: [15, 28] }, croaker: { name: '참조기', size: [18, 35] }, bherring: { name: '밴댕이', size: [8, 15] }, mullet: { name: '숭어', size: [30, 80] }, rockfish: { name: '조피볼락(우럭)', size: [22, 55] },
  pomfret: { name: '병어', size: [20, 45] }, oliveflounder: { name: '넙치(광어)', size: [30, 90] }, seabass: { name: '농어', size: [40, 100] }, skate: { name: '참홍어', size: [50, 120] }, miiuy: { name: '민어', size: [50, 110] },
  // 남해
  anchovy: { name: '멸치', size: [6, 15] }, mackerel: { name: '고등어', size: [25, 50] }, chromis: { name: '자리돔', size: [8, 17] }, horsemack: { name: '전갱이', size: [18, 40] }, filefish: { name: '쥐치', size: [15, 30] },
  conger: { name: '붕장어', size: [40, 100] }, hairtail: { name: '갈치', size: [60, 150] }, blackbream: { name: '감성돔', size: [25, 60] }, redbream: { name: '참돔', size: [30, 90] }, jabari: { name: '자바리(다금바리)', size: [50, 130] },
  // 남중국해
  flyingfish: { name: '날치', size: [20, 35] }, threadfin: { name: '실꼬리돔', size: [15, 35] }, milkfish: { name: '갯농어(밀크피시)', size: [50, 120] }, redsnapper: { name: '붉은퉁돔', size: [35, 90] }, grouper: { name: '바리(그루퍼)', size: [40, 120] },
  cobia: { name: '날새기(코비아)', size: [80, 180] }, barracuda: { name: '꼬치고기(바라쿠다)', size: [60, 160] }, spanishmack: { name: '동갈삼치', size: [60, 180] }, yellowfin: { name: '황다랑어', size: [80, 200] }, whaleshark: { name: '고래상어', size: [400, 1200], note: '세상에서 가장 큰 물고기. 보호종이라 사진만 찍고 놓아 줍니다.' },
  // 오호츠크해
  atka: { name: '임연수어', size: [25, 50] }, pinksalmon: { name: '곱사연어', size: [40, 65] }, seasmelt: { name: '바다빙어', size: [15, 30] }, chum: { name: '연어', size: [55, 95] }, kichiji: { name: '홍살치', size: [20, 35] },
  pcod: { name: '대구', size: [45, 110] }, coho: { name: '은연어', size: [45, 95] }, wolffish: { name: '이리치', size: [60, 110] }, chinook: { name: '왕연어', size: [70, 140] }, sakhsturgeon: { name: '사할린철갑상어', size: [100, 200], note: '아주 드문 보호종이라 사진만 찍고 놓아 줍니다.' },
  // 지중해
  euanchovy: { name: '유럽멸치', size: [8, 18] }, sardine: { name: '정어리', size: [14, 25] }, redmullet: { name: '붉은촉수', size: [12, 30] }, gilthead: { name: '귀족도미', size: [25, 65] }, johndory: { name: '달고기', size: [25, 60] },
  euseabass: { name: '유럽농어', size: [35, 95] }, moray: { name: '지중해곰치', size: [60, 130] }, duskygrouper: { name: '더스키그루퍼', size: [50, 140] }, swordfish: { name: '황새치', size: [150, 420] }, bluefin: { name: '대서양참다랑어', size: [150, 400] },
  // 북해
  atlherring: { name: '대서양청어', size: [20, 40] }, atlmackerel: { name: '대서양고등어', size: [25, 55] }, sprat: { name: '유럽스프랫', size: [8, 16] }, plaice: { name: '유럽가자미', size: [25, 70] }, whiting: { name: '휘팅', size: [25, 60] },
  haddock: { name: '해덕대구', size: [35, 90] }, doversole: { name: '도버서대', size: [25, 60] }, atlcod: { name: '대서양대구', size: [50, 150] }, turbot: { name: '대문짝넙치', size: [40, 100] }, baskingshark: { name: '돌묵상어', size: [500, 1000], note: '플랑크톤을 먹는 순한 상어. 보호종이라 사진만 찍고 놓아 줍니다.' },
  // 카리브해
  parrotfish: { name: '앵무고기', size: [25, 70] }, ytsnapper: { name: '노랑꼬리퉁돔', size: [25, 70] }, sergeant: { name: '서전트메이저', size: [10, 22] }, angelfish: { name: '프렌치엔젤피시', size: [20, 40] }, bonefish: { name: '여을멸(본피시)', size: [35, 90] },
  wahoo: { name: '꼬치삼치(와후)', size: [90, 220] }, nassau: { name: '나소그루퍼', size: [40, 110] }, tarpon: { name: '타폰', size: [100, 240] }, bluemarlin: { name: '청새치', size: [200, 450] }, goliath: { name: '골리앗그루퍼', size: [120, 250], note: '보호종이라 사진만 찍고 놓아 줍니다.' },
  // 인도양
  skipjack: { name: '가다랑어', size: [40, 95] }, indmackerel: { name: '인도고등어', size: [18, 35] }, mahimahi: { name: '만새기', size: [60, 180] }, emperorangel: { name: '황제엔젤피시', size: [20, 40] }, trevally: { name: '무명갈전갱이', size: [60, 160] },
  bigeye: { name: '눈다랑어', size: [80, 220] }, sailfish: { name: '돛새치', size: [150, 320] }, blackmarlin: { name: '백새치', size: [200, 450] }, manta: { name: '대왕쥐가오리', size: [300, 700], note: '보호종이라 사진만 찍고 놓아 줍니다.' }, coelacanth: { name: '실러캔스', size: [120, 190], note: '살아 있는 화석. 사진만 찍고 놓아 줍니다.' },
  // 북대서양
  redfish: { name: '대서양 붉은볼락', size: [25, 60] }, saithe: { name: '세이드(검정대구)', size: [40, 110] }, lumpfish: { name: '대서양도치(럼프피시)', size: [25, 55] }, atlwolffish: { name: '대서양늑대고기', size: [60, 150] }, atlsalmon: { name: '대서양연어', size: [60, 140] },
  monkfish: { name: '아귀', size: [40, 140] }, albacore: { name: '날개다랑어', size: [60, 130] }, atlhalibut: { name: '대서양 큰넙치', size: [80, 300] }, mako: { name: '청상아리', size: [180, 380] },
  // 산호해
  clownfish: { name: '흰동가리', size: [6, 11] }, bluetang: { name: '블루탱', size: [15, 30] }, butterfly: { name: '가시나비고기', size: [12, 23] }, mandarin: { name: '만다린피시', size: [4, 8] }, lionfish: { name: '쏠배감펭', size: [20, 38] },
  triggerfish: { name: '클라운트리거피시', size: [25, 50] }, coraltrout: { name: '표범바리(산호송어)', size: [40, 110] }, reefshark: { name: '흑기흉상어', size: [100, 180] }, wrasse: { name: '나폴레옹피시', size: [80, 200], note: '보호종이라 사진만 찍고 놓아 줍니다.' }, giantgrouper: { name: '대왕바리', size: [120, 270], note: '보호종이라 사진만 찍고 놓아 줍니다.' },
  // 베링해
  yfsole: { name: '각시가자미', size: [20, 45] }, poperch: { name: '장문볼락', size: [25, 50] }, sockeye: { name: '홍연어', size: [45, 80] }, steelhead: { name: '스틸헤드(바다 무지개송어)', size: [50, 110] }, sablefish: { name: '은대구', size: [50, 110] },
  phalibut: { name: '태평양 큰넙치', size: [80, 250] }, salmonshark: { name: '악상어', size: [180, 300] }, sleepershark: { name: '태평양잠상어', size: [250, 440], note: '깊은 바다의 느린 상어. 사진만 찍고 놓아 줍니다.' },
  // 북극해
  capelin: { name: '열빙어', size: [12, 22] }, polarcod: { name: '북극대구', size: [15, 35] }, arcflounder: { name: '북극가자미', size: [15, 35] }, sculpin: { name: '네뿔둑중개', size: [15, 35] }, char: { name: '북극곤들매기', size: [35, 95] },
  nelma: { name: '넬마(북극흰연어)', size: [60, 130] }, ghalibut: { name: '그린란드넙치', size: [50, 120] }, spotwolffish: { name: '점박이늑대고기', size: [70, 180] }, sibsturgeon: { name: '시베리아철갑상어', size: [80, 200] }, gshark: { name: '그린란드상어', size: [250, 550], note: '수백 년을 사는 상어. 사진만 찍고 놓아 줍니다.' },
  // 남극해
  silverfish: { name: '남극실버피시', size: [12, 25] }, lanternfish: { name: '남극샛비늘치', size: [5, 10] }, icefish: { name: '남극빙어', size: [25, 60] }, emeraldcod: { name: '에메랄드암치', size: [15, 30] }, rockcod: { name: '남극암치', size: [30, 80] },
  dragonfish: { name: '남극용고기', size: [20, 45] }, toothfish: { name: '파타고니아이빨고기(메로)', size: [70, 200] }, antskate: { name: '남극별홍어', size: [50, 110] }, anttoothfish: { name: '남극이빨고기', size: [80, 180] }, southsleeper: { name: '남방잠상어', size: [250, 440], note: '깊은 바다의 큰 상어. 사진만 찍고 놓아 줍니다.' },
};

// ── 단계 ── 물고기는 1~8단계. 1단계는 목표 블럭을 채우면 낚이고, 2~8단계는 그 빛깔의 잠금 배경을 풀면 바로 낚인다
//   잠금 배경: 빨(2번) 주(3번) 노(4번) 초(5번) 파(6번) 남(7번) 보(8번) — 그 칸의 블럭을 그만큼 터뜨려야 풀리고, 풀리면 빨 2단계 … 보 8단계 물고기가 낚인다
export const GRADE = [null,
  { name: '1단계', color: '#e6edf2' },
  { name: '2단계', color: '#f8a9a9', lock: '빨강' }, { name: '3단계', color: '#fbc490', lock: '주황' }, { name: '4단계', color: '#f6e389', lock: '노랑' }, { name: '5단계', color: '#a9dca0', lock: '초록' },
  { name: '6단계', color: '#9fd0f4', lock: '파랑' }, { name: '7단계', color: '#a3aeea', lock: '남색' }, { name: '8단계', color: '#cfa8ec', lock: '보라' },
];
export const TOP_GRADE = 8;
export const lockGrade = (c) => c + 2;          // 잠금 빛깔 번호(0 빨 … 6 보) → 낚이는 단계
export const lockHits = (c) => c + 2;           // 풀려면 터뜨려야 하는 횟수
const GRADE_PRICE = [0, 1, 1.8, 2.8, 4, 6, 9, 14, 22];

// ── 바다 ── d: 난이도 1~5, season: 그 바다의 풍경(0 봄 · 1 여름 · 2 가을 · 3 겨울), fish: [물고기, 단계]. 난이도 d 인 바다에는 d+3 단계까지 있다
export const SEA_LEVEL = [0, 1, 3, 5, 8, 12];       // 난이도별로 열리는 단계
export const SEA_FEE = [0, 3, 6, 10, 15, 22];       // 한 번 던지는 값(뱃삯과 미끼)
export const SEAS = [
  { id: 'east',   name: '동해',       lon: 132.5, lat: 39.5, d: 1, season: 0, fish: [['sandfish', 1], ['pherring', 1], ['saury', 1], ['sandlance', 1], ['flounder', 2], ['greenling', 2], ['lumpsucker', 2], ['yellowtail', 3], ['pollock', 3], ['sunfish', 4]] },
  { id: 'yellow', name: '서해(황해)', lon: 123.3, lat: 36.2, d: 1, season: 2, fish: [['shad', 1], ['croaker', 1], ['bherring', 1], ['mullet', 1], ['rockfish', 2], ['pomfret', 2], ['oliveflounder', 2], ['seabass', 3], ['skate', 3], ['miiuy', 4]] },
  { id: 'south',  name: '남해',       lon: 128,   lat: 32.6, d: 2, season: 1, fish: [['anchovy', 1], ['mackerel', 1], ['chromis', 1], ['horsemack', 2], ['filefish', 2], ['conger', 2], ['hairtail', 3], ['blackbream', 3], ['redbream', 4], ['jabari', 5]] },
  { id: 'scs',    name: '남중국해',   lon: 114,   lat: 13,   d: 2, season: 1, fish: [['flyingfish', 1], ['threadfin', 1], ['milkfish', 1], ['redsnapper', 2], ['grouper', 2], ['cobia', 2], ['barracuda', 3], ['spanishmack', 3], ['yellowfin', 4], ['whaleshark', 5]] },
  { id: 'okhotsk', name: '오호츠크해', lon: 149,  lat: 54,   d: 3, season: 3, fish: [['atka', 1], ['pinksalmon', 1], ['seasmelt', 1], ['chum', 2], ['kichiji', 2], ['pcod', 3], ['coho', 3], ['wolffish', 4], ['chinook', 5], ['sakhsturgeon', 6]] },
  { id: 'med',    name: '지중해',     lon: 18,    lat: 35,   d: 3, season: 1, fish: [['euanchovy', 1], ['sardine', 1], ['redmullet', 1], ['gilthead', 2], ['johndory', 2], ['euseabass', 3], ['moray', 3], ['duskygrouper', 4], ['swordfish', 5], ['bluefin', 6]] },
  { id: 'north',  name: '북해',       lon: 3,     lat: 57,   d: 3, season: 2, fish: [['atlherring', 1], ['atlmackerel', 1], ['sprat', 1], ['plaice', 2], ['whiting', 2], ['haddock', 3], ['doversole', 3], ['atlcod', 4], ['turbot', 5], ['baskingshark', 6]] },
  { id: 'carib',  name: '카리브해',   lon: -76,   lat: 15,   d: 3, season: 1, fish: [['parrotfish', 1], ['ytsnapper', 1], ['sergeant', 1], ['angelfish', 2], ['bonefish', 2], ['wahoo', 3], ['nassau', 3], ['tarpon', 4], ['bluemarlin', 5], ['goliath', 6]] },
  { id: 'indian', name: '인도양',     lon: 78,    lat: -12,  d: 4, season: 1, fish: [['skipjack', 1], ['indmackerel', 1], ['mahimahi', 2], ['emperorangel', 2], ['trevally', 3], ['bigeye', 3], ['sailfish', 4], ['blackmarlin', 5], ['manta', 6], ['coelacanth', 7]] },
  { id: 'natl',   name: '북대서양',   lon: -42,   lat: 46,   d: 4, season: 2, fish: [['redfish', 1], ['saithe', 1], ['lumpfish', 2], ['atlwolffish', 2], ['atlsalmon', 3], ['monkfish', 3], ['albacore', 4], ['atlhalibut', 5], ['mako', 6], ['bluefin', 7]] },
  { id: 'coral',  name: '산호해',     lon: 156,   lat: -17,  d: 4, season: 1, fish: [['clownfish', 1], ['bluetang', 1], ['butterfly', 2], ['mandarin', 2], ['lionfish', 3], ['triggerfish', 3], ['coraltrout', 4], ['reefshark', 5], ['wrasse', 6], ['giantgrouper', 7]] },
  { id: 'bering', name: '베링해',     lon: -178,  lat: 58,   d: 4, season: 3, fish: [['pollock', 1], ['yfsole', 1], ['pcod', 2], ['poperch', 2], ['sockeye', 3], ['steelhead', 3], ['sablefish', 4], ['phalibut', 5], ['salmonshark', 6], ['sleepershark', 7]] },
  { id: 'arctic', name: '북극해',     lon: 40,    lat: 75,   d: 5, season: 3, fish: [['capelin', 1], ['polarcod', 1], ['arcflounder', 2], ['sculpin', 2], ['char', 3], ['nelma', 4], ['ghalibut', 5], ['spotwolffish', 6], ['sibsturgeon', 7], ['gshark', 8]] },
  { id: 'antarctic', name: '남극해',  lon: 62,    lat: -61,  d: 5, season: 3, fish: [['silverfish', 1], ['lanternfish', 1], ['icefish', 2], ['emeraldcod', 2], ['rockcod', 3], ['dragonfish', 4], ['toothfish', 5], ['antskate', 6], ['anttoothfish', 7], ['southsleeper', 8]] },
];
export const seaOf = (id) => SEAS.find((x) => x.id === id);
export const seaTop = (sea) => Math.min(TOP_GRADE, sea.d + 3);      // 그 바다에서 낚이는 가장 높은 단계
export const fishTotal = () => Object.keys(FISH).length;
export const fishCount = (s) => Object.keys(s.fish).length;
export const FISH_STEP = 10, FISH_GEMS = 2;          // 물고기 도감: 10종마다 보석
/** 그 물고기가 잡히는 바다 이름들 */
export const fishSeas = (id) => SEAS.filter((x) => x.fish.some(([f]) => f === id)).map((x) => x.name);
/** 그 물고기의 단계(여러 바다에 있으면 낮은 쪽) */
export const fishGrade = (id) => Math.min(...SEAS.flatMap((x) => x.fish.filter(([f]) => f === id).map(([, g]) => g)));
export const fishPrice = (sea, g, f = 0.5) => Math.max(1, Math.round((PRICE_BASE + PRICE_STEP * sea.d) * GRADE_PRICE[g] * (0.8 + 0.4 * f)));
const PRICE_BASE = 1, PRICE_STEP = 0.9;      // 봇으로 잰 벌이(tools/fish_sim.mjs): 대충 두면 던지는 값 언저리, 노려서 두면 그 서너 배
export const fishStars = (g) => g >= 6 ? 3 : g >= 3 ? 2 : 1;      // 처음 낚은 물고기가 주는 별

// ── 낚시 ── 한 번 던지면 정한 횟수만큼 블럭을 움직인다. 블럭을 터뜨릴 때마다 챔질하고,
//   목표 블럭을 다 채우면 1단계 물고기가 낚이고(목표는 새로 걸린다), 잠금 배경을 풀면 그 빛깔의 단계 물고기가 바로 낚인다. 횟수를 다 쓰면 판이 끝난다.
export const BOARD = { w: 7, h: 7 };
/** 난이도 d 인 바다의 조건: 블럭 종류 수, 목표 블럭 가짓수와 개수(1단계 한 마리), 움직일 수 있는 횟수, 한 판에 깔리는 잠금 배경 수, 나올 수 있는 빛깔 번호들 */
export function catchRule(d) {
  const top = Math.min(TOP_GRADE, d + 3), colors = []; for (let g = 2; g <= top; g++) colors.push(g - 2);
  return { kinds: d <= 2 ? 5 : 6, goals: d >= 3 ? 3 : 2, total: NEED[d], moves: MOVES[d], locks: LOCK_N[d], colors };
}
const NEED = [0, 20, 22, 21, 23, 25], MOVES = [0, 12, 13, 15, 16, 17], LOCK_N = [0, 3, 3, 4, 4, 5];
const LOCK_W = [8, 6, 5, 4, 3, 2.2, 1.6];      // 빛깔이 뽑힐 무게(낮은 빛깔이 더 자주 깔린다)
/** 이번에 깔 잠금 빛깔들(같은 빛깔은 한 번만) */
function pickLocks(rule, rnd) {
  const left = rule.colors.slice(), out = [];
  while (out.length < rule.locks && left.length) { let w = left.reduce((a, c) => a + LOCK_W[c], 0) * rnd(), k = 0; while (k < left.length - 1 && (w -= LOCK_W[left[k]]) > 0) k++; out.push(left.splice(k, 1)[0]); }
  return out.sort((a, b) => a - b);
}
function newGoals(sess, rule, rnd) {
  const order = [...Array(rule.kinds).keys()]; for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  sess.goals = order.slice(0, rule.goals).map((k, i) => ({ k, need: Math.floor(rule.total / rule.goals) + (i < rule.total % rule.goals ? 1 : 0), got: 0 }));
}
/** 잠금 배경을 깐다(서로 붙지 않게, 이미 깔린 자리는 피해서). 돌려주는 값 [[칸, 빛깔, 횟수]] */
function layLocks(board, colors, rnd) {
  const { w, h, locks } = board, out = [], far = (i, j) => Math.max(Math.abs(i % w - j % w), Math.abs(((i / w) | 0) - ((j / w) | 0))) >= 2;
  for (const c of colors) for (let tries = 0; tries < 200; tries++) {
    const i = Math.floor(rnd() * w * h); if (locks[i] || (tries < 150 && locks.some((l, j) => l && !far(i, j)))) continue;
    locks[i] = { c, left: lockHits(c) }; out.push([i, c, lockHits(c)]); break;
  }
  return out;
}
export function cast(s, seaId, rnd = Math.random) {
  const sea = seaOf(seaId);
  if (!sea) return no('없는 바다입니다.');
  if (SEA_LEVEL[sea.d] > s.level) return no(`${SEA_LEVEL[sea.d]}단계에 갈 수 있습니다.`);
  const fee = SEA_FEE[sea.d];
  if (s.money < fee) return no(`동전이 ${fee - s.money}개 모자랍니다.`);
  s.money -= fee;
  const rule = catchRule(sea.d), sess = { sea: seaId, goals: [], moves: rule.moves, left: rule.moves, strikes: 0, board: newBoard(BOARD.w, BOARD.h, rule.kinds, rnd), pending: [], caught: [], done: false };
  newGoals(sess, rule, rnd); layLocks(sess.board, pickLocks(rule, rnd), rnd);
  return ok(`${sea.name}에 낚싯줄을 던졌습니다.`, { sess });
}
/** g 단계 물고기 한 마리가 걸렸다(그 바다에 그 단계가 없으면 가까운 아래 단계) */
function hook(sess, sea, g, step, cell, lock, rnd) {
  let pool = []; for (let q = g; q >= 1 && !pool.length; q--) pool = sea.fish.filter(([, x]) => x === q);
  const [fish, grade] = pool[Math.floor(rnd() * pool.length)], def = FISH[fish], f = rnd();
  const c = { fish, g: grade, f, size: Math.round((def.size[0] + (def.size[1] - def.size[0]) * (0.1 + 0.9 * f)) * 10) / 10, step, cell, lock };
  sess.pending.push(c); return c;
}
/**
 * 두 칸을 바꾼다(i === j 면 아이템 블럭 누르기). 둘 수 없는 수면 null.
 * 돌려주는 값 { steps, hits(채운 목표 블럭 수), strikes(챔질 수), catches(이번에 걸린 물고기들. land 로 올린다), relock(새로 깔린 잠금), done }
 * steps 의 칸마다 goals(그때의 목표 모습)가 붙는다.
 */
export function play(sess, i, j, rnd = Math.random) {
  if (sess.done) return null;
  const steps = swap(sess.board, i, j, rnd); if (!steps) return null;
  const sea = seaOf(sess.sea), rule = catchRule(sea.d), catches = []; let hits = 0, strikes = 0;
  steps.forEach((st, n) => {
    if (st.shuffle) return;
    strikes += st.runs;
    for (const [cell, c] of st.broke) catches.push(hook(sess, sea, lockGrade(c), n, cell, c, rnd));
    for (const g of sess.goals) { const got = Math.min(g.need - g.got, st.byKind[g.k] || 0); g.got += got; hits += got; }
    st.goals = sess.goals.map((g) => ({ ...g }));
    if (sess.goals.every((g) => g.got >= g.need)) { catches.push(hook(sess, sea, 1, n, -1, -1, rnd)); newGoals(sess, rule, rnd); st.next = sess.goals.map((g) => ({ ...g })); }
  });
  sess.left--; sess.strikes += strikes; sess.done = sess.left <= 0;
  const relock = !sess.done && !sess.board.locks.some(Boolean) ? layLocks(sess.board, pickLocks(rule, rnd), rnd) : [];      // 잠금을 다 풀면 새로 깔린다
  return { steps, hits, strikes, catches, relock, done: sess.done };
}
/** 걸린 물고기들을 도감과 주머니에 넣는다. 돌려주는 값 { list: [{ fish, g, size, money, stars, gems, first, best, step, cell, lock }] } */
export function land(s, sess) {
  if (!sess.pending.length) return no('올릴 물고기가 없습니다.');
  const sea = seaOf(sess.sea), list = [];
  for (const c of sess.pending.splice(0)) {
    const money = fishPrice(sea, c.g, c.f), rec = s.fish[c.fish], first = !rec, best = !rec || c.size > rec.best;
    s.fish[c.fish] = { n: (rec?.n || 0) + 1, best: best ? c.size : rec.best };
    s.money += money; s.counts.fish = (s.counts.fish || 0) + 1;
    let stars = 0, gems = 0;
    if (first) { stars = fishStars(c.g); s.stars += stars; while (s.fishGot < Math.floor(fishCount(s) / FISH_STEP)) { s.fishGot++; s.gems += FISH_GEMS; gems += FISH_GEMS; } }
    const r = { ...c, money, stars, gems, first, best }; list.push(r); sess.caught.push(r);
  }
  R.grant(s);
  return ok(`물고기 ${list.length}마리를 낚았습니다.`, { list });
}

// ── 섬 ── 식물원과 낚시터는 집터 땅 한가운데에 뜬 섬이다(둘레는 모두 바다)
export const GC = { x: 36, y: 36 };
function blank(seed, season, visit) {
  const s = R.newGame(seed);
  Object.assign(s, { cells: {}, rooms: {}, level: 30, owned: [HOME], day0: 0, day: season * SEASON_DAYS, loginGot: true, orders: [], visit, money: 0, stars: 0, gems: 0, seeds: {}, speed: 1 });
  return s;
}
/** 낚시터: 작은 섬의 남쪽 물가에 서서 낚는다 */
export function makeSpot(seaId) {
  const sea = seaOf(seaId), i = SEAS.indexOf(sea), seed = 9100 + i, rnd = rng32(seed);
  R.defineTerrain(seed, (x, y) => { const d = Math.hypot(x - GC.x, (y - GC.y) * 1.15); return d > 4.6 ? 'water' : d > 3.2 || sea.season === 1 ? 'sand' : 'grass'; });
  const s = blank(seed, sea.season, { kind: 'sea', id: seaId });
  s.pos = { x: GC.x, y: GC.y + 3 };
  for (let y = GC.y - 4; y <= GC.y + 1; y++) for (let x = GC.x - 4; x <= GC.x + 4; x++) {
    if (!R.inLand(s, x, y) || (Math.abs(x - GC.x) <= 1 && y >= GC.y)) continue;
    const r = rnd(); if (r < (sea.season === 3 ? 0.06 : 0.2)) s.cells[`${x},${y}`] = { type: 'tree' }; else if (r < 0.34) s.cells[`${x},${y}`] = { type: 'rock' }; else if (r < 0.42 && sea.season !== 3) s.cells[`${x},${y}`] = { type: 'wild' };
  }
  return s;
}

// ── 나라별 식물원 ── 다 꾸며 놓은 뜰을 걸어 다니며 구경한다. kind: 정원에서 온실까지 생김새의 갈래
const GH_A = [['pot', 0, 0], ['blossomvase', 1, 0], ['pot', 2, 0], ['vase', 3, 0], ['pot', 4, 0], ['blossomvase', 5, 0], ['fountain', 2, 2], ['bench', 0, 4], ['bench', 5, 4], ['jar', 0, 2], ['jar', 5, 2]];
const GH_B = [['pot', 0, 0], ['pot', 1, 0], ['vase', 2, 0], ['vase', 3, 0], ['pot', 4, 0], ['pot', 5, 0], ['statue', 3, 2], ['pot', 0, 2], ['pot', 5, 2], ['birdcage', 0, 4], ['bench', 2, 4], ['bench', 3, 4], ['musicbox', 5, 4]];
const COT = [['table', 2, 1], ['chair', 1, 1], ['chair', 3, 1], ['books', 0, 0], ['pot', 4, 0], ['bed', 0, 3], ['vase', 4, 3]];
const VILLA = [['piano', 1, 0], ['cupboard', 4, 0], ['shelf', 7, 0], ['fsofa', 3, 3], ['ttable', 4, 3], ['harp', 5, 3], ['statue', 0, 5], ['vase', 7, 5], ['aquarium', 4, 2], ['clock', 0, 0]];
const each = (x0, y0, x1, y1, fn) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fn(x, y); };
export const COUNTRIES = [
  { id: 'kr', name: '한국', lon: 127.8, lat: 36.3, title: '연못과 장독대가 있는 뒤뜰', kind: '정원', season: 2, ponds: [[4.5, -2.5, 4, 2.8]],
    design(g) {
      g.build(-9, -9, 'cottage', [['ttable', 2, 1], ['stool', 1, 1], ['stool', 3, 1], ['jar', 0, 0], ['pot', 4, 0], ['vase', 4, 3], ['jar', 0, 3]]);
      g.path(0, 3, 0, 10); g.path(-8, 3, 9, 3); g.path(-8, -6, -8, 2);
      each(-6, 5, -4, 6, (x, y) => g.decor(x, y, 'jar'));
      for (const [x, y] of [[-1, 9], [1, 9], [-1, 4], [1, 4], [-7, -5]]) g.decor(x, y, 'jar');
      for (let x = -5; x <= 9; x += 2) g.plant(x, -9, 'pine');
      for (const [x, y] of [[-3, -3], [-1, 1], [2, -7], [-5, -1]]) g.plant(x, y, 'cherry');
      for (const [x, y] of [[0, -3], [9, -3], [5, 1], [3, -6]]) g.wild(x, y, 'rock');
      each(2, 1, 8, 2, (x, y) => g.plant(x, y, 'lavender')); each(2, 5, 8, 8, (x, y) => g.plant(x, y, 'mum')); each(-3, 5, -1, 8, (x, y) => g.plant(x, y, 'camellia'));
      g.decor(4, 4, 'bench'); g.scatter('wild', 0.06);
    } },
  { id: 'jp', name: '일본', lon: 138.5, lat: 36.5, title: '벚꽃 길과 찻집 뜰', kind: '정원', season: 0, ponds: [[-6, 4, 3, 2.2]],
    design(g) {
      g.build(-1, -10, 'cafe', [['ttable', 1, 1], ['stool', 0, 1], ['stool', 2, 1], ['ttable', 5, 1], ['stool', 4, 1], ['stool', 6, 1], ['jar', 3, 0], ['vase', 0, 4], ['blossomvase', 6, 4], ['bench', 3, 4]]);
      g.path(0, -7, 0, 10);
      for (let y = -6; y <= 8; y += 2) { g.plant(-2, y, 'cherry'); g.plant(2, y, 'cherry'); }
      for (let y = -5; y <= 7; y += 4) { g.decor(-1, y, 'jar'); g.decor(1, y + 2, 'jar'); }
      each(-9, -7, -9, 8, (x, y) => g.plant(x, y, 'camellia')); each(9, -7, 9, 8, (x, y) => g.plant(x, y, 'camellia'));
      for (const [x, y] of [[5, -5], [7, -3], [6, 0], [8, 2], [5, 3]]) g.wild(x, y, 'rock');
      for (const [x, y] of [[6, -4], [7, 1], [5, -1], [4, 2]]) g.decor(x, y, 'mushroom');
      g.plant(6, 6, 'cherry'); g.plant(8, 8, 'cherry'); g.decor(-4, 1, 'bench');
      each(-8, 7, -4, 8, (x, y) => g.plant(x, y, 'lavender')); each(-8, -6, -4, -3, (x, y) => g.plant(x, y, 'mum'));
      g.scatter('wild', 0.05);
    } },
  { id: 'cn', name: '중국', lon: 112, lat: 33, title: '모란 뜰과 그림 전시관', kind: '정원', season: 0, ponds: [[0, 3, 5, 2.2]],
    design(g) {
      g.build(-1, -10, 'gallery', [['easel', 1, 0], ['easel', 3, 0], ['easel', 5, 0], ['statue', 0, 2], ['statue', 6, 2], ['bench', 3, 3], ['vase', 0, 4], ['vase', 6, 4]]);
      g.path(0, -7, 0, 0); g.path(-7, 0, 7, 0); g.path(-7, 1, -7, 6); g.path(7, 1, 7, 6); g.path(-7, 6, 7, 6); g.path(0, 7, 0, 10);
      g.decor(-2, -4, 'statue'); g.decor(2, -4, 'statue');
      each(-9, -6, -3, -2, (x, y) => g.plant(x, y, 'peony')); each(3, -6, 9, -2, (x, y) => g.plant(x, y, 'peony'));
      for (const [x, y] of [[-1, -1], [1, -1], [-8, 7], [8, 7], [-1, 8], [1, 8]]) g.decor(x, y, 'jar');
      for (const [x, y] of [[-9, -8], [9, -8], [-9, 8], [9, 8]]) g.plant(x, y, 'pine');
      each(-6, 7, -2, 8, (x, y) => g.plant(x, y, 'mum')); each(2, 7, 6, 8, (x, y) => g.plant(x, y, 'mum'));
      each(-9, 0, -9, 6, (x, y) => g.plant(x, y, 'camellia')); each(9, 0, 9, 6, (x, y) => g.plant(x, y, 'camellia'));
    } },
  { id: 'nl', name: '네덜란드', lon: 5.3, lat: 52.2, title: '띠 모양 꽃밭', kind: '꽃밭', season: 0, ponds: [],
    design(g) {
      g.build(6, -11, 'shop', [['shelf', 0, 0], ['shelf', 1, 0], ['blossomvase', 3, 0], ['vase', 4, 0], ['pot', 5, 0], ['table', 2, 2], ['pot', 0, 3], ['pot', 5, 3]]);
      g.path(0, -8, 0, 10); for (const y of [-6, -3, 0, 3, 6]) g.path(-9, y, 9, y);
      for (const [id, y0, y1] of [['camellia', -8, -7], ['mum', -5, -4], ['sunflower', -2, -1], ['lavender', 1, 2], ['rose', 4, 5], ['camellia', 7, 8]]) each(-9, y0, 9, y1, (x, y) => g.plant(x, y, id));
      g.decor(-10, 0, 'flowerbed'); g.decor(10, 3, 'flowerbed'); g.decor(10, -3, 'mushroom'); g.decor(-3, 9, 'picnic'); g.decor(3, 9, 'picnic');
      each(-6, 10, 6, 10, (x, y) => g.plant(x, y, 'sunflower'));
    } },
  { id: 'uk', name: '영국', lon: -1.5, lat: 53, title: '유리 온실과 장미 정원', kind: '온실', season: 1, ponds: [],
    design(g) {
      g.build(-6, -10, 'greenhouse', GH_A); g.build(3, -10, 'greenhouse', GH_B);
      g.decor(0, 0, 'fountain'); g.path(0, -9, 0, 10); g.path(-9, 0, 9, 0); g.path(-6, -7, 6, -7);
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) each(2, 2, 8, 6, (x, y) => g.plant(x * sx, y * sy, x === 2 || x === 8 || y === 2 || y === 6 ? 'lavender' : 'rose'));
      for (const [x, y] of [[-1, -1], [1, 1], [-1, 5], [1, -5]]) g.decor(x, y, 'pot');
      g.decor(-2, 8, 'bench'); g.decor(2, 8, 'bench'); g.plant(-9, 8, 'cherry'); g.plant(9, 8, 'cherry');
      each(-8, 8, -4, 9, (x, y) => g.plant(x, y, 'lavender')); each(4, 8, 8, 9, (x, y) => g.plant(x, y, 'lavender'));
    } },
  { id: 'fr', name: '프랑스', lon: 2.5, lat: 46.8, title: '좌우가 같은 무늬 화단 정원', kind: '정원', season: 1, ponds: [],
    design(g) {
      g.build(-1, -11, 'villa', VILLA);
      g.decor(0, 0, 'fountain'); g.path(0, -8, 0, 10); g.path(-9, 0, 9, 0); g.path(-9, -8, 9, -8);
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) { g.decor(5 * sx, 4 * sy, 'statue'); each(2, 1, 8, 7, (x, y) => g.plant(x * sx, y * sy, x === 2 || x === 8 || y === 1 || y === 7 ? 'lavender' : (x + y) % 2 ? 'rose' : 'mum')); }
      for (const [x, y] of [[-9, -7], [9, -7], [-9, 8], [9, 8]]) g.plant(x, y, 'pine');
      each(-8, 9, 8, 9, (x, y) => g.plant(x, y, 'mum'));
    } },
  { id: 'sg', name: '싱가포르', lon: 103.8, lat: 1.35, title: '열대 온실 돔과 전망탑', kind: '온실', season: 1, ponds: [[0, 6, 4, 1.8]],
    design(g) {
      g.build(-9, -9, 'greenhouse', GH_A); g.build(-1, -10, 'greenhouse', GH_B); g.build(7, -9, 'greenhouse', GH_A);
      g.build(-1, -4, 'tower', [['globe', 0, 0], ['desk', 2, 0], ['books', 3, 0], ['shelf', 5, 0], ['bench', 2, 5], ['pot', 0, 5], ['pot', 5, 5]]);
      g.path(-8, -6, 8, -6); g.path(0, 8, 0, 10); g.path(-5, 8, 5, 8); g.path(-5, 3, -5, 7); g.path(5, 3, 5, 7); g.path(-5, 3, 5, 3); g.path(-4, -5, -4, 2); g.path(4, -5, 4, 2);
      each(-3, -1, -2, 2, (x, y) => g.plant(x, y, 'bluerose')); each(2, -1, 3, 2, (x, y) => g.plant(x, y, 'peony'));
      each(-9, -4, -6, 2, (x, y) => g.plant(x, y, 'lavender')); each(6, -4, 9, 2, (x, y) => g.plant(x, y, 'lavender'));
      each(-9, 4, -7, 8, (x, y) => g.plant(x, y, 'camellia')); each(7, 4, 9, 8, (x, y) => g.plant(x, y, 'camellia'));
      g.decor(-6, 5, 'fountain'); g.decor(6, 5, 'fountain'); g.decor(-6, -5, 'statue'); g.decor(6, -5, 'statue');
      each(-4, 9, -1, 9, (x, y) => g.plant(x, y, 'sunflower')); each(1, 9, 4, 9, (x, y) => g.plant(x, y, 'sunflower'));
    } },
  { id: 'us', name: '미국', lon: -98, lat: 39, title: '이웃이 함께 가꾸는 텃밭 농원', kind: '농원', season: 2, ponds: [],
    design(g) {
      g.build(3, 2, 'cottage', COT);
      g.path(0, -9, 0, 10); g.path(-9, 0, 9, 0);
      each(-9, -8, -2, -5, (x, y) => g.plant(x, y, 'corn')); each(-9, -3, -2, -1, (x, y) => g.plant(x, y, 'tomato')); each(-9, 2, -2, 4, (x, y) => g.plant(x, y, 'cabbage')); each(-9, 6, -2, 8, (x, y) => g.plant(x, y, 'strawberry'));
      each(2, -8, 9, -4, (x, y) => g.plant(x, y, 'pumpkin')); each(2, -2, 9, -1, (x, y) => g.plant(x, y, 'eggplant')); each(7, 2, 9, 8, (x, y) => g.plant(x, y, 'wheat')); each(2, 6, 5, 8, (x, y) => g.plant(x, y, 'wheat'));
      each(-10, -6, -10, 6, (x, y) => g.plant(x, y, 'sunflower')); each(10, -6, 10, 6, (x, y) => g.plant(x, y, 'sunflower'));
      g.decor(1, -6, 'flowerbed'); g.decor(1, 5, 'mushroom'); g.decor(-1, 9, 'picnic'); g.decor(1, 9, 'picnic'); g.decor(-1, -4, 'mushroom'); g.decor(6, 1, 'bench');
    } },
  { id: 'it', name: '이탈리아', lon: 12.5, lat: 42.8, title: '분수와 조각이 늘어선 정원', kind: '정원', season: 1, ponds: [],
    design(g) {
      g.build(-1, -11, 'villa', VILLA);
      g.path(0, -8, 0, 10); g.path(-4, -8, 4, -8);
      for (const y of [-6, -2, 2, 6]) for (const sx of [-1, 1]) { g.decor(2 * sx, y, 'fountain'); g.decor(4 * sx, y, 'statue'); }
      for (let y = -7; y <= 8; y++) for (const sx of [-1, 1]) { if (y % 2) { g.plant(5 * sx, y, 'pine'); g.plant(3 * sx, y, 'mum'); } g.plant(6 * sx, y, 'strawberry'); g.plant(7 * sx, y, 'strawberry'); if (Math.abs(y) <= 6) { g.plant(8 * sx, y, 'lavender'); g.plant(9 * sx, y, 'rose'); } }
      g.decor(-1, 9, 'pot'); g.decor(1, 9, 'pot');
    } },
  { id: 'br', name: '브라질', lon: -52, lat: -10, title: '연못이 숨은 숲속 정원', kind: '숲 정원', season: 1, ponds: [[5, -3, 3, 2.4], [-5, 4, 2.6, 2]],
    design(g) {
      g.build(-9, -9, 'cottage', COT);
      let px = 0; for (let y = 10; y >= -9; y--) { const x = Math.round(3 * Math.sin(y / 2.6)); g.path(Math.min(px, x), y, Math.max(px, x), y); px = x; }
      g.path(-8, -6, px, -6);
      for (const [x, y] of [[2, 0], [8, -5], [-2, 5], [-7, 6], [6, 0]]) g.plant(x, y, 'camellia');
      for (const [x, y] of [[3, 5], [-4, -2], [7, 6], [-6, -4]]) g.decor(x, y, 'flowerbed');
      g.scatter('tree', 0.3); g.scatter('mushroom', 0.05, true); g.scatter('wild', 0.1);
    } },
  { id: 'za', name: '남아프리카 공화국', lon: 24, lat: -30, title: '들꽃이 뒤덮은 언덕', kind: '들꽃 정원', season: 0, ponds: [],
    design(g) {
      g.build(5, -9, 'cottage', COT);
      g.path(0, 2, 0, 10); g.path(0, 2, 6, 2); g.path(6, -5, 6, 1);
      each(-8, -7, -4, -3, (x, y) => g.plant(x, y, 'mum')); each(-8, 3, -3, 7, (x, y) => g.plant(x, y, 'sunflower')); each(3, 5, 8, 8, (x, y) => g.plant(x, y, 'cotton'));
      g.decor(2, 4, 'picnic'); g.decor(-1, 1, 'bench'); g.scatter('rock', 0.05); g.scatter('wild', 0.45); g.scatter('tree', 0.03);
    } },
  { id: 'au', name: '호주', lon: 134, lat: -25, title: '전망탑이 선 바닷가 모래 정원', kind: '바닷가 정원', season: 1, ponds: [[-6, -6, 2.5, 2]], sandy: true,
    design(g) {
      g.build(6, -9, 'tower', [['globe', 0, 0], ['desk', 2, 0], ['shelf', 5, 0], ['bench', 2, 5]]);
      g.path(0, 0, 0, 10); g.path(0, 0, 6, 0); g.path(6, -5, 6, -1);
      each(-8, 2, -2, 6, (x, y) => g.plant(x, y, 'wheat')); each(2, 3, 8, 6, (x, y) => g.plant(x, y, 'cotton')); each(-8, -2, -4, -1, (x, y) => g.plant(x, y, 'strawberry'));
      for (const [x, y] of [[-3, -3], [3, -4], [-7, 0], [8, 8], [-8, 8]]) g.plant(x, y, 'cherry');
      g.decor(2, 8, 'picnic'); g.decor(3, 8, 'parasol'); g.decor(-3, 8, 'picnic'); g.decor(-4, 8, 'parasol'); g.decor(5, 9, 'bench');
      g.scatter('rock', 0.04); g.scatter('wild', 0.06);
    } },
];
export const countryOf = (id) => COUNTRIES.find((c) => c.id === id);
/** 그 나라의 식물원(구경만 하는 뜰). 식물은 모두 다 자란 모습이다. FURN 을 주면 없는 꾸밈은 건너뛴다 */
export function makeGarden(id, FURN) {
  const c = countryOf(id), i = COUNTRIES.indexOf(c), seed = 9000 + i, rnd = rng32(seed);
  R.defineTerrain(seed, (x, y) => {
    const dx = Math.abs(x - GC.x), dy = Math.abs(y - GC.y), d = Math.hypot(Math.max(dx - 8, 0), Math.max(dy - 8, 0));
    if (d > 3) return 'water';
    for (const [px, py, rx, ry] of c.ponds) if (((x - GC.x - px) / rx) ** 2 + ((y - GC.y - py) / ry) ** 2 <= 1) return 'water';
    return d > 2 || (c.sandy && Math.hypot(dx, dy) > 6.5) ? 'sand' : 'grass';
  });
  const s = blank(seed, c.season, { kind: 'garden', id });
  const k = (dx, dy) => `${GC.x + dx},${GC.y + dy}`, free = (dx, dy) => R.inLand(s, GC.x + dx, GC.y + dy) && !s.cells[k(dx, dy)];
  const g = {
    plant(dx, dy, pid) { if (PLANTS[pid] && free(dx, dy)) s.cells[k(dx, dy)] = { type: 'plant', id: pid, t: 0, cut: false, bloom: true }; },
    decor(dx, dy, fid) { if ((!FURN || FURN[fid]) && free(dx, dy)) s.cells[k(dx, dy)] = { type: 'decor', id: fid }; },
    wild(dx, dy, type) { if (free(dx, dy)) s.cells[k(dx, dy)] = { type }; },
    path(x0, y0, x1, y1) { each(x0, y0, x1, y1, (x, y) => g.decor(x, y, 'path')); },
    build(dx, dy, bid, items = []) {
      const x = GC.x + dx, y = GC.y + dy, def = BUILDINGS[bid]; if (!def || !R.canPlace(s, x, y, 3)) return;
      const room = 'r' + (s.nextId++);
      s.rooms[room] = { w: def.room[0], h: def.room[1], wall: WALLS[(dx + 20) % WALLS.length].id, floor: FLOORS[(dy + 20) % FLOORS.length].id, items: items.filter(([fid, fx, fy]) => (!FURN || (FURN[fid] && !FURN[fid].garden)) && fx < def.room[0] && fy < def.room[1]).map(([fid, fx, fy]) => ({ id: fid, x: fx, y: fy, flip: false })) };
      s.cells[k(dx, dy)] = { type: 'building', id: bid, room };
      each(0, 0, 2, 2, (ax, ay) => { if (ax || ay) s.cells[k(dx + ax, dy + ay)] = { type: 'part', of: k(dx, dy) }; });
    },
    /** 남은 빈 땅에 p 의 비율로 흩뿌린다. decor 가 참이면 꾸밈 */
    scatter(what, p, decor) { each(-11, -11, 11, 11, (x, y) => { if (free(x, y) && !(x === 0 && y >= 9) && rnd() < p) { if (decor) g.decor(x, y, what); else g.wild(x, y, what); } }); },
  };
  c.design(g);
  s.pos = { x: GC.x, y: GC.y + 10 };
  if (!R.walkable(s, s.pos.x, s.pos.y)) delete s.cells[k(0, 10)];
  return s;
}
/** 그 뜰에 쓰인 것: [{ kind, id, name, n }] 많은 차례 */
export function gardenUses(s, FURN) {
  const m = {};
  for (const c of Object.values(s.cells)) {
    const key = c.type === 'plant' ? 'plant:' + c.id : c.type === 'decor' ? 'decor:' + c.id : c.type === 'building' ? 'build:' + c.id : null;
    if (key) m[key] = (m[key] || 0) + 1;
  }
  return Object.entries(m).map(([key, n]) => { const [kind, id] = key.split(':'); return { kind, id, n, name: (kind === 'plant' ? PLANTS : kind === 'decor' ? FURN : BUILDINGS)[id].name }; }).sort((a, b) => b.n - a.n);
}
/** 식물원에 처음 가면 별 하나와 도장 */
export function visit(s, id) {
  if (!countryOf(id)) return no('없는 나라입니다.');
  if (s.visited[id]) return ok('');
  s.visited[id] = 1; s.stars += 1; s.counts.visit = (s.counts.visit || 0) + 1; R.grant(s);
  return ok(`${countryOf(id).name} 식물원에 처음 왔습니다. 별 1`);
}

// ── 원예: 화분 모둠 ── 여러 식물을 한 화분에 섞어 심어 본다(꽃다발을 짜듯이). 마음에 들면 꽃과 돌로 만들어 뜰에 놓는다
export const POTS = [
  { id: 'clay', name: '토분', color: 0xc9785f }, { id: 'white', name: '흰 도자기', color: 0xf3efe6 },
  { id: 'blue', name: '쪽빛 화분', color: 0x4f7fb8 }, { id: 'basket', name: '바구니', color: 0xb98a55 },
];
export const POT_SLOTS = 7, POT_MAX = 30;
/** 화분에 심어 볼 수 있는 식물: 한 번이라도 거뒀거나 씨앗을 가진 것(나무는 빼고) */
export const potPlants = (s) => Object.keys(PLANTS).filter((id) => PLANTS[id].crop !== 'log' && (s.book.plant[id] || s.seeds[id] > 0));
export const potDeco = R.potDeco;
export const potCost = (ids) => ({ flower: ids.length, stone: 1 });
export function makePot(s, pot, ids) {
  if (!POTS.some((p) => p.id === pot)) return no('없는 화분입니다.');
  if (!ids.length) return no('식물을 하나는 골라야 합니다.');
  if (ids.length > POT_SLOTS) return no(`한 화분에는 ${POT_SLOTS}포기까지 심습니다.`);
  const can = potPlants(s); if (ids.some((id) => !can.includes(id))) return no('아직 길러 보지 않은 식물이 있습니다.');
  if (s.pots.length >= POT_MAX) return no('화분이 너무 많습니다. 놓거나 치운 뒤에 만드세요.');
  const cost = potCost(ids);
  for (const [k2, n] of Object.entries(cost)) if (!((s.items[k2] || 0) >= n)) return no(`${k2 === 'flower' ? '꽃' : '돌'}이 ${n - (s.items[k2] || 0)}개 모자랍니다.`);
  for (const [k2, n] of Object.entries(cost)) add(s.items, k2, -n);
  s.pots.push({ pot, ids: [...ids], deco: potDeco(ids) }); s.counts.craft++;
  return ok(`화분 모둠을 만들었습니다. 꾸밈 +${potDeco(ids)}`);
}
export function placePot(s, x, y, i) {
  const p = s.pots[i];
  if (!p) return no('없는 화분입니다.');
  if (!R.inLand(s, x, y)) return no(R.owns(s, x, y) ? '물 위에는 놓을 수 없습니다.' : '아직 사지 않은 땅입니다.');
  if (s.cells[`${x},${y}`]) return no('이미 무언가 있는 자리입니다.');
  s.pots.splice(i, 1); s.cells[`${x},${y}`] = { type: 'pot', mix: p };
  return ok('화분 모둠을 놓았습니다.');
}
