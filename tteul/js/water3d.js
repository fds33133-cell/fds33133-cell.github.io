// 뜰과 공방 3D — 물 위에 놓는 꾸밈(다리 · 돌다리 · 징검돌 · 물줄기 분수 · 나룻배). 모두 three.js 도형으로 그린다(내려받은 모델 없음).
// 돌려주는 물체의 원점은 칸 가운데, y=0 은 세상의 높이 0(물 표면은 WATER_Y). 한 칸 = 1.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const WATER_Y = -0.2;              // world3d.js 의 물 판 높이와 같다
export const DECK_Y = 0.14;               // 다리 바닥(밟는 높이)
export const STEP_Y = -0.1;               // 징검돌 윗면(밟는 높이)
/** 그 꾸밈 위에 섰을 때 발의 높이 */
export const standHeight = (id) => id === 'stepstone' ? STEP_Y : DECK_Y;

const mats = {};
const M = (c, o = {}) => mats[c + JSON.stringify(o)] ||= new THREE.MeshLambertMaterial({ color: c, ...o });
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (rt, rb, h, x, y, z, n = 10) => new THREE.CylinderGeometry(rt, rb, h, n).translate(x, y, z);
const mesh = (geos, color, o) => new THREE.Mesh(mergeGeometries(geos), M(color, o));
const rnd = (seed) => () => (seed = (Math.imul(seed, 1664525) + 1013904223) | 0, (seed >>> 0) / 4294967296);
const BOTTOM = -0.7;                      // 기둥이 내려가는 깊이(물 밑 땅보다 깊게)

/**
 * id: 꾸밈 이름. along: 'x' 또는 'z'(다리가 놓인 방향). ends: 다리 끝이 이웃 다리와 이어지는가 { a: 앞쪽(-), b: 뒤쪽(+) }. seed: 모양을 조금씩 다르게
 * 돌려주는 물체의 userData.tick(t초) 가 있으면 매 장면 부른다(물줄기 · 나룻배의 움직임).
 */
