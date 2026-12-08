// 뜰과 공방 — 세계지도 디오라마. 나무 판 위에 땅을 도톰하게 올린 장난감 지도다.
// 한국이 가운데 오도록 태평양 쪽을 이어 붙이고(대서양 서경 30°에서 자른다), 끌어서 옮기고 벌려서 당긴다.
// 나라 조각이나 온실 표지를 누르면 식물원, 배를 누르면 낚시터를 고른다. 땅 모양은 mapdata.js.
import * as THREE from 'three';
import { make, models, onModels } from './assets.js';
import { LAND, COUNTRY_SHAPE, COUNTRY_COLOR, BIOMES, LAKES, PEAKS, WOODS } from './mapdata.js';

const DEG = 5;                                   // 지도 1칸 = 5°
const CUT = -30, MID = 150;                      // 자르는 경도, 지도 가운데 경도
const L0 = -32, L1 = 352;                        // 펼친 경도의 범위(그린란드가 오른쪽 끝으로 넘어간다)
const un = (lon) => (lon < CUT ? lon + 360 : lon);
const X = (ulon) => (ulon - MID) / DEG, Z = (lat) => -lat / DEG;
/** 다각형 하나를 펼친 경도로: 첫 점이 자르는 선의 서쪽이면 그 덩어리의 서경을 모두 오른쪽으로 넘긴다 */
const unwrap = (flat) => { const west = flat[0] < CUT, out = []; for (let i = 0; i < flat.length; i += 2) out.push([west && flat[i] < 0 ? flat[i] + 360 : flat[i], flat[i + 1]]); return out; };
const LANDS = LAND.map(unwrap);
const inside = (pt, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) c = !c; } return c; };
const onLand = (ulon, lat) => LANDS.some((p) => inside([ulon, lat], p));
const SMALL = ['kr', 'jp', 'nl', 'uk', 'it'].flatMap((id) => COUNTRY_SHAPE[id].map(unwrap));      // 작은 나라 조각 위에는 나무를 세우지 않는다(조각이 가려진다)
const rng = (seed) => () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;

