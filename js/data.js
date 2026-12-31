// 학습 자료. 漢字[よみ] = 읽는 법, _は = 조사(와/에), ^い = 길게 읽지 않는 い·う
const ROWS_H = ['あいうえお','かきくけこ','さしすせそ','たちつてと','なにぬねの','はひふへほ','まみむめも','やゆよ','らりるれろ','わをん'];
const ROW_KO = ['아행','카행','사행','타행','나행','하행','마행','야행','라행','와행'];
export const toKata = s => s.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
export const toHira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
export const ROWS = {
  h: ROWS_H.map((r, i) => ({ chars: [...r], name: ROW_KO[i] })),
  k: ROWS_H.map((r, i) => ({ chars: [...toKata(r)], name: ROW_KO[i] })),
};

const KO = {}, RO = {};
const add = (kana, ko, ro) => { const k = kana.split(' '), o = ko.split(' '), r = ro.split(' '); k.forEach((c, i) => { KO[c] = o[i]; RO[c] = r[i]; }); };
add('あ い う え お','아 이 우 에 오','a i u e o');
add('か き く け こ','카 키 쿠 케 코','ka ki ku ke ko');
add('さ し す せ そ','사 시 스 세 소','sa shi su se so');
add('た ち つ て と','타 치 츠 테 토','ta chi tsu te to');
add('な に ぬ ね の','나 니 누 네 노','na ni nu ne no');
add('は ひ ふ へ ほ','하 히 후 헤 호','ha hi fu he ho');
add('ま み む め も','마 미 무 메 모','ma mi mu me mo');
add('や ゆ よ','야 유 요','ya yu yo');
add('ら り る れ ろ','라 리 루 레 로','ra ri ru re ro');
add('わ を ん','와 오 응','wa wo n');
add('が ぎ ぐ げ ご','가 기 구 게 고','ga gi gu ge go');
add('ざ じ ず ぜ ぞ','자 지 즈 제 조','za ji zu ze zo');
add('だ ぢ づ で ど','다 지 즈 데 도','da ji zu de do');
add('ば び ぶ べ ぼ','바 비 부 베 보','ba bi bu be bo');
add('ぱ ぴ ぷ ぺ ぽ','파 피 푸 페 포','pa pi pu pe po');
add('きゃ きゅ きょ しゃ しゅ しょ ちゃ ちゅ ちょ','캬 큐 쿄 샤 슈 쇼 차 추 초','kya kyu kyo sha shu sho cha chu cho');
add('にゃ にゅ にょ ひゃ ひゅ ひょ みゃ みゅ みょ りゃ りゅ りょ','냐 뉴 뇨 햐 휴 효 먀 뮤 묘 랴 류 료','nya nyu nyo hya hyu hyo mya myu myo rya ryu ryo');
add('ぎゃ ぎゅ ぎょ じゃ じゅ じょ びゃ びゅ びょ ぴゃ ぴゅ ぴょ','갸 규 교 자 주 조 뱌 뷰 뵤 퍄 퓨 표','gya gyu gyo ja ju jo bya byu byo pya pyu pyo');
add('ふぁ ふぃ ふぇ ふぉ てぃ でぃ ちぇ しぇ じぇ うぃ うぇ うぉ','파 피 페 포 티 디 체 셰 제 위 웨 워','fa fi fe fo ti di che she je wi we wo');
export const kanaKo = c => KO[toHira(c)] || '';
export const kanaRo = c => RO[toHira(c)] || '';

