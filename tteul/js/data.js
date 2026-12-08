// 뜰과 공방 — 게임 자료. 숫자와 이름은 여기만 고치면 된다(규칙은 rules.js).
// 그림: img/<이름>.webp, 모델: models/<이름>.glb. 시간은 초, 값은 동전. lv: 열리는 단계.
// 기획: 1년_기획서.md

// season: 제철(없으면 사철). 제철이 아니면 OFF_SEASON 배만큼 느리게 자란다.
export const PLANTS = {
  grass:      { bud: 0x9fd47a, name: '목초',     grow: 75,  regrow: 45,  crop: 'fodder',  n: 2, seed: 4,  deco: 0, lv: 1 },
  rose:       { bud: 0xd9453d, name: '장미',     grow: 90,  regrow: 60,  crop: 'flower',  n: 2, seed: 8,  deco: 2, lv: 1 },      // 처음 받는 꽃씨. 사철 자란다
  oak:        { bud: 0x86c060, name: '참나무',   grow: 480, regrow: 240, crop: 'log',     n: 3, seed: 15, deco: 3, lv: 1 },
  sunflower:  { bud: 0xf4c542, name: '해바라기', grow: 150, regrow: 90,  crop: 'flower',  n: 3, seed: 12, deco: 3, lv: 2,  season: 'summer' },
  lavender:   { bud: 0xa07bd6, name: '라벤더',   grow: 120, regrow: 80,  crop: 'flower',  n: 2, seed: 10, deco: 3, lv: 3,  season: 'spring' },
  pine:       { bud: 0x6fb04f, name: '층층나무', grow: 600, regrow: 300, crop: 'log',     n: 4, seed: 22, deco: 4, lv: 3 },
  strawberry: { bud: 0xfff3f0, name: '딸기',     grow: 180, regrow: 100, crop: 'berry',   n: 3, seed: 14, deco: 3, lv: 5,  season: 'spring' },
  cotton:     { bud: 0xffffff, name: '목화',     grow: 300, regrow: 180, crop: 'cotton',  n: 2, seed: 18, deco: 2, lv: 6 },
  wheat:      { bud: 0xe8bd4a, name: '밀',       grow: 210, regrow: 120, crop: 'grain',   n: 4, seed: 12, deco: 2, lv: 7,  season: 'summer' },
  pumpkin:    { bud: 0xf2a23a, name: '호박',     grow: 420, regrow: 260, crop: 'pumpkin', n: 2, seed: 24, deco: 4, lv: 8,  season: 'autumn' },
  mum:        { bud: 0xf4c542, name: '국화',     grow: 220, regrow: 130, crop: 'flower',  n: 4, seed: 28, deco: 5, lv: 12, season: 'autumn' },
  camellia:   { bud: 0xd9453d, name: '동백',     grow: 260, regrow: 150, crop: 'flower',  n: 5, seed: 32, deco: 6, lv: 14, season: 'winter' },
  cherry:     { bud: 0xf6b8cc, name: '벚나무',   grow: 900, regrow: 420, crop: 'log',     n: 6, seed: 60, deco: 9, lv: 16, season: 'spring' },
  // 채소: 거두면 채소가 나온다. 텃밭을 빽빽하게 채우는 재미
  cabbage:    { bud: 0xb9e08a, name: '양배추',   grow: 140, regrow: 90,  crop: 'veg',     n: 2, seed: 9,  deco: 3, lv: 2,  season: 'autumn' },
  tomato:     { bud: 0xe8604a, name: '토마토',   grow: 160, regrow: 80,  crop: 'veg',     n: 3, seed: 11, deco: 3, lv: 3,  season: 'summer' },
  eggplant:   { bud: 0x9b6bd6, name: '가지',     grow: 180, regrow: 100, crop: 'veg',     n: 3, seed: 13, deco: 3, lv: 4,  season: 'summer' },
  corn:       { bud: 0xf4d24a, name: '옥수수',   grow: 240, regrow: 140, crop: 'veg',     n: 4, seed: 16, deco: 4, lv: 5,  season: 'autumn' },
  // 희귀 꽃: 보석으로 산다. 거두지 않는 꾸밈 꽃이라 한번 피면 계속 피어 있다
  bluerose:   { bud: 0x3d5fd1, name: '파란 장미', grow: 600, deco: 16, lv: 3, rare: true, gems: 6 },
  peony:      { bud: 0xf2a0b5, name: '금빛 모란', grow: 900, deco: 24, lv: 6, rare: true, gems: 10 },
};
export const OFF_SEASON = 2.5;
// 자람 단계: 크기는 처음부터 끝까지 조금씩 커지고, 모습은 여섯 단계로 바뀐다. at: 그 단계가 시작되는 자람 비율(0~1)
export const STAGE_AT = [0, 0.06, 0.22, 0.48, 0.74, 1];
export const STAGE_NAMES = {
  flower: ['씨앗', '새싹', '풀잎', '꽃봉오리', '개화', '만개'],
  tree:   ['씨앗', '새싹', '묘목', '어린나무', '잎이 무성', '다 자람'],
  grain:  ['씨앗', '새싹', '풀잎', '이삭', '여묾', '다 자람'],
};
export const CUT_STAGE = 2;          // 거둔 뒤에는 풀잎 단계부터 다시 자란다
// bud: 꽃봉오리 단계에서 보이는 봉오리 색

