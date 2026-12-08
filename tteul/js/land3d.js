// 뜰과 공방 3D — 조경과 쉬는 곳(기획안 ③, 2026-12-08). 꾸밈 나무 4종 · 생울타리 · 가로등 · 파고라 · 미끄럼틀 · 그네 · 나무집.
// 모두 three.js 도형으로 그린다(내려받은 모델 없음). 돌려주는 물체의 원점은 칸 가운데 바닥, 한 칸 = 1.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const mats = {};
const M = (c, o = {}) => mats[c + JSON.stringify(o)] ||= new THREE.MeshLambertMaterial({ color: c, ...o });
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (rt, rb, h, x, y, z, n = 8) => new THREE.CylinderGeometry(rt, rb, h, n).translate(x, y, z);
const cone = (r, h, x, y, z, n = 8) => new THREE.ConeGeometry(r, h, n).translate(x, y, z);
const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, d = 1) => new THREE.IcosahedronGeometry(r, d).scale(sx, sy, sz).translate(x, y, z);
const flat = (g) => (g.deleteAttribute('normal'), g.deleteAttribute('uv'), g);      // 잎 덩이는 면을 깎아 낮은 다각형 느낌으로
const mesh = (geos, color, o) => new THREE.Mesh(mergeGeometries(geos.filter(Boolean)), M(color, o));
const leafy = (geos, color) => { const g = mergeGeometries(geos.map((x) => flat(x.index ? x.toNonIndexed() : x))); g.computeVertexNormals(); return new THREE.Mesh(g, M(color, { flatShading: true })); };
const rnd = (seed) => () => (seed = (Math.imul(seed, 1664525) + 1013904223) | 0, (seed >>> 0) / 4294967296);
const BARK = 0x7a5537, BARK_D = 0x5e412b, WHITE = 0xf6f3ec;

/** 이웃과 이어지는 꾸밈인가(생울타리 · 파고라) */
export const CONNECTS = { hedge: 1, pergola: 1 };

/**
 * id: 꾸밈 이름. nb(dx, dy): 그 방향 이웃 칸에 같은 꾸밈이 있는가(이어지는 꾸밈만). seed: 모양을 조금씩 다르게.
 * userData.h: 높이(이름표 · 그림자용), userData.blob: 바닥 그림자 반지름, userData.tick(t초): 매 장면 부른다(그네).
 */
