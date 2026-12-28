// The drone: detuned oscillators around D -> low-pass filters -> long echo -> output.
// Reads synth.state. Further right = brighter; higher = low notes give way to high ones.
// The moods are different sets of notes on the same root, so they can be blended.
class Drone {
  // Per mood: detune and drift in cents, then voices as [frequency in Hz, waveform, level, layer].
  static MOODS = {
    // Root and fifth, with a clash a half step above.
    Ominous: { detune: 5, drift: 4, voices: [
      [73.42, 'sawtooth', 0.19, 'low'],      // D2, a pair that beats slowly
      [73.42, 'sawtooth', 0.19, 'low'],
      [110.00, 'triangle', 0.14, 'low'],     // A2
      [146.83, 'sawtooth', 0.06, 'middle'],  // D3
      [155.56, 'triangle', 0.035, 'middle'], // Eb3, the clash
      [293.66, 'sawtooth', 0.07, 'high'],    // D4, another pair
      [293.66, 'sawtooth', 0.07, 'high'],
      [440.00, 'triangle', 0.10, 'high'],    // A4
      [587.33, 'triangle', 0.07, 'high'],    // D5
      [622.25, 'sine', 0.018, 'high']        // Eb5, the clash far above
    ] },
    // A pure, almost still major chord, like a distant organ.
    Sacred: { detune: 1, drift: 1.5, voices: [
      [73.42, 'triangle', 0.32, 'low'],      // D2
      [110.13, 'triangle', 0.18, 'low'],     // A2
      [146.83, 'triangle', 0.16, 'low'],     // D3
      [183.54, 'triangle', 0.14, 'low'],     // F#3
      [220.26, 'triangle', 0.07, 'middle'],  // A3
      [293.66, 'triangle', 0.14, 'high'],    // D4
      [367.08, 'triangle', 0.12, 'high'],    // F#4
      [440.51, 'triangle', 0.10, 'high'],    // A4
      [587.33, 'sine', 0.07, 'high'],        // D5
      [660.76, 'sine', 0.05, 'high']         // E5
    ] },
    // A soft minor chord that never settles, with more waver.
    Longing: { detune: 7, drift: 8, voices: [
      [73.42, 'triangle', 0.32, 'low'],      // D2
      [110.00, 'triangle', 0.15, 'low'],     // A2
      [130.81, 'triangle', 0.13, 'low'],     // C3
      [174.61, 'sawtooth', 0.09, 'low'],     // F3
      [261.63, 'triangle', 0.06, 'middle'],  // C4
      [349.23, 'sawtooth', 0.08, 'high'],    // F4
      [440.00, 'triangle', 0.11, 'high'],    // A4
      [523.25, 'triangle', 0.10, 'high'],    // C5
      [659.26, 'sine', 0.07, 'high']         // E5
    ] }
  };
  next = null; // time of the next beat
  kicks = []; // recent and coming kicks, for the picture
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
    this.duck = gain(1, this.master); // dips on every kick, so the drone breathes with the beat

    const echo = ctx.createConvolver();
    echo.buffer = this.room(7);
    echo.connect(gain(0.7, this.duck));

    const lowpass = to => {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.Q.value = 0.8;
      f.connect(to);
      return f;
    };
    // Two filters in a row, for a steeper cut.
    const dry = gain(0.6, this.duck);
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
      sub: gain(1, this.duck), // skips filter and echo so the bass stays clean
      low: gain(1, this.filters[0]),
      middle: gain(1, this.filters[0]),
      high: gain(0, this.highFilters[0])
    };
    const voice = (hz, type, level, to, detune) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = hz;
      o.detune.value = detune;
      o.connect(gain(level, to));
      o.start();
      return o;
    };
    voice(36.71, 'sine', 0.30, this.layers.sub, 0); // D1, felt more than heard, in every mood
    this.moods = Object.values(Drone.MOODS).map(({ detune, drift, voices }) => {
      const parts = {
        low: gain(0, this.layers.low),
        middle: gain(0, this.layers.middle),
        high: gain(0, this.layers.high)
      };
      voices.forEach(([hz, type, level, layer], i) => {
        const o = voice(hz, type, level, parts[layer], i % 2 ? -detune : detune);
        lfo(0.043 + i * 0.013, drift, o.detune); // each voice drifts at its own speed
      });
      return Object.values(parts);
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
  // Plan the beats of the next moment. Call often; the audio clock keeps them exactly even.
  schedule({ sounding, pulse, bpm }, until = this.ctx.currentTime + 0.15) {
    const beat = 60 / bpm;
    const now = this.ctx.currentTime;
    if (!sounding) { this.next = null; this.kicks = []; return; }
    if (this.next == null) this.next = now + 0.05;
    while (this.next < now) this.next += beat; // the page was asleep: skip what was missed
    for (; this.next < until; this.next += beat) {
      if (!pulse) continue;
      const amount = pulse / 100;
      this.kick(this.next, amount);
      this.duck.gain.setTargetAtTime(1 - 0.65 * amount, this.next, 0.012);
      this.duck.gain.setTargetAtTime(1, this.next + 0.07, beat * 0.25);
      if (pulse > 35) this.hat(this.next + beat / 2, (pulse - 35) / 65);
      this.kicks.push(this.next);
    }
  }
  // How hard the beat is hitting right now, 0 to 1, for the picture.
  hit() {
    const now = this.ctx.currentTime - (this.ctx.outputLatency || 0);
    while (this.kicks.length > 1 && this.kicks[1] <= now) this.kicks.shift();
    return this.kicks.length && this.kicks[0] <= now ? Math.exp((this.kicks[0] - now) / 0.13) : 0;
  }
  kick(t, amount) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(46, t + 0.09);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.95 * amount, t + 0.003);
    g.gain.setTargetAtTime(0, t + 0.04, 0.09);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.7);
  }
  // A short, quiet hiss between the kicks.
  hat(t, amount) {
    if (!this.hiss) {
      this.hiss = this.ctx.createBuffer(1, Math.round(this.ctx.sampleRate * 0.2), this.ctx.sampleRate);
      const data = this.hiss.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.hiss;
    f.type = 'highpass';
    f.frequency.value = 7000;
    g.gain.setValueAtTime(0.12 * amount, t);
    g.gain.setTargetAtTime(0, t, 0.03);
    s.connect(f).connect(g).connect(this.master);
    s.start(t);
  }
  update({ x, y, sounding, moods }) {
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
    // A slider sets how much of its mood you hear. Past 100 in total they share, so blends do not get louder.
    const total = Math.max(100, moods.reduce((a, b) => a + b, 0));
    this.moods.forEach((parts, i) => parts.forEach(p => glide(p.gain, Math.sqrt(moods[i] / total), 0.3)));
    glide(this.master.gain, sounding ? 0.7 : 0, sounding ? 0.25 : 0.15);
  }
}
