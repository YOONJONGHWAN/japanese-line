import { ROWS, MARKS, WORDS, SENTS, TALK, kanaKo, kanaRo, moras, toKana, hasKanji } from './data.js';
import { STROKES } from './strokes.js';
import { grade } from './grade.js';
import { compareSpeech, advice } from './compare.js';
import { store } from './store.js';
import { say, hush, listen, canHear, recordsTogether } from './speech.js';

const app = document.getElementById('app'), toastEl = document.getElementById('toast'), PASS = 80;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
let acts = {}, leave = null, toastT;
const toast = t => { toastEl.textContent = t; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 4500); };
const speak = (t, rate) => { if (!say(t, rate)) toast('이 기기에 일본어 음성이 없어요. 크롬이나 엣지에서 열거나 기기 설정에서 일본어 음성을 추가해 주세요.'); };
const draw = (html, a = {}) => { app.innerHTML = html; acts = a; };
app.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && acts[b.dataset.a]) { if (b.tagName === 'A') e.preventDefault(); acts[b.dataset.a](b.dataset.v, b); } });
const go = h => { if (location.hash === h) route(); else location.hash = h; };
const tabs = on => `<nav class="tabs">${[['read', '독해선'], ['talk', '회화선'], ['record', '기록']].map(([k, t]) => `<a href="#/${k}"${k === on ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`;
const top = (r, home = 'read') => `<header class="top"><a href="#/${home}">노선도</a><span>${esc(r)}</span></header>`;

// ── 진도 ──
const s = () => store.s;
const kPass = c => !!s().kana[c]?.pass;
const rowDone = r => r.chars.filter(kPass).length / r.chars.length >= .8;
const gDone = g => (s().groups[g.id] || 0) >= PASS;
const LINE = [
  { k: 'h', name: '히라가나', rows: ROWS.h }, { k: 'm', name: '점 붙은 글자', groups: MARKS },
  { k: 'k', name: '가타카나', rows: ROWS.k }, { k: 'w', name: '단어', groups: WORDS }, { k: 's', name: '문장', groups: SENTS.map(g => ({ ...g, id: 's-' + g.id })) } ];
const units = st => st.rows || st.groups;
const uDone = (st, u) => st.rows ? rowDone(u) : gDone(u);
const stDone = st => units(st).every(u => uDone(st, u));
const uHref = (st, i) => st.rows ? `#/write/${st.k}/${i}` : `#/learn/${st.k}/${i}`;
const stOpen = i => i === 0 || !!s().open[LINE[i].k] || LINE.slice(0, i).every(stDone);
const nextUnit = () => { for (const st of LINE) { const i = units(st).findIndex(u => !uDone(st, u)); if (i >= 0) return { st, i, u: units(st)[i] }; } return null; };
const customItem = c => { const src = c.yomi || toKana(c.jp); return { id: c.id, text: c.jp, src, kana: src, dict: c.yomi ? [[c.jp.replace(/[\s、。？！?!.,]/g, ''), c.yomi]] : [], ko: c.ko, tag: '' }; };
const myGroup = () => ({ id: 'my', name: '내 표현', items: s().custom.map(customItem) });
const talkGroups = () => [...TALK, ...(s().custom.length ? [myGroup()] : [])];
const ALL = new Map([...MARKS, ...WORDS, ...TALK].flatMap(g => g.items.map(it => [it.id, { it, g }])));
const dueList = () => shuffle([...store.due('kana').filter(c => STROKES[c]).map(c => ({ c })), ...store.due('items').filter(id => ALL.has(id)).map(id => ({ id }))]);

// ── 독해 노선도 ──
let peek = null;
function readHome() {
  const n = nextUnit(), due = dueList().length;
  const face = !n ? ['済', '모두 통과', ''] : n.st.rows ? [n.u.chars[0], n.u.name, kanaRo(n.u.chars[0])] : [n.u.items[0].kana, n.u.name, n.st.name];
  const around = n ? [units(n.st)[n.i - 1], units(n.st)[n.i + 1]].map(u => u ? (u.chars ? `${u.chars[0]} ${u.name}` : u.name) : '') : ['', ''];
  const stops = LINE.map((st, i) => {
    const done = stDone(st), now = n?.st === st, open = stOpen(i), show = now || peek === st.k;
    let right = '', body = '';
    if (st.rows) { const cs = st.rows.flatMap(r => r.chars); right = `${cs.length}자 중 ${cs.filter(kPass).length}자 통과`; } else right = `${st.groups.length}개 중 ${st.groups.filter(gDone).length}개 통과`;
    if (show && !open) body = `<p style="margin-top:8px">${LINE[i - 1].name}까지 통과하면 열려요.</p><button class="txt" data-a="open" data-v="${st.k}">지금 열기</button>`;
    else if (show && st.rows) body = `<div class="cells" lang="ja">${st.rows.map((r, j) => `<button data-a="go" data-v="${uHref(st, j)}" aria-label="${r.name} 쓰기" class="${rowDone(r) ? 'p' : now && n.i === j ? 'n' : ''}">${r.chars[0]}</button>`).join('')}</div>`;
    else if (show) body = `<div class="units">${st.groups.map((g, j) => `<a href="${uHref(st, j)}" class="${now && n.i === j ? 'n' : ''}">${g.name}<span>${gDone(g) ? '통과' : s().groups[g.id] ? s().groups[g.id] + '점' : ''}</span></a>`).join('')}</div>`;
    return `<li class="stop ${done ? 'done' : now ? 'now' : ''}"><button class="hd" data-a="peek" data-v="${st.k}" aria-expanded="${show}">${st.name}<span>${show || done ? right : ''}</span></button>${body}</li>`;
  }).join('');
  const label = !n ? '' : n.st.rows ? `${n.u.chars[0]} 쓰러 가기` : `${n.u.name} ${n.st.groups === MARKS ? '배우러' : '맞추러'} 가기`;
  draw(`<div class="page">${tabs('read')}<main class="home"><div class="left"><section class="sign"><div class="face"><h1 lang="ja" class="big ${[...face[0]].length > 1 ? 'word' : ''}">${face[0]}</h1><div class="nm"><b>${face[1]}</b>${face[2]}</div></div><div class="bar"><i></i></div><div class="ends" lang="ja"><span>${around[0]}</span><span>${around[1]}</span></div></section>
  ${due ? `<a class="due" href="#/review">오늘 복습 ${due}개</a>` : ''}<div class="wide dock">${n ? `<a class="cta" href="${uHref(n.st, n.i)}">${label}</a>` : ''}</div></div><ol class="stops">${stops}</ol></main></div>`,
  { go, peek: k => { peek = peek === k ? null : k; readHome(); }, open: k => { s().open[k] = true; store.save(); readHome(); } });
  // 휴대폰에서는 시작 버튼을 맨 아래에 붙인다
  const dock = app.querySelector('.wide'), page = app.querySelector('.page'), left = app.querySelector('.left'), mq = matchMedia('(min-width:760px)');
  const place = () => (mq.matches ? left : page).append(dock); place(); mq.addEventListener('change', place); leave = () => mq.removeEventListener('change', place);
}

// ── 쓰기 ──
const MARU = 'M55 54C59 49 64 55 60 60C53 66 43 60 45 50C47 38 66 37 71 50C76 66 60 77 46 70C30 62 32 37 51 31C71 26 85 42 81 60M81 60C93 64 91 78 78 76C80 88 65 92 60 82C53 93 39 89 41 78C27 81 20 69 30 60C17 55 20 41 32 42C30 29 43 22 51 31C57 19 73 22 72 34C86 30 93 44 83 51';
const rivals = c => { const kata = c >= 'ァ'; return Object.fromEntries(Object.entries(STROKES).filter(([k]) => (k >= 'ァ') === kata)); };
const numeral = n => ['첫', '두', '세', '네'][n - 1] + ' 번째';
function why(r) {
  switch (r.reason) {
    case 'count': return `${r.want}획으로 쓰는 글자예요. 지금은 ${r.got}획이에요.`;
    case 'small': return '조금 더 크게 써보세요.';
    case 'direction': return `${numeral(r.stroke)} 획을 반대쪽 끝에서 시작해보세요.`;
    case 'order': return `획 순서가 바뀌었어요. ${numeral(r.stroke)} 획을 확인해보세요.`;
    case 'like': return `「${r.like}」에 더 가까워 보여요. 파란 선과 비교해보세요.`;
    default: return `${numeral(r.stroke)} 획의 모양이나 위치가 달라요.`;
  }
}
/** 한 글자 쓰기 화면. o: {c, recall, strip, title, onNext(ok)} */
function writeOne(o) {
  const ref = STROKES[o.c]; let strokes = [], cur = null, id = null, pen = false, guide = !o.recall, res = null, tries = 0, anim = false;
  const ptsD = p => 'M' + p.map(q => q.map(v => v.toFixed(1)).join(' ')).join('L') + (p.length === 1 ? 'l.1 .1' : '');
  const nums = () => `<g class="nums">${ref.map((r, i) => { const [x, y] = r.p[0]; return `<text x="${Math.max(2, x - 8)}" y="${Math.max(7, y - 2)}">${i + 1}</text>`; }).join('')}</g>`;
  draw(`<div class="page write">${top(o.title)}<div class="strip" lang="ja">${o.strip}</div><div class="ask"><h1>${kanaKo(o.c)}</h1><span>${kanaRo(o.c)}</span><button class="txt" data-a="say">발음 듣기</button></div>
  <div class="padbox"><div class="pad"><svg viewBox="0 0 109 109" role="img" aria-label="글자를 쓰는 칸"><path d="M54.5 0V109M0 54.5H109" stroke="#8fa0b0" stroke-width=".5" stroke-dasharray="1 2.2"/><g id="g"></g><g id="ink"></g><g id="over"></g></svg></div></div>
  <div class="under"><p class="msg" aria-live="polite" id="m"></p><div class="tools" id="t"></div></div><div class="dock" id="c"></div></div>`);
  const $ = q => app.querySelector(q), svg = $('svg'), ink = $('#ink');
  const paint = () => {
    $('#g').innerHTML = guide ? ref.map(r => `<path class="guide" d="${r.d}"/>`).join('') + nums() : '';
    ink.innerHTML = strokes.map((p, i) => `<path class="ink ${res && !res.ok && res.bad.includes(i) ? 'wrong' : ''}" d="${ptsD(p)}"/>`).join('');
    $('#over').innerHTML = anim ? ref.map((r, i) => `<path class="draw" pathLength="1" style="animation-delay:${i * .75}s" d="${r.d}"/>`).join('') + nums()
      : res?.ok ? `<path class="maru" d="${MARU}"/>` : res ? ref.map(r => `<path class="ref" d="${r.d}"/>`).join('') + nums() : '';
    const m = $('#m'); m.className = 'msg' + (res && !res.ok ? ' bad' : '');
    m.textContent = res ? (res.ok ? `통과! ${res.score}점` : why(res)) : strokes.length ? '다 썼으면 채점하세요' : o.recall ? '외워서 써보세요' : '흐린 글자를 번호 순서대로 따라 써보세요';
    const btn = (a, t) => `<button class="txt" data-a="${a}">${t}</button>`;
    $('#t').innerHTML = (res ? '' : btn('undo', '한 획 지우기') + btn('clear', '모두 지우기')) + (!o.recall || res ? btn('show', '획순 보기') : '') + (!o.recall && !res ? btn('guide', guide ? '흐린 글자 숨기기' : '흐린 글자 보기') : '')
      + (!o.recall && !res?.ok && tries > 1 ? btn('next', '넘어가기') : '') + (o.skip && !res ? btn('skip', '바로 외워 쓰기') : '');
    const more = res && (res.ok || o.recall);
    $('#c').innerHTML = `<button class="cta" data-a="${more ? 'next' : res ? 'again' : 'grade'}">${more ? '다음' : res ? '다시 쓰기' : '채점하기'}</button>`;
  };
  const at = e => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 109, (e.clientY - r.top) / r.height * 109]; };
  svg.onpointerdown = e => {
    if (e.pointerType === 'pen') pen = true;
    if (cur || (pen && e.pointerType === 'touch') || e.button > 0) return;   // 펜을 쓰면 손바닥은 무시
    if (res) { if (res.ok || o.recall) return; res = null; strokes = []; }
    anim = false; e.preventDefault(); try { svg.setPointerCapture(e.pointerId); } catch {}
    id = e.pointerId; cur = [at(e)]; strokes.push(cur); paint();
  };
  svg.onpointermove = e => { if (!cur || e.pointerId !== id) return; for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) cur.push(at(q)); ink.lastChild.setAttribute('d', ptsD(cur)); };
  svg.onpointerup = svg.onpointercancel = e => { if (e.pointerId === id) { cur = null; id = null; } };
  acts = {
    say: () => speak(o.c), undo: () => { strokes.pop(); paint(); }, clear: () => { strokes = []; paint(); }, show: () => { anim = !anim; paint(); }, guide: () => { guide = !guide; paint(); },
    again: () => { res = null; strokes = []; anim = false; paint(); }, next: () => o.onNext(!!res?.ok), skip: () => o.skip(),
    grade: () => { if (!strokes.length) return toast('칸 안에 먼저 써보세요.'); anim = false; res = grade(strokes, ref, rivals(o.c)); if (!res.ok) tries++; if (o.recall) o.onGrade(res.ok); paint(); },
  };
  paint(); say(o.c);
}
function writeRow(kind, idx) {
  const row = ROWS[kind]?.[idx]; if (!row) return go('#/read');
  const cs = row.chars, N = cs.length;
  const trace = i => i >= N ? intro() : writeOne({ c: cs[i], title: `${row.name} ${i + 1} / ${N}`, strip: cs.map((c, j) => `<div class="${j === i ? 'n' : ''}">${c}</div>`).join(''), onNext: () => trace(i + 1), skip: () => recall(cs) });
  const intro = () => draw(`<div class="page">${top(row.name)}<div class="end"><h1>이제 외워서<br>써볼까요?</h1><p>흐린 글자 없이 ${N}자를 써요. ${Math.ceil(N * .8)}자 이상 맞히면 통과예요.</p></div><div class="dock"><button class="cta" data-a="go">외워 쓰기 시작</button></div></div>`, { go: () => recall(cs) });
  const recall = list => { const order = shuffle(list), got = {};
    const step = i => i >= order.length ? end(order.filter(c => !got[c])) : writeOne({ c: order[i], recall: true, title: `${row.name} 외워 쓰기 ${i + 1} / ${order.length}`,
      strip: order.map((c, j) => `<div class="${j === i ? 'n' : got[c] === false ? 'x' : ''}">${j < i ? c : '?'}</div>`).join(''), onGrade: ok => { got[order[i]] = ok; store.mark('kana', order[i], ok); }, onNext: () => step(i + 1) });
    step(0); };
  const end = miss => { const pass = rowDone(row), n = ROWS[kind][idx + 1];
    draw(`<div class="page">${top(row.name)}<div class="end"><h1>${pass ? `${row.name} 통과` : '조금만 더 연습해요'}</h1><p>${N}자 중 ${cs.filter(kPass).length}자를 외워 썼어요.</p>${miss.length ? `<p>다시 볼 글자</p><div class="miss" lang="ja">${miss.join(' ')}</div>` : ''}${pass && miss.length ? '<button class="txt" data-a="miss">틀린 글자 다시 쓰기</button>' : ''}</div><div class="dock"><button class="cta" data-a="${pass ? 'next' : 'miss'}">${pass ? (n ? `${n.chars[0]} 쓰러 가기` : '노선도로 가기') : '틀린 글자 다시 쓰기'}</button></div></div>`,
      { miss: () => recall(miss.length ? miss : cs.filter(c => !kPass(c))), next: () => go(n ? `#/write/${kind}/${idx + 1}` : '#/read') }); };
  trace(0);
}

