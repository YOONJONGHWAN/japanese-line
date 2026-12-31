const KEY = 'jp-line', GAP = [1, 3, 7, 14, 30, 60];
const empty = () => ({ v: 1, kana: {}, items: {}, groups: {}, talk: {}, open: {}, custom: [], micNote: false });
export const today = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
const obj = o => o && typeof o === 'object' && !Array.isArray(o);
/** 백업 파일·저장된 값을 믿을 수 있는 모양으로 정리한다. 형식이 다르면 null */
export function sane(x) {
  if (!obj(x) || x.v !== 1 || !['kana', 'items', 'groups', 'talk'].every(k => obj(x[k]))) return null;
  const s = empty(), n = v => Number.isFinite(v) ? v : 0;
  for (const k of ['kana', 'items']) for (const [id, r] of Object.entries(x[k])) if (obj(r)) s[k][id] = { pass: !!r.pass, box: Math.max(0, Math.min(5, n(r.box) | 0)), due: n(r.due) };
  for (const k of ['groups', 'talk']) for (const [id, r] of Object.entries(x[k])) s[k][id] = Math.max(0, Math.min(100, n(r)));
  for (const k of ['m', 'k', 'w', 's']) if (obj(x.open) && x.open[k]) s.open[k] = true;
  s.custom = (Array.isArray(x.custom) ? x.custom : []).filter(c => obj(c) && c.jp && c.ko).map((c, i) => ({ id: /^c\w+$/.test(c.id) ? c.id : 'c' + Date.now() + i, jp: String(c.jp).slice(0, 80), yomi: String(c.yomi || '').slice(0, 120), ko: String(c.ko).slice(0, 80) }));
  s.micNote = !!x.micNote; return s;
}
let S; try { S = sane(JSON.parse(localStorage.getItem(KEY))) || empty(); } catch { S = empty(); }
export const store = {
  get s() { return S; },
  save() { try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch { return false; } },
  replace(x) { S = x; return this.save(); },
  /** 맞고 틀림을 적고 다음 복습일을 정한다 */
  mark(kind, id, ok) {
    const r = S[kind][id] || { pass: false, box: -1, due: 0 };
    r.box = ok ? Math.min(5, r.box + 1) : 0; r.pass = r.pass || ok; r.due = today() + GAP[r.box]; S[kind][id] = r; this.save();
  },
  due(kind) { const t = today(); return Object.entries(S[kind]).filter(([, r]) => r.due <= t).map(([id]) => id); },
};
