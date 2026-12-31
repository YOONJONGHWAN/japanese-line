// 듣기(기기 음성), 말 알아듣기(브라우저), 녹음
let voices = []; const synth = window.speechSynthesis;
const load = () => { voices = synth ? synth.getVoices().filter(v => /^ja/i.test(v.lang)) : []; };
if (synth) { load(); synth.addEventListener?.('voiceschanged', load); }
/** 일본어를 읽는다. 일본어 음성이 없으면 false */
export function say(text, rate = .85) {
  if (!synth) return false; if (!voices.length) load();
  synth.cancel();
  // 안드로이드는 목록이 비어 있어도 읽을 수 있어서 목록이 있는데 일본어만 없을 때 실패로 본다
  if (!voices.length && synth.getVoices().length) return false;
  const u = new SpeechSynthesisUtterance(text); u.lang = 'ja-JP'; u.rate = rate;
  const v = voices.find(v => /natural|google/i.test(v.name)) || voices[0]; if (v) u.voice = v;
  synth.speak(u); return true;
}
export const hush = () => synth?.cancel();

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const ANDROID = /android/i.test(navigator.userAgent);
export const canHear = !!SR;
// 안드로이드는 알아듣기와 녹음이 마이크를 함께 못 쓴다
export const recordsTogether = !ANDROID;
const ERR = { 'not-allowed': 'mic', 'service-not-allowed': 'service', 'audio-capture': 'nomic', network: 'service', 'language-not-supported': 'service', 'no-speech': 'silent', aborted: 'silent' };

/** 말하기 한 번. mode: 'hear'(알아듣기, 되면 녹음도) | 'record'(녹음만). stop()으로 끝낸다. onReady: 마이크가 실제로 켜진 순간 */
export function listen(mode, onReady = () => {}) {
  hush(); let rec, stream, sr, stopped = false, timer, up = false; const chunks = [];
  const ready = () => { if (!up && !stopped) { up = true; onReady(); } };
  const wantRec = mode === 'record' || !canHear || recordsTogether, wantHear = mode === 'hear' && canHear;
  const done = (async () => {
    const out = { alts: [], url: '', error: '' };
    if (wantRec) try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
      if (stopped) { stream.getTracks().forEach(t => t.stop()); return { ...out, error: 'silent' }; }
      rec = new MediaRecorder(stream); rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    } catch (e) { out.error = e?.name === 'NotFoundError' ? 'nomic' : 'mic'; if (!wantHear || out.error === 'mic') return out; }
    const recEnd = rec ? new Promise(r => { rec.onstop = r; }) : 0; rec?.start();
    if (wantHear && !stopped) {
      out.error = await new Promise(res => {
        sr = new SR(); sr.lang = 'ja-JP'; sr.maxAlternatives = 5; sr.interimResults = false; let err = '';
        sr.onaudiostart = ready; sr.onstart = () => setTimeout(ready, 800);
        sr.onresult = e => { out.alts = [...e.results[0]].map(a => a.transcript); };
        sr.onerror = e => { err = ERR[e.error] || 'service'; };
        sr.onend = () => res(out.alts.length ? '' : err || 'silent');
        timer = setTimeout(() => sr.stop(), 12000);
        try { sr.start(); } catch { res('service'); }
      });
    } else if (!stopped) { ready(); await new Promise(r => { sr = { stop: () => setTimeout(r, 250) }; timer = setTimeout(r, 12000); }); } // 끝소리가 잘리지 않게 조금 더 녹음
    clearTimeout(timer);
    if (rec) { if (rec.state !== 'inactive') rec.stop(); await recEnd; if (chunks.length) out.url = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType })); }
    stream?.getTracks().forEach(t => t.stop());
    return out;
  })();
  return { done, stop() { stopped = true; try { sr?.stop(); } catch {} } };
}
