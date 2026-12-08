// On-device voice disguise. Runs on the browser's audio thread (AudioWorklet), ~20 ms of delay.
//
// Pitch shift: two read heads move through a short delay line faster (higher voice) or slower
// (deeper voice) than real time. Each head fades in and out (sin^2 windows that always add up to 1)
// so the jump when a head wraps around can't be heard.
// Ring modulation (multiply by a low sine) gives the "robot" sound.
class PitchShifter extends AudioWorkletProcessor {
  constructor() {
    super();
    this.size = 8192;
    this.buf = new Float32Array(this.size);
    this.w = 0;
    this.phase = 0;
    this.ratio = 1;
    this.ring = 0;
    this.ringPhase = 0;
    this.win = Math.round(sampleRate * 0.04); // 40 ms grain
    this.port.onmessage = e => {
      if (typeof e.data.ratio === 'number') this.ratio = e.data.ratio;
      if (typeof e.data.ring === 'number') this.ring = e.data.ring;
    };
  }

  read(delay) {
    let pos = this.w - delay;
    while (pos < 0) pos += this.size;
    const i = Math.floor(pos), f = pos - i;
    const a = this.buf[i % this.size], b = this.buf[(i + 1) % this.size];
    return a + (b - a) * f;
  }

  process(inputs, outputs) {
    const input = inputs[0] && inputs[0][0];
    const out = outputs[0];
    if (!input) { for (const ch of out) ch.fill(0); return true; }
    const W = this.win;
    const step = (1 - this.ratio) / W;
    const twoPi = 2 * Math.PI;
    for (let n = 0; n < input.length; n++) {
      this.buf[this.w] = input[n];
      let y;
      if (this.ratio === 1) {
        y = input[n];
      } else {
        this.phase = (this.phase + step) % 1;
        if (this.phase < 0) this.phase += 1;
        const p1 = this.phase, p2 = (this.phase + 0.5) % 1;
        const g1 = Math.sin(Math.PI * p1) ** 2, g2 = Math.sin(Math.PI * p2) ** 2;
        y = this.read(p1 * W + 1) * g1 + this.read(p2 * W + 1) * g2;
      }
      if (this.ring > 0) {
        this.ringPhase += (twoPi * this.ring) / sampleRate;
        if (this.ringPhase > twoPi) this.ringPhase -= twoPi;
        y *= 0.35 + 0.65 * Math.sin(this.ringPhase);
      }
      for (const ch of out) ch[n] = y;
      this.w = (this.w + 1) % this.size;
    }
    return true;
  }
}

registerProcessor('pitch-shifter', PitchShifter);
