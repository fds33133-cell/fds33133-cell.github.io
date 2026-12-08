// 뜰과 공방 3D — 하늘과 놀이공원(기획안 ⑤, 2026-12-08). 애드벌룬 · 열기구 · 비행기, 관람차 · 회전목마 · 매표소.
// 모두 three.js 도형으로 그린다(내려받은 모델 없음). 특정 놀이공원 · 게임의 놀이기구 모양을 본뜨지 않는다.
// 돌려주는 물체의 원점은 차지한 칸들의 가운데 바닥, 한 칸 = 1. userData.tick(t초) 를 매 장면 부른다.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const mats = {};
const M = (c, o = {}) => mats[c + JSON.stringify(o)] ||= new THREE.MeshLambertMaterial({ color: c, ...o });
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (rt, rb, h, x, y, z, n = 10) => new THREE.CylinderGeometry(rt, rb, h, n).translate(x, y, z);
const mesh = (geos, color, o) => new THREE.Mesh(mergeGeometries(geos.filter(Boolean)), M(color, o));
const between = (a, b, r, n = 6) => {      // a 에서 b 까지 잇는 가는 막대
  const d = new THREE.Vector3().subVectors(b, a), g = new THREE.CylinderGeometry(r, r, d.length(), n);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
};
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** 세로 줄무늬 둥근 몸(열기구 · 회전목마 지붕): profile 은 [반지름, 높이] 점들 */
function stripes(profile, n, cols) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y)), g = new THREE.Group();
  for (let i = 0; i < n; i++) g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 3, (i / n) * Math.PI * 2, Math.PI * 2 / n), M(cols[i % cols.length], { flatShading: true, side: THREE.DoubleSide })));
  return g;
}

export const SKY_Y = { adballoon: 4.2, hotair: 5.2, plane: 9 };      // 하늘 물건이 뜨는 높이

