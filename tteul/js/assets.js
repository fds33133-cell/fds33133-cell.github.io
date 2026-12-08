// 뜰과 공방 3D — 그림과 모델을 읽어 두고, 이름으로 물체를 만들어 준다(월드와 실내가 같이 쓴다).
// models/manifest.json 에 적힌 이름은 3D 모델로, 없는 이름은 img/<이름>.webp 그림을 세워서 만든다.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const models = {};
/** 모델을 얼마나 불러왔나. total 이 -1 이면 목록을 아직 못 받은 것 */
export const loadState = { total: -1, done: 0 };
const waiting = [];
/** 모델이 하나 읽힐 때마다 부른다(화면을 다시 만들라고) */
export const onModels = (fn) => waiting.push(fn);

const texLoader = new THREE.TextureLoader(), texCache = {};
export const tex = (key) => texCache[key] || (texCache[key] = Object.assign(texLoader.load(`img/${key}.webp`), { colorSpace: THREE.SRGBColorSpace }));

/** 그림을 세운 것. 발이 바닥에 닿게 아래쪽을 기준으로 한다 */
export function standee(map, h) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, alphaTest: 0.35 }));
  sp.center.set(0.5, 0.04); sp.scale.set(h, h, 1); return sp;
}
/** 높이 h 짜리 물체. foot 를 주면 바닥 너비가 그보다 크지 않게 줄인다(한 칸에 들어가게). userData.h 에 실제 높이가 들어 있다 */
export function make(key, h, foot = Infinity) {
  if (models[key]) { const m = models[key], k = Math.min(h, foot / m.userData.fw), o = m.clone(); o.scale.multiplyScalar(k); o.userData = { unit: m.userData.unit, h: k }; return o; }
  const k = Math.min(h, foot), sp = standee(tex(key), k); sp.userData = { h: k }; return sp;
}
/** 가구를 세웠을 때의 높이(방 한 칸 1.5 기준) */
export const FURN_H = { mushroom: 0.9, shelf: 1.9, wardrobe: 1.9, clock: 1.9, cupboard: 1.8, mirror: 1.7, statue: 1.5, fountain: 1.2, easel: 1.5, parasol: 1.9, xmastree: 1.8, harp: 1.6, piano: 1.4, birdcage: 1.4,
  books: 0.5, pot: 1.0, jar: 0.8, globe: 0.9, hourglass: 0.8, vase: 0.9, blossomvase: 1.2, teddy: 0.9, stool: 0.7, toychest: 0.8, jackolantern: 0.8, musicbox: 0.8, 
  chair: 1.1, table: 0.95, ttable: 0.95, desk: 1.0, bench: 0.9, bed: 0.9, quilt: 0.9, fsofa: 1.0, bathtub: 0.8, stove: 1.3, aquarium: 1.1, };