const SMALL = 'ゃゅょぁぃぅぇぉ';
const VOWEL = {}; for (const [k, r] of Object.entries(RO)) VOWEL[k] = r.at(-1);
/** 가나 문장을 소리 단위로 나눈다. {a:보이는 글자, k:한글, n:비교용 소리} */
export function moras(src) {
  const s = [...src], out = []; let v = '';
  for (let i = 0; i < s.length; i++) {
    let c = s[i], particle = false, plain = false;
    if (c === '_') { particle = true; c = s[++i]; } else if (c === '^') { plain = true; c = s[++i]; }
    if (!c || !/[ぁ-ゖァ-ヶー]/.test(c)) { if (/[\p{L}\p{N}]/u.test(c || '')) { out.push({ a: c, k: '', n: c.toLowerCase() }); v = ''; } continue; }
    let h = toHira(c);
    const nx = s[i + 1] && toHira(s[i + 1]);
    if (nx && SMALL.includes(nx) && KO[h + nx]) { c += s[++i]; h += nx; }
    if (h === 'っ') { out.push({ a: c, k: 'ㅅ', n: 'っ' }); v = ''; continue; }
    if (h === 'ん') { out.push({ a: c, k: 'ㄴ', n: 'ん' }); v = ''; continue; }
    if (h === 'ー' || (!plain && ((h === 'う' && (v === 'o' || v === 'u')) || (h === 'い' && v === 'e')))) { out.push({ a: c, k: 'ー', n: 'ー' }); continue; }
    const ko = particle ? { は: '와', へ: '에' }[h] || KO[h] : KO[h];
    out.push({ a: c, k: ko || '', n: h === 'を' ? 'お' : h === 'ぢ' ? 'じ' : h === 'づ' ? 'ず' : h });
    v = VOWEL[h] || '';
  }
  return out;
}

const RUBY = /([\p{Script=Han}々]+)\[([^\]]+)\]/gu;
/** 원문 → {text:쓰는 글, kana:가나, src:표시 포함 가나, dict:한자 읽기} */
export function parseJp(raw) {
  const dict = [];
  const src = raw.replace(RUBY, (_, k, y) => (dict.push([k, y.replace(/[_^]/g, '')]), y));
  return { text: raw.replace(RUBY, '$1').replace(/[_^]/g, ''), kana: src.replace(/[_^]/g, ''), src, dict };
}
const TAG = { c: '친구끼리만', l: '듣기용' };
const group = (id, name, body) => ({ id, name, items: body.trim().split('\n').map((l, i) => {
  const [jp, ko, tag] = l.trim().split('|'); return { id: id + '-' + (i + 1), ko, tag: TAG[tag] || '', ...parseJp(jp) }; }) });

export const WORDS = [
group('w1','자연',`水[みず]|물
山[やま]|산
川[かわ]|강
海[うみ]|바다
空[そら]|하늘
雨[あめ]|비
花[はな]|꽃
木[き]|나무
火[ひ]|불
雪[ゆき]|눈 (내리는)`),
group('w2','사람과 몸',`人[ひと]|사람
私[わたし]|나
友達[ともだち]|친구
子供[こども]|아이
家族[かぞく]|가족
手[て]|손
目[め]|눈 (보는)
口[くち]|입
足[あし]|발
名前[なまえ]|이름`),
group('w3','먹을 것',`ご飯[はん]|밥
肉[にく]|고기
魚[さかな]|생선
卵[たまご]|달걀
お茶[ちゃ]|차
お酒[さけ]|술
ラーメン|라멘
すし|초밥
パン|빵
コーヒー|커피`),
group('w4','여행',`駅[えき]|역
電車[でんしゃ]|전철
空港[くうこう]|공항
切符[きっぷ]|표
地図[ちず]|지도
ホテル|호텔
タクシー|택시
バス|버스
荷物[にもつ]|짐
道[みち]|길`),
group('w5','때와 수',`今日[きょう]|오늘
明日[あした]|내일
昨日[きのう]|어제
今[いま]|지금
朝[あさ]|아침
夜[よる]|밤
一[ひと]つ|하나
二[ふた]つ|둘
三[みっ]つ|셋
時間[じかん]|시간`),
group('w6','움직임과 모습',`行[い]く|가다
来[く]る|오다
食[た]べる|먹다
飲[の]む|마시다
見[み]る|보다
買[か]う|사다
大[おお]きい|크다
小[ちい]さい|작다
高[たか]い|비싸다
安[やす]い|싸다`),
];