export function makeWaterItem(id, along = 'x', ends = {}, seed = 1) {
  const g = new THREE.Group(), r = rnd(seed * 7919 + 13);
  if (id === 'bridge' || id === 'sbridge') {
    const stone = id === 'sbridge', W = stone ? 0.74 : 0.66, top = DECK_Y;
    const deck = [], rail = [], post = [], legs = [];
    if (stone) {
      deck.push(box(1.0, 0.16, W, 0, top - 0.08, 0));                                      // 판석 바닥
      for (const s of [-1, 1]) rail.push(box(1.0, 0.2, 0.09, 0, top + 0.1, s * (W / 2 - 0.045)), box(1.0, 0.04, 0.13, 0, top + 0.22, s * (W / 2 - 0.045)));      // 낮은 난간 벽과 갓돌
      legs.push(box(0.26, top - 0.16 - BOTTOM, W * 0.9, 0, (top - 0.16 + BOTTOM) / 2, 0));      // 가운데 교각
      g.add(mesh(deck, 0xe2dacb), mesh(rail, 0xd6cdbd), mesh(legs, 0xc9bfad));
      const joint = mesh([box(0.012, 0.165, W + 0.01, -0.25, top - 0.08, 0), box(0.012, 0.165, W + 0.01, 0.25, top - 0.08, 0)], 0xb7ad9b); g.add(joint);      // 판석 이음
    } else {
      for (let i = 0; i < 6; i++) deck.push(box(0.15, 0.06, W, -0.42 + i * 0.168, top - 0.03, 0));      // 널 여섯 장(다리 방향과 엇갈리게)
      for (const s of [-1, 1]) {
        rail.push(box(1.0, 0.045, 0.05, 0, top + 0.3, s * (W / 2 - 0.02)), box(1.0, 0.035, 0.04, 0, top + 0.16, s * (W / 2 - 0.02)));
        for (const e of [-1, 1]) if (!(e < 0 ? ends.a : ends.b) || e > 0) post.push(box(0.07, 0.36, 0.07, e * 0.465, top + 0.15, s * (W / 2 - 0.02)));      // 이어진 쪽은 기둥을 한 번만
        legs.push(cyl(0.055, 0.06, top - BOTTOM, 0, (top + BOTTOM) / 2, s * (W / 2 - 0.08), 8));
      }
      legs.push(box(0.08, 0.08, W, 0, top - 0.1, 0));      // 가로보
      g.add(mesh(deck, 0xc8a06d), mesh(rail, 0xf6f3ec), mesh(post, 0xf6f3ec), mesh(legs, 0x8a6846));
    }
    if (along === 'z') g.rotation.y = Math.PI / 2;
  } else if (id === 'stepstone') {
    const geos = [];
    for (const [x, z, s] of [[-0.24, -0.2, 0.2], [0.04, 0.06, 0.23], [0.28, 0.27, 0.18]]) {
      const rr = s * (0.9 + r() * 0.2); geos.push(cyl(rr * 0.92, rr * 1.12, STEP_Y - BOTTOM, x + (r() - 0.5) * 0.06, (STEP_Y + BOTTOM) / 2, z + (r() - 0.5) * 0.06, 9).scale(1, 1, 0.82 + r() * 0.2));
    }
    g.add(mesh(geos, 0xddd5c6)); g.rotation.y = r() * Math.PI;
  } else if (id === 'jet') {
    const ring = mesh([new THREE.TorusGeometry(0.34, 0.06, 6, 20).rotateX(Math.PI / 2).translate(0, WATER_Y + 0.03, 0), cyl(0.07, 0.09, 0.22, 0, WATER_Y, 0, 8)], 0xe2dacb); g.add(ring);
    const jetMat = new THREE.MeshLambertMaterial({ color: 0xeaf7ff, transparent: true, opacity: 0.72, emissive: 0x335566 });
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.05, 1, 8).translate(0, 0.5, 0), jetMat); jet.position.y = WATER_Y + 0.08; g.add(jet);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 6), jetMat); g.add(crown);
    const falls = []; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, f = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), jetMat); f.userData.a = a; g.add(f); falls.push(f); }
    const splash = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.2, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false })); splash.position.y = WATER_Y + 0.02; g.add(splash);
    const ph = r() * 6;
    g.userData.tick = (t) => {
      const h = 0.95 + Math.sin(t * 2.1 + ph) * 0.08; jet.scale.y = h; crown.position.y = WATER_Y + 0.08 + h; crown.scale.setScalar(1 + Math.sin(t * 7 + ph) * 0.12);
      for (const f of falls) { const k = ((t * 0.9 + f.userData.a / 6.28) % 1), d = 0.06 + k * 0.3; f.position.set(Math.cos(f.userData.a) * d, WATER_Y + 0.08 + h * (1 - k * k), Math.sin(f.userData.a) * d); }
      const s = (t * 0.8 + ph) % 1; splash.scale.setScalar(1 + s * 1.6); splash.material.opacity = 0.5 * (1 - s);
    };
  } else if (id === 'boat') {
    const sh = new THREE.Shape(); sh.moveTo(-0.42, 0); sh.quadraticCurveTo(-0.38, 0.2, 0, 0.2); sh.quadraticCurveTo(0.3, 0.2, 0.46, 0); sh.quadraticCurveTo(0.3, -0.2, 0, -0.2); sh.quadraticCurveTo(-0.38, -0.2, -0.42, 0);
    const hull = new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 2, curveSegments: 12 }).rotateX(-Math.PI / 2).translate(0, -0.05, 0);
    const inner = new THREE.ShapeGeometry(sh, 12).rotateX(-Math.PI / 2).scale(0.86, 1, 0.8).translate(0, 0.1, 0);
    const b = new THREE.Group();
    b.add(new THREE.Mesh(hull, M(0xf6f3ec)), new THREE.Mesh(inner, M(0xb98a55)));
    b.add(mesh([box(0.08, 0.04, 0.34, -0.12, 0.13, 0), box(0.08, 0.04, 0.3, 0.16, 0.13, 0)], 0xc8a06d));      // 앉을 널 둘
    const oar = mesh([cyl(0.012, 0.012, 0.7, 0, 0, 0, 5).rotateZ(Math.PI / 2 - 0.25).rotateY(0.5), box(0.14, 0.01, 0.06, 0.33, -0.08, 0.17)], 0xb98a55); oar.position.set(0.02, 0.16, 0.12); b.add(oar);
    b.position.y = WATER_Y + 0.02; g.add(b); g.rotation.y = r() * Math.PI * 2;
    const ph = r() * 6;
    g.userData.tick = (t) => { b.position.y = WATER_Y + 0.02 + Math.sin(t * 1.3 + ph) * 0.012; b.rotation.z = Math.sin(t * 1.1 + ph) * 0.03; b.rotation.x = Math.sin(t * 0.9 + ph * 2) * 0.025; };
  }
  return g;
}
