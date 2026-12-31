import { moras, toKana } from './data.js';
const clean = s => s.replace(/[\s、。，．,.!?！？「」・…~〜]/g, '');
const same = (a, b) => a === b || (a === 'ー' && 'いうえお'.includes(b)) || (b === 'ー' && 'いうえお'.includes(a));
/** 말한 글(transcript)을 원문과 소리 단위로 맞춰본다 */
export function compareSpeech(item, transcript) {
  const A = moras(item.src), B = moras(toKana(clean(transcript), item.dict));
  const n = A.length, m = B.length, D = Array.from({ length: n+1 }, (_, i) => Array.from({ length: m+1 }, (_, j) => i ? (j ? 0 : i) : j));
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++)
    D[i][j] = Math.min(D[i-1][j-1] + (same(A[i-1].n, B[j-1].n) ? 0 : 1), D[i-1][j] + 1, D[i][j-1] + 1);
  const cells = []; let i = n, j = m, extra = 0;
  while (i || j) {
    if (i && j && D[i][j] === D[i-1][j-1] + (same(A[i-1].n, B[j-1].n) ? 0 : 1)) { const ok = same(A[i-1].n, B[j-1].n); cells.unshift({ ...A[i-1], b: ok ? A[i-1].a : B[j-1].a, ok }); i--; j--; }
    else if (i && D[i][j] === D[i-1][j] + 1) { cells.unshift({ ...A[i-1], b: '', ok: false }); i--; }
    else { extra++; j--; }
  }
  const hit = cells.filter(c => c.ok).length;
  return { cells, extra, score: Math.round(hit / (n + extra) * 100), text: transcript };
}
const VOICED = new Set('がぎぐげござじずぜぞだでどばびぶべぼ');
export function advice(r) {
  if (r.score === 100) return '또렷하게 들렸어요. 한 글자도 빠지지 않았어요.';
  const w = r.cells.find(c => !c.ok);
  if (!w) return '앞뒤에 다른 소리가 섞여 들렸어요. 문장만 다시 말해보세요.';
  if (!r.cells.some(c => c.ok)) return `「${r.text}」로 들렸어요. 기준을 한 번 더 듣고 천천히 말해보세요.`;
  const head = w.b ? `「${w.a}」가 「${w.b}」로 들렸어요.` : `「${w.a}」가 들리지 않았어요.`;
  const tip = w.n === 'ー' ? '앞소리를 한 박자 더 길게 끌어보세요.' : w.n === 'っ' ? '한 박자 숨을 멈췄다가 다음 소리를 내보세요.'
    : w.n === 'ん' ? '콧소리로 한 박자를 채워보세요.' : VOICED.has(w.n[0]) ? `목을 울리면서 “${w.k}”라고 해보세요.` : `“${w.k}”를 또렷하게 말해보세요.`;
  return head + ' ' + tip;
}