export function makeLandItem(id, nb = () => false, seed = 1) {
  const g = new THREE.Group(), r = rnd(seed * 7919 + 31), R = (a, b) => a + r() * (b - a);
  let h = 1, blob = 0.3;
  const trunk = (top, rad = 0.07) => g.add(mesh([cyl(rad * 0.75, rad, top, 0, top / 2, 0, 7)], BARK));
  if (id === 'fir') {                         // 구상나무: 짙은 청록 원뿔을 네 겹 쌓는다
    trunk(0.5, 0.08); const L = [];
    for (let i = 0; i < 4; i++) { const w = 0.56 - i * 0.12, y = 0.42 + i * 0.36; L.push(cone(w, 0.62 - i * 0.06, 0, y + 0.3, 0, 9).rotateY(i * 0.4 + r())); }
    g.add(leafy(L, 0x3d6e52)); g.add(leafy([cone(0.13, 0.2, 0, 1.98, 0, 7)], 0x4d8262)); h = 2.1; blob = 0.48;
  } else if (id === 'bloomtree' || id === 'maple') {      // 흰 꽃나무 · 단풍나무: 갈라진 줄기 위에 둥근 잎 덩이 여럿
    trunk(0.9, 0.08); g.add(mesh([cyl(0.035, 0.05, 0.5, 0, 0, 0, 6).rotateZ(0.6).translate(-0.14, 0.95, 0), cyl(0.035, 0.05, 0.45, 0, 0, 0, 6).rotateZ(-0.55).translate(0.14, 1.0, 0.03)], BARK));
    const cols = id === 'maple' ? [0xd9532c, 0xe8793a, 0xc63f26] : [WHITE, 0xf5eee4, 0xf1dfe2], L = [[], [], []];
    const spots = [[0, 1.45, 0, 0.5], [-0.33, 1.25, 0.05, 0.36], [0.33, 1.3, -0.05, 0.38], [0.05, 1.3, 0.3, 0.34], [-0.05, 1.32, -0.3, 0.34], [0, 1.72, 0.02, 0.32]];
    spots.forEach(([x, y, z, s], i) => L[i % 3].push(ball(s * R(0.92, 1.08), x, y, z, 1, 0.82, 1)));
    L.forEach((l, i) => l.length && g.add(leafy(l, cols[i])));
    if (id === 'bloomtree') { const dots = []; for (let i = 0; i < 22; i++) { const a = r() * 6.28, b = R(0.1, 1.4), rr = R(0.42, 0.55); dots.push(ball(0.045, Math.cos(a) * Math.sin(b) * rr, 1.45 + Math.cos(b) * rr * 0.82, Math.sin(a) * Math.sin(b) * rr, 1, 1, 1, 0)); } g.add(mesh(dots, 0xf2b6c4)); }      // 꽃술처럼 분홍 점
    h = 2.0; blob = 0.55;
  } else if (id === 'shrub') {                // 둥근 관목: 낮고 둥근 잎 덩이 셋
    g.add(leafy([ball(0.3, 0, 0.27, 0, 1, 0.85, 1), ball(0.22, -0.2, 0.2, 0.12, 1, 0.85, 1), ball(0.22, 0.2, 0.2, -0.08, 1, 0.85, 1)], 0x5f9a48));
    g.add(leafy([ball(0.16, 0.05, 0.43, 0.04, 1, 0.8, 1)], 0x74b05a)); h = 0.6; blob = 0.38;
  } else if (id === 'hedge') {                // 생울타리: 이웃 생울타리 쪽으로 이어진다
    const T = 0.52, W = 0.42, body = [box(W, T, W, 0, T / 2, 0)], top = [ball(0.24, 0, T, 0, 1, 0.45, 1)];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (nb(dx, dy)) { body.push(box(dx ? 0.5 : W, T, dy ? 0.5 : W, dx * 0.25, T / 2, dy * 0.25)); top.push(ball(0.2, dx * 0.3, T, dy * 0.3, dx ? 1.6 : 1, 0.45, dy ? 1.6 : 1)); }
    g.add(leafy(body, 0x4a8a3e)); g.add(leafy(top, 0x5b9c4a)); h = 0.62; blob = 0;
  } else if (id === 'streetlight') {               // 가로등: 검푸른 기둥과 따뜻한 빛의 등
    g.add(mesh([cyl(0.12, 0.15, 0.1, 0, 0.05, 0), cyl(0.035, 0.045, 1.5, 0, 0.8, 0), cyl(0.06, 0.06, 0.06, 0, 1.55, 0), cone(0.19, 0.16, 0, 1.92, 0, 6), cyl(0.012, 0.012, 0.1, 0, 2.03, 0), box(0.22, 0.03, 0.22, 0, 1.6, 0)], 0x2f4a48));
    const glass = new THREE.Mesh(cyl(0.11, 0.08, 0.24, 0, 1.73, 0, 6), M(0xffe9b0, { emissive: 0xffc35a, emissiveIntensity: 0.85 })); g.add(glass);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffd27a, transparent: true, opacity: 0.55, depthWrite: false })); halo.position.y = 1.73; halo.scale.setScalar(0.75); g.add(halo);
    h = 2.05; blob = 0.18;
  } else if (id === 'pergola') {              // 파고라(등나무 그늘): 흰 기둥 위 들보 · 살, 늘어진 보랏빛 꽃. 이웃 파고라와 한 지붕으로 이어진다
    const Y = 1.28, E = (dx, dy) => nb(dx, dy), posts = [], wood = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) if ((sx > 0 || !E(-1, 0)) && (sz > 0 || !E(0, -1))) posts.push(box(0.09, Y, 0.09, sx * 0.43, Y / 2, sz * 0.43));
    const ox = (E(-1, 0) ? 0 : 0.04) + (E(1, 0) ? 0 : 0.04), oz = (E(0, -1) ? 0 : 0.04) + (E(0, 1) ? 0 : 0.04);      // 이웃이 없는 끝만 조금 내민다
    for (const sz of [-1, 1]) wood.push(box(1 + ox, 0.08, 0.07, ((E(1, 0) ? 0 : 0.04) - (E(-1, 0) ? 0 : 0.04)) / 2, Y + 0.04, sz * 0.43));      // 들보
    for (let i = 0; i < 5; i++) wood.push(box(0.05, 0.05, 1 + oz, -0.4 + i * 0.2, Y + 0.105, ((E(0, 1) ? 0 : 0.04) - (E(0, -1) ? 0 : 0.04)) / 2));      // 살
    g.add(mesh(posts, WHITE), mesh(wood, 0xece6da));
    const leaves = [[], []];
    for (let i = 0; i < 14; i++) leaves[i % 2].push(ball(R(0.11, 0.16), R(-0.45, 0.45), Y + R(0.12, 0.2), R(-0.45, 0.45), 1.25, 0.7, 1.25));      // 살 위를 덮은 덩굴 잎
    // 늘어진 꽃송이(등나무 꽃차례): 작은 꽃 방울이 아래로 갈수록 작아지며 이어진다. 위는 연보라, 끝은 짙은 보라 꽃봉오리
    const blooms3 = [[], [], []];
    for (let i = 0; i < 20; i++) {
      const x = R(-0.42, 0.42), z = R(-0.42, 0.42), n = 5 + Math.floor(r() * 3), sway = R(-0.02, 0.02);
      let y = Y + 0.02;
      for (let j = 0; j < n; j++) {
        const t = j / (n - 1), rad = 0.056 - t * 0.034;
        blooms3[t < 0.34 ? 0 : t < 0.75 ? 1 : 2].push(ball(rad, x + sway * j + (j % 2 ? 0.012 : -0.012), y - rad, z + (j % 2 ? -0.01 : 0.01), 1, 0.9, 1, 0));
        y -= rad * 1.55;
      }
    }
    g.add(leafy(leaves[0], 0x6c9f4d), leafy(leaves[1], 0x7fb35a), leafy(blooms3[0], 0xd2c0f0), leafy(blooms3[1], 0xb196e0), leafy(blooms3[2], 0x8a68c6)); h = 1.45; blob = 0;
  } else if (id === 'slide') {                // 미끄럼틀: 사다리 · 발판 · 노란 미끄럼판
    const P = 0.85;
    g.add(mesh([box(0.06, P + 0.3, 0.06, -0.38, (P + 0.3) / 2, -0.2), box(0.06, P + 0.3, 0.06, -0.38, (P + 0.3) / 2, 0.2), box(0.06, P + 0.3, 0.06, -0.06, (P + 0.3) / 2, -0.2), box(0.06, P + 0.3, 0.06, -0.06, (P + 0.3) / 2, 0.2)], 0xd9553b));      // 기둥
    g.add(mesh([box(0.38, 0.06, 0.46, -0.22, P, 0)], 0x4f8fc9));      // 발판
    const rungs = []; for (let i = 1; i < 5; i++) rungs.push(box(0.04, 0.04, 0.4, -0.45, i * P / 5, 0)); rungs.push(box(0.04, P + 0.05, 0.04, -0.45, (P + 0.05) / 2, -0.2), box(0.04, P + 0.05, 0.04, -0.45, (P + 0.05) / 2, 0.2)); g.add(mesh(rungs, 0xf0e6d2));
    g.add(mesh([box(0.36, 0.05, 0.03, -0.22, P + 0.22, -0.22), box(0.36, 0.05, 0.03, -0.22, P + 0.22, 0.22)], 0xd9553b));      // 난간
    const run = 0.78, len = Math.hypot(run, P - 0.1), ang = Math.atan2(P - 0.1, run), chute = [box(len, 0.04, 0.34, 0, 0, 0), box(len, 0.1, 0.03, 0, 0.05, -0.17), box(len, 0.1, 0.03, 0, 0.05, 0.17)].map((q) => q.rotateZ(-ang).translate(-0.03 + run / 2, (P + 0.1) / 2 + 0.02, 0));      // 발판 끝에서 땅까지 완만하게
    chute.push(box(0.2, 0.04, 0.34, run - 0.03 + 0.08, 0.1, 0)); g.add(mesh(chute, 0xf2c14e)); h = 1.2; blob = 0.45;
  } else if (id === 'swing') {                // 그네: ㅅ자 기둥 둘과 가로대, 흔들리는 의자 둘
    const T = 1.25, frame = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) frame.push(cyl(0.035, 0.035, T + 0.05, 0, 0, 0, 6).rotateX(sz * 0.22).translate(sx * 0.45, T / 2, sz * 0.14));
    frame.push(cyl(0.04, 0.04, 1.0, 0, 0, 0, 8).rotateZ(Math.PI / 2).translate(0, T, 0)); g.add(mesh(frame, 0x4f8fc9));
    const ticks = [];
    for (const [sx, col, ph] of [[-0.22, 0xd9553b, 0], [0.22, 0xf2c14e, 1.7]]) {
      const pivot = new THREE.Group(); pivot.position.set(sx, T, 0);
      pivot.add(mesh([cyl(0.008, 0.008, T - 0.35, -0.09, -(T - 0.35) / 2, 0, 4), cyl(0.008, 0.008, T - 0.35, 0.09, -(T - 0.35) / 2, 0, 4)], 0x6e5236));
      pivot.add(mesh([box(0.26, 0.04, 0.14, 0, -(T - 0.35), 0)], col)); g.add(pivot);
      ticks.push((t) => { pivot.rotation.x = Math.sin(t * 1.6 + ph) * 0.32; });
    }
    g.userData.tick = (t) => ticks.forEach((f) => f(t)); h = 1.3; blob = 0.5;
  } else if (id === 'treehouse') {            // 나무집: 굵은 참나무 위 작은 집과 사다리(들어가지는 않는 꾸밈)
    trunk(1.55, 0.17); g.add(mesh([cyl(0.05, 0.08, 0.6, 0, 0, 0, 6).rotateZ(0.9).translate(-0.3, 1.25, 0.05), cyl(0.05, 0.08, 0.55, 0, 0, 0, 6).rotateZ(-0.8).translate(0.3, 1.35, -0.05)], BARK));
    const L = [[], []]; [[0, 2.45, 0, 0.62], [-0.55, 2.1, 0.2, 0.42], [0.55, 2.15, -0.1, 0.44], [0.1, 2.2, -0.5, 0.42], [-0.15, 2.15, 0.5, 0.4], [0.35, 2.7, 0.2, 0.38]].forEach(([x, y, z, s], i) => L[i % 2].push(ball(s * R(0.92, 1.08), x, y, z, 1, 0.8, 1)));
    g.add(leafy(L[0], 0x5f9a48), leafy(L[1], 0x6fae53));
    const F = 1.3; g.add(mesh([box(0.95, 0.07, 0.8, 0.05, F, 0.12)], 0x8a6846));      // 마루
    g.add(mesh([box(0.62, 0.48, 0.52, 0.05, F + 0.28, 0.08)], 0xe9d8b4));      // 벽
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.36, 4).rotateY(Math.PI / 4).scale(1.25, 1, 1.05).translate(0.05, F + 0.7, 0.08), M(0xc4503c)); g.add(roof);
    g.add(mesh([box(0.16, 0.26, 0.02, 0.15, F + 0.17, 0.35), box(0.14, 0.12, 0.02, -0.12, F + 0.32, 0.35)], 0x5e412b));      // 문 · 창
    g.add(mesh([box(0.95, 0.04, 0.03, 0.05, F + 0.2, 0.52), box(0.04, 0.2, 0.04, -0.42, F + 0.1, 0.52), box(0.04, 0.2, 0.04, 0.52, F + 0.1, 0.52)], 0xf0e6d2));      // 난간
    const lad = [box(0.03, F, 0.03, 0.42, F / 2, 0.62), box(0.03, F, 0.03, 0.62, F / 2, 0.62)]; for (let i = 1; i < 6; i++) lad.push(box(0.2, 0.025, 0.025, 0.52, i * F / 6, 0.62)); g.add(mesh(lad, 0xb08a5c));
    h = 3.0; blob = 0.7;
  } else return null;
  g.userData.h = h; g.userData.blob = blob;
  return g;
}

let glow;
function glowTex() {      // 등 둘레의 부드러운 빛(코드로 그린 원)
  if (glow) return glow;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(0.4, 'rgba(255,220,150,0.45)'); gr.addColorStop(1, 'rgba(255,210,120,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
  glow = new THREE.CanvasTexture(cv); glow.colorSpace = THREE.SRGBColorSpace; return glow;
}