// ── 맞추기 ──
const last = w => { const m = w.replace(/\(.*?\)/g, '').trim(); const c = m.charCodeAt(m.length - 1) - 0xac00; return { m, has: c >= 0 && c < 11172 && c % 28 > 0 }; };
/** 한 문제. o: {it, pool, kind, title, onNext(ok)} */
function askOne(o) {
  const { it } = o, letters = o.kind === 'm', used = new Set([it.ko]), opts = [it.ko];
  for (const x of shuffle(o.pool)) if (opts.length < 4 && !used.has(x.ko)) { used.add(x.ko); opts.push(x.ko); }
  const order = shuffle(opts), wrong = new Set(); let done = false;
  const len = [...it.kana].length;
  const paint = () => {
    const r = last(it.ko);
    const msg = done ? (o.kind === 'w' ? `맞았어요. ${it.kana}는 ${r.m}${/다$/.test(r.m) ? '예요' : r.has ? '이에요' : '예요'}` : '맞았어요') : wrong.size ? '아니에요. 다시 골라보세요' : letters ? '어떻게 읽을까요?' : '뜻을 골라보세요';
    draw(`<div class="page">${top(o.title)}<div class="q"><h1 lang="ja" style="--fs:${Math.min(34, 88 / Math.max(1, Math.min(len, 9)))}vw">${esc(it.kana)}</h1><div class="kj" lang="ja">${done && it.text !== it.kana ? esc(it.text) : ''}</div>${letters && !done ? '' : '<button class="txt" data-a="say">발음 듣기</button>'}</div><div class="band"></div><div class="ans"><p class="msg" aria-live="polite">${msg}</p><div class="opts">${order.map((t, i) => { const c = done && t === it.ko ? 'ok' : wrong.has(t) ? 'no' : ''; return `<button data-a="pick" data-v="${i}" class="${c}" ${done || wrong.has(t) ? 'disabled' : ''}><span>${esc(t)}</span><span>${c === 'ok' ? '정답' : c ? '오답' : ''}</span></button>`; }).join('')}</div></div>${done ? '<div class="dock" style="margin-top:0"><button class="cta" data-a="next">다음</button></div>' : ''}</div>`,
      { say: () => speak(it.text), next: () => o.onNext(!wrong.size), pick: i => { const t = order[i]; if (t === it.ko) { done = true; store.mark('items', it.id, !wrong.size); say(it.text); } else wrong.add(t); paint(); if (done) app.querySelector('.cta').focus({ preventScroll: true }); } });
  };
  paint();
}
function learn(kind, idx) {
  const st = LINE.find(x => x.k === kind), g = st?.groups?.[idx]; if (!g) return go('#/read');
  const intro = () => draw(`<div class="page">${top(st.name)}<div class="study"><h1>${g.name}</h1><p class="note">${g.note || '눌러서 소리를 들어보고, 준비되면 맞추기를 시작하세요.'}</p><div class="list ${g.letters ? 'kanas' : ''}">${g.items.map((it, i) => `<button data-a="say" data-v="${i}"><b lang="ja">${it.kana}</b><span>${it.ko}</span></button>`).join('')}</div></div><div class="dock"><button class="cta" data-a="go">맞추기 시작</button></div></div>`,
    { say: i => speak(g.items[i].text), go: () => quiz(g.items) });
  const quiz = list => { const order = shuffle(list), miss = []; let ok = 0;
    const step = i => i >= order.length ? end(Math.round(ok / order.length * 100), miss) : askOne({ it: order[i], pool: g.items, kind, title: `${g.name} ${i + 1} / ${order.length}`, onNext: r => { r ? ok++ : miss.push(order[i]); step(i + 1); } });
    step(0); };
  const end = (score, miss) => { s().groups[g.id] = Math.max(s().groups[g.id] || 0, score); store.save(); const pass = score >= PASS, n = st.groups[idx + 1];
    draw(`<div class="page">${top(g.name)}<div class="end"><h1>${pass ? `${g.name} 통과` : '조금만 더 연습해요'}</h1><p>${score}점이에요.${pass ? '' : ` ${PASS}점부터 통과예요.`}</p>${miss.length ? `<div class="list">${miss.map(it => `<div><b lang="ja">${it.kana}</b><span>${it.ko}</span></div>`).join('')}</div>` : ''}</div><div class="dock"><button class="cta" data-a="${pass ? 'next' : 'again'}">${pass ? (n ? `${n.name} 배우러 가기` : '노선도로 가기') : '다시 보고 도전하기'}</button></div></div>`,
      { again: intro, next: () => go(n ? uHref(st, idx + 1) : '#/read') }); };
  intro();
}
function review() {
  const q = dueList().slice(0, 20); let ok = 0; if (!q.length) return go('#/read');
  const step = i => {
    if (i >= q.length) { const rest = dueList().length; return draw(`<div class="page">${top('복습')}<div class="end"><h1>오늘 복습 끝</h1><p>${q.length}개 중 ${ok}개를 기억했어요. 틀린 것은 내일 다시 나와요.</p></div><div class="dock"><button class="cta" data-a="n">${rest ? `${rest}개 더 하기` : '노선도로 가기'}</button></div></div>`, { n: () => rest ? review() : go('#/read') }); }
    const x = q[i], title = `복습 ${i + 1} / ${q.length}`, next = r => { if (r) ok++; step(i + 1); };
    if (x.c) writeOne({ c: x.c, recall: true, title, strip: `<div style="font-size:18px">${x.c >= 'ァ' ? '가타카나' : '히라가나'}로 써보세요</div>`, onGrade: r => store.mark('kana', x.c, r), onNext: next });
    else { const { it, g } = ALL.get(x.id); askOne({ it, pool: g.items, kind: g.letters ? 'm' : WORDS.includes(g) ? 'w' : 's', title, onNext: next }); }
  };
  step(0);
}