// 정원 꾸밈(꽃 화단·돌 길·나무 울타리)은 코드로 만든다. 한 칸(길이 U)에 맞는다
const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
const G = { wood: lam(0xb98a55), soil: lam(0x7a5a3a), stone: lam(0xb9bdc2), stone2: lam(0xa3a8ae), leaf: lam(0x5f9a4a), petals: [lam(0xef93ad), lam(0xf4c542), lam(0xffffff), lam(0xb48be0), lam(0xe8604a)] };
const boxG = new THREE.BoxGeometry(1, 1, 1), ballG = new THREE.SphereGeometry(1, 12, 9), discG = new THREE.CylinderGeometry(1, 1, 1, 18);
const part = (geo, mat, x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); return m; };
export function makeGarden(id, U, seed = 0) {
  const g = new THREE.Group(), r = (n) => { const v = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
  if (id === 'flowerbed') {
    const w = U * 0.86;
    g.add(part(boxG, G.soil, 0, 0.12, 0, w - 0.1, 0.22, w - 0.1));
    for (const [x, z, sx, sz] of [[0, w / 2, w, 0.1], [0, -w / 2, w, 0.1], [w / 2, 0, 0.1, w], [-w / 2, 0, 0.1, w]]) g.add(part(boxG, G.wood, x, 0.15, z, sx, 0.3, sz));
    for (let i = 0; i < 9; i++) {                 // 3×3으로 조금씩 흩어 심은 꽃
      const x = ((i % 3) - 1) * w * 0.3 + (r(i) - 0.5) * 0.14, z = (Math.floor(i / 3) - 1) * w * 0.3 + (r(i + 20) - 0.5) * 0.14, h = 0.3 + r(i + 40) * 0.22;
      g.add(part(boxG, G.leaf, x, 0.22 + h / 2, z, 0.05, h, 0.05), part(ballG, G.leaf, x, 0.3, z, 0.13, 0.08, 0.13), part(ballG, G.petals[Math.floor(r(i + 60) * G.petals.length)], x, 0.24 + h, z, 0.13, 0.11, 0.13));
    }
  } else if (id === 'path') {
    for (let i = 0; i < 5; i++) { const a = i * 1.257 + r(i), d = i ? U * 0.27 : 0, s = 0.22 + r(i + 9) * 0.1; g.add(part(discG, i % 2 ? G.stone : G.stone2, Math.cos(a) * d, 0.04, Math.sin(a) * d, s * 1.25, 0.07, s)); }
  } else if (id === 'fence') {
    for (const x of [-U * 0.42, 0, U * 0.42]) g.add(part(boxG, G.wood, x, 0.4, 0, 0.14, 0.8, 0.14));
    for (const y of [0.3, 0.58]) g.add(part(boxG, G.wood, 0, y, 0, U * 0.92, 0.1, 0.07));
  }
  return g;
}

// 만든 모델의 재질은 빛을 내게 돼 있어 하얗게 뜬다. 꼭짓점 색만 쓰는 재질로 바꾼다
const modelMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const loader = new GLTFLoader(); loader.setDRACOLoader(new DRACOLoader().setDecoderPath('vendor/three/examples/jsm/libs/draco/gltf/'));   // 모델은 Draco로 압축돼 있다
/** 색 그림이 있는 모델(Meshy)은 그 그림을, 없는 모델(로컬)은 꼭짓점 색을 쓰게 재질을 바꾼다 */
export function fixMaterials(o) {
  o.traverse((m) => { if (!m.isMesh) return; const map = m.material.map; if (!map) vivid(m.geometry); m.material = map ? new THREE.MeshLambertMaterial({ map }) : modelMat; });
}
/** 로컬 도구로 만든 모델(꼭짓점 색)은 색이 흐리게 나온다. 채도를 1.4배, 밝기를 조금 올려 참고 그림처럼 맑게 한다(한 번만) */
const hsl = {}, tmpC = new THREE.Color();
function vivid(geo) {
  const a = geo.attributes.color; if (!a || geo.userData.vivid) return; geo.userData.vivid = true;
  for (let i = 0; i < a.count; i++) { tmpC.setRGB(a.getX(i), a.getY(i), a.getZ(i)).getHSL(hsl); tmpC.setHSL(hsl.h, Math.min(1, hsl.s * 1.4), Math.min(0.92, hsl.l * 1.05 + 0.02)); a.setXYZ(i, tmpC.r, tmpC.g, tmpC.b); }
  a.needsUpdate = true;
}
/** 각진 면이 보이지 않게 한다: 같은 자리의 꼭짓점을 합치고 면의 방향을 고르게 다시 계산한다(뼈대가 든 모델에는 쓰지 않는다) */
export function smoothMesh(o) {
  o.traverse((m) => {
    if (!m.isMesh || m.isSkinnedMesh) return;
    try { const g = m.geometry.clone(); g.deleteAttribute('normal'); const merged = mergeVertices(g, 1e-4); merged.computeVertexNormals(); m.geometry = merged; } catch (e) { /* 못 합치면 그대로 둔다 */ }
  });
}
/** 뼈대와 동작이 든 모델을 그대로 읽는다(캐릭터용). cb(gltf) */
export const loadRigged = (url, cb) => loader.load(url, (gl) => { fixMaterials(gl.scene); cb(gl); }, undefined, (e) => console.warn('모델을 읽지 못했습니다:', url, e?.message || e));
fetch('models/manifest.json').then((r) => r.ok ? r.json() : []).catch(() => []).then((list) => {
  loadState.total = list.length;
  for (const key of list) loader.load(`models/${key}.glb`, (gl) => {
    const o = gl.scene; fixMaterials(o); smoothMesh(o);
    const b = new THREE.Box3().setFromObject(o), sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
    const wrap = new THREE.Group(); o.position.set(-c.x, -b.min.y, -c.z); wrap.add(o);   // 높이 1, 바닥 가운데가 원점
    const unit = 1 / sz.y; wrap.scale.setScalar(unit); wrap.userData = { unit, fw: Math.max(sz.x, sz.z) / sz.y };      // unit: 높이를 1로 만드는 배율, fw: 그때의 바닥 너비
    models[key] = wrap; loadState.done++; for (const fn of waiting) fn(key);
  }, undefined, (e) => { loadState.done++; console.warn('모델을 읽지 못했습니다:', key, e?.message || e); });
});

// ── 식물의 자람 단계 모습 ── 씨앗 → 새싹 → 풀잎 → 꽃봉오리. 개화·만개는 그 식물의 모델을 쓴다.
// 모델이 있으면 모델을 쓴다. 찾는 차례: models/stage_<식물>_<단계>.glb → models/stage_herb_<단계>.glb(나무는 stage_tree_) → 코드로 만든 모양.
// 그래서 나중에 그림·3D 도구로 만든 모델을 manifest.json 에 이름만 올리면 코드 모양을 대신한다.
// 코드 모양은 조각들을 한 덩이로 합쳐 식물 하나를 한 번에 그린다(휴대폰에서 그리는 횟수를 줄이려고). 같은 모양은 한 번만 만들어 돌려 쓴다.
const stageMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const cylG = new THREE.CylinderGeometry(1, 1, 1, 10);
const euler = new THREE.Euler(), quat = new THREE.Quaternion();
function piece(geo, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
  const g = geo.clone(); g.deleteAttribute('uv');
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), quat.setFromEuler(euler.set(rx, ry, rz, 'YXZ')).clone(), new THREE.Vector3(sx, sy, sz)));
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const LEAF = [0x6fb04f, 0x86c060, 0x5f9a4a], STEM = 0x7fbf5c, TRUNK = 0x9a6a3c, SOIL_D = 0x6a4c30, SEED = 0xdcc092;
/** 풀잎 다발: 높이 h 까지 바깥으로 벌어진 잎 n장. 밑동은 흙 속에 묻힌다 */
function blades(parts, n, h, spread) {
  for (let i = 0; i < n; i++) { const a = i / n * 6.283 + 0.4, t = 0.3 + (i % 2) * 0.12, hh = h * (0.78 + (i % 3) * 0.11); parts.push(piece(ballG, LEAF[i % 3], Math.sin(a) * spread, hh * 0.44, Math.cos(a) * spread, 0.11, hh * 0.54, 0.055, t, a)); }
  parts.push(piece(ballG, LEAF[1], 0, h * 0.48, 0, 0.1, h * 0.54, 0.06));
}
const stageCache = {};
/** 흙무더기 위에 올라오는 모양의 높이: 단계 모양은 흙무더기 꼭대기에서 시작한다 */
export const MOUND_TOP = 0.15;
let moundGeo = null;
/** 씨를 묻은 봉긋한 흙. 씨앗부터 꽃봉오리까지 늘 같은 자리에 있어서 싹이 흙에서 올라온 것으로 보인다 */
export function makeMound() { if (!moundGeo) moundGeo = mergeGeometries([piece(ballG, SOIL_D, 0, 0.05, 0, 0.4, 0.12, 0.4), piece(ballG, 0x7a5a3a, 0.05, 0.07, -0.04, 0.26, 0.09, 0.26)]); return new THREE.Mesh(moundGeo, stageMat); }
/**
 * i: 0 씨앗, 1 새싹, 2 풀잎, 3 꽃봉오리. tree: 나무인가. bud: 봉오리 색. id: 식물 이름(그 식물만의 단계 모델을 찾을 때 쓴다)
 * 돌려주는 물체: 높이 1, 바닥 가운데가 원점. userData.model 이 참이면 흙까지 든 모델이고 userData.unit 을 곱해서 크기를 맞춘다.
 */
