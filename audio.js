// The drone: detuned oscillators around D -> low-pass filters -> long echo -> output.
// Reads synth.state. Further right = brighter; higher = low notes give way to high ones.
// The two moods are different sets of notes on the same root; one slider fades between them.
class Drone {
  // Per mood: detune and drift in cents, then voices as [frequency in Hz, waveform, level, layer].
  // Notes in the dark layer live only in the lower part and creep in and out.
  static MOODS = {
    // Root and fifth, with a clash a half step above.
    Ominous: { chord: 'D A + Eb Ab', detune: 5, drift: 4, voices: [
      [51.91, 'triangle', 0.20, 'dark'],     // Ab1, the menacing interval above the lowest D
      [77.78, 'sawtooth', 0.13, 'dark'],     // Eb2, grinds against D2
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
    // A soft minor chord that never settles, with more waver.
    Longing: { chord: 'D F A C E', detune: 7, drift: 8, voices: [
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
  // Where the bass goes, in half steps from D. The notes above it stay, so each move changes their meaning.
  static BASS = {
    Ominous: [0, -2, 1, -4], // D, C, Eb, Bb: narrow, uneasy steps
    Longing: [0, -4, 3, -2]  // D, Bb, F, C: wider, warmer ones
  };
  static BASS_HOLD = 30; // seconds on each bass note
  static BASS_SLIDE = 0.6; // seconds; how quickly it settles on the next note
  // shift: half steps from D it is going to; from: where it came from; at: when it left
  bass = { step: 0, shift: 0, from: 0, at: 0, due: null };
  next = null; // time of the next beat
  throbs = []; // recent and coming throbs, for the picture
  beats = 0; // how many beats have been planned since the sound began
  voices = []; // every note, with all that decides how loud it is
  constructor(ctx) {
    this.ctx = ctx;
    this.born = ctx.currentTime;
    const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    const lfo = (hz, depth, param) => {
      const o = ctx.createOscillator();
      o.frequency.value = hz;
      o.connect(gain(depth, param));
      o.start();
    };
    const limiter = ctx.createDynamicsCompressor();
    // Only catches peaks. The default settings squeeze so hard that a climb cannot grow.
    limiter.threshold.value = -9;
    limiter.knee.value = 6;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.2;
    limiter.connect(ctx.destination);
    this.meter = ctx.createAnalyser(); // these only listen, for the terminal
    this.meter.fftSize = 8192;
    this.spectrum = ctx.createAnalyser(); // slower but sharper, to tell deep notes apart
    this.spectrum.fftSize = 16384;
    this.spectrum.smoothingTimeConstant = 0.6;
    limiter.connect(this.meter);
    limiter.connect(this.spectrum);
    const split = ctx.createChannelSplitter(2);
    limiter.connect(split);
    this.sides = [0, 1].map(i => {
      const a = ctx.createAnalyser();
      a.fftSize = 4096;
      split.connect(a, i);
      return a;
    });
    this.master = gain(0, limiter);
    this.bassTune = ctx.createConstantSource(); // cents from D, for every bass voice at once
    this.bassTune.offset.value = 0;
    this.bassTune.start();
    this.duck = gain(1, this.master); // dips on every throb, so the drone breathes with the beat
    this.body = gain(1, this.duck); // the whole drone; swells as the line climbs

    const echo = ctx.createConvolver();
    echo.buffer = this.room(7);
    echo.connect(gain(0.7, this.body));

    const lowpass = to => {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.Q.value = 0.8;
      f.connect(to);
      return f;
    };
    // Two filters in a row, for a steeper cut.
    const dry = gain(0.6, this.body);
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
      sub: gain(1, this.body), // skips filter and echo so the bass stays clean
      dark: gain(0, this.filters[0]),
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
    const sub = voice(36.71, 'sine', 0.30, this.layers.sub, 0); // D1, felt more than heard, in every mood
    this.bassTune.connect(sub.detune);
    this.voices.push({ hz: 36.71, bass: true, level: 0.30, gains: [this.layers.sub] });
    this.rumble(voice, lfo, gain);
    this.moods = Object.values(Drone.MOODS).map(({ detune, drift, voices }) => {
      const parts = {
        dark: gain(0, this.layers.dark),
        low: gain(0, this.layers.low),
        middle: gain(0, this.layers.middle),
        high: gain(0, this.layers.high)
      };
      voices.forEach(([hz, type, level, layer], i) => {
        let to = parts[layer], creep = 0;
        if (layer === 'dark') {
          to = gain(0.6, to);
          creep = 0.047 + i * 0.026;
          lfo(creep, 0.55, to.gain); // each at its own pace, so the mix keeps changing
        }
        const o = voice(hz, type, level, to, i % 2 ? -detune : detune);
        const bass = hz === 73.42; // D2 moves with the bass
        if (bass) this.bassTune.connect(o.detune);
        this.voices.push({ hz, bass, level, creep, gains: [this.layers[layer], parts[layer]], filters: layer === 'high' ? this.highFilters : this.filters });
        lfo(0.043 + i * 0.013, drift, o.detune); // each voice drifts at its own speed
      });
      return Object.values(parts);
    });
  }
  // The deepest layer, only near the bottom: two rough D1 voices that beat against each other,
  // and an uneven roll of dark noise, like something heavy far away.
  rumble(voice, lfo, gain) {
    const { ctx } = this;
    this.layers.deep = gain(0, this.body);
    const filter = (type, hz, to) => {
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = hz;
      f.connect(to);
      return f;
    };
    const floor = filter('highpass', 24, this.layers.deep); // below this nothing is heard, it only eats loudness
    const rough = filter('lowpass', 130, floor);
    // Together they throb about once a second.
    for (const detune of [-22, 22]) this.bassTune.connect(voice(36.71, 'sawtooth', 0.34, rough, detune).detune);
    const roll = gain(1.5, filter('lowpass', 75, floor));
    lfo(0.13, 0.5, roll.gain); // two slow swells that never line up
    lfo(0.31, 0.4, roll.gain);
    const noise = ctx.createBufferSource();
    noise.buffer = this.darkNoise(11);
    noise.loop = true;
    noise.connect(roll);
    noise.start();
  }
  // Noise with little but lows. The end is blended into the start, so it loops without a click.
  darkNoise(seconds) {
    const n = Math.round(this.ctx.sampleRate * seconds), blend = this.ctx.sampleRate;
    const raw = new Float32Array(n + blend);
    for (let i = 1; i < raw.length; i++) raw[i] = raw[i - 1] * 0.99 + (Math.random() * 2 - 1) * 0.1;
    const buffer = this.ctx.createBuffer(1, n, this.ctx.sampleRate), data = buffer.getChannelData(0);
    for (let i = 0; i < n; i++) {
      const t = Math.min(1, i / blend) * Math.PI / 2;
      data[i] = i < blend ? raw[i] * Math.sin(t) + raw[n + i] * Math.cos(t) : raw[i];
    }
    return buffer;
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
  schedule({ sounding, pulse, bpm, mood }, until = this.ctx.currentTime + 0.15) {
    const beat = this.beat = 60 / bpm;
    const now = this.ctx.currentTime;
    if (!sounding) { this.moveBass(now, 0); this.bass.due = null; this.next = null; this.throbs = this.throbs.filter(b => b.t <= now); this.beats = 0; return; }
    if (this.next == null) this.next = now + 0.05;
    while (this.next < now) this.next += beat; // the page was asleep: skip what was missed
    for (; this.next < until; this.next += beat) {
      this.beats++;
      this.bass.due ??= this.next + Drone.BASS_HOLD;
      if (this.next >= this.bass.due) { // on a beat, so it falls in step with the pulse
        const { step, path } = this.nextBass(mood);
        this.moveBass(this.next, step, path);
        this.bass.due = this.next + Drone.BASS_HOLD;
      }
      if (!pulse) continue;
      const amount = pulse / 100;
      this.throb(this.next, amount);
      this.duck.gain.setTargetAtTime(1 - 0.4 * amount, this.next, 0.03);
      this.duck.gain.setTargetAtTime(1, this.next + 0.12, Math.min(0.3, beat * 0.25));
      this.throbs.push({ t: this.next, amount, shift: this.bass.shift });
    }
  }
  // The place on the path where the bass goes next, if the mood stays.
  nextBass(mood) {
    const path = mood < 50 ? Drone.BASS.Ominous : Drone.BASS.Longing, step = (this.bass.step + 1) % path.length;
    return { step, path, shift: path[step] };
  }
  // Slide the bass to a place on its path. It takes about two seconds.
  moveBass(t, step, path = Drone.BASS.Ominous) {
    if (step === this.bass.step) return;
    this.bass.from = this.bassAt(t);
    this.bass.at = t;
    this.bass.step = step;
    this.bass.shift = path[step];
    this.bassTune.offset.cancelScheduledValues(t); // stopping also calls off a move that is about to begin
    this.bassTune.offset.setTargetAtTime(100 * path[step], t, Drone.BASS_SLIDE);
  }
  // Where the bass is at a moment, in half steps from D, on its way included.
  bassAt(t) {
    const { from, shift, at } = this.bass;
    return t < at ? from : shift + (from - shift) * Math.exp((at - t) / Drone.BASS_SLIDE);
  }
  // What is really going on right now, for the terminal.
  readings() {
    const { ctx } = this, now = ctx.currentTime, db = v => 20 * Math.log10(v + 1e-9);
    const wave = this.wave ??= new Float32Array(this.meter.fftSize);
    this.meter.getFloatTimeDomainData(wave);
    const level = db(Math.sqrt(wave.reduce((s, v) => s + v * v, 0) / wave.length));
    // The strength of each note: its own level, through its layer, mood and filters.
    const sum = {}, tune = 2 ** (this.bassTune.offset.value / 1200);
    for (const { hz: root, bass, level, creep, gains, filters = [] } of this.voices) {
      const hz = bass ? root * tune : root;
      let v = level * gains.reduce((p, g) => p * g.gain.value, 1);
      if (creep) v *= 0.6 + 0.55 * Math.sin(2 * Math.PI * creep * (now - this.born));
      const size = new Float32Array(1);
      for (const f of filters) { f.getFrequencyResponse(new Float32Array([hz]), size, new Float32Array(1)); v *= size[0]; }
      const name = Drone.noteName(hz);
      (sum[name] ??= { name, hz, power: 0 }).power += v * v;
    }
    const notes = Object.values(sum).map(({ name, hz, power }) => ({ name, hz, level: db(Math.sqrt(power)) }));
    const last = this.next == null ? 0 : this.beats - Math.ceil((this.next - now) / this.beat);
    return { level, notes, bass: Drone.noteName(36.71 * 2 ** (this.bass.shift / 12)).slice(0, -1), bassLeft: this.bass.due == null ? 0 : Math.max(0, this.bass.due - now), cutoff: this.filters[0].frequency.value, rumble: this.layers.deep.gain.value / 0.55,
      beat: last >= 0 && this.next != null ? last % 4 + 1 : 0, rate: ctx.sampleRate, delay: (ctx.baseLatency || 0) + (ctx.outputLatency || 0) };
  }
  static noteName(hz) {
    const m = Math.round(69 + 12 * Math.log2(hz / 440));
    return ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'][m % 12] + (Math.floor(m / 12) - 1);
  }
  // How hard the beat is hitting right now, 0 to 1, for the picture.
  hit() {
    const now = this.ctx.currentTime - (this.ctx.outputLatency || 0);
    while (this.throbs.length && this.throbs[0].t < now - 5) this.throbs.shift(); // long enough for its ripple to fade
    const last = this.throbs.filter(b => b.t <= now).pop();
    return last ? last.amount * Math.exp((last.t - now) / 0.2) : 0;
  }
  // One soft, low push on the bass note, like a slow heart. No click, no hiss.
  throb(t, amount) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    const low = 36.71 * 2 ** (this.bass.shift / 12);
    o.frequency.setValueAtTime(2 * low, t); // sinks by an octave
    o.frequency.exponentialRampToValueAtTime(low, t + 0.18);
    g.gain.setValueAtTime(0, t);
    g.gain.setTargetAtTime(0.85 * amount, t, 0.02); // swells in instead of striking
    g.gain.setTargetAtTime(0, t + 0.09, 0.13);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 1.1);
  }
  update({ x, y, sounding, mood }) {
    const glide = (param, value, seconds) => param.setTargetAtTime(value, this.ctx.currentTime, seconds);
    const height = 1 - y / 100;
    const cutoff = 110 * Math.pow(2, x / 100 * 4.5); // 110 Hz to about 2.5 kHz
    this.filters.forEach(f => glide(f.frequency, cutoff, 0.08));
    this.highFilters.forEach(f => glide(f.frequency, Math.min(7000, cutoff * (4 + 3 * height)), 0.08));
    // Climbing hands over from low to high notes, but keeps some bass under them, and swells:
    // the top is the fullest and strongest place, not the thinnest.
    const ramp = (from, to) => { const t = Math.max(0, Math.min(1, (height - from) / (to - from))); return t * t * (3 - 2 * t); };
    const low = Math.cos(height * Math.PI / 2);
    const high = Math.sin(ramp(0.22, 1) * Math.PI / 2); // silent in the lower part: down there it stays dark
    const depth = (1 - height) ** 2; // at the bottom the rumble takes over from the notes above it
    glide(this.layers.deep.gain, 0.55 * depth, 0.15);
    glide(this.layers.dark.gain, 1 - ramp(0.3, 0.7), 0.15);
    glide(this.layers.sub.gain, 0.3 + 0.7 * low, 0.08);
    glide(this.layers.low.gain, (0.12 + 0.88 * low) * (1 - 0.4 * depth), 0.08);
    glide(this.layers.middle.gain, (0.35 + 0.65 * low) * (0.25 + 0.75 * ramp(0.05, 0.4)), 0.08);
    glide(this.layers.high.gain, 1.7 * high, 0.08);
    glide(this.body.gain, 0.45 + 0.6 * height * height, 0.08);
    // 0 = Ominous, 100 = Longing, fading so that the loudness stays even.
    const turn = mood / 100 * Math.PI / 2, shares = [Math.cos(turn), Math.sin(turn)];
    this.moods.forEach((parts, i) => parts.forEach(p => glide(p.gain, shares[i], 0.3)));
    glide(this.master.gain, sounding ? 0.7 : 0, sounding ? 0.25 : 0.15);
  }
}
