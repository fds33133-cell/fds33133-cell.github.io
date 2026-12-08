// 뜰과 공방 3D — 건물 안. 바닥 칸에 가구를 세워 보여 주고, 누른 칸을 알려 준다. 규칙은 rules.js.
import * as THREE from 'three';
import { make, tex, onModels, FURN_H } from './assets.js';
import { FURNITURE, WALLS } from './data.js';

const RU = 1.5;                       // 바닥 한 칸의 길이
const WALL_H = 2.7;
const FOOT = RU * 0.88;                // 가구의 바닥 너비는 한 칸을 넘지 않는다

function floorTexture(id) {           // 바닥 무늬는 코드로 그린다(한 칸에 한 번 반복)
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
  if (id === 'tile') { g.fillStyle = '#e9e3d5'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#d6cdb9'; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64); }
  else if (id === 'carpet') { g.fillStyle = '#c98078'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#b8605a'; for (let y = 8; y < 128; y += 16) for (let x = 8; x < 128; x += 16) { g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.fill(); } }
  else if (id === 'marble') { g.fillStyle = '#f0efec'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#c9ccd3'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 30); g.bezierCurveTo(40, 60, 70, 10, 128, 50); g.moveTo(10, 128); g.bezierCurveTo(50, 80, 90, 120, 128, 90); g.stroke(); g.strokeStyle = '#dcdde0'; g.strokeRect(0, 0, 128, 128); }
  else { g.fillStyle = '#c99a62'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#b98850'; for (let x = 0; x < 128; x += 32) g.fillRect(x, 0, 2, 128); g.fillRect(0, 62, 128, 2); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

export function createRoom(box, api) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  box.append(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xf6f1e4);
  const cam = new THREE.PerspectiveCamera(34, 1, 0.5, 120);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcbb89a, 1.3));
  const sun = new THREE.DirectionalLight(0xfff4dc, 1.1); sun.position.set(6, 12, 10); scene.add(sun);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); { const c = sun.shadow.camera; c.left = c.bottom = -14; c.right = c.top = 14; c.near = 1; c.far = 50; } sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; sun.shadow.radius = 4;
  const shell = new THREE.Group(), things = new THREE.Group(); scene.add(shell, things);
  const selMark = new THREE.Mesh(new THREE.RingGeometry(0.78, 0.98, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xe0a92e, depthTest: false })); selMark.renderOrder = 3; selMark.scale.setScalar(RU / 2 / 0.72); scene.add(selMark);
  const floorTex = {}; let floor = null, room = null, sel = null, paused = true, sig = '';

  function buildShell() {              // 바닥·벽·창. 방 크기나 벽·바닥이 바뀔 때만 다시 만든다
    shell.clear();
    const W = room.w * RU, D = room.h * RU, wallCol = new THREE.Color(WALLS.find((d) => d.id === room.wall)?.color || '#f3ead6');
    const ft = floorTex[room.floor] || (floorTex[room.floor] = floorTexture(room.floor)); const map = ft.clone(); map.repeat.set(room.w, room.h); map.needsUpdate = true;
    floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map })); floor.position.set(W / 2, 0, D / 2); floor.receiveShadow = true; shell.add(floor);
    sun.target.position.set(W / 2, 0, D / 2); sun.position.set(W / 2 + 5, 12, D / 2 + 8); scene.add(sun.target);
    const wm = new THREE.MeshLambertMaterial({ color: wallCol }), side = new THREE.MeshLambertMaterial({ color: wallCol.clone().multiplyScalar(0.9) }), trim = new THREE.MeshLambertMaterial({ color: 0x8c7658 });
    const back = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, WALL_H, 0.2), wm); back.position.set(W / 2, WALL_H / 2, -0.1); shell.add(back);
    for (const x of [-0.1, W + 0.1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, WALL_H, D), side); m.position.set(x, WALL_H / 2, D / 2); shell.add(m); }
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(W, 0.16, 0.06), trim); skirt.position.set(W / 2, 0.08, 0.03); shell.add(skirt);
    const n = Math.max(1, Math.floor(room.w / 3));          // 창문
    for (let i = 0; i < n; i++) {
      const x = W * (i + 0.5) / n, frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 0.08), new THREE.MeshLambertMaterial({ color: 0xffffff })), glass = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.9), new THREE.MeshBasicMaterial({ color: 0xbfe3f5 }));
      frame.position.set(x, 1.65, 0.04); glass.position.set(x, 1.65, 0.09); shell.add(frame, glass);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.02), new THREE.MeshLambertMaterial({ color: 0xffffff })); bar.position.set(x, 1.65, 0.1); shell.add(bar);
    }
    const grid = new THREE.Group(), gm = new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.12 });   // 칸 줄
    const pts = []; for (let i = 0; i <= room.w; i++) pts.push(i * RU, 0.01, 0, i * RU, 0.01, D); for (let j = 0; j <= room.h; j++) pts.push(0, 0.01, j * RU, W, 0.01, j * RU);
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); grid.add(new THREE.LineSegments(gg, gm)); shell.add(grid);
    fit();
  }
  function buildThings() {
    things.clear();
    for (const it of room.items) {
      const g = new THREE.Group(); g.position.set((it.x + 0.5) * RU, 0, (it.y + 0.5) * RU);
      if (it.id === 'rug') {           // 깔개는 바닥에 눕힌다
        const m = new THREE.Mesh(new THREE.PlaneGeometry(RU * 0.95, RU * 0.95).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: tex('rug'), transparent: true, alphaTest: 0.3 })); m.position.y = 0.02; if (it.flip) m.rotation.y = Math.PI / 2; g.add(m);
      } else {
        const o = make(it.id, FURN_H[it.id] || 1.1, FOOT);
        if (o.isSprite) { if (it.flip) { o.material = o.material.clone(); o.material.side = THREE.DoubleSide; o.scale.x *= -1; } }
        else if (it.flip) o.rotation.y = -Math.PI / 2;
        o.traverse((m) => { if (m.isMesh) m.castShadow = true; });
        g.add(o);
      }
      things.add(g);
    }
    const s = sel && room.items.some((i) => i.x === sel.x && i.y === sel.y);
    selMark.visible = !!s; if (s) selMark.position.set((sel.x + 0.5) * RU, 0.03, (sel.y + 0.5) * RU);
  }
  function fit() {                     // 방 전체가 들어오게 카메라를 놓는다
    if (!room) return; const w = box.clientWidth || 1, h = box.clientHeight || 1; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    const W = room.w * RU, D = room.h * RU, t = Math.tan(cam.fov * Math.PI / 360), need = Math.max((W + 0.8) / (2 * t * cam.aspect), (D * 0.72 + WALL_H * 0.75) / (2 * t)) * 1.07;
    const el = 0.72; cam.position.set(W / 2, Math.sin(el) * need + 0.6, D * 0.45 + Math.cos(el) * need); cam.lookAt(W / 2, 0.9, D * 0.4);
  }
  new ResizeObserver(fit).observe(box);
  onModels(() => { if (room) buildThings(); });
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  renderer.domElement.addEventListener('click', (e) => {
    if (!floor) return; const r = renderer.domElement.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam); const hit = ray.intersectObject(floor)[0]; if (!hit) return;
    const x = Math.floor(hit.point.x / RU), y = Math.floor(hit.point.z / RU); if (x >= 0 && y >= 0 && x < room.w && y < room.h) api.tile(x, y);
  });
  (function draw() { requestAnimationFrame(draw); if (!paused && room) renderer.render(scene, cam); })();

  return {
    /** 방과 고른 칸을 받아 다시 그린다 */
    show(r, s) {
      room = r; sel = s; paused = false; const k = `${r.w}x${r.h}|${r.wall}|${r.floor}`;
      if (k !== sig) { sig = k; buildShell(); } else fit();
      buildThings();
    },
    setPaused(v) { paused = v; },
    /** 점검용: 바닥 칸의 화면 좌표 */
    screenOf(x, y) { const v = new THREE.Vector3((x + 0.5) * RU, 0, (y + 0.5) * RU).project(cam), r = renderer.domElement.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; },
    get info() { return { things: things.children.length, calls: renderer.info.render.calls }; },
  };
}
