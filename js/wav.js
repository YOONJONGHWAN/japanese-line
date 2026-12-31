/** 녹음 조각을 정리한다. → {pcm, note:''|'gap'|'quiet'|'silent'} */
export function tidy(chunks, rate) {
  const n = chunks.reduce((s, c) => s + c.length, 0), x = new Float32Array(n); let o = 0; for (const c of chunks) { x.set(c, o); o += c.length; }
  let sum = 0; for (const v of x) sum += v; const dc = n ? sum / n : 0;
  const peak = (a, b) => { let p = 0; for (let j = Math.max(0, a | 0); j < Math.min(n, b | 0); j++) p = Math.max(p, Math.abs(x[j] - dc)); return p; };
  // 딱 한 번 튄 소리에 끌려가지 않게 10ms 구간별 최댓값의 상위 2%를 기준으로 삼는다
  const w = Math.max(1, rate / 100 | 0), peaks = []; for (let i = 0; i < n; i += w) peaks.push(peak(i, i + w));
  const top = [...peaks].sort((a, b) => b - a)[peaks.length * .02 | 0] || 0;
  if (top < .002) return { pcm: x, note: 'silent' };
  // 말이 시작된 곳: 50ms 넘게 이어지는 큰 소리 (잠깐 튀는 잡음은 제외)
  let first = peaks.findIndex((_, i) => i + 5 <= peaks.length && peaks.slice(i, i + 5).every(p => p > top * .15)); if (first < 0) first = 0;
  const onset = first * w; let from = Math.max(0, onset - rate * .3 | 0), gap = false;
  // 값이 정확히 0으로 이어진 곳. 말하기 전이면 잘라내고, 큰 소리가 뚝 끊겼다가 이어질 때만 끊김으로 본다.
  // 말 사이의 쉼이나 っ처럼 소리가 잦아드는 곳, 말하기 전 잡음은 끊김이 아니다.
  for (let i = 0; i < n; i++) if (x[i] === 0) { let j = i; while (j < n && x[j] === 0) j++;
    if (j - i > rate * .06) { if (j <= onset + w) from = Math.max(from, j);
      else if (i > onset && peak(i - rate * .003, i) > top * .3 && peak(j, j + rate * .01) > top * .1) gap = true; } i = j; }
  const pcm = x.slice(from), gain = Math.min(20, .8 / top); for (let i = 0; i < pcm.length; i++) pcm[i] = Math.max(-1, Math.min(1, (pcm[i] - dc) * gain));
  return { pcm, note: gap ? 'gap' : top < .03 ? 'quiet' : '' };
}
export function wav(pcm, rate) {
  const b = new DataView(new ArrayBuffer(44 + pcm.length * 2)), t = (o, s) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  t(0, 'RIFF'); b.setUint32(4, 36 + pcm.length * 2, true); t(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
  b.setUint32(24, rate, true); b.setUint32(28, rate * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); t(36, 'data'); b.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) b.setInt16(44 + i * 2, pcm[i] * 32767, true);
  return new Blob([b], { type: 'audio/wav' });
}
