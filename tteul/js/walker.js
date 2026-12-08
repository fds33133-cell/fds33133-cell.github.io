// 뜰과 공방 3D — 주인공의 걷기와 서 있는 자세.
// 모델에 든 걷기 동작(1.04초에 두 걸음) 위에 관절 움직임을 얹는다.
//   걸을 때: 무릎을 굽혀 발을 들고, 팔은 몸 옆에서 반대쪽 다리와 맞춰 흔들며 팔꿈치를 굽힌다. 낮은 쪽 발이 늘 땅에 닿는다.
//   설 때:   모델의 기본 자세(팔을 벌린 A자)를 팔을 몸 옆으로 내린 차렷에 가까운 자세로 바꾸고, 숨 쉬듯 아주 조금 움직인다.
import * as THREE from 'three';

const AX = new THREE.Vector3(1, 0, 0), AZ = new THREE.Vector3(0, 0, 1);      // 캐릭터 기준: X 왼쪽, Y 위, Z 앞
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qr = new THREE.Quaternion(), qi = new THREE.Quaternion(), ax = new THREE.Vector3(), v = new THREE.Vector3(), v2 = new THREE.Vector3();
const TAU = Math.PI * 2;

/** 손잡이 값. 화면(dev/walk_strip.js)을 보며 고친다 */
export const GAIT = {
  // 걸을 때
  armOut: 0.16,      // 팔을 몸에서 떼는 각도(rad). 0이면 몸통에 파묻힌다
  armSwing: 0.5,     // 팔을 앞뒤로 더 흔드는 각도(rad)
  elbow: 0.22,       // 걷는 동안 늘 굽혀 두는 팔꿈치(rad)
  elbowFwd: 0.45,    // 팔이 앞으로 갈 때 더 굽히는 팔꿈치(rad)
  legSwing: 0.24,    // 허벅지를 앞뒤로 더 벌리는 각도(rad) → 보폭(1배속에 1초에 키의 0.53배를 민다. 손대지 않은 동작은 0.38배)
  knee: 0.5,         // 발을 앞으로 옮길 때 무릎을 더 굽히는 각도(rad) → 발이 들린다
  lean: 0.05,        // 다 빠르게 걸을 때 앞으로 숙이는 각도(rad)
  sway: 0.03,        // 디딘 발 쪽으로 몸이 기우는 각도(rad)
  rateSlow: 0.95,    // 천천히 걸을 때 동작 배속(1배속 = 1초에 약 두 걸음)
  rateFast: 1.7,     // 다 빠르게 걸을 때 동작 배속(1초에 세 걸음 남짓)
  top: 1.8,          // 「다 빠르게」로 치는 빠르기(1초에 키의 몇 배)
  // 설 때
  standArm: 0.1,     // 차렷에서 팔이 몸에서 벌어진 각도(rad). 0이면 딱 붙는다
  breath: 0.018,     // 숨 쉴 때 가슴이 움직이는 각도(rad)
};