// ── 회화 ──
function talkHome() {
  const gs = talkGroups(), cnt = g => g.items.filter(i => (s().talk[i.id] || 0) >= PASS).length;
  const cur = gs.find(g => cnt(g) < g.items.length) || gs[0], it = cur.items.find(i => (s().talk[i.id] || 0) < PASS) || cur.items[0], ci = gs.indexOf(cur);
  draw(`<div class="page">${tabs('talk')}<main class="home"><div class="left"><section class="sign"><div class="face" style="padding:26px 20px 18px;text-align:center"><div><h1 class="word" style="font-size:40px">${esc(it.ko)}</h1><div lang="ja" style="font-size:22px;font-weight:700;margin-top:10px">${esc(it.kana)}</div></div></div><div class="bar"><i></i></div><div class="ends"><span>${gs[ci - 1]?.name || ''}</span><span>${gs[ci + 1]?.name || ''}</span></div></section></div>
  <ol class="stops">${gs.map(g => { const c = cnt(g), d = c === g.items.length; return `<li class="stop ${d ? 'done' : g === cur ? 'now' : ''}"><a class="hd" href="#/talk/${g.id}">${g.name}<span>${g.items.length}개 중 ${c}개 통과</span></a></li>`; }).join('')}</ol></main><div class="dock"><a class="cta" href="#/talk/${cur.id}/${cur.items.indexOf(it)}">따라 말하기</a></div></div>`);
}
function talkList(id) {
  const g = talkGroups().find(x => x.id === id); if (!g) return go('#/talk');
  draw(`<div class="page">${top('회화선', 'talk')}<div class="study"><h1>${g.name}</h1><div class="list">${g.items.map((it, i) => { const v = s().talk[it.id]; return `<a href="#/talk/${id}/${i}"><b>${esc(it.ko)}</b><small class="${v >= PASS ? 'sc' : ''}">${v >= PASS ? '통과' : v != null ? v + '%' : it.tag}</small><span lang="ja" style="flex-basis:100%">${esc(it.kana)}</span></a>`; }).join('')}</div></div><div class="dock"><a class="cta" href="#/talk/${id}/0">처음부터 말하기</a></div></div>`);
}
const ERRS = {
  mic: '마이크를 쓸 수 없어요. 주소창 옆 설정에서 마이크를 허용한 뒤 다시 눌러주세요.', nomic: '연결된 마이크를 찾지 못했어요.',
  silent: '말소리가 들리지 않았어요. 버튼을 누르고 바로 말해보세요.', service: '이 브라우저에서는 말을 글자로 바꾸지 못했어요.' };
