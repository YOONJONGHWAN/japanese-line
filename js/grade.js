// 쓰기 채점: 획 수 → 순서 → 방향 → 모양. 좌표는 모두 109×109 칸 기준.
export function resample(pts, n = 24) {
  const len = [0]; for (let k = 1; k < pts.length; k++) len.push(len[k-1] + Math.hypot(pts[k][0]-pts[k-1][0], pts[k][1]-pts[k-1][1]));
  const out = []; let k = 1;
  if (pts.length < 2 || len.at(-1) === 0) return Array.from({ length: n }, () => [...pts[0]]);
  for (let j = 0; j < n; j++) { const L = len.at(-1) * j / (n-1); while (k < pts.length-1 && len[k] < L) k++;
    const t = (L - len[k-1]) / ((len[k] - len[k-1]) || 1); out.push([0, 1].map(q => pts[k-1][q] + (pts[k][q]-pts[k-1][q]) * t)); }
  return out;
}
const box = ss => { const a = ss.flat(), x = a.map(p => p[0]), y = a.map(p => p[1]); const l = Math.min(...x), r = Math.max(...x), t = Math.min(...y), b = Math.max(...y); return { cx: (l+r)/2, cy: (t+b)/2, s: Math.max(r-l, b-t, 1) }; };
const dist = (a, b) => a.reduce((s, p, i) => s + Math.hypot(p[0]-b[i][0], p[1]-b[i][1]), 0) / a.length;
// 진행 방향 차이(0=같음, 1=직각, 2=반대)
const turn = (a, b) => { let s = 0, n = 0; for (let i = 3; i < a.length; i += 2) { const u = [a[i][0]-a[i-3][0], a[i][1]-a[i-3][1]], v = [b[i][0]-b[i-3][0], b[i][1]-b[i-3][1]], m = Math.hypot(...u) * Math.hypot(...v); if (m > .01) { s += 1 - (u[0]*v[0]+u[1]*v[1])/m; n++; } } return n ? s/n : 1; };
const cost = (a, b) => dist(a, b) + 14 * turn(a, b);
const LIMIT = 19;
const norm = (ss, to) => { const b = box(ss), k = to.s / b.s; return ss.map(s => resample(s.map(p => [(p[0]-b.cx)*k + to.cx, (p[1]-b.cy)*k + to.cy]))); };
const total = (user, ref) => { const R = ref.map(r => r.p); return norm(user, box(R)).reduce((s, u, i) => s + cost(u, R[i]), 0) / R.length; };
/** user: 획마다 [x,y] 목록, ref: STROKES[글자], rivals: {글자: 획} 헷갈릴 만한 같은 종류 글자
 *  → {ok, score, bad:[틀린 획 번호], reason, stroke} */
export function grade(user, ref, rivals = {}) {
  user = user.filter(s => s.length);
  if (user.length !== ref.length) return { ok: false, score: 0, bad: [], reason: 'count', want: ref.length, got: user.length };
  const R = ref.map(r => r.p), rb = box(R), ub = box(user);
  if (ub.s < rb.s * .3) return { ok: false, score: 0, bad: [], reason: 'small' };
  const U = norm(user, rb);
  const c = U.map((u, i) => cost(u, R[i]));
  const bad = c.flatMap((v, i) => v > LIMIT ? [i] : []);
  const score = Math.round(c.reduce((s, v) => s + Math.max(0, Math.min(1, 1 - (v - 4) / 26)), 0) / c.length * 100);
  if (!bad.length) {
    const mine = total(user, ref);
    let like = '', best = mine - 1.5;
    for (const [ch, r] of Object.entries(rivals)) if (r !== ref && r.length === ref.length) { const t = total(user, r); if (t < best) { best = t; like = ch; } }
    return like ? { ok: false, score: Math.min(score, 50), bad, reason: 'like', like } : { ok: true, score, bad };
  }
  const i = bad[0];
  if (cost([...U[i]].reverse(), R[i]) < LIMIT) return { ok: false, score, bad, reason: 'direction', stroke: i + 1 };
  const other = R.findIndex((r, j) => j !== i && cost(U[i], r) < LIMIT);
  if (other >= 0 && bad.length > 1) return { ok: false, score, bad, reason: 'order', stroke: i + 1, was: other + 1 };
  return { ok: false, score, bad, reason: 'shape', stroke: i + 1 };
}
