// 점검용(게임에는 쓰지 않는다): 걷기 자세 8장을 옆·앞·게임 화면 각도로 나란히 그리고, 보폭과 손 위치를 잰다.
// 브라우저 콘솔: (await import('/dev/walk_strip.js?v=' + Date.now())).run({ fast: 1 })
import * as THREE from 'three';
import { loadRigged } from '/js/assets.js';
export async function run({ fast = 1, amt = 1, plain = false, hop = true, set = null } = {}) {
  const Wk = await import('/js/walker.js?v=' + Date.now());
  if (plain) for (const k of ['armOut', 'armSwing', 'elbow', 'elbowFwd', 'legSwing', 'knee', 'lean', 'sway']) Wk.GAIT[k] = 0;
  if (!hop) Wk.GAIT.hop = 0; if (set) Object.assign(Wk.GAIT, set);
  const gl = await new Promise((res) => loadRigged('models/anim/gardener_walk.glb', res));
  const w = Wk.createWalker(gl, 1), sc = new THREE.Scene(); sc.background = new THREE.Color(0x9bc97a);
  sc.add(new THREE.HemisphereLight(0xffffff, 0x99aa88, 1.7)); const d = new THREE.DirectionalLight(0xffffff, 1.3); d.position.set(2, 4, 3); sc.add(d, w.root);
  const g = new THREE.Mesh(new THREE.BoxGeometry(3, 0.01, 3), new THREE.MeshBasicMaterial({ color: 0x6d9a55 })); g.position.y = -0.005; sc.add(g);
  document.getElementById('walkstrip')?.remove();
  const cv = document.createElement('canvas'); cv.id = 'walkstrip'; cv.width = 1200; cv.height = 780; cv.style.cssText = 'position:fixed;left:0;top:0;z-index:9999;width:100%;height:auto'; cv.onclick = () => cv.remove(); document.body.appendChild(cv);
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); r.outputColorSpace = THREE.SRGBColorSpace; r.autoClear = false; r.setScissorTest(true);
  const ortho = (x, y, z) => { const c = new THREE.OrthographicCamera(-0.46, 0.46, 0.62, -0.58, 0.1, 20); c.position.set(x, y, z); c.lookAt(0, 0.5, 0); return c; };
  const game = new THREE.PerspectiveCamera(24, 200 / 260, 0.1, 30); game.position.set(Math.sin(0.6) * Math.cos(0.86) * 3.4, Math.sin(0.86) * 3.4 + 0.4, Math.cos(0.6) * Math.cos(0.86) * 3.4); game.lookAt(0, 0.4, 0);
  const cams = [ortho(-4, 0.5, 0), ortho(0, 0.5, 4), game], N = 6;
  for (let row = 0; row < 3; row++) for (let i = 0; i < N; i++) {
    w.pose(i / N, amt, fast, 0, true); r.setViewport(i * 200, (2 - row) * 260, 200, 260); r.setScissor(i * 200, (2 - row) * 260, 200, 260); r.clear(); r.render(sc, cams[row]);
  }
  // 재기
  const B = w.bones, v = new THREE.Vector3(), M = 52, rows = [];
  for (let i = 0; i < M; i++) { w.pose(i / M, amt, fast, 0, true); w.root.updateMatrixWorld(true); const p = (n) => { B[n].getWorldPosition(v); return [v.x, v.y, v.z]; }; rows.push({ lf: p('LeftFoot'), rf: p('RightFoot'), lh: p('LeftHand'), rh: p('RightHand'), hip: p('Hips'), head: p('Head') }); }
  const rng = (k, a) => { const x = rows.map((q) => q[k][a]); return [+Math.min(...x).toFixed(3), +Math.max(...x).toFixed(3)]; };
  // 땅을 미는 빠르기: 그때그때 더 낮은 발(디딘 발)이 뒤로 간 거리를 한 바퀴 더한다
  let push = 0; for (let i = 0; i < M; i++) { const q = rows[i], n = rows[(i + 1) % M], k = q.lf[1] <= q.rf[1] ? 'lf' : 'rf'; push += Math.max(0, q[k][2] - n[k][2]); }
  return { push_per_cycle: +push.toFixed(3), stride_per_s_at_rate1: +(push / w.duration).toFixed(3), footY: rng('lf', 1), footZ: rng('lf', 2), handL: { x: rng('lh', 0), y: rng('lh', 1), z: rng('lh', 2) }, handR: { x: rng('rh', 0), z: rng('rh', 2) }, hipY: rng('hip', 1), headY: rng('head', 1), lowFoot: [+Math.min(...rows.map((q) => Math.min(q.lf[1], q.rf[1]))).toFixed(3), +Math.max(...rows.map((q) => Math.min(q.lf[1], q.rf[1]))).toFixed(3)] };
}
