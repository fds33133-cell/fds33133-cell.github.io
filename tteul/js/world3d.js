// 뜰과 공방 3D — 월드 화면. 땅·물·물체·캐릭터·카메라·조작을 맡는다. 규칙은 rules.js.
// 모델(models/<이름>.glb)이 있으면 3D 모델로, 없으면 그림(img/<이름>.webp)을 세워서 보여 준다.
import * as THREE from 'three';
import { models, make, standee, onModels, loadRigged, FURN_H, makeGarden, plantStage, makeMound, MOUND_TOP, makeBouquet, tex } from './assets.js';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as R from './rules.js';
import { createWalker } from './walker.js';
import { makeWaterItem, standHeight } from './water3d.js';
import { makeLandItem, CONNECTS } from './land3d.js';
import { makeCityItem, makeTrains } from './city3d.js';
import { makeParkItem } from './park3d.js';
import { PLANTS, FACTORIES, BUILDINGS, FURNITURE, WORLD, REGIONS, PALS } from './data.js';

const U = 1;                         // 한 칸의 길이(잘게 나눠 작은 땅에서도 자유롭게 꾸민다)
const SEG = 2;                       // 한 칸을 몇 조각으로 나눠 땅을 만드나
const SKY = 0xbfe3f5;
// 물건은 한 칸(길이 U=2)에 들어가게 맞춘다. H: 세웠을 때 높이, FOOT: 바닥 너비의 한도
// 물건의 크기(한 칸 = 1). H: 세웠을 때 높이, FOOT: 바닥 너비의 한도. 공장은 2×2칸, 건물은 3×3칸을 차지한다
const H = { plant: 0.62, treeplant: 1.4, tree: 1.85, rock: 0.5, wild: 0.3, factory: 1.75, building: 2.55, pot: 0.95 };
const FOOT = { plant: 0.85, treeplant: 1.1, tree: 1.5, rock: 0.75, wild: 0.35, factory: 1.85, building: 2.8, decor: 0.9 };
const ME_H = 0.9;                    // 캐릭터 키: 한 칸 남짓. 나무의 절반, 건물의 3분의 1
const SPEED = 1.6;                   // 걷는 빠르기(초당 칸 수). 키(0.9칸)의 1.8배. 걷는 발걸음(1초에 세 걸음)이 따라갈 수 있게 낮췄다(처음 3.3 → 2.6 → 1.6)