export const ITEMS = {      // 수확물과 재료
  flower:  { name: '꽃',     sell: 6,  kind: 'crop' },
  fodder:  { name: '목초',   sell: 3,  kind: 'crop' },
  log:     { name: '통나무', sell: 8,  kind: 'crop' },
  stone:   { name: '돌',     sell: 5,  kind: 'crop', buy: 9 },
  berry:   { name: '딸기',   sell: 9,  kind: 'crop' },
  veg:     { name: '채소',   sell: 7,  kind: 'crop' },
  cotton:  { name: '목화솜', sell: 10, kind: 'crop' },
  grain:   { name: '밀',     sell: 5,  kind: 'crop' },
  pumpkin: { name: '호박',   sell: 22, kind: 'crop' },
  wood:    { name: '목재',   sell: 14, kind: 'mat' },
  leather: { name: '가죽',   sell: 16, kind: 'mat' },
  marble:  { name: '대리석', sell: 20, kind: 'mat' },
  fabric:  { name: '천',     sell: 28, kind: 'mat' },
  dye:     { name: '물감',   sell: 30, kind: 'mat' },
};

export const FACTORIES = {  // 넣은 수확물이 시간이 지나 재료가 된다
  sawmill:     { name: '나무 공장',   cost: 40,  lv: 1, input: 'log',    need: 1, output: 'wood',    time: 45, deco: 2 },
  tannery:     { name: '가죽 공장',   cost: 60,  lv: 2, input: 'fodder', need: 2, output: 'leather', time: 60, deco: 2 },
  marbleworks: { name: '대리석 공장', cost: 90,  lv: 3, input: 'stone',  need: 1, output: 'marble',  time: 75, deco: 3 },
  loom:        { name: '베틀 공방',   cost: 220, lv: 6, input: 'cotton', need: 2, output: 'fabric',  time: 90, deco: 4 },
  dyeworks:    { name: '물감 공방',   cost: 320, lv: 8, input: 'flower', need: 3, output: 'dye',     time: 90, deco: 4 },
};
export const FACTORY_SLOTS = 5;
// 공장 강화: 등급마다 자리와 빠르기가 는다. cost 는 공장 값의 배수
export const FACTORY_GRADES = [{ slots: 5, speed: 1 }, { slots: 8, speed: 1.4, cost: 3 }, { slots: 12, speed: 2, cost: 8 }];