export function createWalker(gl, height = 1) {
  const o = gl.scene, size = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
  o.scale.multiplyScalar(height / size.y);
  const root = new THREE.Group(); root.add(o);      // root: 기울기와 높낮이를 주는 틀. 발밑이 원점
  const B = {}; o.traverse((n) => { if (n.isBone) B[n.name] = n; });
  const clip = gl.animations[0] || null, mixer = clip ? new THREE.AnimationMixer(o) : null, act = clip ? mixer.clipAction(clip) : null;
  if (act) { act.play(); act.setEffectiveWeight(0); }
  const dur = clip ? clip.duration : 1, feet = ['LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase'].map((n) => B[n]).filter(Boolean);
  const ok = !!(act && B.LeftArm && B.RightArm && B.LeftHand && B.RightHand && B.LeftUpLeg && B.RightUpLeg && B.LeftLeg && B.RightLeg && feet.length);
  let phase = 0, lift = 0, floor = 0, clock = 0;
  const rest = Object.values(B).map((b) => [b, b.quaternion.clone(), b.position.clone()]);      // 기본 자세. 자세를 만들 때마다 여기서 다시 시작한다(걷기 동작의 무게가 0이면 뼈가 앞 박자의 값에 머물러 돌림이 쌓인다)
  const stand = { l: new THREE.Quaternion(), r: new THREE.Quaternion() };      // 기본 자세의 팔을 차렷으로 내리는 돌림(캐릭터 기준)

  /** 캐릭터 기준 돌림 q 를 뼈에 얹는다(뼈마다 제 축이 달라서 부모 뼈의 방향으로 바꿔서 돌린다). w: 얼마나(0~1) */
  function turnQ(bone, q, w = 1) {
    if (!bone || w <= 0) return;
    bone.parent.getWorldQuaternion(qa); o.getWorldQuaternion(qb);
    qr.copy(qb).multiply(w >= 1 ? q : qi.identity().slerp(q, w)).multiply(qb.invert());      // 세상 기준 돌림
    bone.quaternion.premultiply(qb.copy(qa).invert().multiply(qr).multiply(qa)); bone.updateWorldMatrix(false, false);
  }
  const qt = new THREE.Quaternion();
  const turn = (bone, axis, angle) => { if (angle) turnQ(bone, qt.setFromAxisAngle(axis, angle)); };
  /** 뼈의 자리(캐릭터 기준) */
  const at = (bone, out) => { out.setFromMatrixPosition(bone.matrixWorld); o.worldToLocal(out); return out.applyMatrix4(o.matrix); };
  /** 가장 낮은 발의 높이(기울인 뒤, 땅에서 잰 높이) */
  function lowest() { let y = Infinity; for (const f of feet) { at(f, v).applyEuler(root.rotation); if (v.y < y) y = v.y; } return y; }

  /** 자세를 만든다. p: 걸음(0~1, 한 바퀴가 두 걸음), amt: 걷기를 얼마나 섞나(0 서 있음 ~ 1), fast: 0 천천히 ~ 1 다 빠르게, bow: 일할 때 숙이는 각도 */
  function pose(p, amt = 1, fast = 1, bow = 0, snap = false) {
    if (!ok) { root.rotation.x = bow; return; }
    for (const [b, q, t] of rest) { b.quaternion.copy(q); b.position.copy(t); }
    act.setEffectiveWeight(amt); act.time = (p - Math.floor(p)) * dur; mixer.update(0);
    root.rotation.set(0, 0, 0); o.updateMatrixWorld(true);
    const k = amt * (0.7 + 0.3 * fast), still = 1 - amt, c = (ph) => Math.cos(TAU * (p - ph));
    // ── 다리 ── 왼발은 p=0.25 에 가장 앞, 0.75 에 가장 뒤(오른발은 반 바퀴 뒤). 앞으로 = X축 음의 방향
    turn(B.LeftUpLeg, AX, -GAIT.legSwing * k * c(0.25)); turn(B.RightUpLeg, AX, -GAIT.legSwing * k * c(0.75));
    // 발을 뒤에서 앞으로 옮기는 동안(왼발은 p=0 언저리) 무릎을 굽혀 발을 든다
    turn(B.LeftLeg, AX, GAIT.knee * k * Math.max(0, c(0.02)) ** 2); turn(B.RightLeg, AX, GAIT.knee * k * Math.max(0, c(0.52)) ** 2);
    // ── 팔 ── 설 때: 차렷. 걸을 때: 몸 옆에서 반대쪽 다리와 함께 앞뒤로(왼팔은 p=0.77 에 가장 앞), 팔꿈치를 굽힌다
    const sl = c(0.77), sr = c(0.27);
    turnQ(B.LeftArm, stand.l, still); turnQ(B.RightArm, stand.r, still);
    turn(B.LeftArm, AZ, GAIT.armOut * amt); turn(B.LeftArm, AX, -GAIT.armSwing * k * sl); turn(B.LeftForeArm, AX, -(GAIT.elbow * amt + GAIT.elbowFwd * k * Math.max(0, sl)));
    turn(B.RightArm, AZ, -GAIT.armOut * amt); turn(B.RightArm, AX, -GAIT.armSwing * k * sr); turn(B.RightForeArm, AX, -(GAIT.elbow * amt + GAIT.elbowFwd * k * Math.max(0, sr)));
    // 숨: 서 있을 때 가슴이 아주 조금 움직인다
    if (still > 0.01 && B.Spine02) turn(B.Spine02, AX, GAIT.breath * still * Math.sin(clock * 1.7));
    // ── 몸 ── 기울기, 그리고 낮은 쪽 발이 늘 땅 높이에 오도록 올리고 내린다(다리를 벌리면 낮아지고 모으면 높아진다)
    root.rotation.x = bow + GAIT.lean * amt * fast; root.rotation.z = GAIT.sway * k * Math.sin(TAU * p);
    o.updateMatrixWorld(true);
    const want = floor - lowest();
    lift = snap ? want : lift + (want - lift) * 0.5;
    root.position.y = lift;
  }
  if (ok) {
    // 원래 걷기 동작에서 디딘 발의 높이를 땅 높이로 삼는다
    act.setEffectiveWeight(1); let y = Infinity;
    for (let i = 0; i < 16; i++) { act.time = dur * i / 16; mixer.update(0); o.updateMatrixWorld(true); y = Math.min(y, lowest()); }
    floor = y; act.setEffectiveWeight(0); act.time = 0; mixer.update(0);
    for (const [b, q, t] of rest) { b.quaternion.copy(q); b.position.copy(t); }
    o.updateMatrixWorld(true);
    // 기본 자세에서 어깨→손 방향을 재서, 그 방향을 「아래로, 몸에서 조금만 벌어지게」 돌리는 값을 구해 둔다
    for (const [key, arm, hand, side] of [['l', B.LeftArm, B.LeftHand, 1], ['r', B.RightArm, B.RightHand, -1]]) {
      at(hand, v).sub(at(arm, v2)).normalize();
      stand[key].setFromUnitVectors(v, v2.set(side * Math.sin(GAIT.standArm), -Math.cos(GAIT.standArm), 0.04).normalize());
    }
  }

  return {
    root, bones: B, ok, duration: dur, pose,
    get phase() { return phase; },
    /** 한 박자. speed: 지금 움직이는 빠르기(1초에 키의 몇 배), amt: 걷기 동작을 섞는 정도, bow: 일할 때 숙이는 각도 */
    update(dt, speed, amt, bow = 0) {
      const fast = Math.min(1, speed / GAIT.top);
      clock += dt;
      if (amt > 0.01) phase = (phase + dt * (GAIT.rateSlow + (GAIT.rateFast - GAIT.rateSlow) * fast) / dur) % 1;      // 빨리 갈수록 발걸음도 빨라진다
      pose(phase, amt, fast, bow);
    },
  };
}