function talkOne(id, idx) {
  const g = talkGroups().find(x => x.id === id), it = g?.items[idx]; if (!it) return go('#/talk');
  const cells = moras(it.src); let res = null, err = '', url = '', live = null, on = false, last = '', playing = false, note = '', gone = false, audio;
  const quiet = () => { hush(); if (audio) { audio.onended = null; audio.pause(); audio = null; } playing = false; };
  const big = a => `<b lang="ja" class="${[...a].length > 1 ? 'two' : ''}`;
  const paint = () => {
    const self = err && url, recOnly = !canHear;
    const fb = live ? (!on ? '마이크를 켜고 있어요. 잠깐만 기다려주세요.' : last === 'record' ? '녹음하고 있어요. 다 말하면 ‘녹음 끝내기’를 누르세요.' : '듣고 있어요. 일본어로 말해보세요.')
      : last === 'record' && url ? (note === 'gap' ? '말하는 중에 소리가 끊긴 것 같아요. 들어보고 이상하면 다시 녹음해 주세요.' : note === 'quiet' ? '작게 녹음돼서 소리를 키웠어요. 휴대폰을 입에 조금 더 가까이 대보세요.' : '녹음했어요. 기준과 번갈아 들어보세요.') : res ? advice(res) : err ? ERRS[err] + (self ? ' 녹음과 기준을 비교해 듣고 직접 골라주세요.' : '')
      : url ? '녹음했어요. 기준과 비교해 들어보세요.' : recOnly ? '이 브라우저에서는 녹음해서 직접 비교할 수 있어요.' : s().micNote ? '기준을 듣고 따라 말해보세요.' : '기준을 듣고 따라 말해보세요. 말한 소리는 브라우저가 구글 같은 음성 서비스로 보내 글자로 바꿔요.';
    draw(`<div class="page say">${top(`${g.name} ${idx + 1} / ${g.items.length}`, 'talk')}<h1>${esc(it.ko)}</h1>${it.tag ? `<p class="tagline">${it.tag === '듣기용' ? '듣기용이에요. 실제로 말하면 무례하게 들려요.' : '친구끼리만 쓰는 말이에요.'}</p>` : ''}
    <div class="board"><div class="lb"><span>이렇게 말해요</span><button class="txt" data-a="slow">천천히 듣기</button></div><div class="mora">${cells.map(c => `<div>${big(c.a)}">${esc(c.a)}</b><span>${c.k}</span></div>`).join('')}</div><div class="band"></div>
    <div class="lb"><span>${res ? `내 말은 이렇게 들렸어요` : '내 말은 여기에 나와요'}</span><span>${res ? res.score + '% 일치' : ''}</span></div><div class="mora">${res ? res.cells.map(c => `${big(c.b)} ${c.ok ? '' : 'no'}">${esc(c.b) || '&nbsp;'}</b>`).join('') : cells.map(() => '<b class="idle">・</b>').join('')}</div></div>
    <p class="fb ${err && !url ? 'bad' : ''}" aria-live="polite">${esc(fb)}</p>
    ${(self || (recOnly && url)) && !live ? '<div class="links"><button class="txt" data-a="good">비슷하게 말했어요</button><button class="txt" data-a="rec">다시 녹음하기</button></div>' : ''}
    <div style="margin-top:auto"><div class="links">${idx ? '<button class="txt" data-a="prev">이전</button>' : '<span></span>'}${!live && url && canHear && !recordsTogether ? '<button class="txt" data-a="rec">다시 녹음하기</button>' : ''}<button class="txt" data-a="next">${idx + 1 < g.items.length ? '다음 표현' : '목록으로'}</button></div>
    <div class="two-btn"><button data-a="base" ${live ? 'disabled' : ''}>기준 듣기</button>${!url && canHear && !recordsTogether ? `<button data-a="rec" ${live ? 'disabled' : ''}>내 목소리 녹음</button>` : `<button data-a="mine" ${url && !live ? '' : 'disabled'}>${playing ? '멈추기' : '내 녹음 듣기'}</button>`}</div></div>
    <div class="dock" style="margin-top:0"><button class="cta ${live ? 'live' : ''}" data-a="${live ? 'stop' : 'talk'}">${live ? (!on ? '마이크 켜는 중' : last === 'record' ? '녹음 끝내기' : '말하기 끝내기') : res || (err && last === 'hear') ? '다시 말하기' : '말하기'}</button></div></div>`, A);
  };
  const run = async mode => {
    if (live) return; quiet(); if (url) URL.revokeObjectURL(url); url = ''; if (mode === 'hear') res = null; err = ''; last = mode; on = false;
    live = listen(mode, () => { if (!gone && live) { on = true; paint(); } }); s().micNote = true; store.save(); paint();
    const r = await live.done; if (gone) { if (r.url) URL.revokeObjectURL(r.url); return; }
    live = null; url = r.url; err = r.error; note = r.note;
    if (r.alts.length) { res = r.alts.map(t => compareSpeech(it, t)).sort((a, b) => b.score - a.score)[0]; s().talk[it.id] = Math.max(s().talk[it.id] || 0, res.score); store.save(); }
    paint();
  };
  const A = { base: () => { const p = playing; quiet(); if (p) paint(); speak(it.text); }, slow: () => { const p = playing; quiet(); if (p) paint(); speak(it.text, .55); },
    mine: () => { if (playing) { quiet(); return paint(); } quiet(); const a = audio = new Audio(url); playing = true; paint();
      a.onended = () => { playing = false; if (!gone) paint(); }; a.play().catch(() => { if (audio !== a || gone) return; quiet(); paint(); toast('녹음을 재생하지 못했어요. 다시 녹음해 주세요.'); }); }, talk: () => run('hear'), rec: () => run('record'), stop: () => live?.stop(),
    good: () => { s().talk[it.id] = Math.max(s().talk[it.id] || 0, PASS); store.save(); A.next(); }, prev: () => go(`#/talk/${id}/${idx - 1}`), next: () => go(idx + 1 < g.items.length ? `#/talk/${id}/${idx + 1}` : `#/talk/${id}`) };
  leave = () => { gone = true; live?.stop(); quiet(); if (url) URL.revokeObjectURL(url); };
  paint();
}

// ── 기록 ──
let chartK = 'h';
function record() {
  const rows = ROWS[chartK], n = nextUnit(), cs = rows.flatMap(r => r.chars), name = chartK === 'h' ? '히라가나' : '가타카나';
  const at = (r, y) => { const cs = r.chars; return cs.length === 5 ? cs[y] : y % 2 ? '' : cs[y / 2]; };
  let cells = ''; for (let y = 0; y < 5; y++) rows.forEach((r, x) => { const c = at(r, y); cells += c ? `<button data-a="go" data-v="#/write/${chartK}/${x}" class="${kPass(c) ? 'p' : n?.u === r || s().kana[c] ? 'n' : ''}">${c}</button>` : '<div class="e"></div>'; });
  const tDone = TALK.flatMap(g => g.items), wd = WORDS.flatMap(g => g.items), kept = l => l.filter(i => s().items[i.id]?.pass).length;
  draw(`<div class="page">${tabs('record')}<main class="rec"><section><h1>${name} ${cs.length}자 중 ${cs.filter(kPass).length}자 통과</h1><div class="sw"><button class="txt" data-a="k" data-v="h" aria-pressed="${chartK === 'h'}">히라가나</button><button class="txt" data-a="k" data-v="k" aria-pressed="${chartK === 'k'}">가타카나</button></div>
  <div class="chart" lang="ja">${cells}</div><div class="legend"><span><i style="background:var(--line)"></i>통과</span><span><i style="background:var(--pale)"></i>배우는 중</span></div>
  <div class="stats"><div><span>맞힌 단어</span><span>${wd.length}개 중 ${kept(wd)}개</span></div><div><span>맞힌 문장</span><span>${tDone.length}개 중 ${kept(tDone)}개</span></div><div><span>통과한 회화</span><span>${tDone.length}개 중 ${tDone.filter(i => s().talk[i.id] >= PASS).length}개</span></div></div></section>
  <section><h2>내 표현</h2><form novalidate><label for="jp">일본어</label><input id="jp" lang="ja" maxlength="80" autocomplete="off"><label for="yo">읽는 법 (히라가나, 한자가 있을 때)</label><input id="yo" lang="ja" maxlength="120" autocomplete="off"><label for="ko">뜻</label><input id="ko" maxlength="80" autocomplete="off"><p class="bad" role="alert" id="fe" style="font-weight:700"></p><button class="cta">표현 추가</button></form>
  ${s().custom.length ? `<ul class="mine">${s().custom.map((c, i) => `<li><span><b lang="ja">${esc(c.jp)}</b>${esc(c.ko)}</span><button class="txt" data-a="del" data-v="${c.id}" aria-label="${esc(c.jp)} 지우기">지우기</button></li>`).join('')}</ul><a href="#/talk/my" style="font-weight:700">회화선에서 말해보기</a>` : '<p style="margin-top:20px">추가한 표현은 회화선의 ‘내 표현’에서 연습할 수 있어요.</p>'}
  <div class="back"><h2>백업</h2><p>기록은 이 브라우저 안에만 있어요. 다른 기기로 옮기거나 보관하려면 파일로 저장하세요.</p><div class="sw"><button class="txt" data-a="exp">백업 파일 저장</button><button class="txt" data-a="imp">백업 불러오기</button></div><input type="file" id="file" accept=".json,application/json" hidden></div>
  <p class="credit">획순 자료: <a href="https://kanjivg.tagaini.net" target="_blank" rel="noopener">KanjiVG</a> © Ulrich Apel, <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a>. 좌표를 추려서 썼어요.</p></section></main></div>`,
  { go, k: k => { chartK = k; record(); },
    del: id => { const c = s().custom.find(c => c.id === id); if (c && confirm(`「${c.jp}」를 지울까요?`)) { s().custom = s().custom.filter(x => x !== c); delete s().talk[id]; store.save(); record(); } },
    exp: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(s(), null, 1)], { type: 'application/json' })); a.download = `일본어-기록-${new Date().toLocaleDateString('sv')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
    imp: () => app.querySelector('#file').click() });
  const $ = q => app.querySelector(q);
  $('#file').onchange = async e => { const f = e.target.files[0]; if (!f) return; const { sane } = await import('./store.js'); let x = null; try { x = sane(JSON.parse(await f.text())); } catch {}
    e.target.value = ''; if (!x) return toast('이 앱의 백업 파일이 아니에요. 지금 기록은 그대로예요.'); if (confirm('지금 이 기기의 기록을 백업 내용으로 바꿀까요?')) { store.replace(x); record(); toast('백업을 불러왔어요.'); } };
  $('form').onsubmit = e => { e.preventDefault(); const jp = $('#jp').value.trim(), yomi = $('#yo').value.trim(), ko = $('#ko').value.trim(), say = t => { $('#fe').textContent = t; };
    if (!jp || !ko) return say('일본어와 뜻을 모두 적어주세요.'); if (yomi && !/^[ぁ-ゖァ-ヶー\s、。？！?!]+$/.test(yomi)) return say('읽는 법은 히라가나나 가타카나로만 적어주세요.');
    if (!moras(yomi || toKana(jp)).some(m => m.k)) return say('일본어 글자로 적어주세요.'); if (!yomi && hasKanji(toKana(jp))) return say('모르는 한자가 있어요. 읽는 법을 히라가나로 적어주세요.');
    s().custom.unshift({ id: 'c' + Date.now(), jp, yomi, ko }); store.save() ? toast('추가했어요.') : toast('저장 공간이 없어서 기록하지 못했어요.'); record(); };
}

function route() {
  leave?.(); leave = null; hush(); const [, a, b, c] = location.hash.split('/');
  if (a === 'write') writeRow(b, +c); else if (a === 'learn') learn(b, +c); else if (a === 'review') review(); else if (a === 'record') record();
  else if (a === 'talk') c != null ? talkOne(b, +c) : b ? talkList(b) : talkHome(); else readHome();
  scrollTo(0, 0);
}
addEventListener('hashchange', route); route();
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