export const BUILDINGS = {  // 누르면 안으로 들어가 꾸민다. room: [가로, 세로]
  cottage:    { name: '오두막', cost: 50,   lv: 1,  room: [5, 4], deco: 5 },
  shop:       { name: '가게',   cost: 120,  lv: 2,  room: [6, 4], deco: 8 },
  greenhouse: { name: '온실',   cost: 200,  lv: 4,  room: [6, 5], deco: 12 },
  gallery:    { name: '전시관', cost: 350,  lv: 5,  room: [7, 5], deco: 20 },
  cafe:       { name: '찻집',   cost: 600,  lv: 9,  room: [7, 5], deco: 28 },
  library:    { name: '도서관', cost: 1000, lv: 13, room: [8, 5], deco: 38 },
  tower:      { name: '전망탑', cost: 1600, lv: 18, room: [6, 6], deco: 50 },
  villa:      { name: '저택',   cost: 2600, lv: 23, room: [8, 6], deco: 70 },
};

// cost: 재료·수확물. mat: 같은 재료 가구가 한 방에 3개 이상이면 덤. season: 그 계절에만 만들 수 있다
export const FURNITURE = {
  // 정원 꾸밈: 밖에만 놓는다. 공장 없이 처음부터 만든다. walk: 밟고 지나갈 수 있다
  flowerbed: { name: '꽃 화단',     cost: { flower: 3 },            deco: 4,  mat: '',        lv: 1, garden: true },
  // path: 길의 무늬(world3d.js 가 이어진 칸을 한 덩이로 깔고 바깥 모서리를 둥글게 한다)
  path:      { name: '돌 길',       cost: { stone: 1 },             deco: 1,  mat: '',        lv: 1, garden: true, walk: true, path: 'stone' },
  gravel:    { name: '흰 자갈 길',  cost: { stone: 1 },             deco: 1,  mat: '',        lv: 1, garden: true, walk: true, path: 'gravel' },
  deck:      { name: '나무 데크 길', cost: { log: 1 },              deco: 1,  mat: '',        lv: 1, garden: true, walk: true, path: 'deck' },
  fence:     { name: '나무 울타리', cost: { log: 1 },               deco: 1,  mat: '',        lv: 1, garden: true },
  // 호수 디자인(2026-12-08). pond: 놓으면 그 칸이 물이 된다(삽으로 메우면 돌아온다). water: 물 칸 위에만 놓는다. 값과 단계는 임시
  pond:      { name: '연못',        cost: { stone: 1 },             deco: 2,  mat: '',        lv: 1, garden: true, pond: true },
  stepstone: { name: '징검돌',      cost: { stone: 1 },             deco: 2,  mat: '',        lv: 1, garden: true, water: true, walk: true },
  bridge:    { name: '나무 다리',   cost: { wood: 2 },              deco: 3,  mat: '',        lv: 2, garden: true, water: true, walk: true },
  sbridge:   { name: '돌다리',      cost: { stone: 2, marble: 1 },  deco: 5,  mat: '',        lv: 4, garden: true, water: true, walk: true },
  jet:       { name: '물줄기 분수', cost: { stone: 2, marble: 1 },  deco: 6,  mat: '',        lv: 3, garden: true, water: true },
  boat:      { name: '나룻배',      cost: { wood: 3 },              deco: 6,  mat: '',        lv: 3, garden: true, water: true },
  // 조경과 쉬는 곳(기획안 ③, 2026-12-08). code: land3d.js 가 도형으로 그린다. 값과 단계는 임시
  shrub:     { name: '둥근 관목',   cost: { fodder: 2 },            deco: 2,  mat: '',        lv: 1, garden: true, code: true },
  fir:       { name: '구상나무',    cost: { log: 2 },               deco: 3,  mat: '',        lv: 2, garden: true, code: true },
  hedge:     { name: '생울타리',    cost: { fodder: 2 },            deco: 1,  mat: '',        lv: 2, garden: true, code: true },
  bloomtree: { name: '흰 꽃나무',   cost: { log: 2, flower: 2 },    deco: 4,  mat: '',        lv: 3, garden: true, code: true },
  streetlight: { name: '가로등',      cost: { stone: 1, marble: 1 },  deco: 3,  mat: '',        lv: 3, garden: true, code: true },
  brick:     { name: '벽돌 광장',   cost: { stone: 1 },             deco: 1,  mat: '',        lv: 3, garden: true, walk: true, path: 'brick' },
  tile:      { name: '무늬 타일 광장', cost: { stone: 1, marble: 1 }, deco: 2, mat: '',       lv: 5, garden: true, walk: true, path: 'tile' },
  pergola:   { name: '등나무 파고라', cost: { wood: 3, flower: 2 },  deco: 6,  mat: '',        lv: 5, garden: true, walk: true, code: true },
  swing:     { name: '그네',        cost: { wood: 3 },              deco: 6,  mat: '',        lv: 6, garden: true, code: true },
  maple:     { name: '단풍나무',    cost: { log: 2, dye: 1 },       deco: 6,  mat: '',        lv: 8, garden: true, code: true },
  slide:     { name: '미끄럼틀',    cost: { wood: 3, dye: 1 },      deco: 8,  mat: '',        lv: 9, garden: true, code: true },
  treehouse: { name: '나무집',      cost: { log: 4, wood: 4 },      deco: 14, mat: '',        lv: 12, garden: true, code: true },
  // 도시(기획안 ④, 2026-12-08). city: city3d.js 가 도형으로 그린다. big: n×n칸을 차지한다. 꾸밈만(구실 없음). 값과 단계는 임시
  road:      { name: '도로',        cost: { stone: 1 },             deco: 1,  mat: '',        lv: 4, garden: true, walk: true, city: true },
  rail:      { name: '전철 선로',   cost: { log: 1, stone: 1 },     deco: 1,  mat: '',        lv: 6, garden: true, walk: true, city: true },
  station:   { name: '역',          cost: { wood: 3, stone: 2 },    deco: 8,  mat: '',        lv: 6, garden: true, walk: true, city: true },
  overpass:  { name: '고가도로',    cost: { stone: 2, marble: 1 },  deco: 3,  mat: '',        lv: 8, garden: true, walk: true, city: true },
  apt5:      { name: '5층 아파트',  cost: { stone: 6, wood: 4, marble: 2 }, deco: 30, mat: '', lv: 10, garden: true, city: true, big: 3 },
  monorail:  { name: '모노레일 선로', cost: { marble: 1, stone: 1 }, deco: 3, mat: '',        lv: 12, garden: true, walk: true, city: true },
  highrise:  { name: '고층 아파트', cost: { stone: 10, marble: 6, wood: 4 }, deco: 60, mat: '', lv: 15, garden: true, city: true, big: 3 },
  // 하늘과 놀이공원(기획안 ⑤, 2026-12-08). park: park3d.js 가 그린다. sky: 하늘 물건(뜰마다 SKY_MAX 개까지). 꾸밈만. 값과 단계는 임시
  adballoon: { name: '애드벌룬',    cost: { fabric: 2, dye: 1 },    deco: 8,  mat: '',        lv: 8, garden: true, city: true, park: true, sky: true },
  ticket:    { name: '매표소',      cost: { wood: 2, dye: 1 },      deco: 4,  mat: '',        lv: 9, garden: true, city: true, park: true },
  hotair:    { name: '열기구',      cost: { fabric: 4, dye: 2, log: 2 }, deco: 14, mat: '',   lv: 11, garden: true, city: true, park: true, sky: true },
  carousel:  { name: '회전목마',    cost: { wood: 6, dye: 2, marble: 2 }, deco: 40, mat: '',  lv: 13, garden: true, city: true, park: true, big: 3 },
  plane:     { name: '비행기',      cost: { wood: 4, marble: 2 },   deco: 16, mat: '',        lv: 16, garden: true, city: true, park: true, sky: true },
  ferris:    { name: '관람차',      cost: { marble: 6, stone: 6, dye: 3 }, deco: 70, mat: '', lv: 18, garden: true, city: true, park: true, big: 4 },
  mushroom:  { name: '버섯 장식',   cost: { flower: 2 },            deco: 3,  mat: '',        lv: 1, garden: true },
  picnic:    { name: '피크닉 돗자리', cost: { flower: 4 },          deco: 5,  mat: '',        lv: 1, garden: true },
  // 희귀 가구: 보석으로 만든다
  musicbox:  { name: '오르골',      cost: {}, gems: 8,              deco: 26, mat: '',        lv: 2, rare: true },
  chair:     { name: '나무 의자',   cost: { wood: 2 },              deco: 3,  mat: 'wood',    lv: 1 },
  stool:     { name: '둥근 걸상',   cost: { wood: 1 },              deco: 2,  mat: 'wood',    lv: 1 },
  table:     { name: '나무 식탁',   cost: { wood: 3 },              deco: 4,  mat: 'wood',    lv: 1 },
  pot:       { name: '화분',        cost: { flower: 2, stone: 1 },  deco: 3,  mat: '',        lv: 1 },
  shelf:     { name: '책장',        cost: { wood: 4 },              deco: 6,  mat: 'wood',    lv: 2 },
  rug:       { name: '깔개',        cost: { leather: 2 },           deco: 4,  mat: 'leather', lv: 2 },
  books:     { name: '가죽 장정 책', cost: { wood: 1, leather: 1 }, deco: 4,  mat: 'leather', lv: 2 },
  bed:       { name: '침대',        cost: { wood: 3, leather: 1 },  deco: 7,  mat: 'wood',    lv: 2 },
  bench:     { name: '긴 의자',     cost: { wood: 3 },              deco: 5,  mat: 'wood',    lv: 3 },
  jar:       { name: '돌 항아리',   cost: { stone: 2 },             deco: 3,  mat: '',        lv: 3 },
  hourglass: { name: '모래시계',    cost: { wood: 1, marble: 1 },   deco: 5,  mat: '',        lv: 3 },
  globe:     { name: '지구본',      cost: { wood: 1, marble: 1 },   deco: 6,  mat: '',        lv: 4 },
  statue:    { name: '대리석 흉상', cost: { marble: 3 },            deco: 10, mat: 'marble',  lv: 4 },
  desk:      { name: '책상',        cost: { wood: 4 },              deco: 7,  mat: 'wood',    lv: 4 },
  fountain:  { name: '대리석 분수', cost: { marble: 4 },            deco: 14, mat: 'marble',  lv: 5 },
  wardrobe:  { name: '옷장',        cost: { wood: 5 },              deco: 9,  mat: 'wood',    lv: 5 },
  fsofa:     { name: '천 소파',     cost: { fabric: 3, wood: 1 },   deco: 12, mat: 'fabric',  lv: 6 },
  clock:     { name: '괘종시계',    cost: { wood: 4, marble: 1 },   deco: 11, mat: 'wood',    lv: 6 },
  quilt:     { name: '누비 침대',   cost: { fabric: 2, wood: 3 },   deco: 13, mat: 'fabric',  lv: 7 },
  teddy:     { name: '곰 인형',     cost: { fabric: 2 },            deco: 8,  mat: 'fabric',  lv: 7 },
  ttable:    { name: '식탁보 탁자', cost: { fabric: 1, wood: 3 },   deco: 10, mat: 'fabric',  lv: 7 },
  vase:      { name: '그림 꽃병',   cost: { dye: 1, stone: 2 },     deco: 10, mat: 'dye',     lv: 8 },
  easel:     { name: '이젤 그림',   cost: { dye: 2, wood: 2 },      deco: 14, mat: 'dye',     lv: 8 },
  blossomvase: { name: '봄꽃 화병',   cost: { flower: 4, dye: 1 },  deco: 15, mat: '', lv: 8, season: 'spring' },
  parasol:     { name: '여름 파라솔', cost: { fabric: 2, wood: 2 }, deco: 15, mat: '', lv: 8, season: 'summer' },
  jackolantern: { name: '호박 등',    cost: { pumpkin: 2 },         deco: 15, mat: '', lv: 8, season: 'autumn' },
  xmastree:    { name: '겨울 나무',   cost: { log: 3, dye: 2 },     deco: 18, mat: '', lv: 8, season: 'winter' },
  toychest:  { name: '장난감 상자', cost: { dye: 1, wood: 2 },      deco: 10, mat: 'dye',     lv: 9 },
  mirror:    { name: '전신 거울',   cost: { marble: 1, wood: 2 },   deco: 11, mat: '',        lv: 10 },
  bathtub:   { name: '대리석 욕조', cost: { marble: 4 },            deco: 17, mat: 'marble',  lv: 11 },
  birdcage:  { name: '새장',        cost: { wood: 2, dye: 1 },      deco: 12, mat: 'dye',     lv: 12 },
  piano:     { name: '피아노',      cost: { wood: 8, dye: 2 },      deco: 26, mat: 'wood',    lv: 13 },
  cupboard:  { name: '찬장',        cost: { wood: 5, dye: 1 },      deco: 16, mat: 'wood',    lv: 14 },
  stove:     { name: '돌 화덕',     cost: { stone: 5, marble: 1 },  deco: 17, mat: '',        lv: 15 },
  harp:      { name: '하프',        cost: { wood: 6, marble: 2 },   deco: 30, mat: '',        lv: 20 },
  aquarium:  { name: '어항',        cost: { marble: 3, dye: 3 },    deco: 34, mat: 'dye',     lv: 22 },
};
export const SET_BONUS = 5;          // 같은 재료 가구 3개 이상인 방마다

