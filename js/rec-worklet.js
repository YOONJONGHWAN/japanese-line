// 마이크 소리를 압축하지 않고 그대로 모아 보낸다
registerProcessor('rec', class extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(2048); this.n = 0; }
  process([input]) {
    const c = input[0]; if (!c) return true;
    for (let i = 0; i < c.length; i++) { this.b[this.n++] = c[i]; if (this.n === 2048) { this.port.postMessage(this.b.slice()); this.n = 0; } }
    return true;
  }
});