const T = {
t1: group('t1','인사',`こんにち_は|안녕하세요 (낮)
おはようございます|안녕하세요 (아침)
こんばん_は|안녕하세요 (저녁)
ありがとうございます|감사합니다
すみません|저기요, 죄송합니다
ごめんなさい|미안해요
はい|네
いいえ|아니요
お願[ねが]いします|부탁해요
さようなら|안녕히 계세요`),
t2: group('t2','길 묻기',`トイレ_はどこですか|화장실은 어디예요?
駅[えき]_はどこですか|역은 어디예요?
ここ_はどこですか|여기는 어디예요?
右[みぎ]ですか|오른쪽이에요?
左[ひだり]ですか|왼쪽이에요?
近[ちか]いですか|가까워요?
歩[ある]いて行[^い]けますか|걸어서 갈 수 있어요?
道[みち]に迷[まよ]いました|길을 잃었어요
ここに行[い]きたいです|여기에 가고 싶어요
もう一度[いちど]お願[ねが]いします|한 번 더 부탁해요`),
t3: group('t3','식당',`二人[ふたり]です|두 명이에요
メニューをください|메뉴판 주세요
これをください|이거 주세요
おすすめ_は何[なん]ですか|추천은 뭐예요?
水[みず]をください|물 주세요
辛[から]いですか|매워요?
いただきます|잘 먹겠습니다
おいしいです|맛있어요
ごちそうさまでした|잘 먹었습니다
お会計[かいけい]お願[ねが]いします|계산 부탁해요`),
t4: group('t4','가게',`これ_はいくらですか|이건 얼마예요?
見[み]て^いるだけです|그냥 보는 거예요
試着[しちゃく]してもいいですか|입어봐도 돼요?
もっと大[おお]きいのありますか|더 큰 거 있어요?
もっと小[ちい]さいのありますか|더 작은 거 있어요?
これにします|이걸로 할게요
カードで払[はら]えますか|카드로 낼 수 있어요?
免税[めんぜい]できますか|면세 돼요?
袋[ふくろ]をください|봉투 주세요
袋[ふくろ]_はいりません|봉투는 필요 없어요`),
t5: group('t5','교통과 숙소',`駅[えき]までお願[ねが]いします|역까지 가주세요
この電車[でんしゃ]_は新宿[しんじゅく]に行[い]きますか|이 전철은 신주쿠에 가요?
切符[きっぷ]_はどこで買[か]えますか|표는 어디서 살 수 있어요?
次[つぎ]_は何時[なんじ]ですか|다음은 몇 시예요?
予約[よやく]しました|예약했어요
チェックインお願[ねが]いします|체크인 부탁해요
荷物[にもつ]を預[あず]けてもいいですか|짐을 맡겨도 돼요?
部屋[へや]_はどこですか|방은 어디예요?
ワイファイありますか|와이파이 있어요?
朝食[ちょうしょく]_は何時[なんじ]からですか|아침 식사는 몇 시부터예요?`),
t6: group('t6','곤란할 때',`日本語[にほんご]がわかりません|일본어를 몰라요
ゆっくり話[はな]してください|천천히 말해 주세요
英語[えいご]でもいいですか|영어로 해도 돼요?
韓国[かんこく]から来[き]ました|한국에서 왔어요
大丈夫[だいじょうぶ]です|괜찮아요
助[たす]けてください|도와주세요
病院[びょういん]_はどこですか|병원은 어디예요?
気分[きぶん]が悪[わる]いです|몸이 안 좋아요
財布[さいふ]をなくしました|지갑을 잃어버렸어요
写真[しゃしん]を撮[と]ってもいいですか|사진 찍어도 돼요?`),
a1: group('a1','친구 말투',`本当[ほんとう]？|정말?
すごい|대단해
かわいい|귀여워
なるほど|그렇구나
まじで？|진짜?|c
やばい|큰일이다, 대박|c
うそ！|거짓말!|c
いいよ|좋아, 괜찮아|c
ちょっと待[ま]って|잠깐만|c
行[い]こう|가자|c`),
a2: group('a2','감정',`うれしい|기뻐
よかった|다행이다
悔[くや]しい|분해
寂[さび]しい|외로워
会[あ]いたい|보고 싶어|c
大好[だいす]き|정말 좋아해|c
信[しん]じてる|믿고 있어|c
頑張[がんば]って|힘내|c
心配[しんぱい]しないで|걱정하지 마|c
忘[わす]れないで|잊지 마|c`),
a3: group('a3','작품 속 대사',`任[まか]せて|맡겨 줘|c
しょうがない|어쩔 수 없지|c
何[なに]それ|그게 뭐야|c
お兄[にい]ちゃん|오빠, 형|c
行[い]くぞ|간다!|l
うるさい|시끄러워|l
お前[まえ]|너 (거친 말)|l
逃[に]げろ|도망쳐!|l
許[ゆる]さない|용서 못 해|l
ふざけるな|웃기지 마|l`),
};
export const TALK = [T.t1, T.a1, T.t2, T.t3, T.a2, T.t4, T.t5, T.a3, T.t6]; // 여행과 애니를 번갈아
export const SENTS = TALK;