export const WALLS = [
  { id: 'cream', name: '크림',   color: '#f3ead6', lv: 1 }, { id: 'sage', name: '세이지', color: '#cfdcc4', lv: 1 },
  { id: 'sky',   name: '하늘',   color: '#cfe4f2', lv: 2 }, { id: 'rosy', name: '분홍',   color: '#f1d3d6', lv: 3 },
  { id: 'navy',  name: '남색',   color: '#3d4b6e', lv: 5 }, { id: 'butter', name: '버터', color: '#f5e3a3', lv: 9 },
  { id: 'brick', name: '벽돌',   color: '#c9785f', lv: 14 }, { id: 'forest', name: '숲',  color: '#5d8a63', lv: 19 },
];
export const FLOORS = [
  { id: 'plank',  name: '나무 마루', lv: 1 }, { id: 'tile',   name: '타일', lv: 2 },
  { id: 'carpet', name: '카펫',      lv: 3 }, { id: 'marble', name: '대리석 바닥', lv: 4 },
];

// 단계: 꾸밈 점수와 별이 함께 차야 오른다. 별은 오늘의 주문·도감·업적·출석에서 나오고 하루에 얻는 양이 정해져 있다.
export const MAX_LEVEL = 30;
export const levelNeed = (lv) => lv <= 1 ? { score: 0, stars: 0 } : { score: Math.round(55 * Math.pow(lv - 1, 2.05)), stars: Math.round(4.2 * Math.pow(lv - 1, 2.0)) };