export function createWorld(box, api) {
  const S = () => api.state();
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  const COARSE = window.matchMedia('(pointer: coarse)').matches;      // 손가락으로 쓰는 기기(휴대폰·태블릿)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, COARSE ? 1.5 : 2));      // 휴대폰은 화소가 촘촘해서 1.5배까지만 그린다
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // 그림자: 마우스를 쓰는 기기(PC)에서만 켠다. 손가락으로 쓰는 기기는 속도를 위해 바닥의 둥근 그림자만 쓴다
  const SHADOWS = !COARSE;
  renderer.shadowMap.enabled = SHADOWS; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  box.prepend(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(SKY); scene.fog = new THREE.Fog(SKY, COARSE ? 26 : 34, COARSE ? 62 : 95);
  const FAR = COARSE ? 64 : 98;        // 이보다 먼 물체는 안개에 묻혀 안 보이므로 그리지 않는다
  const cam = new THREE.PerspectiveCamera(46, 1, 0.5, 220);
  scene.add(new THREE.HemisphereLight(0xfff6e6, 0x9fb97a, 1.3));     // 따뜻한 하늘빛
  const sun = new THREE.DirectionalLight(0xfff1d0, 1.5); sun.position.set(30, 50, 20); scene.add(sun, sun.target);
  const SUN_OFF = new THREE.Vector3(-14, 30, 12);          // 해는 늘 주인공의 왼쪽 위에서 비춘다(그림자 범위가 주인공을 따라간다)
  if (SHADOWS) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const c = sun.shadow.camera; c.left = c.bottom = -26; c.right = c.top = 26; c.near = 1; c.far = 90; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02; sun.shadow.radius = 3; }

  // ── 땅 ──
  const NX = WORLD.w * SEG, NZ = WORLD.h * SEG, hs = new Float32Array((NX + 1) * (NZ + 1));
  const hash = (x, y) => { let h = (S().seed ^ Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const tAt = (tx, ty) => R.inWorld(tx, ty) ? R.tile(S(), tx, ty) : 'water';      // 판 연못도 물이다
  function buildHeights() {
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const fx = i / SEG, fy = j / SEG; let land = 0;      // 꼭짓점 둘레 네 칸 가운데 땅의 비율
      for (const [dx, dy] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) if (tAt(Math.floor(fx + dx), Math.floor(fy + dy)) !== 'water') land++;
      const hx = fx * U / 2, hy = fy * U / 2, hill = (Math.sin(hx * 0.55) + Math.cos(hy * 0.48) + Math.sin((hx + hy) * 0.31)) * 0.09 + 0.3;      // 가장 낮은 곳도 물(-0.2)보다 높게(0.03 이상)
      hs[j * (NX + 1) + i] = land === 4 ? hill : -0.6 + land / 4 * (hill + 0.6);      // 물가는 물 쪽으로 서서히 내려간다(걷는 땅이 물에 잠겨 보이지 않게)
    }
    for (let pass = 0; pass < 2; pass++) {                 // 물가가 계단처럼 꺾이지 않게 둘레 값과 섞는다
      const src = hs.slice();
      for (let j = 1; j < NZ; j++) for (let i = 1; i < NX; i++) { const k = j * (NX + 1) + i; hs[k] = (src[k] * 4 + src[k - 1] + src[k + 1] + src[k - NX - 1] + src[k + NX + 1]) / 8; }
    }
  }
  function heightAt(wx, wz) {
    const fx = Math.max(0, Math.min(NX - 0.001, wx / U * SEG)), fz = Math.max(0, Math.min(NZ - 0.001, wz / U * SEG));
    const i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j, k = j * (NX + 1) + i;
    return (hs[k] * (1 - a) + hs[k + 1] * a) * (1 - b) + (hs[k + NX + 1] * (1 - a) + hs[k + NX + 2] * a) * b;
  }
  // 땅은 칸 무늬나 각진 면이 보이지 않게 한 장으로 매끄럽게 칠한다. 풀·모래·물 바닥 색은 꼭짓점마다 둘레 칸의 비율로 섞는다
  const SAND = 0xeedfb4, BED = 0xcdbb8c, POND_RIM = 0xe4ddcf, POND_BED = 0x8fd0dc;
  // 풀 색은 계절마다 다르다: 봄 연두, 여름 짙은 풀색, 가을 누런 풀색, 겨울 눈 덮인 색
  const GRASS = [0x8fd65a, 0x78c24c, 0xc4b25a, 0xe2ece2];      // 참고 그림처럼 밝고 맑은 풀색
  const grassTex = (() => {            // 풀의 잔결(밝기만 조금씩 다른 점과 짧은 줄). 색에 곱해진다
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d');
    g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, 256, 256);
    let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    for (let i = 0; i < 2600; i++) { const v = 205 + Math.floor(rnd() * 50); g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 1 + rnd() * 1.5; const x = rnd() * 256, y = rnd() * 256, a = -1.57 + (rnd() - 0.5) * 0.9, l = 3 + rnd() * 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(WORLD.w * U / 5, WORLD.h * U / 5); t.anisotropy = 4; return t;
  })();
  const groundGeo = new THREE.PlaneGeometry(WORLD.w * U, WORLD.h * U, NX, NZ);
  groundGeo.rotateX(-Math.PI / 2); groundGeo.translate(WORLD.w * U / 2, 0, WORLD.h * U / 2);
  groundGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(groundGeo.attributes.position.count * 3), 3));
  const ground = new THREE.Mesh(groundGeo, new THREE.MeshLambertMaterial({ vertexColors: true, map: grassTex })); ground.receiveShadow = true;
  scene.add(ground);
  const smooth = (x, y) => {           // 넓게 번지는 얼룩(풀밭이 한 색으로 밋밋하지 않게)
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, f = (t) => t * t * (3 - 2 * t), a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * f(fx) + (c - a) * f(fy) + (a - b - c + d) * f(fx) * f(fy);
  };
  function paintGround() {       // 높이와 색. 땅을 사거나 계절이 바뀌면 다시 칠한다
    const p = groundGeo.attributes.position, c = groundGeo.attributes.color, col = new THREE.Color(), tmp = new THREE.Color(), dark = new THREE.Color(0x3b4a5c);
    const grass = new THREE.Color(GRASS[R.seasonIndex(S())]), sand = new THREE.Color(SAND), bed = new THREE.Color(BED), s = S(), rim = new THREE.Color(POND_RIM), pool = new THREE.Color(POND_BED);
    for (let v = 0; v < p.count; v++) {
      const x = p.getX(v), z = p.getZ(v), fx = x / U, fy = z / U; p.setY(v, heightAt(x, z));
      let ng = 0, ns = 0, nw = 0, own = 0, np = 0;
      for (const [dx, dy] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3], [0, 0]]) { const tx = Math.floor(fx + dx), ty = Math.floor(fy + dy), t = tAt(tx, ty); if (t === 'grass') ng++; else if (t === 'sand') ns++; else { nw++; if (s.ponds?.[`${tx},${ty}`]) np++; } if (R.owns(s, tx, ty)) own++; }
      col.setRGB(0, 0, 0); col.add(tmp.copy(grass).multiplyScalar(ng / 5)); col.add(tmp.copy(sand).multiplyScalar(ns / 5)); col.add(tmp.copy(bed).multiplyScalar(nw / 5));
      if (nw && ng) col.lerp(sand, Math.min(1, nw / 3));                      // 풀이 물에 바로 닿는 곳은 모래로 잇는다
      if (np) col.copy(nw < 5 ? rim : pool);                                 // 판 연못: 가장자리는 돌로 두르고 바닥은 밝게(설계한 못처럼)
      col.offsetHSL((smooth(fx * U * 0.17, fy * U * 0.17) - 0.5) * 0.03, 0, (smooth(fx * U * 0.25 + 9, fy * U * 0.25) - 0.5) * 0.07);
      col.lerp(dark, 0.62 * (1 - own / 5));
      c.setXYZ(v, col.r, col.g, col.b);
    }
    p.needsUpdate = c.needsUpdate = true; groundGeo.computeVertexNormals();
  }
  const water = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.w * U + 120, WORLD.h * U + 120), new THREE.MeshPhongMaterial({ color: 0x5fb6e4, specular: 0x4a6a80, shininess: 30, transparent: true, opacity: 0.88 }));      // 햇빛 반사를 줄여 물이 하얗게 뜨지 않게
  water.rotation.x = -Math.PI / 2; water.position.set(WORLD.w * U / 2, -0.2, WORLD.h * U / 2); scene.add(water);

  // 풀 무더기(꾸밈, 지나갈 수 있음)
  const tuftGeo = new THREE.ConeGeometry(0.16, 0.5, 4), tufts = new THREE.InstancedMesh(tuftGeo, new THREE.MeshLambertMaterial({ color: 0x5f9a4a, flatShading: true }), 1400);
  function scatterTufts() {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(); let n = 0;
    for (let y = 0; y < WORLD.h; y++) for (let x = 0; x < WORLD.w; x++) {
      if (tAt(x, y) !== 'grass') continue;
      for (let k = 0; k < 2 && n < 1400; k++) {
        if (hash(x * 3 + k, y * 5 + 11) > 0.42) continue;
        const wx = (x + hash(x + k * 7, y + 3)) * U, wz = (y + hash(x + 5, y + k * 9)) * U, s = 0.7 + hash(x + k, y) * 0.9;
        q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, hash(x, y + k) * 6.28); sc.set(s, s, s);
        m.compose(new THREE.Vector3(wx, heightAt(wx, wz) + 0.2 * s, wz), q, sc); tufts.setMatrixAt(n++, m);
      }
    }
    tufts.count = 0; tufts.instanceMatrix.needsUpdate = true;      // 각진 풀 무더기는 쓰지 않는다. 풀의 결은 땅 그림이 맡는다
  }
  scene.add(tufts);

  // ── 물체 ──
  const flowerTex = (() => {          // 들꽃은 코드로 그린다
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
    g.fillStyle = '#4f8f3d'; g.fillRect(30, 34, 4, 28);
    for (const [x, y, c] of [[32, 14, '#e8799a'], [20, 26, '#ef93ad'], [44, 26, '#ef93ad'], [32, 38, '#e8799a']]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); }
    g.fillStyle = '#f4c542'; g.beginPath(); g.arc(32, 26, 8, 0, 7); g.fill();
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  function labelSprite(text) {
    const cv = document.createElement('canvas'), g = cv.getContext('2d'); g.font = 'bold 30px sans-serif';
    cv.width = Math.ceil(g.measureText(text).width) + 28; cv.height = 46;
    g.font = 'bold 30px sans-serif'; g.fillStyle = '#000a'; g.beginPath(); g.roundRect(0, 0, cv.width, cv.height, 12); g.fill();
    g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(text, 14, 24);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); sp.scale.set(cv.width / 46 * 0.5, 0.5, 1); sp.renderOrder = 5; return sp;
  }
  const objs = new THREE.Group(); scene.add(objs);
  // 밭: 갈아 놓은 흙 한 칸과 고랑 세 줄
  // ── 밭 ── 식물이 심긴 칸은 땅 자체가 갈린 것처럼 보이게 한다.
  // 판을 얹지 않고, 갈린 칸들을 한 덩이로 덮는 얇은 흙 면을 만든다: 가장자리는 풀밭으로 흐려지고 모서리는 둥글며,
  // 붙어 있는 칸은 경계 없이 하나로 이어진다. 고랑은 월드 좌표를 따라 파여서 옆 칸과 줄이 맞는다.
  const fieldMat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  // ── 땅에 얇게 깔리는 무늬(길 · 다 자란 식물의 화단)의 공통 부품 ──
  /** 칸 묶음(has)의 테두리까지 거리(안쪽은 0 이하). 바깥 모서리는 r 만큼 둥글게 깎고, 꺾인 안쪽 모서리는 rin 만큼 메운다 */
  function roundDist(has, r, rin = 0) {
    return (wx, wz) => {
      const tx = Math.floor(wx / U), ty = Math.floor(wz / U), u = wx - tx * U, v = wz - ty * U;
      if (has(tx, ty)) {
        let d = 9;                     // 가장 가까운 빈 칸까지
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && !has(tx + dx, ty + dy)) d = Math.min(d, Math.hypot(dx < 0 ? u : dx > 0 ? U - u : 0, dy < 0 ? v : dy > 0 ? U - v : 0));
        d = -d;
        if (r) for (const sx of [-1, 1]) for (const sz of [-1, 1]) if (!has(tx + sx, ty) && !has(tx, ty + sz)) { const ax = sx > 0 ? U - u : u, az = sz > 0 ? U - v : v; if (ax < r && az < r) d = Math.max(d, Math.hypot(r - ax, r - az) - r); }
        return d;
      }
      let d = 9;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = tx + dx, ny = ty + dy; if (!has(nx, ny)) continue;
        const px = wx - (nx + 0.5) * U, pz = wz - (ny + 0.5) * U, sx = px < 0 ? -1 : 1, sz = pz < 0 ? -1 : 1, rc = !has(nx + sx, ny) && !has(nx, ny + sz) ? r : 0, qx = Math.abs(px) - U / 2 + rc, qz = Math.abs(pz) - U / 2 + rc;
        d = Math.min(d, Math.min(Math.max(qx, qz), 0) + Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) - rc);
      }
      if (rin) for (const sx of [-1, 1]) for (const sz of [-1, 1]) if (has(tx + sx, ty) && has(tx, ty + sz) && has(tx + sx, ty + sz)) { const ax = sx > 0 ? U - u : u, az = sz > 0 ? U - v : v; if (ax < rin && az < rin) d = Math.min(d, rin - Math.hypot(rin - ax, rin - az)); }
      return d;
    };
  }
  /** 칸들과 그 둘레 한 칸 */
  function tilesAround(keys) { const t = new Set(); for (const k of keys) { const [x, y] = k.split(',').map(Number); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) t.add(`${x + dx},${y + dy}`); } return t; }
  /** 빈 칸의 한 점에서 가장 가까운, 묶음에 든 이웃 칸 */
  function nearestOf(has, tx, ty, cx, cz) {
    let best = null, bd = 9;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!has(tx + dx, ty + dy)) continue; const d = Math.hypot(Math.max(Math.abs(cx - (tx + dx + 0.5) * U) - U / 2, 0), Math.max(Math.abs(cz - (ty + dy + 0.5) * U) - U / 2, 0)); if (d < bd) { bd = d; best = [tx + dx, ty + dy]; } }
    return best;
  }
  /**
   * 무늬 판을 만든다. tiles 의 칸마다 N×N 조각으로 나눠, dist(테두리까지 거리)가 0 이하인 곳만 남긴다(테두리는 조각 하나 너비로 부드럽게).
   * pick(tx, ty, cx, cz) → 그 조각이 들어갈 묶음 { g, uv?, col? } 또는 null. flat(tx, ty) 가 참인 칸은 속이 꽉 찬 칸이라 2×2 조각만 쓴다.
   * 돌려주는 값: 묶음마다 BufferGeometry(없으면 null). 법선은 모두 위를 본다(얇은 판이라 칸 경계에서 빛이 끊겨 보이지 않게).
   */
  function patchGeos(tiles, N, dist, lift, pick, groups = 1, uvs = false, flat = null, yAt = null) {
    const out = Array.from({ length: groups }, () => ({ pos: [], col: [], uv: [], idx: [] })), c = new THREE.Color(), t2 = [0, 0];
    for (const k of tiles) {
      const [tx, ty] = k.split(',').map(Number), full = flat && flat(tx, ty), n = full ? 2 : N, h = U / n, al = new Float32Array((n + 1) * (n + 1)), ds = new Float32Array((n + 1) * (n + 1));
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
        const wx = (tx + i / n) * U, wz = (ty + j / n) * U, d = full ? -1 : dist(wx, wz), q = j * (n + 1) + i;
        ds[q] = d; al[q] = !yAt && tAt(Math.floor(wx / U - 1e-6 * Math.sign(i - n / 2)), Math.floor(wz / U - 1e-6 * Math.sign(j - n / 2))) === 'water' ? 0 : Math.max(0, Math.min(1, 0.5 - d / h));      // 물 위로는 번지지 않는다
      }
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const a = j * (n + 1) + i, q4 = [a, a + n + 1, a + 1, a + n + 2];
        if (al[q4[0]] + al[q4[1]] + al[q4[2]] + al[q4[3]] < 0.02) continue;
        const p = pick(tx, ty, (tx + (i + 0.5) / n) * U, (ty + (j + 0.5) / n) * U); if (!p) continue;
        const o = out[p.g], b0 = o.pos.length / 3;
        for (const q of q4) {
          const wx = (tx + (q % (n + 1)) / n) * U, wz = (ty + Math.floor(q / (n + 1)) / n) * U;
          o.pos.push(wx, (yAt ? yAt(wx, wz) : heightAt(wx, wz)) + lift, wz);
          if (p.col) p.col(wx, wz, ds[q], c); else c.setScalar(1);
          o.col.push(c.r, c.g, c.b, al[q]);
          if (uvs) { p.uv(wx, wz, t2); o.uv.push(t2[0], t2[1]); }
        }
        o.idx.push(b0, b0 + 1, b0 + 2, b0 + 2, b0 + 1, b0 + 3);
      }
    }
    return out.map((o) => {
      if (!o.idx.length) return null;
      const geo = new THREE.BufferGeometry(), nv = o.pos.length / 3, nor = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) nor[i * 3 + 1] = 1;
      geo.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(o.col, 4)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      if (uvs) geo.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2));
      geo.setIndex(o.idx); return geo;
    });
  }
  // 판 연못의 돌 테두리: 물(판 연못)과 땅의 경계를 따라 너비 0.28칸의 띠. 바깥 모서리는 둥글다. 처음부터 있던 호수의 물가에는 깔지 않는다
  const rimMat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  let rimMesh = null;
  function buildPondRim() {
    if (rimMesh) { scene.remove(rimMesh); rimMesh.geometry.dispose(); rimMesh = null; }
    const s = S(), ponds = Object.keys(s.ponds || {}); if (!ponds.length) return;
    const wet = (x, y) => tAt(x, y) === 'water', base = roundDist(wet, 0.45, 0.25), dist = (wx, wz) => Math.abs(base(wx, wz) + 0.08) - 0.14;
    const light = new THREE.Color(0xe8e2d5), edge = new THREE.Color(0xc4baa8);
    const [geo] = patchGeos(tilesAround(ponds), 10, dist, 0.02, (tx, ty, cx, cz) => {
      const o = wet(tx, ty) ? [tx, ty] : nearestOf(wet, tx, ty, cx, cz); if (!o || !s.ponds[`${o[0]},${o[1]}`]) return null;      // 호숫가는 그대로
      return { g: 0, col: (wx, wz, d, c) => c.copy(light).lerp(edge, Math.max(0, Math.min(1, (d + 0.05) / 0.05))).offsetHSL(0, 0, (smooth(wx * 3, wz * 3) - 0.5) * 0.04) };
    }, 1, false, null, (wx, wz) => Math.max(heightAt(wx, wz), -0.15));      // 물(-0.2) 바로 위에 뜨게
    if (!geo) return;
    rimMesh = new THREE.Mesh(geo, rimMat); rimMesh.receiveShadow = SHADOWS; rimMesh.renderOrder = 2; scene.add(rimMesh);
  }
  // 다 자란 식물의 화단: 갈아 놓은 흙 대신 낮고 반듯한 흙. 붙어 있는 꽃·작물은 모서리가 둥근 한 화단이 되고, 나무는 밑동 둘레만 남긴다
  const bedMat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  let bedMesh = null;
  function buildBeds(till, bed, tree) {
    if (bedMesh) { scene.remove(bedMesh); bedMesh.geometry.dispose(); bedMesh = null; }
    if (!bed.size && !tree.size) return;
    const K = (x, y) => `${x},${y}`, soil = (x, y) => bed.has(K(x, y)) || till.has(K(x, y)), mine = (x, y) => bed.has(K(x, y)) || tree.has(K(x, y)), base = roundDist(soil, 0.36, 0.24);
    const dist = (wx, wz) => { let d = base(wx, wz) + 0.05; const tx = Math.floor(wx / U), ty = Math.floor(wz / U); if (tree.has(K(tx, ty))) d = Math.min(d, Math.hypot(wx - (tx + 0.5) * U, wz - (ty + 0.5) * U) - 0.3); return d; };
    const inner = (x, y) => { if (!bed.has(K(x, y))) return false; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!soil(x + dx, y + dy)) return false; return true; };
    const mulch = new THREE.Color(0x80603e), rim = new THREE.Color(0x6a4e32);
    const [geo] = patchGeos(tilesAround([...bed, ...tree]), 8, dist, 0.03, (tx, ty, cx, cz) => {
      if (!mine(tx, ty) && (soil(tx, ty) || !nearestOf((x, y) => bed.has(K(x, y)), tx, ty, cx, cz))) return null;      // 자라는 칸은 갈아 놓은 흙이 덮는다
      return { g: 0, col: (wx, wz, d, c) => c.copy(mulch).lerp(rim, Math.max(0, Math.min(1, (d + 0.12) / 0.12))).offsetHSL(0, 0, (smooth(wx * 2.1, wz * 2.1 + 3) - 0.5) * 0.05) };
    }, 1, false, inner);
    if (!geo) return;
    bedMesh = new THREE.Mesh(geo, bedMat); bedMesh.receiveShadow = SHADOWS; bedMesh.renderOrder = 0.9; scene.add(bedMesh);
  }
  const FIELD = { nx: 4, nz: 8, furrows: 2, edge: 0.14 };      // 한 칸을 가로 6·세로 12조각으로. 고랑은 칸마다 3줄. edge: 흙이 칸 밖으로 번지는 거리
  let field = null, fieldSig = '';
  function buildField() {
    const s = S(), till = new Set(), bed = new Set(), tree = new Set();      // till: 자라는 중(갈아 놓은 흙), bed: 다 자란 꽃·작물(낮은 화단), tree: 다 자란 나무(밑동 둘레만)
    for (const [k, c] of Object.entries(s.cells)) if (c.type === 'plant') (R.stage(s, c).i < 4 ? till : PLANTS[c.id].crop === 'log' ? tree : bed).add(k);
    const sig = [till, bed, tree].map((q) => [...q].sort().join(';')).join('|'); if (sig === fieldSig) return; fieldSig = sig;
    if (field) { scene.remove(field); field.geometry.dispose(); field = null; }
    buildBeds(till, bed, tree);
    if (!till.size) return;
    const tiles = new Set(); for (const k of till) { const [x, y] = k.split(',').map(Number); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) tiles.add(`${x + dx},${y + dy}`); }
    /** 갈린 칸들을 합친 모양까지의 거리(안쪽은 0 이하) */
    const dist = (wx, wz) => {
      let d = 9; const tx = Math.floor(wx / U), ty = Math.floor(wz / U);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!till.has(`${tx + dx},${ty + dy}`)) continue;
        const qx = Math.abs(wx - (tx + dx + 0.5) * U) - U / 2, qz = Math.abs(wz - (ty + dy + 0.5) * U) - U / 2;
        d = Math.min(d, Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0));
      }
      return d;
    };
    const pos = [], col = [], idx = [], ridge = new THREE.Color(0x9c7648), groove = new THREE.Color(0x6f5234), c = new THREE.Color(), { nx, nz, furrows, edge } = FIELD;
    for (const k of tiles) {
      const [tx, ty] = k.split(',').map(Number), base = pos.length / 3, al = [];
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
        const wx = (tx + i / nx) * U, wz = (ty + j / nz) * U;
        const wob = (smooth(wx * 2.2 + 7, wz * 2.2) - 0.5) * 0.15;                               // 가장자리가 자로 잰 듯 곧지 않게
        let t = (edge - (dist(wx, wz) + wob)) / (edge - 0.02); t = Math.max(0, Math.min(1, t)); t = t * t * (3 - 2 * t);
        const gh = heightAt(wx, wz); if (tAt(Math.floor(wx / U), Math.floor(wz / U)) === 'water') t = 0;      // 물 위로는 흙이 번지지 않는다
        const r = 0.5 + 0.5 * Math.sin(wz * Math.PI * 2 * furrows / U);                          // 고랑(0)과 두둑(1)
        pos.push(wx, gh + 0.02 + t * (0.025 + 0.05 * r), wz);
        c.copy(groove).lerp(ridge, r).offsetHSL(0, 0, (smooth(wx * 2.1, wz * 2.1 + 3) - 0.5) * 0.05);
        col.push(c.r, c.g, c.b, t); al.push(t);
      }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i, b = a + 1, d2 = a + nx + 1, e = d2 + 1;
        if (al[a] + al[b] + al[d2] + al[e] < 0.02) continue;                                     // 흙이 닿지 않는 조각은 만들지 않는다
        idx.push(base + a, base + d2, base + b, base + b, base + d2, base + e);
      }
    }
    let geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); geo.setIndex(idx);
    geo = mergeVertices(geo, 1e-3); geo.computeVertexNormals();                                 // 칸 경계의 겹친 꼭짓점을 합쳐 이음매가 보이지 않게
    field = new THREE.Mesh(geo, fieldMat); field.receiveShadow = SHADOWS; field.renderOrder = 1; scene.add(field);
  }

  const gemGeo = new THREE.OctahedronGeometry(0.22), gemMat = new THREE.MeshLambertMaterial({ color: 0xf0b429, emissive: 0x6b4a00 });
  const blobGeo = new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2), blobMat = new THREE.MeshBasicMaterial({ color: 0x2a3320, transparent: true, opacity: 0.2, depthWrite: false });
  const BLOB = { tree: 0.42, rock: 0.3, factory: 0.85, building: 1.3, decor: 0.3, pot: 0.3 };      // 바닥 그림자의 반지름
  const decor = new THREE.Group(); scene.add(decor);
  let live = [], labels = [], anims = [], talls = [], trainG = null, pondSig = null;      // talls: 주인공을 가리면 반투명해지는 높은 건물      // live: 시간에 따라 바뀌는 것 { c, body, gem, h }, labels: 건물·공장 이름표, anims: 매 장면 움직이는 것(물줄기 · 나룻배)
  const spriteKey = (c, x, y) => c.type === 'rock' ? 'boulder' : c.type === 'tree' ? ((h3 => models.cherry && h3 < 0.32 ? 'cherry' : 'oak')(hash(x * 5 + 2, y * 7 + 1))) : c.id;   // 야생 나무는 참나무 모델 하나를 크기만 바꿔 쓴다
  function sync() {
    const s = S(); objs.clear(); live = []; labels = []; anims = []; talls = []; const bk = [];
    const psig = Object.keys(s.ponds || {}).sort().join(';');
    if (psig !== pondSig) { const first = pondSig === null; pondSig = psig; if (!first) { buildHeights(); paintGround(); buildFence(); fieldSig = pathSig = null; decorSig = ''; } buildPondRim(); }      // 연못을 파거나 메우면 땅 높이와 색을 다시 만든다
    for (const [k, c] of Object.entries(s.cells)) {
      if (c.type === 'part') continue;                                   // 여러 칸짜리의 나머지 칸은 기준 칸에서 한 번에 그린다
      const [x, y] = k.split(',').map(Number), fp = R.footprint(c), wx = (x + fp / 2) * U, wz = (y + fp / 2) * U, g = new THREE.Group();
      g.position.set(wx, heightAt(wx, wz), wz);
      const jit = c.type === 'tree' || c.type === 'rock' || c.type === 'wild';
      if (jit) { g.position.x += (hash(x, y) - 0.5) * 0.6; g.position.z += (hash(y, x) - 0.5) * 0.6; }
      const kind = c.type === 'plant' && PLANTS[c.id].crop === 'log' ? 'treeplant' : c.type;
      if (c.type === 'decor' && FURNITURE[c.id].water) {      // 물 위 꾸밈: 다리는 이웃(다리 · 뭍)을 보고 방향을 정한다
        const isB = (nx, ny) => ['bridge', 'sbridge'].includes(s.cells[`${nx},${ny}`]?.id), conn = (nx, ny) => isB(nx, ny) ? 2 : R.inWorld(nx, ny) && R.tile(s, nx, ny) !== 'water' ? 1 : 0;
        const along = conn(x - 1, y) + conn(x + 1, y) >= conn(x, y - 1) + conn(x, y + 1) ? 'x' : 'z', ends = along === 'x' ? { a: isB(x - 1, y), b: isB(x + 1, y) } : { a: isB(x, y + 1), b: isB(x, y - 1) };
        const body = makeWaterItem(c.id, along, ends, x * 131 + y * 17); g.position.y = 0; g.add(body);
        if (SHADOWS) g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
        if (body.userData.tick) anims.push(body.userData.tick); else bk.push([g, k + JSON.stringify(c)]);
        objs.add(g); continue;
      }
      if (c.type === 'decor' && FURNITURE[c.id].code) {      // 조경 꾸밈(나무 · 생울타리 · 가로등 · 파고라 · 놀이터 · 나무집): 도형으로 그린다
        const nb = CONNECTS[c.id] ? (dx, dy) => s.cells[`${x + dx},${y + dy}`]?.id === c.id : undefined, body = makeLandItem(c.id, nb, x * 131 + y * 17);
        if (!CONNECTS[c.id]) body.rotation.y = (hash(x * 3, y * 7) - 0.5) * 0.8;      // 같은 나무를 늘어놓아도 조금씩 돌려 세운다
        g.add(body);
        if (SHADOWS) g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
        else if (body.userData.blob) { const b = new THREE.Mesh(blobGeo, blobMat); b.scale.setScalar(body.userData.blob); b.position.y = 0.04; g.add(b); }
        if (body.userData.tick) anims.push(body.userData.tick); else bk.push([g, k + JSON.stringify(c)]);
        objs.add(g); continue;
      }
      if (c.type === 'decor' && FURNITURE[c.id].city) {      // 도시 꾸밈(아파트 · 도로 · 고가 · 선로 · 역): 이웃을 보고 도형으로 그린다
        const body = FURNITURE[c.id].park ? makeParkItem(c.id, x * 131 + y * 17) : makeCityItem(c.id, (dx, dy) => s.cells[`${x + dx},${y + dy}`]?.id, x * 131 + y * 17); g.add(body);
        if (body.userData.tick) anims.push(body.userData.tick);      // 관람차 · 회전목마 · 하늘 물건의 움직임
        if (SHADOWS) g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
        else if (body.userData.blob) { const b = new THREE.Mesh(blobGeo, blobMat); b.scale.setScalar(body.userData.blob); b.position.y = 0.04; g.add(b); }
        if (body.userData.tall) talls.push({ g, body, x: wx, z: wz, a: 1 });
        else if (!body.userData.tick) bk.push([g, k + JSON.stringify(c)]);
        objs.add(g); continue;
      }
      if (c.type === 'decor' && FURNITURE[c.id].path) continue;         // 길은 buildPath 가 이어진 바닥으로 한 번에 깐다
      const garden = c.type === 'decor' && FURNITURE[c.id].garden, codeGarden = garden && (c.id === 'flowerbed' || c.id === 'fence');
      const want = c.type === 'decor' ? (FURN_H[c.id] || 1.1) * 0.55 : H[kind] * (jit ? 0.85 + hash(x + 9, y) * 0.3 : 1);
      const body = c.type === 'pot' ? makeBouquet(c.mix, H.pot) : garden && c.id === 'picnic' ? makePicnic() : garden && !codeGarden ? make(c.id, (FURN_H[c.id] || 1.1) * 0.55, FOOT.decor) : garden && c.id === 'fence' && models.picket ? make('picket', 0.5, 0.98) : garden ? (() => { const gg = makeGarden(c.id, 2, x * 31 + y * 17); gg.scale.setScalar(U / 2); return gg; })() : c.type === 'wild' ? standee(flowerTex, want) : make(spriteKey(c, x, y), want, FOOT[kind]);
      const h = codeGarden || c.id === 'picnic' ? 0.3 : body.userData.h ?? want;
      if (c.type === 'decor' && !garden && !body.isSprite) body.rotation.y = 0.5;      // 밖에 놓은 가구는 카메라 쪽으로 조금 돌려 세운다
      g.add(body);
      if (SHADOWS) g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
      if (BLOB[c.type] && !codeGarden && c.id !== 'picnic' && (!SHADOWS || body.isSprite)) { const b = new THREE.Mesh(blobGeo, blobMat); b.scale.setScalar(BLOB[c.type]); b.position.y = 0.04; g.add(b); }
      const mound = c.type === 'plant' ? makeMound() : null; if (mound) { mound.position.y = 0.03; mound.scale.setScalar(U / 2); mound.receiveShadow = mound.castShadow = SHADOWS; g.add(mound); }
      if (c.type === 'factory' || c.type === 'building') { const lb = labelSprite((c.type === 'factory' ? FACTORIES : BUILDINGS)[c.id].name); lb.position.y = h + 0.35; lb.visible = !st.tour; labels.push(lb); g.add(lb); }
      if (c.type !== 'plant' && c.type !== 'factory' && c.type !== 'wild' && !body.isSprite) bk.push([g, k + JSON.stringify(c)]);
      if (c.type === 'plant' || c.type === 'factory') { const gem = new THREE.Mesh(gemGeo, gemMat); gem.position.y = h + (c.type === 'factory' ? 0.5 : 0.2); gem.scale.setScalar(0.6); g.add(gem); live.push({ c, body, gem, h, g, x, y, mound, stage: -1, form: null, turn: hash(x * 3 + 1, y * 5 + 2) * 6.283 }); }
      objs.add(g);
    }
    bake(bk);
    if (trainG) scene.remove(trainG); trainG = makeTrains(s.cells, (x, y) => heightAt(x + 0.5, y + 0.5)); if (trainG) { scene.add(trainG); anims.push(trainG.userData.tick); }      // 이어진 선로 위를 도는 열차(멀리 있는 물체를 숨기는 objs 밖에 둔다: 열차 묶음의 원점은 0,0)
    refreshLive(); syncFog(); paintIfOwnedChanged(); buildDecor(); buildField(); buildPath(); syncPals();
  }
  // 묶어 그리기: 움직이지 않는 것(나무 · 바위 · 꾸밈 · 건물 · 도시)은 8칸 덩이마다 같은 재질끼리 한 몸으로 합쳐 그린다(그리기 횟수가 절반 아래로).
  // 원래 몸은 누르기(광선)에만 쓰고 그리지 않는다(층 1). 덩이마다 놓인 것(이웃 2칸 포함)이 그대로면 지난번에 합친 것을 다시 쓴다
  const BAKE_C = 8, batch = new THREE.Group(); scene.add(batch);
  let chunks = new Map(), bakeMs = 0;      // chunks: 덩이 → { sig, meshes }
  const bakeOk = (m) => m.isMesh && !m.isInstancedMesh && !m.isSkinnedMesh && !Array.isArray(m.material) && m.geometry?.attributes.position && !m.geometry.morphAttributes.position;
  function bake(list) {
    const t0 = performance.now(), per = new Map(), at = (k) => per.get(k) || (per.set(k, { items: [], sigs: [] }), per.get(k));
    for (const [g, sig] of list) {
      g.traverseVisible((m) => { if (bakeOk(m)) m.layers.set(1); });
      const tx = g.position.x / U, tz = g.position.z / U, cx = Math.floor(tx / BAKE_C), cz = Math.floor(tz / BAKE_C);
      at(`${cx},${cz}`).items.push(g);
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {      // 덩이 경계 2칸 안의 이웃도 덩이의 표에 넣는다(길 · 울타리가 이웃을 보고 모양을 바꾼다)
        const x0 = (cx + dx) * BAKE_C - 2.5, z0 = (cz + dz) * BAKE_C - 2.5;
        if (tx >= x0 && tx <= x0 + BAKE_C + 5 && tz >= z0 && tz <= z0 + BAKE_C + 5) at(`${cx + dx},${cz + dz}`).sigs.push(sig);
      }
    }
    let n = 0;
    for (const key of new Set([...per.keys(), ...chunks.keys()])) {
      const p = per.get(key), sig = p ? pondSig + '|' + p.sigs.sort().join(';') : null, old = chunks.get(key);
      if (old && old.sig === sig) continue;
      if (old) { for (const m of old.meshes) { m.geometry.dispose(); batch.remove(m); } chunks.delete(key); }
      if (!p) continue;
      chunks.set(key, { sig, meshes: p.items.length ? bakeChunk(key, p.items) : [] }); n++;
    }
    if (n) { bakeMs = Math.round(performance.now() - t0); lastLive = 0; }      // 거리로 숨기기를 곧 다시 한다
  }
  function bakeChunk(key, items) {
    const [cx, cz] = key.split(',').map(Number), buckets = new Map(), out = [];
    for (const g of items) {
      g.updateMatrixWorld(true);
      g.traverseVisible((m) => {
        if (!bakeOk(m)) return;
        const geo = m.geometry, bk = `${m.material.uuid}|${Object.keys(geo.attributes).sort().join()}|${geo.index ? 1 : 0}|${m.castShadow ? 1 : 0}`;
        let b = buckets.get(bk); if (!b) buckets.set(bk, b = { mat: m.material, cast: m.castShadow, recv: m.receiveShadow, geos: [] });
        const q = geo.clone(); for (const a of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(a)) q.deleteAttribute(a);
        q.groups = []; b.geos.push(q.applyMatrix4(m.matrixWorld));
      });
    }
    for (const b of buckets.values()) {
      let geo = null; try { geo = mergeGeometries(b.geos); } catch (e) { geo = null; }
      for (const q of b.geos) if (q !== geo) q.dispose();
      if (!geo) { console.warn('묶어 그리기 실패', b.mat.uuid); continue; }
      const m = new THREE.Mesh(geo, b.mat); m.castShadow = b.cast; m.receiveShadow = b.recv; m.matrixAutoUpdate = false;
      m.userData.c = new THREE.Vector2((cx + 0.5) * BAKE_C * U, (cz + 0.5) * BAKE_C * U); batch.add(m); out.push(m);
    }
    return out;
  }
  // 꾸밈(지나갈 수 있음): 시작 자리 옆의 우체통과 표지판, 풀밭 칸 모서리의 덤불
  let decorSig = '';
  function buildDecor() {
    const sig = ['mailbox', 'signpost', 'bush'].map((k) => models[k] ? 1 : 0).join('') + '|' + Object.keys(S().cells).length + '|' + (S().visit ? S().visit.kind + S().visit.id : ''); if (sig === decorSig) return; decorSig = sig; decor.clear();
    if (S().visit) return;      // 우체통과 덤불은 내 뜰에만
    const put = (key, wx, wz, h, ry = 0) => { if (!models[key]) return; const o = make(key, h); o.position.set(wx, heightAt(wx, wz), wz); o.rotation.y = ry; if (SHADOWS) o.traverse((m) => { if (m.isMesh) m.castShadow = true; }); decor.add(o); };
    const home = R.newGame(S().seed).pos;                 // 처음 서 있던 자리(둘레 한 칸은 비어 있다)
    put('mailbox', (home.x + 2.5) * U, (home.y - 1.5) * U, 0.6); put('signpost', (home.x - 1.5) * U, (home.y - 1.5) * U, 0.55);
    let n = 0;
    for (let y = 1; y < WORLD.h && n < 90; y++) for (let x = 1; x < WORLD.w && n < 90; x++) {      // 네 칸이 만나는 모서리에 놓아 칸을 가리지 않는다
      if (hash(x * 11 + 3, y * 7 + 5) > 0.045) continue;
      if ([[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([dx, dy]) => tAt(x + dx, y + dy) !== 'grass' || ['factory', 'building'].includes(S().cells[`${x + dx},${y + dy}`]?.type))) continue;
      put('bush', x * U, y * U, 0.38 + hash(x, y * 3) * 0.22, hash(y, x) * 6.28); n++;
    }
  }
  const GEM_NEAR = 6.5;                // 보석 표시가 보이는 거리(칸). 가장자리 1.5칸에서는 작아지며 사라진다
  function refreshLive() {
    const s = S();
    let grew = false; const near = (o) => st.tour ? 0 : Math.max(0, Math.min(1, (GEM_NEAR - Math.hypot(o.g.position.x - st.x, o.g.position.z - st.z)) / 1.5));
    for (const o of live) {
      if (o.c.type === 'plant') {
        // 크기는 처음부터 끝까지 조금씩 커지고, 모습은 씨앗 → 새싹 → 풀잎 → 꽃봉오리 → 개화 → 만개로 바뀐다
        const p = PLANTS[o.c.id], sg = R.stage(s, o.c), k = (0.26 + 0.74 * sg.g) * o.h;      // 새싹도 휴대폰 화면에서 보이게 4분의 1 크기에서 시작한다
        if (sg.i !== o.stage) {
          grew = true;
          if (o.form) { o.g.remove(o.form); o.form = null; }
          if (sg.i < 4) { o.form = plantStage(sg.i, p.crop === 'log', p.bud, o.c.id); o.form.rotation.y = o.turn; o.form.traverse((m) => { if (m.isMesh) m.castShadow = SHADOWS; }); o.g.add(o.form); }
          o.body.visible = sg.i >= 4;
          o.mound.visible = sg.i < 4 && !o.form.userData.model;      // 흙무더기: 싹이 흙에서 올라온 것으로 보이게 밑동을 덮는다(모델에는 흙이 들어 있다)
          if (o.stage >= 0 && !st.tour && Math.hypot((o.x + 0.5) * U - st.x, (o.y + 0.5) * U - st.z) < 16) pop(o.x, o.y, sg.name);      // 가까이 있는 식물이 다음 단계로 넘어가면 알려 준다
          o.stage = sg.i;
        }
        if (o.form) {
          const f = o.form, size = sg.i === 0 ? 0.8 * U / 2 : k;                    // 씨앗은 크기가 그대로다
          if (f.userData.model) { f.position.y = 0.03; f.scale.setScalar((sg.i === 0 ? 0.3 : k + 0.05) * f.userData.unit); }
          else { f.position.y = 0.03 + MOUND_TOP * 0.8 * U / 2; f.scale.setScalar(size); }
        }
        if (o.body.isSprite) o.body.scale.set(k, k, 1); else o.body.scale.setScalar(k * o.body.userData.unit);
        const n = sg.g >= 1 && !p.rare && !s.visit ? near(o) : 0; o.gem.visible = n > 0; if (n) o.gem.scale.setScalar(0.6 * n);      // 희귀 꽃은 거두지 않으니 보석 표시를 띄우지 않는다
      }
      else { const n = o.c.done > 0 ? near(o) : 0; o.gem.visible = n > 0; if (n) o.gem.scale.setScalar(0.6 * n); }
    }
    if (grew) buildField();      // 다 자라면 갈아 놓은 흙이 화단으로 바뀐다
  }
  let ownedSig = '';
  function paintIfOwnedChanged() { const sig = S().owned.join(',') + '|' + S().seed + '|' + R.seasonIndex(S()); if (sig !== ownedSig) { ownedSig = sig; paintGround(); buildFence(); } }
  // 울타리: 가진 땅과 남의 땅이 맞닿은 가장자리에 세운다(물가는 뺀다)
  const woodMat = new THREE.MeshLambertMaterial({ color: 0xf6f3ec });      // 참고 그림처럼 흰 나무 울타리
  const picketGeo = mergeGeometries([new THREE.BoxGeometry(0.075, 0.36, 0.028).translate(0, 0.18, 0), new THREE.ConeGeometry(0.053, 0.07, 4).rotateY(Math.PI / 4).scale(1, 1, 0.37).translate(0, 0.395, 0)]);
  const posts = new THREE.InstancedMesh(picketGeo, woodMat, 16000), rails = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.04, 0.03), woodMat, 16000);
  posts.castShadow = rails.castShadow = SHADOWS; scene.add(posts, rails);
  function buildFence() {
    const s = S(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), sc = new THREE.Vector3(); let np = 0, nr = 0;
    const post = (x, z, turn) => { if (np < 16000) { q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, turn ? Math.PI / 2 : 0); m.compose(p.set(x, heightAt(x, z) - 0.02, z), q, one); posts.setMatrixAt(np++, m); } };
    for (let y = 0; y < WORLD.h; y++) for (let x = 0; x < WORLD.w; x++) {
      if (!R.inLand(s, x, y)) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy; if (!R.inWorld(nx, ny) || R.owns(s, nx, ny) || tAt(nx, ny) === 'water') continue;
        const ex = (x + 0.5 + dx * 0.5) * U, ez = (y + 0.5 + dy * 0.5) * U, along = dx ? [0, 1] : [1, 0];      // 가장자리의 가운데와 방향
        for (let k = 0; k < 4; k++) { const f = (k + 0.5) / 4 - 0.5; post(ex + along[0] * U * f, ez + along[1] * U * f, !!dx); }      // 말뚝 4개
        const h = heightAt(ex, ez); q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, dx ? Math.PI / 2 : 0); sc.set(U, 1, 1);
        for (const hy of [0.11, 0.27]) if (nr < 16000) { m.compose(p.set(ex, h + hy, ez), q, sc); rails.setMatrixAt(nr++, m); }
      }
    }
    posts.count = np; rails.count = nr; posts.instanceMatrix.needsUpdate = rails.instanceMatrix.needsUpdate = true;
  }

  let syncT = 0;
  onModels(() => { clearTimeout(syncT); syncT = setTimeout(sync, 200); });      // 모델 수십 개가 잇달아 읽히므로 잠깐 모았다가 한 번에 다시 만든다
  // 떠오르는 글자: 거두거나 지었을 때 그 자리에서 올라가며 사라진다
  const pops = [];
  function pop(x, y, text) {
    const cv = document.createElement('canvas'), g = cv.getContext('2d'); g.font = 'bold 40px sans-serif'; cv.width = Math.ceil(g.measureText(text).width) + 20; cv.height = 56;
    g.font = 'bold 40px sans-serif'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = '#3a2c00'; g.strokeText(text, 10, 30); g.fillStyle = '#ffd866'; g.fillText(text, 10, 30);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); sp.renderOrder = 6; sp.scale.set(cv.width / 56 * 0.45, 0.45, 1);
    const wx = (x + 0.5) * U, wz = (y + 0.5) * U; sp.position.set(wx, heightAt(wx, wz) + 1.6, wz); scene.add(sp); pops.push({ sp, t: 0, y0: sp.position.y });
  }

  // ── 안 산 땅의 이름표(화면 위 HTML) ──
  const fogBox = box.querySelector('.fog3d'); let fogs = [];
  function syncFog() {
    const s = S(), p = R.regionPrice(s);
    if (s.visit) { fogs = []; fogBox.innerHTML = ''; return; }      // 구경하는 섬에는 살 땅이 없다
    fogs = REGIONS.map((r, i) => ({ r, i, st: R.regionState(s, i) })).filter((f) => f.st !== 'owned');
    fogBox.innerHTML = fogs.map((f) => `<div class="fog3 ${f.st}"><b>${f.r.name}</b>${f.st === 'open' ? `<button data-a="buyland" data-id="${f.i}" ${s.money < p ? 'disabled' : ''}>땅 사기 ${p}동전</button>` : '<small>맞닿은 땅부터</small>'}</div>`).join('');
    fogs.forEach((f, n) => { const b = R.regionBox(f.i); f.el = fogBox.children[n]; f.pos = new THREE.Vector3((b.x + b.w / 2) * U, 2.5, (b.y + b.h / 2) * U); });
  }

  // ── 캐릭터: 부품을 붙여 만들고 관절을 코드로 돌린다 ──
  const me = new THREE.Group(), mat = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
  const limb = (r, len, color, x, y) => { const pivot = new THREE.Group(); pivot.position.set(x, y, 0); const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 2, 6), mat(color)); m.position.y = -len / 2 - r * 0.5; pivot.add(m); me.add(pivot); return pivot; };
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.42, 3, 8), mat(0x3f7fb5)); torso.position.y = 0.98; me.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 10, 8), mat(0xf2c9a0)); head.position.y = 1.62; me.add(head);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.54, 0.05, 12), mat(0xe0a92e)); brim.position.y = 1.8; me.add(brim);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.22, 10), mat(0xc98f1f)); crown.position.y = 1.92; me.add(crown);
  const armL = limb(0.085, 0.42, 0xf2c9a0, -0.38, 1.3), armR = limb(0.085, 0.42, 0xf2c9a0, 0.38, 1.3);
  const legL = limb(0.1, 0.42, 0x5b4636, -0.14, 0.66), legR = limb(0.1, 0.42, 0x5b4636, 0.14, 0.66);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22 })); shadow.position.y = 0.03; me.add(shadow);
  me.scale.setScalar(ME_H / 1.95);      // 도형 캐릭터(키 약 1.95)와 읽어 올 모델을 함께 ME_H 로 줄인다
  scene.add(me);
  // 캐릭터: 뼈대와 걷기 동작이 든 정원사 모델을 읽으면 도형 부품 대신 쓴다. 서 있을 때는 걷기 동작의 첫 모습에서 멈춘다
  let fig = null;
  loadRigged('models/anim/gardener_walk.glb', (gl) => {
    fig = createWalker(gl, 1.95);      // 캐릭터 무리(me)를 통째로 줄이므로 여기서는 도형 캐릭터와 같은 키로 맞춘다
    fig.root.traverse((m) => { if (m.isSkinnedMesh) m.frustumCulled = false; if (m.isMesh) m.castShadow = SHADOWS; });
    shadow.visible = !SHADOWS;
    for (const c of me.children) if (c !== shadow) c.visible = false;
    me.add(fig.root);
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.9, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthTest: false })); ring.renderOrder = 4; scene.add(ring);
  const TAP_T = 0.45, tapRing = new THREE.Mesh(ring.geometry, new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0, depthTest: false })); tapRing.renderOrder = 5; tapRing.visible = false; scene.add(tapRing);      // 누른 칸에 잠깐 뜨는 노란 테
  const todoGeo = new THREE.RingGeometry(0.3, 0.42, 16).rotateX(-Math.PI / 2), todoMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false });
  const todos = new THREE.Group(); scene.add(todos);

  // ── 길 ── 길을 놓은 칸들은 한 덩이로 이어서 깐다. 바깥 모서리는 둥글게 깎고 꺾인 안쪽은 메워서 굽은 길처럼 보인다.
  // 무늬는 코드로 그린 그림 세 장(밝은 돌 · 흰 자갈 · 나무 데크)이고 월드 좌표에 맞춰 붙여서 칸 경계에서 끊기지 않는다.
  const rnd = (seed) => () => (seed = (Math.imul(seed, 1664525) + 1013904223) | 0, (seed >>> 0) / 4294967296);
  const PATH_TEX = {
    stone(g, n) {                       // 밝은 돌: 크기가 조금씩 다른 판석과 줄눈
      const G = 5, h2 = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); }, img = g.createImageData(n, n), px = img.data;
      const base = [[0xeb, 0xe4, 0xd6], [0xe2, 0xda, 0xcb], [0xf1, 0xec, 0xe1], [0xd9, 0xd0, 0xc0]], grout = [0xb7, 0xad, 0x9b];
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const gx = x / n * G, gz = y / n * G, ix = Math.floor(gx), iz = Math.floor(gz); let d1 = 9, d2 = 9, id = 0;
        for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) {
          const cx = ix + p, cz = iz + q, wx = ((cx % G) + G) % G, wz = ((cz % G) + G) % G, d = Math.hypot(gx - (cx + 0.2 + h2(wx, wz) * 0.6), gz - (cz + 0.2 + h2(wz + 9, wx + 4) * 0.6));
          if (d < d1) { d2 = d1; d1 = d; id = h2(wx + 2, wz + 7); } else if (d < d2) d2 = d;
        }
        const j = Math.min(1, (d2 - d1) / 0.07), c = base[Math.floor(id * 4) % 4], k = 1 + (id - 0.5) * 0.05 + (h2(x, y) - 0.5) * 0.03, o = (y * n + x) * 4;
        for (let i = 0; i < 3; i++) px[o + i] = Math.max(0, Math.min(255, (grout[i] + (c[i] * k - grout[i]) * j)));
        px[o + 3] = 255;
      }
      g.putImageData(img, 0, 0);
    },
    gravel(g, n) {                      // 흰 자갈: 잔돌을 겹겹이 뿌린다
      const r = rnd(7), cols = ['#f4f2ec', '#dedad0', '#ece8df', '#d6d1c6', '#f9f8f4', '#cfc8ba', '#e6e1d6'];
      g.fillStyle = '#d9d4c8'; g.fillRect(0, 0, n, n);
      for (let i = 0; i < 2600; i++) {
        const x = r() * n, y = r() * n, a = 2.2 + r() * 3.4, b = a * (0.65 + r() * 0.35), t = r() * 3.14, c = cols[Math.floor(r() * cols.length)];
        for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) {
          if (x + ox < -8 || x + ox > n + 8 || y + oy < -8 || y + oy > n + 8) continue;
          g.fillStyle = '#b9b2a3'; g.beginPath(); g.ellipse(x + ox + 0.8, y + oy + 1, a, b, t, 0, 7); g.fill();
          g.fillStyle = c; g.beginPath(); g.ellipse(x + ox, y + oy, a, b, t, 0, 7); g.fill();
        }
      }
    },
    deck(g, n) {                        // 나무 데크: 널 네 장. 널은 그림의 세로로 길다
      const r = rnd(3), cols = ['#c8a06d', '#bd9462', '#d0a976', '#c39a66'], w = n / 4;
      g.fillStyle = '#8a6846'; g.fillRect(0, 0, n, n);
      for (let i = 0; i < 4; i++) {
        g.fillStyle = cols[i]; g.fillRect(i * w + 2, 0, w - 4, n);
        for (let k = 0; k < 9; k++) { g.fillStyle = r() < 0.5 ? '#00000012' : '#ffffff14'; g.fillRect(i * w + 4 + r() * (w - 9), 0, 1 + r() * 1.5, n); }      // 나뭇결
        const jy = i % 2 ? n / 2 : 0; g.fillStyle = '#8a6846'; g.fillRect(i * w + 2, jy - 1.5, w - 4, 3); if (!jy) g.fillRect(i * w + 2, n - 1.5, w - 4, 1.5);      // 널 이음(한 장씩 어긋나게)
        g.fillStyle = '#6e5236'; for (const y of [jy + 9, jy + n / 2 - 9]) for (const x of [i * w + 11, (i + 1) * w - 11]) { g.beginPath(); g.arc(x, (y + n) % n, 2, 0, 7); g.fill(); }      // 못
      }
    },
    brick(g, n) {                       // 벽돌 광장: 붉은 벽돌을 두 장씩 가로 · 세로로 번갈아 엮는다(바구니 짜임)
      const r = rnd(11), cols = ['#b65a3f', '#c46a4b', '#a9523a', '#bd6247', '#cf7a58'], u = n / 8;
      g.fillStyle = '#d8cbb6'; g.fillRect(0, 0, n, n);
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) {
        const x = i * 2 * u, y = j * 2 * u, hor = (i + j) % 2 === 0;
        g.fillStyle = cols[Math.floor(r() * cols.length)];
        if (hor) g.fillRect(x + 1.5, y + k * u + 1.5, 2 * u - 3, u - 3); else g.fillRect(x + k * u + 1.5, y + 1.5, u - 3, 2 * u - 3);
      }
      for (let k = 0; k < 400; k++) { g.fillStyle = r() < 0.5 ? '#00000010' : '#ffffff12'; g.fillRect(r() * n, r() * n, 2, 2); }
    },
    tile(g, n) {                        // 무늬 타일: 밝은 돌 바탕에 회청색 마름모와 원 무늬
      const h = n / 2;
      g.fillStyle = '#ece6da'; g.fillRect(0, 0, n, n);
      for (const [x0, y0] of [[0, 0], [h, 0], [0, h], [h, h]]) {
        g.fillStyle = (x0 + y0) % n === 0 ? '#e6dfd1' : '#f2ede3'; g.fillRect(x0 + 2, y0 + 2, h - 4, h - 4);
        const cx = x0 + h / 2, cy = y0 + h / 2;
        g.fillStyle = '#8fa6b0'; g.beginPath(); g.moveTo(cx, cy - h * 0.36); g.lineTo(cx + h * 0.36, cy); g.lineTo(cx, cy + h * 0.36); g.lineTo(cx - h * 0.36, cy); g.closePath(); g.fill();
        g.fillStyle = '#f2ede3'; g.beginPath(); g.arc(cx, cy, h * 0.2, 0, 7); g.fill();
        g.fillStyle = '#c9905e'; g.beginPath(); g.arc(cx, cy, h * 0.09, 0, 7); g.fill();
      }
      g.fillStyle = '#c8bfae'; for (const v of [0, h, n]) { g.fillRect(v - 2, 0, 4, n); g.fillRect(0, v - 2, n, 4); }      // 줄눈
    },
  };
  const PATHS = ['stone', 'gravel', 'deck', 'brick', 'tile'], PATH_REP = { stone: 0.5, gravel: 1, deck: 1, brick: 1, tile: 0.5 };      // PATH_REP: 한 칸에 그림을 몇 번 붙이나
  const pathMats = PATHS.map((k) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; PATH_TEX[k](cv.getContext('2d'), 256);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return new THREE.MeshLambertMaterial({ map: t, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  });
  let pathMeshes = [], pathSig = '';
  function buildPath() {
    const s = S(), lay = new Map(); for (const [k, c] of Object.entries(s.cells)) if (c.type === 'decor' && FURNITURE[c.id].path) lay.set(k, FURNITURE[c.id].path);
    const sig = [...lay].map(([k, v]) => k + v[0]).sort().join(';'); if (sig === pathSig) return; pathSig = sig;
    for (const m of pathMeshes) { scene.remove(m); m.geometry.dispose(); } pathMeshes = [];
    if (!lay.size) return;
    const K = (x, y) => `${x},${y}`, has = (x, y) => lay.has(K(x, y)), dist = roundDist(has, 0.5, 0.3);
    const along = (x, y) => (has(x, y - 1) || has(x, y + 1)) && !has(x - 1, y) && !has(x + 1, y);      // 위아래로 뻗은 길인가(데크의 널을 길과 엇갈리게 놓으려고)
    const geos = patchGeos(tilesAround(lay.keys()), 12, (wx, wz) => dist(wx, wz) + 0.03, 0.03, (tx, ty, cx, cz) => {
      const o = has(tx, ty) ? [tx, ty] : nearestOf(has, tx, ty, cx, cz); if (!o) return null;
      const kind = lay.get(K(o[0], o[1])), rep = PATH_REP[kind], turn = kind === 'deck' && along(o[0], o[1]);
      return { g: PATHS.indexOf(kind), uv: (wx, wz, out) => { out[0] = (turn ? wz : wx) * rep / U; out[1] = (turn ? wx : wz) * rep / U; }, col: (wx, wz, d, c) => c.setScalar(1 - 0.1 * Math.max(0, Math.min(1, (d + 0.1) / 0.1))) };      // 가장자리는 조금 어둡게(경계석처럼)
    }, PATHS.length, true);
    geos.forEach((geo, i) => { if (!geo) return; const m = new THREE.Mesh(geo, pathMats[i]); m.receiveShadow = SHADOWS; m.renderOrder = 2; scene.add(m); pathMeshes.push(m); });
  }
  // 피크닉 돗자리: 빨강·흰 체크 천 한 장(코드)과 그 위의 바구니(모델)
  const picnicTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#fdf6f0' : '#e8604a'; g.fillRect(x * 8, y * 8, 8, 8); } const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return t; })();
  function makePicnic() {
    const g = new THREE.Group(), cloth = new THREE.Mesh(new THREE.PlaneGeometry(U * 0.9, U * 0.9).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: picnicTex }));
    cloth.position.y = 0.035; cloth.rotation.y = 0.15; cloth.receiveShadow = SHADOWS; g.add(cloth);
    if (models.basket) { const b = make('basket', 0.32, 0.36); b.position.set(U * 0.18, 0.035, -U * 0.15); b.rotation.y = -0.6; g.add(b); }
    return g;
  }

  // ── 정원 친구 ── 단계가 오르면 하나씩 와서 주인공 근처를 통통 뛰어다닌다. 걸을 수 있는 칸으로만 다닌다
  const pals = [];
  function syncPals() {
    const s = S(); if (s.visit) return;
    for (const p of PALS) {
      if (p.lv > s.level || !models['pal_' + p.id] || pals.some((q) => q.id === p.id)) continue;
      const o = make('pal_' + p.id, 0.5, 0.6); o.traverse((m) => { if (m.isMesh) m.castShadow = SHADOWS; });
      const a = pals.length * 2.1; scene.add(o);
      pals.push({ id: p.id, o, x: st.x + Math.cos(a) * 1.5, z: st.z + Math.sin(a) * 1.5, tx: st.x, tz: st.z, wait: 1 + pals.length, phase: a, face: 0 });
    }
  }
  function stepPals(dt) {
    for (const p of pals) {
      const far = Math.hypot(p.x - st.x, p.z - st.z);
      if (far > 12 || !passable(p.x, p.z)) { const bx = st.x - Math.sin(st.face) * 1.2, bz = st.z - Math.cos(st.face) * 1.2; [p.x, p.z] = passable(bx, bz) ? [bx, bz] : [st.x, st.z]; p.tx = p.x; p.tz = p.z; p.wait = 0.5; }      // 너무 멀어지거나 물·물건 위에 있으면 주인공 뒤(안 되면 주인공 자리)로 온다
      if (p.wait > 0) { p.wait -= dt; p.o.position.y = heightAt(p.x, p.z); }
      else {
        const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz), v = 1.3 * dt;
        if (d < 0.08) {                // 닿으면 잠깐 쉬었다가 주인공 둘레의 다른 곳으로
          p.wait = 0.8 + Math.random() * 2.4;
          for (let t = 0; t < 6; t++) { const a = Math.random() * 6.283, r = 1 + Math.random() * 3; const nx = st.x + Math.cos(a) * r, nz = st.z + Math.sin(a) * r; if (passable(nx, nz)) { p.tx = nx; p.tz = nz; break; } }
        } else {
          const nx = p.x + dx / d * Math.min(v, d), nz = p.z + dz / d * Math.min(v, d);
          if (passable(nx, nz)) { p.x = nx; p.z = nz; } else { p.tx = p.x; p.tz = p.z; }
          p.face = Math.atan2(dx, dz); p.phase += dt * 9;
          p.o.position.y = heightAt(p.x, p.z) + Math.abs(Math.sin(p.phase)) * 0.12;      // 통통 뛴다
        }
      }
      p.o.position.x = p.x; p.o.position.z = p.z;
      let da = p.face - p.o.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); p.o.rotation.y += da * Math.min(1, dt * 8);
      p.o.visible = Math.hypot(p.x - st.x, p.z - st.z) < FAR && S().visit?.kind !== 'sea';
    }
  }

  // ── 상태 ──
  const st = { x: 0, z: 0, face: 0, aim: 0, vx: 0, vz: 0, speed: 0, blend: 0, phase: 0, moving: false, swing: 0, yaw: 0.6, dist: 10, preview: null, queue: [], path: null, keys: new Set(), joy: { x: 0, y: 0 }, target: { x: 0, y: 0 }, paused: false, frames: 0, fps: 0, lock: false, keep: null, tour: null };
  function placeFromState() { const s = S(); if (!s.pos3) s.pos3 = { x: (s.pos.x + 0.5) * U, z: (s.pos.y + 0.5) * U }; st.x = s.pos3.x; st.z = s.pos3.z; st.queue = []; st.path = null; }
  const tileOf = (wx, wz) => [Math.floor(wx / U), Math.floor(wz / U)];
  /** 발의 높이: 다리 · 징검돌 위에서는 그 윗면 */
  function standY(wx, wz) { const [tx, ty] = tileOf(wx, wz), c = S().cells[`${tx},${ty}`], h = heightAt(wx, wz); return c?.type === 'decor' && FURNITURE[c.id]?.water && FURNITURE[c.id].walk ? Math.max(h, standHeight(c.id)) : h; }
  function passable(wx, wz) { for (const [dx, dz] of [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) { const [tx, ty] = tileOf(wx + dx * 0.6, wz + dz * 0.6); if (!R.walkable(S(), tx, ty)) return false; } return true; }
  function setQueueMarks() { todos.clear(); for (const q of st.queue) { const m = new THREE.Mesh(todoGeo, todoMat); m.scale.setScalar(U / 2); const wx = (q.x + 0.5) * U, wz = (q.y + 0.5) * U; m.position.set(wx, heightAt(wx, wz) + 0.08, wz); m.renderOrder = 4; todos.add(m); } }

  /** 한 박자: 걷기. 화면을 그릴 때마다 한 번 */
  function step(dt) {
    if (st.paused) return;
    const s = S(); let ix = st.joy.x, iy = st.joy.y;
    if (st.keys.has('left')) ix -= 1; if (st.keys.has('right')) ix += 1; if (st.keys.has('up')) iy += 1; if (st.keys.has('down')) iy -= 1;
    if (st.lock) ix = iy = 0;      // 낚시하는 동안은 걷지 않는다
    let vx = 0, vz = 0; const len = Math.hypot(ix, iy);
    if (len > 0.15) {                  // 손으로 걷기(카메라 기준)
      if (st.queue.length) { st.queue = []; st.path = null; setQueueMarks(); }
      const k = Math.min(1, len) / len, fx = -Math.sin(st.yaw), fz = -Math.cos(st.yaw), rx = Math.cos(st.yaw), rz = -Math.sin(st.yaw);
      vx = (rx * ix + fx * iy) * k; vz = (rz * ix + fz * iy) * k;
    } else if (st.queue.length) {      // 눌러 둔 곳으로 가기
      const q = st.queue[0];
      if (!st.path) st.path = R.path(s, { x: Math.floor(st.x / U), y: Math.floor(st.z / U) }, q.x, q.y) || [];
      while (st.path.length > 1 && clear(st.x, st.z, (st.path[1].x + 0.5) * U, (st.path[1].y + 0.5) * U)) st.path.shift();      // 곧게 갈 수 있으면 모서리를 건너뛴다
      if (st.path.length) {
        const w = st.path[0], dx = (w.x + 0.5) * U - st.x, dz = (w.y + 0.5) * U - st.z, d = Math.hypot(dx, dz);
        if (d < 0.12) st.path.shift(); else { vx = dx / d; vz = dz / d; if (d < SPEED * dt) { vx *= d / (SPEED * dt); vz *= d / (SPEED * dt); } }
      } else {
        st.queue.shift(); st.path = null; if (q.x !== Math.floor(st.x / U) || q.y !== Math.floor(st.z / U)) st.aim = Math.atan2((q.x + 0.5) * U - st.x, (q.y + 0.5) * U - st.z);
        setQueueMarks(); api.arrive(q.x, q.y);
      }
    }
    // 속도와 방향을 조금씩 따라가게 해서 뚝뚝 끊기지 않게 한다
    const ease = 1 - Math.exp(-dt * 14); st.vx += (vx - st.vx) * ease; st.vz += (vz - st.vz) * ease;
    st.speed = Math.hypot(st.vx, st.vz); st.moving = st.speed > 0.08;
    if (st.moving) {
      const nx = st.x + st.vx * SPEED * dt, nz = st.z + st.vz * SPEED * dt, auto = !!st.path;
      if (auto || passable(nx, st.z)) st.x = nx;
      if (auto || passable(st.x, nz)) st.z = nz;
      if (Math.hypot(vx, vz) > 0.05) st.aim = Math.atan2(vx, vz);
      st.phase += dt * 11 * st.speed;
    }
    let da = st.aim - st.face; da = Math.atan2(Math.sin(da), Math.cos(da)); st.face += da * (1 - Math.exp(-dt * 12));
    st.blend += ((st.moving ? 1 : 0) - st.blend) * (1 - Math.exp(-dt * 7));      // 걷기 동작을 서서히 켜고 끈다
    st.swing = Math.max(0, st.swing - dt * 3);
    const [tx, ty] = tileOf(st.x, st.z);
    s.pos3 = { x: st.x, z: st.z }; if (R.inWorld(tx, ty)) s.pos = { x: tx, y: ty };
    // 「하기」가 닿는 칸: 바로 앞 칸. 앞이 남의 땅이면 서 있는 칸
    const [fx2, fy2] = tileOf(st.x + Math.sin(st.face) * U * 0.85, st.z + Math.cos(st.face) * U * 0.85);
    st.target = R.owns(s, fx2, fy2) ? { x: fx2, y: fy2 } : { x: tx, y: ty };
  }
  function act() { if (!st.lock) api.arrive(st.target.x, st.target.y); }
  /** 두 점 사이를 곧게 걸어갈 수 있나(짧게 끊어 가며 본다) */
  function clear(x0, z0, x1, z1) { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 0.4); for (let i = 1; i <= n; i++) if (!passable(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n)) return false; return true; }
  function goTo(x, y) {
    const s = S(); if (!R.inWorld(x, y) || st.lock) return;
    if (!R.owns(s, x, y)) { api.toast('아직 사지 않은 땅입니다.', true); return; }
    const last = st.queue.at(-1); if (last && last.x === x && last.y === y) return;
    if (st.queue.length >= 30) { api.toast('할 일이 너무 많이 쌓였습니다.', true); return; }
    st.queue.push({ x, y }); setQueueMarks();
  }

  // ── 낚시 ── 낚싯대·줄·찌. 블럭을 맞출 때마다 찌가 쑥 들어가고(챔질), 다 맞추면 물고기가 줄을 타고 올라온다
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.04, 2.4, 6).translate(0, 1.2, 0), mat(0x8a5a2b)); rod.position.set(0.32, 1.0, 0.3); rod.rotation.x = 0.95; rod.visible = false; me.add(rod);
  const bob = new THREE.Group(); { const a = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), new THREE.MeshLambertMaterial({ color: 0xe8483a })), b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 6, 0, 6.3, 0, 1.3), new THREE.MeshLambertMaterial({ color: 0xffffff })), c = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 5), new THREE.MeshLambertMaterial({ color: 0x3a2c1a })); b.scale.setScalar(1.03); c.position.y = 0.16; bob.add(a, b, c); }
  bob.visible = false; scene.add(bob);
  const lineGeo = new THREE.BufferGeometry(); lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(36), 3));
  const fline = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })); fline.visible = false; fline.frustumCulled = false; scene.add(fline);
  const ripGeo = new THREE.RingGeometry(0.82, 1, 28).rotateX(-Math.PI / 2), rips = [];
  const fishSp = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false })); fishSp.visible = false; fishSp.renderOrder = 7; scene.add(fishSp);
  const fx = { on: false, dip: 0, pull: 0, land: 0, bx: 0, bz: 0 }, tip = new THREE.Vector3();
  function ripple(x, z, size = 1) { const m = new THREE.Mesh(ripGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false })); m.position.set(x, -0.17, z); m.scale.setScalar(0.1); scene.add(m); rips.push({ m, t: 0, size }); }
  function stepFishing(dt, now) {
    for (let i = rips.length - 1; i >= 0; i--) { const r = rips[i]; r.t += dt; r.m.scale.setScalar(0.15 + r.t * 1.3 * r.size); r.m.material.opacity = Math.max(0, 0.8 - r.t * 1.05); if (r.t > 0.78) { scene.remove(r.m); r.m.material.dispose(); rips.splice(i, 1); } }
    if (!fx.on) return;
    fx.dip = Math.max(0, fx.dip - dt * 2.2); fx.pull = Math.max(0, fx.pull - dt * 2.4);
    rod.rotation.x = 0.95 - Math.sin(fx.pull * Math.PI) * 0.6;
    bob.position.set(fx.bx, -0.2 + Math.sin(now / 420) * 0.025 - Math.sin(fx.dip * Math.PI) * 0.24, fx.bz); bob.rotation.z = Math.sin(now / 600) * 0.12;
    if (fx.land > 0) {                 // 물고기가 찌 자리에서 포물선을 그리며 주인공 머리 위로 올라와 매달린다
      fx.land = Math.min(1, fx.land + dt * 1.15); const t = fx.land, e = t * t * (3 - 2 * t), hy = heightAt(st.x, st.z) + 1.75;
      fishSp.position.set(fx.bx + (st.x + Math.sin(st.face) * 0.55 - fx.bx) * e, -0.2 + (hy + 0.2) * e + Math.sin(t * Math.PI) * 1.3, fx.bz + (st.z + Math.cos(st.face) * 0.55 - fx.bz) * e);
      fishSp.material.rotation = Math.sin(now / 90) * 0.25 * (1.2 - t);
      if (fx.again && t >= 1 && (fx.hold += dt) > 0.7) { fishSp.visible = false; bob.visible = true; fx.land = 0; fx.again = false; fx.pull = 1; ripple(fx.bx, fx.bz); }      // 판이 이어지면 물고기를 거두고 다시 드리운다
    }
    me.updateMatrixWorld(); tip.set(0, 2.4, 0); rod.localToWorld(tip);
    const p = lineGeo.attributes.position, end = fx.land > 0 ? fishSp.position : bob.position, sag = fx.land > 0 ? 0 : 0.3 * (1 - Math.sin(fx.pull * Math.PI));
    for (let i = 0; i < 12; i++) { const t = i / 11; p.setXYZ(i, tip.x + (end.x - tip.x) * t, tip.y + (end.y - tip.y) * t - Math.sin(t * Math.PI) * sag, tip.z + (end.z - tip.z) * t); }
    p.needsUpdate = true;
  }

  // ── 그리기 ──
  const camPos = new THREE.Vector3(), look = new THREE.Vector3(), v3 = new THREE.Vector3(); let camYaw = 0.6, camDist = 10, camPitch = 0.86, tourK = 0;
  const FOG0 = scene.fog.near, FOG1 = scene.fog.far, TOUR_PITCH = 1.0;      // 감상 모드는 조금 더 위에서 내려다본다
  let lastLive = 0, lastT = performance.now(), fpsT = lastT;
  function draw(now) { requestAnimationFrame(draw); if (!document.hidden && !document.body.classList.contains('newsmode')) frame(now); }      // 화면이 가려지거나 정보수집 탭이면 그리지 않는다(배터리)
  function frame(now) {
    if (st.paused) return;
    const dt = Math.max(0, Math.min(0.1, (now - lastT) / 1000)); lastT = now; st.frames++;
    step(dt);      // 걷기도 그리는 박자에 맞춰 옮긴다(예전처럼 1초에 30번 따로 옮기면 60번 그리는 화면과 어긋나 뚝뚝 끊겨 보인다)
    if (now - fpsT > 1000) { st.fps = Math.round(st.frames * 1000 / (now - fpsT)); st.frames = 0; fpsT = now; }
    const y = standY(st.x, st.z);
    me.position.set(st.x, y, st.z); me.rotation.y = st.face;
    const sw = st.moving ? Math.sin(st.phase) * 0.7 : 0, work = st.swing > 0 ? -Math.sin(st.swing * Math.PI) * 1.5 : 0;
    legL.rotation.x = sw; legR.rotation.x = -sw; armL.rotation.x = -sw + work; armR.rotation.x = sw + work;
    torso.position.y = 0.98 + (st.moving ? Math.abs(Math.sin(st.phase)) * 0.04 : 0);
    if (fig) fig.update(dt, st.speed * SPEED / ME_H, st.blend, st.swing > 0 ? Math.sin(st.swing * Math.PI) * 0.3 : 0);      // 발걸음을 움직이는 빠르기에 맞춘다. 멈추면 걷기 동작이 서서히 빠져 선 자세로 돌아간다(walker.js)
    const pv = st.preview, rn = pv ? pv.n : 1, rx = pv ? pv.x : st.target.x, ry = pv ? pv.y : st.target.y;      // 지을 것을 들었으면 차지할 칸 전체를 보여 준다
    const twx = (rx + rn / 2) * U, twz = (ry + rn / 2) * U; ring.position.set(twx, heightAt(twx, twz) + 0.07, twz); ring.scale.setScalar(U / 2 * rn);
    ring.material.color.setHex(pv && !pv.ok ? 0xff6b5a : 0xffffff);
    if (st.tap) { st.tap.t -= dt; const a = Math.max(0, st.tap.t / TAP_T), wx = (st.tap.x + 0.5) * U, wz = (st.tap.y + 0.5) * U; tapRing.visible = a > 0; tapRing.position.set(wx, heightAt(wx, wz) + 0.09, wz); tapRing.scale.setScalar(U / 2 * (1.3 - a * 0.3)); tapRing.material.opacity = a; if (a <= 0) st.tap = null; }
    // 따라갈 점 하나만 부드럽게 옮기고 카메라는 그 점에서 늘 같은 각도·거리에 둔다(카메라 자리만 늦게 따라가면 보는 각도가 흔들려 화면이 출렁인다)
    const tr = st.tour, pWant = tr ? TOUR_PITCH : 0.86, slow = tr || tourK > 0.02;      // 감상 모드로 드나들 때는 천천히 미끄러지듯 옮긴다
    if (tr) v3.set(tr.x, heightAt(tr.x, tr.z) + 0.5, tr.z); else v3.set(st.x, y + 0.5, st.z);
    if (camPos.lengthSq() === 0) { look.copy(v3); camYaw = st.yaw; camDist = st.dist; camPitch = pWant; }
    else { look.lerp(v3, 1 - Math.exp(-dt * (tr?.drag ? 30 : slow ? 4.5 : 9))); camYaw += (st.yaw - camYaw) * (1 - Math.exp(-dt * (slow ? 6 : 16))); camDist += (st.dist - camDist) * (1 - Math.exp(-dt * (slow ? 4.5 : 10))); camPitch += (pWant - camPitch) * (1 - Math.exp(-dt * 4.5)); }
    tourK += ((tr ? 1 : 0) - tourK) * (1 - Math.exp(-dt * 4.5)); if (!tr && tourK < 0.002) tourK = 0;
    scene.fog.near = FOG0 + tourK * camDist * 1.3; scene.fog.far = FOG1 + tourK * camDist * 2.6;      // 멀리 물러나도 뜰이 안개에 묻히지 않게
    const p = camPitch;                // 내려다보는 각도
    ring.visible = !tr; todos.visible = !tr;
    camPos.set(look.x + Math.sin(camYaw) * Math.cos(p) * camDist, look.y - 0.5 + Math.sin(p) * camDist, look.z + Math.cos(camYaw) * Math.cos(p) * camDist);
    cam.position.copy(camPos); cam.lookAt(look);
    sun.target.position.set(Math.round(look.x / 2) * 2, 0, Math.round(look.z / 2) * 2); sun.position.copy(sun.target.position).add(SUN_OFF);      // 그림자 범위는 2칸씩만 옮긴다(조금씩 계속 옮기면 그림자 가장자리가 자글거린다)
    stepPals(dt); stepFishing(dt, now);
    if (now - lastLive > 400) { lastLive = now; refreshLive(); const cx = tr ? look.x : st.x, cz = tr ? look.z : st.z, far = tr ? camDist * 0.8 + 14 : FAR; for (const o of objs.children) o.visible = Math.hypot(o.position.x - cx, o.position.z - cz) < far; for (const o of decor.children) o.visible = Math.hypot(o.position.x - cx, o.position.z - cz) < far; for (const o of batch.children) o.visible = Math.hypot(o.userData.c.x - cx, o.userData.c.y - cz) < far + BAKE_C * 0.71; }
    for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t += dt; p.sp.position.y = p.y0 + p.t * 1.6; p.sp.material.opacity = Math.max(0, 1 - p.t / 1.0); if (p.t > 1.0) { scene.remove(p.sp); p.sp.material.map.dispose(); p.sp.material.dispose(); pops.splice(i, 1); } }
    for (const a of anims) a(now / 1000);
    if (talls.length) {      // 높은 건물이 카메라와 주인공 사이에 있으면 반투명하게(감상 모드에서는 그대로)
      const cx = cam.position.x - st.x, cz = cam.position.z - st.z, cl = Math.hypot(cx, cz) || 1, ux = cx / cl, uz = cz / cl;
      for (const o of talls) {
        const vx = o.x - st.x, vz = o.z - st.z, along = vx * ux + vz * uz, perp = Math.abs(vx * uz - vz * ux);
        const want = !st.tour && along > 0.4 && along < cl && perp < o.body.userData.tall.r ? 0.28 : 1;
        if (Math.abs(want - o.a) > 0.01) { o.a += (want - o.a) * 0.2; o.body.userData.fade(o.a); }
      }
    }
    for (const o of live) if (o.gem.visible) { o.gem.rotation.y = now / 500; o.gem.position.y += Math.sin(now / 300 + o.h) * 0.002; }
    const w = box.clientWidth, h = box.clientHeight;
    for (const f of fogs) { v3.copy(f.pos).project(cam); const on = v3.z < 1 && Math.abs(v3.x) < 1.15 && Math.abs(v3.y) < 1.15; f.el.style.display = on ? '' : 'none'; if (on) f.el.style.transform = `translate(-50%,-50%) translate(${(v3.x + 1) / 2 * w}px,${(1 - v3.y) / 2 * h}px)`; }
    renderer.render(scene, cam);
  }

  // ── 조작 ──
  const KEY = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' };
  window.addEventListener('keydown', (e) => {
    if (st.paused || e.target.closest?.('input,textarea')) return;
    if (KEY[e.key]) { st.keys.add(KEY[e.key]); e.preventDefault(); }
    else if (e.key === ' ' || e.key === 'Enter') { if (!e.repeat && !e.target.closest?.('button')) { act(); e.preventDefault(); } }
    else if (e.key === 'q' || e.key === 'Q') st.yaw += 0.4; else if (e.key === 'e' || e.key === 'E') st.yaw -= 0.4;
  });
  window.addEventListener('keyup', (e) => { if (KEY[e.key]) st.keys.delete(KEY[e.key]); });
  window.addEventListener('blur', () => st.keys.clear());
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let drag = null; ray.layers.enableAll();      // 묶어 그린 것의 원래 몸(층 1)도 누를 수 있게
  /** 누른 곳의 칸. 나무·건물처럼 서 있는 것을 누르면 그것이 선 칸, 아니면 땅의 칸 */
  function pickTile() {
    for (const h of ray.intersectObjects([ground, objs, decor], true)) {
      let top = null, seen = true; for (let q = h.object; q; q = q.parent) { if (!q.visible) seen = false; if (q.parent === objs || q.parent === decor) top = q; }
      if (seen) return top ? tileOf(top.position.x, top.position.z) : tileOf(h.point.x, h.point.z);
    }
    return null;
  }
  /** 땅을 누르면 걷지 않고 그 칸에 바로 일을 한다. 걷기는 조이스틱·방향키로만 한다 */
  function touch(x, y) {
    const s = S(); if (!R.inWorld(x, y) || st.lock) return;
    if (!R.owns(s, x, y)) { api.toast('아직 사지 않은 땅입니다.', true); return; }
    const wx = (x + 0.5) * U, wz = (y + 0.5) * U; if (!st.moving && Math.hypot(wx - st.x, wz - st.z) > 0.4) st.aim = Math.atan2(wx - st.x, wz - st.z);      // 서 있을 때는 누른 쪽을 돌아본다
    st.tap = { x, y, t: TAP_T }; api.arrive(x, y);
  }
  const cv = renderer.domElement; cv.style.touchAction = 'none';
  const clampDist = (d) => st.tour ? Math.max(8, Math.min(st.tour.max, d)) : Math.max(5, Math.min(22, d));
  const touches = new Map(); let pinch = null;      // 두 손가락: 벌리고 오므리면 당기고 밀고, 비틀면 돌린다
  const pinchOf = () => { const [a, b] = [...touches.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x) }; };
  cv.addEventListener('pointerdown', (e) => {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); cv.setPointerCapture(e.pointerId);
    if (touches.size === 2) { pinch = { ...pinchOf(), dist: st.dist, yaw: st.yaw }; drag = null; }
    else if (touches.size === 1) drag = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, id: e.pointerId };
  });
  cv.addEventListener('pointermove', (e) => {
    if (!touches.has(e.pointerId)) return; touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && touches.size === 2) { const now = pinchOf(); st.dist = clampDist(pinch.dist * pinch.d / Math.max(20, now.d)); let da = now.a - pinch.a; da = Math.atan2(Math.sin(da), Math.cos(da)); st.yaw = pinch.yaw - da; return; }
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 10) return;
    drag.moved = true;
    if (st.tour) {      // 손가락을 따라 땅이 움직인다
      const k = camDist * 2 * Math.tan(cam.fov * Math.PI / 360) / (cv.clientHeight || 1), dx = (e.clientX - drag.lx) * k, dy = (e.clientY - drag.ly) * k / Math.sin(camPitch), cs = Math.cos(camYaw), sn = Math.sin(camYaw), b = st.tour.b;
      st.tour.x = Math.max(b.x0, Math.min(b.x1, st.tour.x - cs * dx - sn * dy)); st.tour.z = Math.max(b.z0, Math.min(b.z1, st.tour.z + sn * dx - cs * dy)); st.tour.drag = true;
    } else st.yaw -= (e.clientX - drag.lx) * 0.006;
    drag.lx = e.clientX; drag.ly = e.clientY;
  });
  const lift = (e) => {
    const had = touches.delete(e.pointerId); if (touches.size < 2) pinch = null; if (st.tour) st.tour.drag = false;
    if (!had || !drag || drag.id !== e.pointerId) return; const tap = !drag.moved && e.type === 'pointerup'; drag = null; if (!tap) return;
    const r = cv.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam); const t = pickTile(); if (t && !st.lock) touch(t[0], t[1]);
  };
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
  cv.addEventListener('wheel', (e) => { st.dist = clampDist(st.dist + Math.sign(e.deltaY) * (st.tour ? st.dist * 0.08 : 1.5)); e.preventDefault(); }, { passive: false });
  // 조이스틱
  const joy = box.querySelector('.joy'), knob = joy.querySelector('i'); let jid = null;
  const setJoy = (e) => { const r = joy.getBoundingClientRect(), R0 = r.width / 2; let dx = (e.clientX - r.left - R0) / R0, dy = (e.clientY - r.top - R0) / R0; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } st.joy.x = dx; st.joy.y = -dy; knob.style.transform = `translate(${dx * 32}px,${dy * 32}px)`; };
  joy.addEventListener('pointerdown', (e) => { jid = e.pointerId; joy.setPointerCapture(jid); setJoy(e); e.preventDefault(); });
  joy.addEventListener('pointermove', (e) => { if (e.pointerId === jid) setJoy(e); });
  const endJoy = (e) => { if (e.pointerId === jid) { jid = null; st.joy.x = st.joy.y = 0; knob.style.transform = ''; } };
  joy.addEventListener('pointerup', endJoy); joy.addEventListener('pointercancel', endJoy);

  // 감상 모드에서 땅 한 곳(가운데 cx·cz, 반너비 hw·hh)이 화면에 다 들어오는 가장 가까운 거리
  const tcam = new THREE.PerspectiveCamera(), tv = new THREE.Vector3();
  function fitDist(cx, cz, hw, hh, yaw, pitch) {
    const cy = heightAt(cx, cz); tcam.fov = cam.fov; tcam.aspect = cam.aspect; tcam.near = 0.5; tcam.far = 600; tcam.updateProjectionMatrix();
    const fits = (d) => {
      tcam.position.set(cx + Math.sin(yaw) * Math.cos(pitch) * d, cy + Math.sin(pitch) * d, cz + Math.cos(yaw) * Math.cos(pitch) * d); tcam.lookAt(cx, cy + 0.5, cz); tcam.updateMatrixWorld(); tcam.matrixWorldInverse.copy(tcam.matrixWorld).invert();
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const up of [0, 2]) { tv.set(cx + sx * hw, cy + up, cz + sz * hh).project(tcam); if (Math.abs(tv.x) > 0.97 || tv.y > 0.94 || tv.y < -0.84) return false; }      // 아래쪽은 돌아가기 단추 자리를 남긴다
      return true;
    };
    let lo = 8, hi = 240; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (fits(m)) hi = m; else lo = m; }
    return hi;
  }
  function resize() { const w = box.clientWidth || 1, h = box.clientHeight || 1; renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 58 : 46; cam.updateProjectionMatrix(); }      // 세로 화면은 좌우가 좁아서 넓게 본다
  new ResizeObserver(resize).observe(box);

  function reset() { pondSig = null; for (const m of batch.children) m.geometry.dispose(); batch.clear(); chunks = new Map(); buildHeights(); ownedSig = ''; decorSig = ''; fieldSig = pathSig = null; scatterTufts(); placeFromState(); camPos.set(0, 0, 0); sync(); }
  reset(); resize(); requestAnimationFrame(draw);

  return {
    sync, reset, act, goTo, touch, refreshLive, pop,
    get _dbg() { return { scene, objs, decor, renderer }; },
    /** 일을 했을 때만 몸을 숙인다(그냥 걸어가 멈출 때는 숙이지 않는다) */
    swing() { st.swing = 1; },
    setPaused(v) { st.paused = v; if (v) { st.keys.clear(); st.queue = []; st.path = null; setQueueMarks(); } else { lastT = performance.now(); resize(); } },
    zoom(d) { st.dist = clampDist(st.dist + d); },
    /** 감상 모드: 지금 선 땅 한 곳이 다 보이게 카메라를 물리고 걷기·일하기를 잠근다. 끄면 보던 자리로 돌아온다 */
    tour(on) {
      if (!!on === !!st.tour) return;
      if (!on) { st.yaw = st.tour.keep.yaw; st.dist = st.tour.keep.dist; st.tour = null; st.lock = false; for (const l of labels) l.visible = true; lastLive = 0; return; }
      if (st.lock || st.paused || fx.on) return;
      const s = S(), tile = tileOf(st.x, st.z), rb = R.regionBox(R.regionOf(tile[0], tile[1])), cx = (rb.x + rb.w / 2) * U, cz = (rb.y + rb.h / 2) * U;
      const b = { x0: cx, x1: cx, z0: cz, z1: cz }; for (const i of s.owned || []) { const q = R.regionBox(i); b.x0 = Math.min(b.x0, q.x * U + 4); b.x1 = Math.max(b.x1, (q.x + q.w) * U - 4); b.z0 = Math.min(b.z0, q.y * U + 4); b.z1 = Math.max(b.z1, (q.y + q.h) * U - 4); }
      const yaw = cam.aspect < 1 ? Math.round(st.yaw / (Math.PI / 2)) * (Math.PI / 2) : st.yaw;      // 세로 화면은 땅을 반듯하게 놓아야 가장 크게 보인다
      const fit = fitDist(cx, cz, rb.w * U / 2, rb.h * U / 2, yaw, TOUR_PITCH);
      st.tour = { x: cx, z: cz, b, fit, max: Math.min(150, fit * 1.8), keep: { yaw: st.yaw, dist: st.dist }, drag: false };
      st.lock = true; st.yaw = yaw; st.dist = fit; st.vx = st.vz = 0; st.joy.x = st.joy.y = 0; st.keys.clear(); st.queue = []; st.path = null; setQueueMarks();
      for (const l of labels) l.visible = false; lastLive = 0;
    },
    get touring() { return !!st.tour; },
    /** 주인공이 선 칸 */
    get standing() { const [x, y] = tileOf(st.x, st.z); return { x, y }; },
    turn(d) { st.yaw += d; },
    /** 지을 것의 차지할 칸을 보여 준다. null 이면 끈다 */
    preview(v) { st.preview = v; },
    clearQueue() { st.queue = []; st.path = null; setQueueMarks(); },
    /** 낚시터 보기: 카메라와 서는 방향을 맞추고 걷기를 잠근다. null 이면 푼다 */
    view(v) {
      if (v) { if (!st.keep) st.keep = { yaw: st.yaw, dist: st.dist }; st.lock = true; st.yaw = v.yaw; st.dist = v.dist; st.face = st.aim = v.face ?? 0; st.vx = st.vz = 0; st.joy.x = st.joy.y = 0; st.keys.clear(); st.queue = []; st.path = null; setQueueMarks(); camPos.set(0, 0, 0); }
      else { st.lock = false; if (st.keep) { st.yaw = st.keep.yaw; st.dist = st.keep.dist; st.keep = null; } }
    },
    /** 낚싯대를 들고 찌를 던진다(끄면 거둔다) */
    fishing(on) { fx.on = on; rod.visible = bob.visible = fline.visible = on; fishSp.visible = false; fx.land = fx.dip = fx.pull = 0; fx.again = false; if (on) { fx.bx = st.x + Math.sin(st.face) * 2.9; fx.bz = st.z + Math.cos(st.face) * 2.9; fx.pull = 1; ripple(fx.bx, fx.bz); } },
    /** 챔질: 낚싯대를 채고 찌가 쑥 들어간다. n: 한 번에 맞은 줄 수 */
    strike(n = 1) { if (!fx.on) return; st.swing = 0.55; fx.dip = 1; fx.pull = 1; ripple(fx.bx, fx.bz, 0.8 + 0.35 * n); },
    /** 낚아 올림: 물고기 그림(img/<key>.webp)이 줄을 타고 올라온다 */
    land(key, again = false) { if (!fx.on) return; fx.again = again; fx.hold = 0; const m = tex(key); fishSp.material.map = m; fishSp.material.needsUpdate = true; fishSp.scale.set(1.25, 1.25, 1); fishSp.position.set(fx.bx, -0.2, fx.bz); fishSp.visible = true; bob.visible = false; fx.land = 0.001; fx.pull = 1; st.swing = 1; ripple(fx.bx, fx.bz, 1.8); ripple(fx.bx, fx.bz, 1.1); },
    /** 놓침: 찌가 떠오르고 줄이 늘어진다 */
    miss() { if (!fx.on) return; fx.dip = 1; ripple(fx.bx, fx.bz, 1.6); },
    /** 「하기」가 닿는 칸 */
    get target() { return st.target; },
    get info() { return { fps: st.fps, x: st.x, z: st.z, target: st.target, queue: st.queue.length, objects: objs.children.length, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, models: Object.keys(models), pals: pals.map((p) => p.id), figure: !!fig, walk: !!fig?.ok, decor: decor.children.length, batch: batch.children.length, bakeMs, lock: st.lock, fishing: fx.on, yaw: st.yaw, dist: st.dist }; },
    /** 시험·점검용: 화면을 한 번 그려 그림으로 돌려준다 */
    shot() { renderer.render(scene, cam); return renderer.domElement.toDataURL('image/jpeg', 0.8); },
    /** 시험용: 화면이 가려져 그리기가 멈춘 곳에서도 n장을 손으로 넘긴다 */
    step(n = 30) { let t = lastT; for (let i = 0; i < n; i++) frame(t += 33); lastT = performance.now(); },
  };
}
