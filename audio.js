// The drone: detuned oscillators on D -> low-pass filters -> long echo -> output.
// Reads synth.state. Further right = brighter; higher = low notes give way to high ones.
class Drone {
  // [frequency in Hz, waveform, level, layer]
  static VOICES = [
    [36.71, 'sine', 0.30, 'sub'],         // D1, felt more than heard
    [73.42, 'sawtooth', 0.19, 'low'],     // D2, a pair that beats slowly
    [73.42, 'sawtooth', 0.19, 'low'],
    [110.00, 'triangle', 0.14, 'low'],    // A2, the fifth
    [146.83, 'sawtooth', 0.06, 'middle'], // D3
    [155.56, 'triangle', 0.035, 'middle'],// Eb3, a quiet clash that adds dread
    [293.66, 'sawtooth', 0.07, 'high'],   // D4, a pair like the one below
    [293.66, 'sawtooth', 0.07, 'high'],
    [440.00, 'triangle', 0.10, 'high'],   // A4
    [587.33, 'triangle', 0.07, 'high'],   // D5
    [622.25, 'sine', 0.018, 'high']       // Eb5, the same clash far above
  ];
  constructor(ctx) {
    this.ctx = ctx;
    const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    const lfo = (hz, depth, param) => {
      const o = ctx.createOscillator();
      o.frequency.value = hz;
      o.connect(gain(depth, param));
      o.start();
    };
    const limiter = ctx.createDynamicsCompressor();
    limiter.connect(ctx.destination);
    this.master = gain(0, limiter);

    const echo = ctx.createConvolver();
    echo.buffer = this.room(7);
    echo.connect(gain(0.7, this.master));

    const lowpass = to => {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.Q.value = 0.8;
      f.connect(to);
      return f;
    };
    // Two filters in a row, for a steeper cut.
    const dry = gain(0.6, this.master);
    const steep = () => {
      const second = lowpass(dry);
      second.connect(echo);
      const pair = [lowpass(second), second];
      pair.forEach(f => lfo(0.05, 500, f.detune)); // the tone slowly opens and closes
      return pair;
    };
    this.filters = steep();
    this.highFilters = steep(); // opens further, so high notes are still heard on the dark side

    this.layers = {
      sub: gain(1, this.master), // skips filter and echo so the bass stays clean
      low: gain(1, this.filters[0]),
      middle: gain(1, this.filters[0]),
      high: gain(0, this.highFilters[0])
    };
    Drone.VOICES.forEach(([hz, type, level, layer], i) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = hz;
      if (layer !== 'sub') {
        o.detune.value = i % 2 ? 5 : -5;
        lfo(0.03 + i * 0.013, 4, o.detune); // each voice drifts at its own speed
      }
      o.connect(gain(level, this.layers[layer]));
      o.start();
    });
  }
  // A synthetic dark hall: fading noise that loses its highs.
  room(seconds) {
    const n = Math.round(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(2, n, this.ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const data = buffer.getChannelData(c);
      let low = 0;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        low += (Math.random() * 2 - 1 - low) * (0.35 - 0.3 * t);
        data[i] = low * Math.pow(1 - t, 3);
      }
    }
    return buffer;
  }
  update({ x, y, sounding }) {
    const glide = (param, value, seconds) => param.setTargetAtTime(value, this.ctx.currentTime, seconds);
    const height = 1 - y / 100;
    const cutoff = 110 * Math.pow(2, x / 100 * 4.5); // 110 Hz to about 2.5 kHz
    this.filters.forEach(f => glide(f.frequency, cutoff, 0.08));
    this.highFilters.forEach(f => glide(f.frequency, Math.min(5000, cutoff * 4), 0.08));
    // Fade between low and high notes so that the loudness stays even.
    const low = Math.cos(height * Math.PI / 2), high = Math.sin(height * Math.PI / 2);
    glide(this.layers.sub.gain, low, 0.08);
    glide(this.layers.low.gain, low, 0.08);
    glide(this.layers.middle.gain, 0.3 + 0.7 * low, 0.08);
    glide(this.layers.high.gain, high, 0.08);
    glide(this.master.gain, sounding ? 0.7 : 0, sounding ? 0.25 : 0.15);
  }
}