export function plantStage(i, tree, bud = 0xef93ad, id = '') {
  const mk = [`stage_${id}_${i}`, `stage_${tree ? 'tree' : 'herb'}_${i}`].find((k) => models[k]);
  if (mk) { const o = models[mk].clone(); o.userData = { unit: models[mk].userData.unit, model: true }; return o; }
  const key = `${i}|${tree ? 1 : 0}|${i === 3 ? bud : 0}`; let geo = stageCache[key];
  if (!geo) {
    const p = [];
    if (i === 0) {                     // 씨앗: 흙 위에 얹힌 씨 세 알
      for (const [x, z, r] of [[-0.14, 0.06, 0.4], [0.15, 0.1, 1.9], [0.01, -0.15, 3.1]]) p.push(piece(ballG, SEED, x, 0.03, z, 0.085, 0.06, 0.11, 0, r));
    } else if (i === 1) {              // 새싹: 흙에서 올라온 굵은 줄기와 떡잎 두 장, 밑동에 벌어진 씨 껍질
      p.push(piece(cylG, STEM, 0, 0.32, 0, 0.075, 0.76, 0.075, 0, 0, 0.06));
      p.push(piece(ballG, LEAF[1], -0.25, 0.76, 0, 0.3, 0.07, 0.17, 0, 0, 0.45), piece(ballG, LEAF[1], 0.25, 0.76, 0, 0.3, 0.07, 0.17, 0, 0, -0.45), piece(ballG, LEAF[0], 0, 0.9, 0, 0.09, 0.1, 0.09));
      p.push(piece(ballG, SEED, 0.11, 0.02, 0.03, 0.1, 0.06, 0.12, 0, 0.5, 0.5), piece(ballG, SEED, -0.1, 0.02, -0.02, 0.1, 0.06, 0.12, 0, 0.5, -0.5));
    } else if (tree) {                 // 나무: 묘목(줄기와 작은 잎 뭉치) → 어린나무(굵어진 줄기와 큰 잎 뭉치, 꽃나무는 봉오리)
      const big = i === 3, r = big ? 0.4 : 0.28;
      p.push(piece(cylG, TRUNK, 0, 0.28, 0, big ? 0.09 : 0.065, 0.7, big ? 0.09 : 0.065));
      p.push(piece(ballG, LEAF[2], 0, 1 - r, 0, r, r, r), piece(ballG, LEAF[1], r * 0.45, 1 - r * 1.25, r * 0.2, r * 0.62, r * 0.6, r * 0.62));
      if (big) for (let k = 0; k < 7; k++) { const a = k * 0.9, e = 0.35 + (k % 3) * 0.35; p.push(piece(ballG, bud, Math.sin(a) * Math.cos(e) * r * 0.97, 1 - r + Math.sin(e) * r * 0.97, Math.cos(a) * Math.cos(e) * r * 0.97, 0.06, 0.06, 0.06)); }
    } else if (i === 2) blades(p, 7, 1, 0.11);   // 풀잎
    else {                             // 꽃봉오리: 풀잎 위로 올라온 꽃대 셋과 오므린 봉오리
      blades(p, 7, 0.66, 0.14);
      for (const [x, z, h] of [[0, 0, 0.84], [-0.18, 0.08, 0.68], [0.16, -0.1, 0.74]]) {
        p.push(piece(cylG, STEM, x, h / 2 - 0.02, z, 0.032, h, 0.032), piece(ballG, LEAF[0], x, h, z, 0.075, 0.06, 0.075), piece(ballG, bud, x, h + 0.095, z, 0.085, 0.135, 0.085));
      }
    }
    geo = stageCache[key] = mergeGeometries(p);
  }
  return new THREE.Mesh(geo, stageMat);
}
/** 밭 한 칸: 갈아 놓은 흙과 고랑 세 줄을 한 덩이로 */
let soilGeoCache = null;
export function makeSoil(U) {
  if (!soilGeoCache) soilGeoCache = mergeGeometries([piece(boxG, 0x8a6742, 0, 0.02, 0, U * 0.9, 0.1, U * 0.9), ...[-0.5, 0, 0.5].map((z) => piece(ballG, 0xa57e52, 0, 0.07, z, U * 0.4, 0.07, 0.14))]);
  return new THREE.Mesh(soilGeoCache, stageMat);
}

