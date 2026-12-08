// 뜰과 공방 — 백업. 서버 없이 뜰을 "글자 코드" 하나로 바꿔 파일로 내려받거나 복사해 두었다가 다른 폰에서 되살린다.
// 코드 모양: TTEUL1.<압축한 저장 글을 base64url> (압축이 안 되는 브라우저는 TTEUL0.<그냥 base64url>)
const b64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = (t) => { const s = atob(t.replace(/-/g, '+').replace(/_/g, '/')); const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; };
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
const canZip = () => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';

/** 저장 글(serialize 결과) → 백업 코드 */
export async function encode(text) {
  const raw = new TextEncoder().encode(text);
  if (canZip()) { try { return 'TTEUL1.' + b64(await pipe(raw, new CompressionStream('gzip'))); } catch { /* 아래로 */ } }
  return 'TTEUL0.' + b64(raw);
}
/** 백업 코드(앞뒤 공백 · 줄바꿈 · 카톡이 붙인 글자 섞여도 됨) → 저장 글. 알아볼 수 없으면 null */
export async function decode(code) {
  const m = String(code || '').replace(/\s+/g, '').match(/TTEUL([01])\.([A-Za-z0-9_-]+)/); if (!m) return null;
  try {
    const bytes = unb64(m[2]);
    if (m[1] === '0') return new TextDecoder().decode(bytes);
    if (!canZip()) return null;
    return new TextDecoder().decode(await pipe(bytes, new DecompressionStream('gzip')));
  } catch { return null; }
}
/** 코드를 파일로 내려받기(폰은 다운로드 폴더나 '파일' 앱에 저장된다) */
export function download(code, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([code + '\n'], { type: 'text/plain' })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
/** 파일 고르기 → 그 안의 글 */
export function pickFile() {
  return new Promise((ok) => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.txt,.tteul,text/plain';
    inp.onchange = () => { const f = inp.files?.[0]; if (!f) return ok(null); f.text().then(ok, () => ok(null)); };
    inp.click();
  });
}
