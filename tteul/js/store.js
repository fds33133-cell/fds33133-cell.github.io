// 뜰과 공방 — 저장소. 지금은 이 기기의 브라우저(localStorage)에 전화번호 뒷자리별로 따로 저장한다.
// 나중에 Firebase 로 옮길 때는 load·save 두 함수만 서버를 읽고 쓰게 바꾸면 된다(나머지 코드는 그대로).
// 주의: 뒷자리 네 자리는 겹칠 수 있다. 지금은 한 기기 안에서만 쓰므로 괜찮지만, 서버에 올릴 때는 본인 확인을 더해야 한다.
const BASE = 'tteul-gongbang-3d-v4';
const ls = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },      // 저장 못 해도 게임은 된다
};
export const validId = (id) => /^\d{4}$/.test(id || '');
const keyOf = (id) => `${BASE}:p:${id}`;
/** 마지막으로 쓴 번호(이어하기 단추용) */
export const lastId = () => { const id = ls.get(BASE + ':last'); return validId(id) ? id : null; };
/** 이 기기에 저장된 번호들 */
export function profiles() { const out = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(BASE + ':p:')) out.push(k.slice(BASE.length + 3)); } } catch { /* 저장소를 못 쓰는 브라우저 */ } return out.sort(); }
export const has = (id) => ls.get(keyOf(id)) != null;
/**
 * 그 번호의 저장된 글. 없으면 null(새로 시작).
 * 번호를 넣기 전에 하던 뜰(옛 저장)이 있으면, 처음 들어오는 번호가 한 번 이어받는다.
 */
export function load(id) {
  ls.set(BASE + ':last', id);
  const t = ls.get(keyOf(id)); if (t != null) return t;
  const old = ls.get(BASE); if (old != null && !ls.get(BASE + ':adopted')) { ls.set(BASE + ':adopted', id); return old; }
  return null;
}
export const save = (id, text) => (validId(id) ? ls.set(keyOf(id), text) : false);
/** 기기 설정(진동 같은 것): 번호와 상관없이 기기마다 하나 */
export const pref = { get: (k) => ls.get(`${BASE}:${k}`), set: (k, v) => ls.set(`${BASE}:${k}`, v) };
