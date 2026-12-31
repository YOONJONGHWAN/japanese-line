// 듣기(기기 음성), 말 알아듣기(브라우저), 녹음
import { tidy, wav } from './wav.js';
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

const wait = ms => new Promise(r => setTimeout(r, ms));
/** 압축 없이 녹음한다. 지원하지 않는 브라우저만 MediaRecorder를 쓴다. stop() → {url, note} */
async function record(ctx, stream, ready) {
  if (ctx?.audioWorklet) try {
    if (ctx.state !== 'running') await ctx.resume();
    await ctx.audioWorklet.addModule(new URL('./rec-worklet.js', import.meta.url));
    const src = ctx.createMediaStreamSource(stream), node = new AudioWorkletNode(ctx, 'rec', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' });
    const chunks = []; let t0 = 0, t1 = 0;
    // 마이크가 켜진 직후의 빈 소리는 버리고, 소리가 들어오기 시작하면 녹음으로 친다
    node.port.onmessage = e => { if (!t0 && e.data.every(v => v === 0)) return; t1 = performance.now(); if (!t0) { t0 = t1; ready(); } chunks.push(e.data); };
    src.connect(node); setTimeout(ready, 1200);
    return async () => { await wait(60); node.port.onmessage = null; src.disconnect(); if (!chunks.length) return { url: '', note: 'silent' };
      const { pcm, note } = tidy(chunks, ctx.sampleRate, (t1 - t0) / 1000 + chunks[0].length / ctx.sampleRate); return { url: note === 'silent' ? '' : URL.createObjectURL(wav(pcm, ctx.sampleRate)), note }; };
  } catch {}
  const rec = new MediaRecorder(stream, { audioBitsPerSecond: 128000 }), chunks = [], end = new Promise(r => { rec.onstop = r; });
  rec.ondataavailable = e => e.data.size && chunks.push(e.data); rec.start(); ready();
  return async () => { if (rec.state !== 'inactive') rec.stop(); await end; return { url: chunks.length ? URL.createObjectURL(new Blob(chunks, { type: rec.mimeType })) : '', note: '' }; };
}

/** 말하기 한 번. mode: 'hear'(알아듣기, 되면 녹음도) | 'record'(녹음만). stop()으로 끝낸다. onReady: 마이크가 실제로 켜진 순간 */
export function listen(mode, onReady = () => {}) {
  const talking = synth?.speaking; hush(); let finish, stream, sr, stopped = false, timer, up = false;
  const ready = () => { if (!up && !stopped) { up = true; onReady(); } };
  const wantRec = mode === 'record' || !canHear || recordsTogether, wantHear = mode === 'hear' && canHear;
  let ctx; if (wantRec) try { ctx = new AudioContext({ latencyHint: 'playback' }); } catch {}
  const done = (async () => {
    const out = { alts: [], url: '', error: '', note: '' };
    if (wantRec) try {
      if (ANDROID || talking) await wait(400); // 앞서 쓴 마이크와 스피커가 완전히 풀리기를 기다린다
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      if (stopped) { stream.getTracks().forEach(t => t.stop()); ctx?.close(); return { ...out, error: 'silent' }; }
      finish = await record(ctx, stream, wantHear ? () => {} : ready);
    } catch (e) { out.error = e?.name === 'NotFoundError' ? 'nomic' : 'mic'; if (!wantHear || out.error === 'mic') { stream?.getTracks().forEach(t => t.stop()); ctx?.close(); return out; } }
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
    } else if (!stopped) { await new Promise(r => { sr = { stop: () => setTimeout(r, 250) }; timer = setTimeout(r, 12000); }); } // 끝소리가 잘리지 않게 조금 더 녹음
    clearTimeout(timer);
    if (finish) { const r = await finish(); out.url = r.url; out.note = r.note; if (!wantHear && !r.url) out.error = 'silent'; }
    stream?.getTracks().forEach(t => t.stop()); await ctx?.close().catch(() => {});
    if (ANDROID && finish) await wait(300); // 소리가 통화용에서 일반 재생으로 돌아올 시간
    return out;
  })();
  return { done, stop() { stopped = true; try { sr?.stop(); } catch {} } };
}
