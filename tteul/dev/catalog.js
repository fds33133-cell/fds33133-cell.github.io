// 뜰과 공방 3D — 점검용: 아이템을 하나씩 뜰에 놓고 찍어 한 판에 늘어놓는다(게임에는 쓰지 않는다).
//   const c = await import('/dev/catalog.js'); await c.shoot(); c.page('plant', 0)   → 화면에 판이 뜬다. c.close() 로 닫는다
import { PLANTS, FURNITURE, BUILDINGS, FACTORIES } from '../js/data.js';

const AT = { x: 43, y: 36 }, shots = {};
export const LIST = {
  plant: Object.keys(PLANTS).map((id) => ({ kind: 'plant', id, name: PLANTS[id].name })),
  garden: Object.keys(FURNITURE).filter((id) => FURNITURE[id].garden).map((id) => ({ kind: 'decor', id, name: FURNITURE[id].name })),
  furn: Object.keys(FURNITURE).filter((id) => !FURNITURE[id].garden).map((id) => ({ kind: 'decor', id, name: FURNITURE[id].name })),
  big: [...Object.keys(BUILDINGS).map((id) => ({ kind: 'building', id, name: BUILDINGS[id].name })), ...Object.keys(FACTORIES).map((id) => ({ kind: 'factory', id, name: FACTORIES[id].name }))],
};
const load = (url) => new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.src = url; });

/** 하나씩 놓고 찍는다. 주인공이 왼쪽 뒤에 서서 크기를 견줄 수 있다 */
export async function shoot(groups = Object.keys(LIST)) {
  const g = window.__game, s = g.state, keep = { cells: s.cells, pos: s.pos, visit: s.visit }, k = (x, y) => `${x},${y}`;
  const base = {}; for (const [key, c] of Object.entries(keep.cells)) { const [x, y] = key.split(',').map(Number); if (Math.abs(x - AT.x) > 9 || Math.abs(y - AT.y) > 9) base[key] = c; }
  s.visit = { kind: 'photo', id: 'catalog' };
  for (const grp of groups) for (const it of LIST[grp]) {
    const n = it.kind === 'building' ? 3 : it.kind === 'factory' ? 2 : 1, cells = { ...base };
    cells[k(AT.x, AT.y)] = it.kind === 'plant' ? { type: 'plant', id: it.id, t: 0, cut: false, ...(PLANTS[it.id].rare ? { bloom: true } : {}) } : it.kind === 'decor' ? { type: 'decor', id: it.id } : it.kind === 'building' ? { type: 'building', id: it.id, room: 'none' } : { type: 'factory', id: it.id, queue: 0, done: 0, t: s.clock, g: 0 };
    for (let dy = 0; dy < n; dy++) for (let dx = 0; dx < n; dx++) if (dx || dy) cells[k(AT.x + dx, AT.y + dy)] = { type: 'part', of: k(AT.x, AT.y) };
    // 주인공을 화면 왼쪽에, 아이템을 오른쪽에 나란히 세운다(카메라 yaw 0.6 에서 칸 (+1,-1) 이 화면 오른쪽이다)
    s.cells = cells; s.pos = { x: AT.x - 1, y: AT.y + n }; delete s.pos3;      // pos3(걷던 자리)이 남아 있으면 pos 를 쓰지 않는다
    const tall = it.kind === 'decor' && FURNITURE[it.id].code && !['shrub', 'hedge'].includes(it.id), dist = n === 3 ? 11 : n === 2 ? 9 : tall ? 8 : 6;      // 조경 나무 · 나무집은 키가 커서 조금 물러나 찍는다
    g.W.view(null); g.W.reset(); g.W.view({ yaw: 0.6, dist, face: 0.8 }); g.W.step(45);
    const im = await load(g.W.shot()), el = document.querySelector('#w3d canvas'), q = im.width / el.clientWidth, off = n === 3 ? 150 : 145;
    const side = (n === 3 ? 430 : 370) * q, cx = im.width / 2 + (tall ? 100 : off) * q, cy = im.height / 2 - (n === 3 ? 40 : tall ? 75 : 25) * q, cv = document.createElement('canvas'); cv.width = cv.height = 320;
    cv.getContext('2d').drawImage(im, cx - side / 2, cy - side / 2, side, side, 0, 0, 320, 320);
    shots[it.kind + ':' + it.id] = cv.toDataURL('image/jpeg', 0.86);
  }
  Object.assign(s, { cells: keep.cells, pos: keep.pos }); delete s.pos3; if (keep.visit) s.visit = keep.visit; else delete s.visit;
  g.W.view(null); g.W.reset(); g.W.step(4);
  return Object.keys(shots).length;
}
/** 판을 화면에 띄운다. grp: plant · garden · furn · big, from: 몇 번째부터, per: 한 판에 몇 개 */
export function page(grp, from = 0, per = 16, cols = 4) {
  close(); const box = document.createElement('div'); box.id = 'catalog';
  box.style.cssText = `position:fixed;inset:0;z-index:99999;background:#fbf7ee;display:grid;grid-template-columns:repeat(${cols},1fr);gap:6px;padding:8px;align-content:start;font:600 13px/1.2 system-ui,sans-serif;color:#3a2f22`;
  const items = LIST[grp].slice(from, from + per);
  box.innerHTML = items.map((it, i) => `<figure style="margin:0;background:#fff;border:1px solid #d9cdb8;border-radius:8px;overflow:hidden"><img src="${shots[it.kind + ':' + it.id] || ''}" style="display:block;width:100%;aspect-ratio:1"><figcaption style="padding:3px 6px 5px"><b>${from + i + 1}. ${it.name}</b> <span style="color:#8a7a62;font-weight:400">${it.id}</span></figcaption></figure>`).join('');
  document.body.appendChild(box); return items.length;
}
export function close() { document.getElementById('catalog')?.remove(); }