// ── 화분 모둠(원예) ── 화분 하나에 여러 식물을 섞어 심은 것. mix: { pot, ids }. 돌려주는 물체는 높이가 H 쯤이고 바닥 가운데가 원점이다
const POT_LOOK = { clay: [0xc9785f, 0], white: [0xf3efe6, 0], blue: [0x4f7fb8, 0], basket: [0xb98a55, 1] };
let potGeo = null, soilTop = null, bandGeo = null;
export function makeBouquet(mix, H = 1) {
  const g = new THREE.Group(), [color, weave] = POT_LOOK[mix.pot] || POT_LOOK.clay, ids = mix.ids || [], n = ids.length;
  if (!potGeo) {
    potGeo = new THREE.LatheGeometry([[0, 0], [0.2, 0], [0.25, 0.04], [0.33, 0.3], [0.37, 0.31], [0.37, 0.37], [0.31, 0.37], [0.29, 0.33]].map(([x, y]) => new THREE.Vector2(x, y)), 20);
    soilTop = new THREE.CircleGeometry(0.3, 20).rotateX(-Math.PI / 2); bandGeo = new THREE.TorusGeometry(1, 0.012, 5, 20).rotateX(Math.PI / 2);
  }
  const pot = new THREE.Mesh(potGeo, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide })); g.add(pot);
  const soil = new THREE.Mesh(soilTop, new THREE.MeshLambertMaterial({ color: 0x6b4a2f })); soil.position.y = 0.33; g.add(soil);
  if (weave) for (const [y, r] of [[0.08, 0.265], [0.15, 0.288], [0.22, 0.31], [0.29, 0.33]]) { const b = new THREE.Mesh(bandGeo, new THREE.MeshLambertMaterial({ color: 0x8a6238 })); b.scale.set(r, 1, r); b.position.y = y; g.add(b); }
  else { const b = new THREE.Mesh(bandGeo, new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 })); b.scale.set(0.372, 1.4, 0.372); b.position.y = 0.34; g.add(b); }
  ids.forEach((id, i) => {
    const mid = n === 1 || (n >= 5 && i === 0), ring = n >= 5 ? n - 1 : n, k = n >= 5 ? i - 1 : i;
    const a = mid ? 0 : k / ring * Math.PI * 2 + 0.4, r = mid ? 0 : n >= 5 ? 0.2 : n === 2 ? 0.11 : 0.15;
    const hgt = (mid ? 0.74 : 0.6) + ((i * 37) % 10) * 0.012, o = make(id, hgt, 0.42), hold = new THREE.Group();
    hold.position.set(Math.cos(a) * r, 0.32, -Math.sin(a) * r); hold.rotation.y = a;      // 가운데에서 바깥으로 조금 기울여 꽃다발처럼 벌어지게
    if (!o.isSprite) { o.rotation.y = i * 1.9; const tilt = new THREE.Group(); tilt.rotation.z = mid ? 0 : -0.3; tilt.add(o); hold.add(tilt); } else hold.add(o);
    g.add(hold);
  });
  g.scale.setScalar(H / 1.05); g.userData = { h: H };
  return g;
}