// 점 붙은 글자·작은 글자: 보고 읽기
const letters = (id, name, note, list) => ({ id, name, note, letters: true, items: list.split(' ').map((c, i) => {
  const m = moras(c); return { id: id + '-' + (i + 1), text: c, kana: c, src: c, dict: [], tag: '', ko: m.map(x => x.k).join('') }; }) });
export const MARKS = [
  letters('m1', '점 두 개 (1)', '글자 오른쪽 위에 점 두 개가 붙으면 소리가 부드러워져요. か(카)는 が(가)가 돼요.', 'が ぎ ぐ げ ご ざ じ ず ぜ ぞ'),
  letters('m2', '점 두 개 (2)와 동그라미', 'は(하)에 점이 붙으면 ば(바), 동그라미가 붙으면 ぱ(파)예요.', 'だ で ど ば び ぶ べ ぼ ぱ ぴ ぷ ぺ ぽ'),
  letters('m3', '작은 ゃ ゅ ょ', '작게 쓴 ゃ ゅ ょ는 앞 글자와 붙여서 한 번에 읽어요. き와 ゃ가 만나면 캬예요.', 'きゃ きゅ きょ しゃ しゅ しょ ちゃ ちゅ ちょ じゃ りょ ひゃ'),
  letters('m4', '가타카나에서도 똑같이', '가타카나도 같은 규칙이에요. 줄표 ー는 앞소리를 길게 늘여요.', 'ガ ジ ズ デ ド バ ビ プ ポ シャ チュ ショ'),
];

const DICT = new Map();
for (const g of [...WORDS, ...TALK]) for (const it of g.items) for (const [k, y] of it.dict) if (!DICT.has(k)) DICT.set(k, y);
for (const [k, y] of Object.entries({ 'wi-fi': 'わいふぁい', wifi: 'わいふぁい', 良かった: 'よかった', 美味しい: 'おいしい', 有難う: 'ありがとう', 御座: 'ござ', 可愛い: 'かわいい', 凄い: 'すごい', 嘘: 'うそ', 下さい: 'ください', 御免: 'ごめん', 嬉しい: 'うれしい', 分かり: 'わかり', 淋しい: 'さびしい', 煩い: 'うるさい', 本気: 'まじ', 寿司: 'すし', '2人': 'ふたり', '1度': 'いちど', '1つ': 'ひとつ', '2つ': 'ふたつ', '3つ': 'みっつ', 仕様がない: 'しょうがない', 此処: 'ここ', 何処: 'どこ', 頂きます: 'いただきます', ご馳走様: 'ごちそうさま' })) DICT.set(k, y);
/** 한자가 섞인 글을 아는 만큼 가나로 바꾼다. own = 이 문장의 읽기(우선) */
export function toKana(text, own = []) {
  const m = new Map([...DICT, ...own]), keys = [...m.keys()].sort((a, b) => b.length - a.length);
  const ownKeys = own.map(o => o[0]).sort((a, b) => b.length - a.length);
  let s = text.toLowerCase(), out = '';
  while (s) { const k = ownKeys.find(x => s.startsWith(x)) || keys.find(x => s.startsWith(x.toLowerCase()));
    if (k) { out += m.get(k); s = s.slice(k.length); } else { const c = [...s][0]; out += c; s = s.slice(c.length); } }
  return out;
}
export const hasKanji = s => /[\p{Script=Han}]/u.test(s);