// 오픈 월드: 96×72칸. 24×24칸 땅 12곳(칸을 잘게 나눠 작은 땅에서도 자유롭게 꾸민다). 집터에서 시작해 이웃한 땅을 동전으로 사서 넓힌다.
// water: 물이 되는 비율 기준, tree·rock·wild: 칸마다 야생 나무·바위·들꽃이 있을 확률
export const WORLD = { w: 96, h: 72, region: 24, cols: 4, seed: 20261114 };
// 땅마다 적힌 나무·바위·들꽃 비율에 곱하는 값(칸이 잘아져서 그대로 두면 너무 빽빽하다)
export const DENSITY = 0.35;
// 정원 친구: 단계가 오르면 하나씩 와서 뜰을 돌아다닌다(모델: models/pal_<id>.glb)
export const PALS = [
  { id: 'dew',  name: '이슬이', lv: 1 },
  { id: 'fox',  name: '여우비', lv: 3 },
  { id: 'bun',  name: '왕방울', lv: 5 },
  { id: 'mole', name: '반짝이', lv: 7 },
];
// 여러 칸을 차지하는 것: 공장 2×2, 건물 3×3. 나머지는 한 칸
export const FOOTPRINT = { factory: 2, building: 3 };
export const SKY_MAX = 3;      // 하늘 물건(애드벌룬 · 열기구 · 비행기)은 뜰마다 이만큼까지
export const REGIONS = [
  { name: '깊은 숲',   water: 0.20, tree: 0.28, rock: 0.02, wild: 0.02 },
  { name: '바람 언덕', water: 0.18, tree: 0.06, rock: 0.06, wild: 0.05 },
  { name: '채석장',    water: 0.15, tree: 0.02, rock: 0.22, wild: 0.01 },
  { name: '돌무지 고개', water: 0.12, tree: 0.04, rock: 0.16, wild: 0.03 },
  { name: '호숫가',    water: 0.42, tree: 0.05, rock: 0.03, wild: 0.06 },
  { name: '집터',      water: 0.14, tree: 0.05, rock: 0.04, wild: 0.03 },
  { name: '꽃들판',    water: 0.20, tree: 0.03, rock: 0.02, wild: 0.20 },
  { name: '너른 들',   water: 0.10, tree: 0.03, rock: 0.02, wild: 0.08 },
  { name: '갈대 늪',   water: 0.48, tree: 0.04, rock: 0.02, wild: 0.10 },
  { name: '남쪽 숲',   water: 0.18, tree: 0.24, rock: 0.03, wild: 0.04 },
  { name: '모래톱',    water: 0.34, tree: 0.02, rock: 0.05, wild: 0.03 },
  { name: '끝 마을 터', water: 0.12, tree: 0.06, rock: 0.04, wild: 0.06 },
];
export const HOME = 5;
export const REGION_PRICE = [60, 140, 260, 420, 650, 900, 1300, 1800, 2400, 3200, 4200];   // 첫 번째로 사는 땅, 두 번째, …

