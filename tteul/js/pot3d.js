// 뜰과 공방 — 화분 모둠 미리 보기(원예). 고른 화분과 식물을 작은 3D 화면에서 돌려 본다. 모양은 assets.js 의 makeBouquet 가 만든다(뜰에 놓일 때와 같다).
import * as THREE from 'three';
import { makeBouquet, onModels } from './assets.js';

export function createPotView() {
  const el = document.createElement('div'); el.className = 'potcanvas';
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace; el.append(renderer.domElement);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
  scene.add(new THREE.HemisphereLight(0xfff6e6, 0xb9c9a0, 1.35)); const sun = new THREE.DirectionalLight(0xfff1d0, 1.4); sun.position.set(-2, 4, 3); scene.add(sun);
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.54, 0.06, 28), new THREE.MeshLambertMaterial({ color: 0xd9b98a })); stand.position.y = -0.03; scene.add(stand);
  const turn = new THREE.Group(); scene.add(turn);
  let sig = '', mix = null, yaw = 0.6, active = false, hold = false, last = 0;
  function build() { turn.clear(); if (mix) turn.add(makeBouquet(mix, 1.05)); }
  onModels(() => { if (mix) build(); });
  function resize() { const w = el.clientWidth || 1, h = el.clientHeight || 1; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  new ResizeObserver(resize).observe(el);
  function draw(now) {
    requestAnimationFrame(draw); if (!active || !el.isConnected) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now; if (!hold) yaw += dt * 0.5;
    turn.rotation.y = yaw; cam.position.set(0, 1.05, 2.6); cam.lookAt(0, 0.45, 0); renderer.render(scene, cam);
  }
  requestAnimationFrame(draw);
  const cv = renderer.domElement; cv.style.touchAction = 'none'; let px = 0;
  cv.addEventListener('pointerdown', (e) => { hold = true; px = e.clientX; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => { if (hold) { yaw += (e.clientX - px) * 0.012; px = e.clientX; } });
  const up = () => { hold = false; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  return {
    el,
    /** 보여 줄 모둠 { pot, ids } */
    show(m) { const s2 = JSON.stringify(m); if (s2 === sig) return; sig = s2; mix = { pot: m.pot, ids: [...m.ids] }; build(); },
    setActive(v) { active = v; if (v) { last = performance.now(); resize(); } },
    shot() { resize(); turn.rotation.y = yaw; cam.position.set(0, 1.05, 2.6); cam.lookAt(0, 0.45, 0); renderer.render(scene, cam); return cv.toDataURL('image/jpeg', 0.85); },
  };
}
