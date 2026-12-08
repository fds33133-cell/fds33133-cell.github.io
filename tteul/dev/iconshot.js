// 뜰과 공방 3D — 점검용: 조경 꾸밈(land3d.js)을 투명 바탕에 한 장씩 그려 tools/icon_sink.py 로 보낸다(게임에는 쓰지 않는다).
//   const m = await import('/dev/iconshot.js'); await m.run(['fir', ...])
import * as THREE from 'three';
import { makeLandItem } from '../js/land3d.js';

export async function run(ids, size = 512) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(size, size); r.setClearColor(0x000000, 0); r.outputColorSpace = THREE.SRGBColorSpace;
  const out = [];
  for (const id of ids) {
    const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0x8a8a70, 1.6)); const sun = new THREE.DirectionalLight(0xffffff, 1.9); sun.position.set(3, 6, 4); sc.add(sun);
    const nb = id === 'hedge' ? (dx, dy) => dx === 1 || dx === -1 : id === 'pergola' ? () => false : undefined;      // 생울타리는 양옆으로 이어진 모습
    const o = makeLandItem(id, nb, 7); o.rotation.y = -0.35; sc.add(o);
    const box = new THREE.Box3().setFromObject(o), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()), R = Math.max(s.x, s.y, s.z) * 0.62;
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100), dir = new THREE.Vector3(0.62, 0.55, 1).normalize(); cam.position.copy(c).addScaledVector(dir, R / Math.sin(15 * Math.PI / 180) * 1.02); cam.lookAt(c);
    r.render(sc, cam);
    const blob = await new Promise((ok) => r.domElement.toBlob(ok, 'image/png'));
    const res = await fetch('http://127.0.0.1:8774/' + id, { method: 'POST', body: blob }); out.push(id + ':' + res.status);
  }
  r.dispose(); return out;
}