export const START = { money: 40, gems: 3, seeds: { rose: 3, grass: 2, oak: 1 } };
// 2026-12-07에 뺀 것(사용자 결정, 검토/검토_메모.md). 저장된 뜰에 남아 있으면 불러올 때 돌려준다(rules.js 의 dropRemoved):
// 식물 — to: 그 식물로 바꾼다, money: 씨앗 값, gems: 보석. 가구 — 만든 재료(cost)와 보석(gems). 바닥 — 나무 마루로
export const REMOVED = {
  plants: { tulip: { to: 'rose' }, vine: { money: 20 }, hydrangea: { money: 26 }, lilybell: { gems: 3 } },
  furn: {
    birdhouse: { cost: { wood: 2 } }, lamppost: { cost: { wood: 2, stone: 1 } }, wheelbarrow: { cost: { wood: 3, flower: 2 } }, lilac: { cost: { log: 2, flower: 4 } },
    stainedlamp: { gems: 5 }, lamp: { cost: { wood: 1, flower: 1 } }, candle: { cost: { flower: 1 } }, armchair: { cost: { leather: 2 } }, sofa: { cost: { leather: 3, wood: 1 } },
    mtable: { cost: { marble: 2 } }, cushion: { cost: { fabric: 1 } }, rockhorse: { cost: { dye: 1, wood: 3 } }, lantern: { cost: { dye: 1, stone: 1 } }, fireplace: { cost: { stone: 4, marble: 2 } },
    snowglobe: { cost: { marble: 1, dye: 1 } }, chandelier: { cost: { marble: 3, dye: 2 } }, throne: { cost: { marble: 6, fabric: 3 } },
  },
  floors: ['check', 'grasst', 'star'],
};
// 보석: 희귀 꽃과 희귀 가구에 쓴다. 하루 주문을 다 채웠을 때, 단계가 오를 때, 업적, 도감 상, 7일째 출석에서 나온다
export const GEMS = { orders: 1, level: 2, achievement: 2, book: 5 };
export const ROCK_STONE = 2;         // 바위 하나를 치우면 나오는 돌
export const TREE_LOG = 2;           // 야생 나무 하나를 베면 나오는 통나무

