// 뜰과 공방 3D — 효과음. 소리 파일 없이 코드로 만든다(WebAudio). 첫 누르기 뒤부터 난다.
let ctx = null, muted = false;
try { muted = localStorage.getItem('tteul-gongbang-3d:mute') === '1'; } catch { /* 저장을 못 읽어도 소리는 난다 */ }

function tone(freq, t, dur, { type = 'sine', vol = 0.12, to = null } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t0 = ctx.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(freq, t0); if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t0 + dur + 0.02);
}
const SOUNDS = {
  plant: () => tone(180, 0, 0.12, { type: 'triangle', to: 110 }),                                   // 흙에 톡
  harvest: () => { tone(520, 0, 0.09, { to: 880 }); tone(880, 0.07, 0.1, { to: 1180 }); },            // 뽁
  chop: () => { tone(140, 0, 0.08, { type: 'square', vol: 0.07, to: 80 }); tone(260, 0.03, 0.06, { type: 'triangle' }); },
  build: () => { tone(330, 0, 0.1, { type: 'triangle' }); tone(440, 0.09, 0.1, { type: 'triangle' }); tone(660, 0.18, 0.16, { type: 'triangle' }); },
  coin: () => { tone(988, 0, 0.07); tone(1319, 0.06, 0.14); },
  craft: () => { tone(392, 0, 0.07, { type: 'triangle' }); tone(523, 0.07, 0.12, { type: 'triangle' }); },
  place: () => tone(300, 0, 0.07, { type: 'triangle', to: 240 }),
  level: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.22, { type: 'triangle', vol: 0.14 })),
  error: () => tone(150, 0, 0.14, { type: 'sawtooth', vol: 0.05, to: 110 }),
};
export function sfx(name) {
  if (muted || !SOUNDS[name]) return;
  try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); SOUNDS[name](); } catch { /* 소리를 못 내도 게임은 된다 */ }
}
export const isMuted = () => muted;
export function setMuted(v) { muted = v; try { localStorage.setItem('tteul-gongbang-3d:mute', v ? '1' : '0'); } catch { /* 무시 */ } }