/** id: 꾸밈 이름, seed: 모양 · 움직임을 조금씩 다르게. userData.h · blob · tall 은 city3d.js 와 같은 뜻 */
export function makeParkItem(id, seed = 1) {
  const g = new THREE.Group(), ph = (seed % 97) * 0.13; let h = 0.5, blob = 0.25, tick = null;
  if (id === 'adballoon') {                       // 애드벌룬: 땅에 박은 말뚝에서 줄이 올라가 둥근 풍선과 세로 현수막
    const Y = SKY_Y.adballoon, top = new THREE.Group();
    g.add(mesh([box(0.16, 0.18, 0.16, 0, 0.09, 0)], 0x7a5537));
    top.add(mesh([new THREE.IcosahedronGeometry(0.55, 2).scale(1, 1.08, 1)], 0xe8553f, { flatShading: true }));
    top.add(mesh([cyl(0.08, 0.14, 0.12, 0, -0.6, 0, 8)], 0xf2c14e));
    top.add(mesh([box(0.34, 1.0, 0.02, 0, -1.25, 0)], 0xf7f3ec), mesh([box(0.36, 0.06, 0.03, 0, -0.74, 0), box(0.36, 0.06, 0.03, 0, -1.76, 0)], 0xe8553f), mesh([box(0.2, 0.2, 0.025, 0, -1.1, 0), box(0.2, 0.2, 0.025, 0, -1.4, 0)], 0x4f8fc9));      // 현수막(글자 대신 무늬)
    top.position.y = Y; g.add(top);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 4), M(0x6e5236)); g.add(rope);
    const foot = V(0, 0.18, 0), up = V(0, 1, 0), d = V(0, 0, 0);
    const pull = () => { d.set(top.position.x, top.position.y - 0.6, 0).sub(foot); rope.position.copy(foot).addScaledVector(d, 0.5); rope.scale.y = d.length(); rope.quaternion.setFromUnitVectors(up, d.normalize()); };      // 줄은 길이 1짜리를 늘이고 돌려 잇는다
    pull();
    tick = (t) => { top.position.y = Y + Math.sin(t * 0.8 + ph) * 0.12; top.position.x = Math.sin(t * 0.37 + ph) * 0.18; top.rotation.z = -top.position.x * 0.25; pull(); };
    h = 0.4; blob = 0.15;
  } else if (id === 'hotair') {                   // 열기구: 줄무늬 풍선과 바구니가 매어 둔 자리 위에서 천천히 맴돈다
    const Y = SKY_Y.hotair, top = new THREE.Group();
    g.add(mesh([cyl(0.05, 0.06, 0.4, 0, 0.2, 0, 6), cyl(0.18, 0.18, 0.04, 0, 0.02, 0, 10)], 0x8a6846));      // 매어 두는 말뚝
    const env = stripes([[0.02, -0.1], [0.3, 0.05], [0.62, 0.5], [0.78, 1.0], [0.74, 1.45], [0.5, 1.8], [0.02, 1.92]], 12, [0xe8553f, 0xf2c14e, 0x4f8fc9, 0xf7f3ec]);
    top.add(env);
    top.add(mesh([box(0.36, 0.26, 0.36, 0, -0.65, 0)], 0xa77b4f), mesh([box(0.4, 0.04, 0.4, 0, -0.51, 0)], 0x7a5537));
    const ropes = []; for (const [x, z] of [[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]]) ropes.push(between(V(x, -0.5, z), V(x * 0.9, -0.08, z * 0.9), 0.008, 4)); top.add(mesh(ropes, 0x6e5236));
    top.position.y = Y; g.add(top);
    tick = (t) => { const a = t * 0.12 + ph; top.position.set(Math.cos(a) * 0.9, Y + Math.sin(t * 0.5 + ph) * 0.25, Math.sin(a) * 0.9); top.rotation.y = t * 0.05; };
    h = 0.5; blob = 0.2;
  } else if (id === 'plane') {                    // 비행기: 바람자루가 선 자리를 가운데로 뜰 위를 크게 돈다(작게)
    g.add(mesh([cyl(0.025, 0.03, 0.9, 0, 0.45, 0, 6)], 0xdedcd5), mesh([cyl(0.09, 0.04, 0.34, 0, 0, 0, 8).rotateZ(Math.PI / 2).translate(0.2, 0.82, 0)], 0xe8793a), mesh([cyl(0.06, 0.03, 0.12, 0, 0, 0, 8).rotateZ(Math.PI / 2).translate(0.42, 0.82, 0)], 0xf7f3ec));
    const p = new THREE.Group(), body = new THREE.Group(); p.add(body);
    body.add(mesh([cyl(0.09, 0.06, 0.9, 0, 0, 0, 10).rotateZ(Math.PI / 2), new THREE.SphereGeometry(0.09, 10, 8).translate(-0.45, 0, 0)], 0xf7f3ec));
    body.add(mesh([box(0.22, 0.03, 1.1, -0.08, 0.02, 0), box(0.14, 0.03, 0.44, 0.38, 0.04, 0), box(0.14, 0.2, 0.03, 0.4, 0.13, 0)], 0x4f8fc9));
    body.add(mesh([box(0.5, 0.04, 0.185, -0.05, -0.02, 0)], 0xe8553f));
    const prop = mesh([box(0.02, 0.36, 0.05, 0, 0, 0)], 0x3e4f5c); prop.position.x = -0.55; body.add(prop);
    body.scale.setScalar(0.8); g.add(p);
    const R = 7, Y = SKY_Y.plane;
    tick = (t) => { const a = t * 0.16 + ph; p.position.set(Math.cos(a) * R, Y + Math.sin(t * 0.3) * 0.3, Math.sin(a) * R); p.rotation.set(0, Math.PI / 2 - a, 0); body.rotation.x = 0.35; prop.rotation.x = t * 30; };
    h = 1; blob = 0.12;
  } else if (id === 'ticket') {                   // 매표소: 작은 칸막이 집, 줄무늬 차양, 창
    g.add(mesh([box(0.7, 0.7, 0.6, 0, 0.35, 0)], 0xf7f3ec), mesh([box(0.36, 0.26, 0.03, 0, 0.45, 0.31)], 0x3e4f5c), mesh([box(0.5, 0.05, 0.16, 0, 0.3, 0.37)], 0xd9c7a8));
    const aw = []; for (let i = 0; i < 6; i++) aw.push(box(0.13, 0.04, 0.3, -0.33 + i * 0.13, 0.78 - 0.0, 0.42)); g.add(mesh(aw.filter((_, i) => i % 2 === 0), 0xe8553f), mesh(aw.filter((_, i) => i % 2 === 1), 0xf7f3ec));
    g.add(mesh([cyl(0.0, 0.5, 0.3, 0, 0.88, 0, 4).rotateY(Math.PI / 4)], 0xe8553f, { flatShading: true }), mesh([new THREE.SphereGeometry(0.05, 8, 6).translate(0, 1.06, 0)], 0xf2c14e));
    h = 1.1; blob = 0.4;
  } else if (id === 'carousel') {                 // 회전목마(3×3): 둥근 마루 위 기둥에 매단 탈것들이 오르내리며 돈다
    const rot = new THREE.Group();
    g.add(mesh([cyl(1.32, 1.36, 0.16, 0, 0.08, 0, 24)], 0xd9c7a8), mesh([cyl(0.14, 0.14, 1.6, 0, 0.9, 0, 10)], 0xf2c14e));
    rot.add(mesh([cyl(1.22, 1.22, 0.06, 0, 0.19, 0, 24)], 0xf2ead8));
    const roof = stripes([[1.38, 0], [1.2, 0.25], [0.6, 0.55], [0.05, 0.72]], 12, [0xe8553f, 0xf7f3ec]); roof.position.y = 1.62; rot.add(roof);
    rot.add(mesh([cyl(1.38, 1.38, 0.12, 0, 1.56, 0, 24)], 0x4f8fc9), mesh([new THREE.SphereGeometry(0.09, 8, 6).translate(0, 2.4, 0)], 0xf2c14e));
    const riders = [], cols = [0xf7f3ec, 0xe8a0b4, 0x9cc7e6, 0xf2c14e, 0xb9d98c, 0xd9b38c];
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2, x = Math.cos(a) * 0.92, z = Math.sin(a) * 0.92, pole = mesh([cyl(0.025, 0.025, 1.36, x, 0.88, z, 6)], 0xe6d39a); rot.add(pole);
      const r = new THREE.Group(); r.position.set(x, 0.6, z); r.rotation.y = -a;      // 탈것: 둥근 몸 · 목 · 머리 · 안장(어떤 동물도 본뜨지 않은 단순한 모양)
      r.add(mesh([new THREE.SphereGeometry(0.13, 10, 8).scale(1, 0.75, 1.7)], cols[i]), mesh([box(0.08, 0.2, 0.08, 0, 0.12, 0.2), new THREE.SphereGeometry(0.085, 8, 6).translate(0, 0.24, 0.27)], cols[i]), mesh([box(0.14, 0.04, 0.16, 0, 0.1, -0.02)], 0xc63f26));
      rot.add(r); riders.push(r);
    }
    g.add(rot);
    tick = (t) => { rot.rotation.y = t * 0.45 + ph; riders.forEach((r, i) => { r.position.y = 0.6 + Math.sin(t * 2.2 + i * 1.7) * 0.12; }); };
    h = 2.5; blob = 0;
  } else if (id === 'ferris') {                   // 관람차(4×4): A자 받침 둘 사이의 큰 바퀴. 곤돌라는 바퀴가 돌아도 늘 바로 매달려 있다
    const C = 2.45, Rr = 1.75, wheel = new THREE.Group(), D = 0.22;
    const legs = []; for (const s of [-1, 1]) for (const k of [-1, 1]) legs.push(between(V(k * 1.05, 0, s * (D + 0.12)), V(0, C, s * (D + 0.04)), 0.05, 8));
    g.add(mesh(legs, 0xf7f3ec), mesh([box(2.6, 0.14, 1.1, 0, 0.07, 0)], 0xd9c7a8), mesh([cyl(0.07, 0.07, D * 2 + 0.3, 0, 0, 0, 10).rotateX(Math.PI / 2).translate(0, C, 0)], 0x8a8f96));
    const ring = []; for (const s of [-1, 1]) ring.push(new THREE.TorusGeometry(Rr, 0.035, 6, 40).translate(0, 0, s * D), new THREE.TorusGeometry(Rr * 0.55, 0.025, 6, 28).translate(0, 0, s * D));
    const spokes = []; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; for (const s of [-1, 1]) spokes.push(between(V(0, 0, s * D), V(Math.cos(a) * Rr, Math.sin(a) * Rr, s * D), 0.015, 4)); }
    wheel.add(mesh(ring, 0x4f8fc9), mesh(spokes, 0xf7f3ec));
    const gon = [], gcols = [0xe8553f, 0xf2c14e, 0x6cbf6a, 0x4f8fc9, 0xe8a0b4, 0xb196e0];
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2, axle = new THREE.Group(); axle.position.set(Math.cos(a) * Rr, Math.sin(a) * Rr, 0);
      wheel.add(mesh([cyl(0.018, 0.018, D * 2, 0, 0, 0, 5).rotateX(Math.PI / 2).translate(axle.position.x, axle.position.y, 0)], 0x8a8f96));
      const cab = new THREE.Group(); cab.add(mesh([box(0.03, 0.18, 0.03, 0, -0.09, 0)], 0x8a8f96), mesh([cyl(0.16, 0.13, 0.22, 0, -0.3, 0, 8)], gcols[i % gcols.length]), mesh([cyl(0.17, 0.17, 0.03, 0, -0.18, 0, 8)], 0xf7f3ec));
      axle.add(cab); wheel.add(axle); gon.push(axle);
    }
    wheel.position.y = C; g.add(wheel);
    tick = (t) => { const a = t * 0.12 + ph; wheel.rotation.z = a; for (const x of gon) x.rotation.z = -a; };
    h = C + Rr + 0.2; blob = 0;
    const own = []; g.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); own.push(m); } });
    g.userData.tall = { r: 2.0, h };
    g.userData.fade = (al) => { for (const m of own) { m.material.transparent = al < 0.99; m.material.opacity = al; m.material.depthWrite = al > 0.6; } };
  }
  g.userData.h = h; g.userData.blob = blob; if (tick) g.userData.tick = tick;
  return g;
}
