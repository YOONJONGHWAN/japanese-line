/** 녹음 조각을 정리한다. elapsed = 실제로 흐른 초. → {pcm, note:''|'gap'|'quiet'|'silent'} */
export function tidy(chunks, rate, elapsed) {
  const n = chunks.reduce((s, c) => s + c.length, 0), x = new Float32Array(n); let o = 0; for (const c of chunks) { x.set(c, o); o += c.length; }
  let sum = 0; for (const v of x) sum += v; const dc = n ? sum / n : 0;
  let run = 0, worst = 0, begun = false; // 마이크를 빼앗기면 값이 정확히 0으로 이어진다
  for (const v of x) { if (v === 0) run++; else { if (begun) worst = Math.max(worst, run); begun = true; run = 0; } }
  const lost = elapsed - n / rate, gap = worst > rate * .06 || lost > Math.max(.25, elapsed * .08);
  // 딱 한 번 튄 소리에 끌려가지 않게 10ms 구간별 최댓값의 상위 2%를 기준으로 키운다
  const w = Math.max(1, rate / 100 | 0), peaks = []; for (let i = 0; i < n; i += w) { let p = 0; for (let j = i; j < Math.min(n, i + w); j++) p = Math.max(p, Math.abs(x[j] - dc)); peaks.push(p); }
  peaks.sort((a, b) => b - a); const top = peaks[peaks.length * .02 | 0] || 0;
  if (top < .002) return { pcm: x, note: 'silent' };
  const gain = Math.min(20, .8 / top); for (let i = 0; i < n; i++) x[i] = Math.max(-1, Math.min(1, (x[i] - dc) * gain));
  return { pcm: x, note: gap ? 'gap' : top < .03 ? 'quiet' : '' };
}
export function wav(pcm, rate) {
  const b = new DataView(new ArrayBuffer(44 + pcm.length * 2)), t = (o, s) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  t(0, 'RIFF'); b.setUint32(4, 36 + pcm.length * 2, true); t(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
  b.setUint32(24, rate, true); b.setUint32(28, rate * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); t(36, 'data'); b.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) b.setInt16(44 + i * 2, pcm[i] * 32767, true);
  return new Blob([b], { type: 'audio/wav' });
}