export function createMap(box, api) {
  const cvBox = box.querySelector('.mapcv'), labelBox = box.querySelector('.maplabels');
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  cvBox.append(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xf1e6cf);
  const cam = new THREE.PerspectiveCamera(42, 1, 0.5, 400);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9c9a0, 1.25));
  const sun = new THREE.DirectionalLight(0xfff1d0, 1.3); sun.position.set(-20, 40, 18); scene.add(sun);
  const W0 = X(L0), W1 = X(L1), ZN = Z(90), ZS = Z(-90), WIDE = W1 - W0, TALL = ZS - ZN;

  // ── 바다와 나무 판 ──
  const paint = (w, h, fn) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; fn(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const px = (g, w, h) => (ulon, lat) => [(ulon - L0) / (L1 - L0) * w, (90 - lat) / 180 * h];
  const seaTex = paint(1024, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#bfe6f2'); gr.addColorStop(0.18, '#63b9e6'); gr.addColorStop(0.5, '#4aa8e0'); gr.addColorStop(0.82, '#63b9e6'); gr.addColorStop(1, '#c9ebf4'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const r = rng(7); g.strokeStyle = '#ffffff'; g.lineCap = 'round';
    for (let i = 0; i < 520; i++) { const x = r() * w, y = r() * h, l = 5 + r() * 9; g.globalAlpha = 0.1 + r() * 0.16; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 2.2, x + l, y); g.stroke(); }
    g.globalAlpha = 0.13; g.lineWidth = 1; const P = px(g, w, h);      // 30°마다 가는 줄
    for (let lon = -30; lon <= 330; lon += 30) { const [x] = P(lon, 0); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let lat = -60; lat <= 60; lat += 30) { const [, y] = P(0, lat); g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.globalAlpha = 1;
  });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, TALL).rotateX(-Math.PI / 2), new THREE.MeshPhongMaterial({ map: seaTex, shininess: 55, specular: 0x335566 }));
  sea.position.set((W0 + W1) / 2, 0, (ZN + ZS) / 2); scene.add(sea);
  const wood = new THREE.MeshLambertMaterial({ color: 0xb98a55 }), woodD = new THREE.MeshLambertMaterial({ color: 0x8f6a3e });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(WIDE + 3, 1.2, TALL + 3), woodD); slab.position.set(sea.position.x, -0.62, sea.position.z); scene.add(slab);
  for (const [w, d, x, z] of [[WIDE + 3, 1.5, 0, -TALL / 2 - 0.75], [WIDE + 3, 1.5, 0, TALL / 2 + 0.75], [1.5, TALL, -WIDE / 2 - 0.75, 0], [1.5, TALL, WIDE / 2 + 0.75, 0]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.9, d), wood); m.position.set(sea.position.x + x, 0.05, sea.position.z + z); scene.add(m);
  }

  // ── 땅 ── 윗면은 그림(사막·숲·눈)을 입히고 옆면은 흙색
  const landTex = paint(2048, 1024, (g, w, h) => {
    const P = px(g, w, h); g.fillStyle = '#9ed36a'; g.fillRect(0, 0, w, h);
    const blob = (ulon, lat, rx, ry, color, a) => { const [x, y] = P(ulon, lat), sx = rx / (L1 - L0) * w, sy = ry / 180 * h; g.save(); g.translate(x, y); g.scale(sx, sy); const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, color); gr.addColorStop(0.55, color); gr.addColorStop(1, color + '00'); g.globalAlpha = a; g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); };
    for (const [lon, lat, rx, ry, color, a] of BIOMES) blob(un(lon), lat, rx, ry, color, a);
    const band = (lat0, lat1, color) => { const [, y0] = P(0, lat0), [, y1] = P(0, lat1), gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, color + '00'); gr.addColorStop(1, color); g.fillStyle = gr; g.fillRect(0, Math.min(y0, y1), w, Math.abs(y1 - y0)); };
    band(63, 74, '#f4f8fa'); g.fillStyle = '#f4f8fa'; g.fillRect(0, 0, w, P(0, 74)[1]);                   // 북쪽 끝은 눈
    band(-58, -66, '#f7fbfc'); g.fillRect(0, P(0, -66)[1], w, h);                                       // 남극
    const r = rng(3); for (let i = 0; i < 2600; i++) { g.globalAlpha = 0.05 + r() * 0.07; g.fillStyle = r() < 0.5 ? '#ffffff' : '#3f7a3a'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 2.5, 0, 7); g.fill(); }
    g.globalAlpha = 1; g.fillStyle = '#58b2e3'; g.strokeStyle = '#eadfb6'; g.lineWidth = 2;
    for (const lake of LAKES) { g.beginPath(); unwrap(lake).forEach(([lo, la], i) => { const [x, y] = P(lo, la); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); g.fill(); g.stroke(); }
  });
  const topMat = new THREE.MeshLambertMaterial({ map: landTex }), sideMat = new THREE.MeshLambertMaterial({ color: 0xd9bf85 });
  const shapeOf = (poly) => new THREE.Shape(poly.map(([lo, la]) => new THREE.Vector2(X(lo), la / DEG)));
  const slabGeo = (polys, depth) => {
    const geo = new THREE.ExtrudeGeometry(polys.map(shapeOf), { depth, bevelEnabled: false }); geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - W0) / WIDE, 1 - (p.getZ(i) - ZN) / TALL);
    return geo;
  };
  const LAND_H = 0.32;
  const land = new THREE.Mesh(slabGeo(LANDS, LAND_H), [topMat, sideMat]); scene.add(land);

  // ── 나라 조각 ── 고를 수 있는 나라는 색을 입혀 한 층 더 올린다
  const picks = [], pieces = {};
  for (const [id, polys] of Object.entries(COUNTRY_SHAPE)) {
    const m = new THREE.Mesh(slabGeo(polys.map(unwrap), 0.14), new THREE.MeshLambertMaterial({ color: COUNTRY_COLOR[id] }));
    m.position.y = LAND_H; m.userData = { kind: 'country', id }; scene.add(m); picks.push(m); pieces[id] = m;
  }

  // ── 산과 숲 ──
  const dummy = new THREE.Object3D();
  const inst = (geo, mat, list) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach(([x, z, s, ry = 0], i) => { dummy.position.set(x, LAND_H + 0.14, z); dummy.scale.setScalar(s); dummy.rotation.y = ry; dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); }); scene.add(m); return m; };
  const rnd = rng(11), peaks = PEAKS.map(([lo, la, s]) => [X(un(lo)), Z(la), s * 0.55, rnd() * 6]);
  inst(new THREE.ConeGeometry(0.75, 1.2, 5).translate(0, 0.45, 0), new THREE.MeshLambertMaterial({ color: 0x9a8f86, flatShading: true }), peaks);
  inst(new THREE.ConeGeometry(0.34, 0.5, 5).translate(0, 0.83, 0), new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), peaks);
  const leafy = [], conifer = [];
  for (const [w, e, s, n, count, kind] of WOODS) for (let i = 0, tries = 0; i < count && tries < count * 12; tries++) {
    const lo = un(w) + rnd() * (un(e) - un(w)), la = s + rnd() * (n - s); if (!onLand(lo, la) || SMALL.some((q) => inside([lo, la], q))) continue;
    (kind ? conifer : leafy).push([X(lo), Z(la), 0.36 + rnd() * 0.28, rnd() * 6]); i++;
  }
  inst(new THREE.ConeGeometry(0.3, 0.9, 6).translate(0, 0.3, 0), new THREE.MeshLambertMaterial({ color: 0x3f8a4a, flatShading: true }), conifer);
  inst(new THREE.IcosahedronGeometry(0.34, 0).translate(0, 0.22, 0), new THREE.MeshLambertMaterial({ color: 0x55ad4c, flatShading: true }), leafy);

  // ── 표지 ── 나라에는 온실, 바다에는 고깃배. 모델이 아직 없으면 도형으로 세워 두었다가 바꾼다
  const marks = new THREE.Group(); scene.add(marks); const markers = [];
  const hitGeo = new THREE.SphereGeometry(1, 8, 6), hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const fallback = (kind) => {
    const g = new THREE.Group();
    if (kind === 'country') { const a = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.55), new THREE.MeshLambertMaterial({ color: 0xdff3f6 })), b = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.4, 4).rotateY(Math.PI / 4), new THREE.MeshLambertMaterial({ color: 0x7fd0e0 })); a.position.y = 0.22; b.position.y = 0.64; g.add(a, b); }
    else { const a = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.22, 0.4), new THREE.MeshLambertMaterial({ color: 0xc9573f })), b = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.7, 3), new THREE.MeshLambertMaterial({ color: 0xffffff })); a.position.y = 0.1; b.position.y = 0.55; g.add(a, b); }
    return g;
  };
  function buildMarks() {
    marks.clear(); markers.length = 0; for (let i = picks.length - 1; i >= 0; i--) if (picks[i].userData.mark) picks.splice(i, 1);
    const put = (kind, d) => {
      const g = new THREE.Group(), key = kind === 'country' ? 'glasshouse' : 'fishboat';
      const body = models[key] ? make(key, kind === 'country' ? 0.95 : 0.8) : fallback(kind); body.rotation.y = kind === 'country' ? -0.5 : 0.7; g.add(body);
      const hit = new THREE.Mesh(hitGeo, hitMat); hit.position.y = 0.4; hit.userData = { kind, id: d.id, mark: true }; g.add(hit); picks.push(hit);
      g.position.set(X(un(d.lon)), kind === 'country' ? LAND_H + 0.14 : 0.02, Z(d.lat)); marks.add(g);
      markers.push({ kind, id: d.id, g, body, phase: (d.lon * 0.37) % 6.28, base: g.position.y });
    };
    for (const c of api.countries) put('country', c); for (const s of api.seas) put('sea', s);
    for (const [key, lon, lat, h, land2] of [['whale', -150, 24, 1.1, 0], ['whale', 75, -42, 0.9, 0], ['lighthouse', 129.2, 35.5, 0.42, 2], ['lighthouse', 18.9, -33.6, 0.7, 2], ['lighthouse', -9.1, 38.8, 0.7, 1]]) {
      if (!models[key]) continue; const o = make(key, h); o.position.set(X(un(lon)), land2 ? LAND_H + (land2 === 2 ? 0.14 : 0) : -0.05, Z(lat));      // 2 = 나라 조각 위 o.rotation.y = lon; marks.add(o);
      if (key === 'whale') markers.push({ kind: 'whale', g: o, phase: lon, base: o.position.y });
    }
  }
  buildMarks(); let markT = 0; onModels(() => { clearTimeout(markT); markT = setTimeout(buildMarks, 300); });
  const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 6, 28).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd23f })); ringMesh.visible = false; scene.add(ringMesh);

  // ── 이름표(화면 위 HTML) ──
  let labels = [], order = [], wasFar = null; const placed = [];
  function refresh() {
    const s = api.state(), star = (d) => '★'.repeat(d) + '☆'.repeat(5 - d);
    labelBox.innerHTML = api.countries.map((c) => `<button class="mlabel country ${s.visited[c.id] ? 'done' : ''}" data-a="mappick" data-kind="country" data-id="${c.id}">${c.name}${s.visited[c.id] ? '<i>✓</i>' : ''}</button>`).join('')
      + api.seas.map((d) => { const n = d.fish.filter(([f]) => s.fish[f]).length; return `<button class="mlabel sea ${s.level < api.seaLevel[d.d] ? 'locked' : ''} ${n === d.fish.length ? 'done' : ''}" data-a="mappick" data-kind="sea" data-id="${d.id}">${d.name}<small>${star(d.d)} · ${n}/${d.fish.length}</small></button>`; }).join('');
    labels = [...api.countries.map((c) => ({ kind: 'country', id: c.id, pos: new THREE.Vector3(X(un(c.lon)), LAND_H + 1.3, Z(c.lat)) })), ...api.seas.map((d) => ({ kind: 'sea', id: d.id, pos: new THREE.Vector3(X(un(d.lon)), 1.1, Z(d.lat)) }))];
    labels.forEach((l, i) => { l.el = labelBox.children[i]; l.w = 0; });
    sortLabels();
  }

  const sortLabels = () => { order = [...labels].sort((a, b) => ((sel && sel.kind === b.kind && sel.id === b.id) ? 1 : 0) - ((sel && sel.kind === a.kind && sel.id === a.id) ? 1 : 0)); };

  // ── 보기 ── 내려다보는 각도는 그대로 두고, 보는 자리와 거리만 바꾼다
  const HOME_D = 6.8, PITCH = 0.98, view = { x: X(127.8), z: Z(36.3), d: HOME_D }, goal = { ...view }; let sel = null, running = false, lastT = 0;
  const clampView = (v) => { v.d = Math.max(4, Math.min(90, v.d)); v.x = Math.max(W0, Math.min(W1, v.x)); v.z = Math.max(ZN + 2, Math.min(ZS - 2, v.z)); };
  const v3 = new THREE.Vector3();
  function draw(now) { if (!running) return; requestAnimationFrame(draw); frame(now); }
  function frame(now) {
    const dt = Math.max(0, Math.min(0.1, (now - lastT) / 1000)); lastT = now;
    const k = 1 - Math.pow(0.002, dt); view.x += (goal.x - view.x) * k; view.z += (goal.z - view.z) * k; view.d += (goal.d - view.d) * k;
    cam.position.set(view.x, Math.sin(PITCH) * view.d, view.z + Math.cos(PITCH) * view.d); cam.lookAt(view.x, 0, view.z);
    const ms = Math.max(0.3, Math.min(3.2, view.d / 24));      // 멀리서도 표지가 보이게 키운다
    for (const m of markers) {
      if (m.kind === 'whale') { m.g.position.y = m.base + Math.sin(now / 900 + m.phase) * 0.06; m.g.rotation.y += dt * 0.15; continue; }
      const on = sel && sel.kind === m.kind && sel.id === m.id; m.g.scale.setScalar(ms * (on ? 1.25 : 1));
      m.g.position.y = m.base + (m.kind === 'sea' ? Math.sin(now / 600 + m.phase) * 0.04 : 0) + (on ? Math.abs(Math.sin(now / 260)) * 0.25 : 0);
      if (m.kind === 'sea') m.body.rotation.z = Math.sin(now / 700 + m.phase) * 0.08;
    }
    for (const [id, m] of Object.entries(pieces)) { const on = sel && sel.kind === 'country' && sel.id === id; m.position.y += ((on ? LAND_H + 0.22 : LAND_H) - m.position.y) * Math.min(1, dt * 10); }
    if (sel) { const m = markers.find((q) => q.kind === sel.kind && q.id === sel.id); if (m) { ringMesh.visible = true; ringMesh.position.set(m.g.position.x, m.kind === 'sea' ? 0.06 : LAND_H + 0.42, m.g.position.z); ringMesh.scale.setScalar(ms * (0.9 + Math.sin(now / 200) * 0.08)); } } else ringMesh.visible = false;
    const w = cvBox.clientWidth, h = cvBox.clientHeight;
    const far = view.d > 30; if (far !== wasFar) { wasFar = far; labelBox.classList.toggle('far', far); for (const l of labels) l.w = 0; }      // 멀리서는 이름표를 줄인다
    placed.length = 0;
    for (const l of order) {      // 고른 곳 → 나라 → 바다 차례로 놓고, 먼저 놓인 이름표와 겹치면 숨긴다(표지는 그대로 누를 수 있다)
      v3.copy(l.pos); v3.y = l.kind === 'country' ? LAND_H + 0.5 + 1.0 * ms : 0.3 + 0.9 * ms; v3.project(cam);
      let on = v3.z < 1 && Math.abs(v3.x) < 1.1 && Math.abs(v3.y) < 1.1;
      const px = (v3.x + 1) / 2 * w, py = (1 - v3.y) / 2 * h;
      if (on) {
        if (!l.w) { l.el.style.display = ''; l.w = l.el.offsetWidth; l.h = l.el.offsetHeight; }
        const r = [px - l.w / 2 - 2, py - l.h - 2, px + l.w / 2 + 2, py + 2], picked = sel && sel.kind === l.kind && sel.id === l.id;
        if (!picked && placed.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) on = false; else placed.push(r);
      }
      l.el.style.display = on ? '' : 'none'; if (on) l.el.style.transform = `translate(-50%,-100%) translate(${px.toFixed(1)}px,${py.toFixed(1)}px)`;
    }
    renderer.render(scene, cam);
  }
  function resize() { const w = cvBox.clientWidth || 1, h = cvBox.clientHeight || 1; renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 50 : 40; cam.updateProjectionMatrix(); }
  new ResizeObserver(resize).observe(cvBox);

  // ── 조작 ── 한 손가락으로 끌면 옮기고, 두 손가락을 벌리거나 휠을 굴리면 당긴다. 톡 누르면 고른다
  const cv = renderer.domElement; cv.style.touchAction = 'none';
  const touches = new Map(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let drag = null, pinch = null;
  const span = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  cv.addEventListener('pointerdown', (e) => {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); cv.setPointerCapture(e.pointerId);
    if (touches.size === 2) { pinch = { s: span(), d: goal.d }; drag = null; } else if (touches.size === 1) drag = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, id: e.pointerId };
  });
  cv.addEventListener('pointermove', (e) => {
    if (!touches.has(e.pointerId)) return; touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && touches.size === 2) { goal.d = pinch.d * pinch.s / Math.max(20, span()); clampView(goal); return; }
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
    drag.moved = true; const per = 2 * view.d * Math.tan(cam.fov * Math.PI / 360) / (cvBox.clientHeight || 1);      // 화면 1픽셀이 지도에서 얼마인가
    goal.x -= (e.clientX - drag.lx) * per; goal.z -= (e.clientY - drag.ly) * per / Math.sin(PITCH); clampView(goal); view.x = goal.x; view.z = goal.z;
    drag.lx = e.clientX; drag.ly = e.clientY;
  });
  const lift = (e) => {
    const had = touches.delete(e.pointerId); if (touches.size < 2) pinch = null;
    if (!had || !drag || drag.id !== e.pointerId) return; const tap = !drag.moved && e.type === 'pointerup'; drag = null; if (!tap) return;
    const r = cv.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam); const hits = ray.intersectObjects(picks, false), mark = hits.find((h) => h.object.userData.mark) || hits[0];
    if (mark) { api.pick(mark.object.userData.kind, mark.object.userData.id); return; }
    const p = ray.intersectObject(sea)[0]; let best = null, bd = 4.5 * Math.max(1, view.d / 20);      // 바다를 누르면 가까운 낚시터
    if (p && !ray.intersectObject(land)[0]) for (const m of markers) { if (m.kind !== 'sea') continue; const d = Math.hypot(m.g.position.x - p.point.x, m.g.position.z - p.point.z); if (d < bd) { bd = d; best = m; } }
    api.pick(best ? 'sea' : null, best?.id);
  };
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
  cv.addEventListener('wheel', (e) => { goal.d *= e.deltaY > 0 ? 1.15 : 0.87; clampView(goal); e.preventDefault(); }, { passive: false });

  return {
    open() { if (running) return; running = true; resize(); refresh(); lastT = performance.now(); requestAnimationFrame(draw); },
    close() { running = false; },
    refresh,
    /** 고른 곳을 돋보이게 하고 그쪽으로 옮긴다 */
    select(kind, id) {
      sel = kind ? { kind, id } : null; for (const l of labels) { l.el.classList.toggle('on', !!sel && l.kind === kind && l.id === id); l.w = 0; } sortLabels();
      const m = sel && markers.find((q) => q.kind === kind && q.id === id); if (m) { goal.x = m.g.position.x; goal.z = m.g.position.z + (cvBox.clientHeight > cvBox.clientWidth ? goal.d * 0.12 : 0); goal.d = Math.min(goal.d, 26); clampView(goal); }
    },
    zoom(f) { goal.d *= f; clampView(goal); },
    /** 한국으로 */
    home() { goal.x = X(127.8); goal.z = Z(36.3); goal.d = HOME_D; },
    get info() { return { ...view, running, markers: markers.length, labels: labels.length, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; },
    shot() { renderer.render(scene, cam); return renderer.domElement.toDataURL('image/jpeg', 0.8); },
    step(n = 30) { let t = lastT; for (let i = 0; i < n; i++) frame(t += 33); lastT = performance.now(); },
    /** 시험용: 보는 자리와 거리를 바로 정한다 */
    look(lon, lat, d) { goal.x = view.x = X(un(lon)); goal.z = view.z = Z(lat); goal.d = view.d = d; },
  };
}