// ── 날마다 ──
export const SEASONS = [{ id: 'spring', name: '봄' }, { id: 'summer', name: '여름' }, { id: 'autumn', name: '가을' }, { id: 'winter', name: '겨울' }];
export const SEASON_DAYS = 7;        // 실제 7일이 한 계절
export const ORDERS_PER_DAY = 5;
export const ORDER_BONUS = { stars: 3, money: 60 };       // 하루 주문을 다 채웠을 때
// 출석: 연속 n일째(7일마다 되풀이)의 상
export const STREAK = [{ money: 20 }, { money: 30 }, { seeds: 3 }, { money: 50 }, { money: 60 }, { seeds: 5 }, { money: 120, stars: 2, gems: 3 }];

// 도감: 모은 비율이 문턱을 넘을 때마다 상
export const BOOK_REWARDS = [{ at: 0.25, stars: 10, money: 200 }, { at: 0.5, stars: 20, money: 500 }, { at: 0.75, stars: 30, money: 1000 }, { at: 1, stars: 60, money: 3000 }];
// 업적: count(무엇을 세나) 가 need 에 닿으면 별
export const ACHIEVEMENTS = [
  { id: 'h100',   name: '첫 수확철',     count: 'harvest', need: 100,   stars: 5 },
  { id: 'h1000',  name: '부지런한 손',   count: 'harvest', need: 1000,  stars: 15 },
  { id: 'h10000', name: '들판의 주인',   count: 'harvest', need: 10000, stars: 40 },
  { id: 'c10',    name: '서툰 목수',     count: 'craft',   need: 10,    stars: 5 },
  { id: 'c100',   name: '공방 주인',     count: 'craft',   need: 100,   stars: 15 },
  { id: 'c500',   name: '이름난 장인',   count: 'craft',   need: 500,   stars: 40 },
  { id: 'o25',    name: '믿을 만한 가게', count: 'order',  need: 25,    stars: 5 },
  { id: 'o250',   name: '단골이 줄을 선다', count: 'order', need: 250,  stars: 20 },
  { id: 'o1000',  name: '마을의 자랑',   count: 'order',   need: 1000,  stars: 50 },
  { id: 'land6',  name: '절반의 땅',     count: 'land',    need: 6,     stars: 10 },
  { id: 'land12', name: '온 땅의 주인',  count: 'land',    need: 12,    stars: 40 },
  { id: 'year',   name: '네 계절을 한 바퀴', count: 'days', need: 28,   stars: 15 },
  { id: 'f10',    name: '손맛을 알다',   count: 'fish',    need: 10,    stars: 5 },
  { id: 'f100',   name: '바다의 단골',   count: 'fish',    need: 100,   stars: 20 },
  { id: 'f500',   name: '일곱 바다의 낚시꾼', count: 'fish', need: 500,  stars: 40 },
  { id: 'v6',     name: '식물원 나들이', count: 'visit',   need: 6,     stars: 8 },
  { id: 'v12',    name: '세계 식물원 일주', count: 'visit', need: 12,   stars: 25 },
];
