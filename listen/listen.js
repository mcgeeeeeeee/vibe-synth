// Plays a written performance through the real synth.js and audio.js, faster than real time,
// then turns the sound into a report, a picture and a WAV file. See MANUAL.md for the format.
const RATE = 44100, STEP = 1024, FFT = 8192;
const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const noteName = hz => { const m = Math.round(69 + 12 * Math.log2(hz / 440)); return NOTES[m % 12] + (Math.floor(m / 12) - 1); };
const db = power => 10 * Math.log10(power + 1e-12);
const SLIDERS = { mood: [0, 100], pulse: [0, 100], bpm: [60, 160], speed: [0.25, 4] };

function check(p) {
  const bad = text => { throw new Error(text); };
  const number = (v, lo, hi, what) => { if (typeof v !== 'number' || !(v >= lo && v <= hi)) bad(`${what} must be a number from ${lo} to ${hi}, not ${JSON.stringify(v)}`); };
  const known = ['about', 'seconds', 'line', 'changes', ...Object.keys(SLIDERS)];
  for (const k of Object.keys(p)) if (!known.includes(k)) bad(`unknown setting "${k}". Known: ${known.join(', ')}`);
  p.seconds ??= 30;
  number(p.seconds, 2, 120, 'seconds');
  for (const k in SLIDERS) if (k in p) number(p[k], ...SLIDERS[k], k);
  if (!Array.isArray(p.line) || !p.line.length) bad('line must be a list of [across, height, seconds]');
  p.line.forEach(([x, h, t], i) => {
    number(x, 0, 100, `line point ${i + 1}, across`);
    number(h, 0, 100, `line point ${i + 1}, height`);
    number(t, i ? p.line[i - 1][2] : 0, p.seconds, `line point ${i + 1}, seconds`);
  });
  for (const [t, k, v] of p.changes ??= []) {
    number(t, 0, p.seconds, 'time of a change');
    if (!SLIDERS[k]) bad(`cannot change "${k}"`);
    number(v, ...SLIDERS[k], k);
  }
}

// A smooth curve through the given points, reported about 120 times a second like a mouse.
function hand(line) {
  const out = [];
  for (let i = 0; i < line.length - 1; i++) {
    const p = [line[Math.max(0, i - 1)], line[i], line[i + 1], line[Math.min(line.length - 1, i + 2)]];
    const n = Math.max(1, Math.round((p[2][2] - p[1][2]) * 120));
    for (let j = 1; j <= n; j++) {
      const u = j / n;
      const at = k => 0.5 * (2 * p[1][k] + (p[2][k] - p[0][k]) * u + (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * u * u
        + (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * u ** 3);
      const pct = v => Math.max(0, Math.min(100, v));
      out.push([pct(at(0)), pct(at(1)), p[1][2] + (p[2][2] - p[1][2]) * u]);
    }
  }
  return out;
}

async function play(p) {
  const ctx = new OfflineAudioContext(2, Math.round(p.seconds * RATE), RATE);
  const synth = new Synth(), drone = new Drone(ctx);
  for (const k in SLIDERS) if (k in p) synth.state[k] = p[k];
  synth.onChange = () => drone.update(synth.state);
  const flip = ([x, h, t]) => [x, 100 - h, t]; // the synth counts from the top
  const start = p.line[0][2], end = p.line[p.line.length - 1][2];
  const moves = hand(p.line).map(flip), changes = [...p.changes].sort((a, b) => a[0] - b[0]);
  const path = [];
  let before = 0, down = false, up = false;
  const step = t => {
    while (changes.length && changes[0][0] <= t) { const [, k, v] = changes.shift(); synth.setState({ [k]: v }); }
    if (!down && t >= start) { synth.down(flip(p.line[0])); down = true; }
    if (down && !up) {
      const now = [];
      while (moves.length && moves[0][2] <= t) now.push(moves.shift());
      synth.move(now);
      if (!moves.length && t >= end) { synth.up(); up = true; }
    } else if (up) synth.advance(t - before);
    before = t;
    drone.schedule(synth.state, t + 0.15);
    path.push([t, synth.state.x, 100 - synth.state.y]);
  };
  step(0);
  for (let f = STEP; f < ctx.length; f += STEP) ctx.suspend(f / RATE).then(() => { step(f / RATE); ctx.resume(); });
  const sound = await ctx.startRendering();
  const line = synth.state.line;
  const round = line.duration ? (line.closed ? 1 : 2) * line.duration / synth.rate(line) : 0;
  return { sound, path, state: synth.state, round, closed: line.closed };
}

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const w = -2 * Math.PI / len, half = len / 2;
    for (let k = 0; k < half; k++) {
      const c = Math.cos(w * k), s = Math.sin(w * k);
      for (let i = k; i < n; i += len) {
        const j = i + half, a = re[j] * c - im[j] * s, b = re[j] * s + im[j] * c;
        re[j] = re[i] - a; im[j] = im[i] - b; re[i] += a; im[i] += b;
      }
    }
  }
}

// How strongly the ear counts each frequency: the weighting of the broadcast loudness standard, BS.1770.
const EAR = Float64Array.from({ length: FFT / 2 }, (_, k) => {
  const w = 2 * Math.PI * k * RATE / FFT / 48000;
  const size = (a, b, c) => (a + b * Math.cos(w) + c * Math.cos(2 * w)) ** 2 + (b * Math.sin(w) + c * Math.sin(2 * w)) ** 2;
  return size(1.53512485958697, -2.69169618940638, 1.19839281085285) / size(1, -1.69065929318241, 0.73248077421585)
    * size(1, -2, 1) / (size(1, -1.99004745483398, 0.99007225036621) || 1);
});
const BANDS = [['sub, felt (20-60 Hz)', 20, 60], ['bass (60-200)', 60, 200], ['low middle, mud (200-600)', 200, 600],
  ['middle (600-2000)', 600, 2000], ['harsh zone (2000-5000)', 2000, 5000], ['air (5000-16000)', 5000, 16000]];
function analyse(sound, columns) {
  const L = sound.getChannelData(0), R = sound.getChannelData(1), n = L.length;
  let peak = 0, ll = 0, rr = 0, lr = 0;
  for (let i = 0; i < n; i++) { peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); ll += L[i] * L[i]; rr += R[i] * R[i]; lr += L[i] * R[i]; }
  const window_ = Float64Array.from({ length: FFT }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / FFT));
  const frames = [], mean = new Float64Array(FFT / 2);
  for (let c = 0; c < columns; c++) {
    const from = Math.round((n - FFT) * c / (columns - 1));
    const re = new Float64Array(FFT), im = new Float64Array(FFT);
    let power = 0;
    // Left and right go through one transform together; adding both halves gives the energy of the two.
    for (let i = 0; i < FFT; i++) { re[i] = L[from + i] * window_[i]; im[i] = R[from + i] * window_[i]; power += (L[from + i] ** 2 + R[from + i] ** 2) / 2; }
    fft(re, im);
    const spectrum = new Float64Array(FFT / 2);
    let sum = 0, weighted = 0, heard = 0;
    for (let k = 1; k < FFT / 2; k++) {
      spectrum[k] = (re[k] ** 2 + im[k] ** 2 + re[FFT - k] ** 2 + im[FFT - k] ** 2) / 4 / (FFT * FFT / 16);
      heard += spectrum[k] * EAR[k];
      mean[k] += spectrum[k] / columns;
      sum += spectrum[k]; weighted += spectrum[k] * Math.log2(k * RATE / FFT);
    }
    frames.push({ t: (from + FFT / 2) / RATE, level: db(power / FFT), heard: db(heard / 1.5 * 2) - 0.7, spectrum, bright: sum > 1e-10 ? 2 ** (weighted / sum) : 0 });
  }
  const between = (lo, hi) => { let s = 0; for (let k = Math.ceil(lo * FFT / RATE); k < hi * FFT / RATE; k++) s += mean[k]; return s; };
  const all = between(20, 16000);
  const bands = BANDS.map(([name, lo, hi]) => [name, db(between(lo, hi) / all)]);
  // The strongest separate notes over the whole take.
  const notes = [];
  for (let k = 5; k < 5000 * FFT / RATE; k++) if (mean[k] > mean[k - 1] && mean[k] >= mean[k + 1]) {
    const [a, b, c] = [db(mean[k - 1]), db(mean[k]), db(mean[k + 1])];
    const hz = (k + 0.5 * (a - c) / (a - 2 * b + c || 1)) * RATE / FFT, name = noteName(hz);
    const same = notes.find(x => x.name === name);
    if (!same) notes.push({ name, hz, level: b }); else if (b > same.level) Object.assign(same, { hz, level: b });
  }
  notes.sort((a, b) => b.level - a.level);
  return { peak: 20 * Math.log10(peak + 1e-9), level: db((ll + rr) / 2 / n), alike: lr / Math.sqrt(ll * rr || 1), frames, bands, notes: notes.slice(0, 10) };
}

function report(p, take, a) {
  const out = [], { state, round, closed } = take;
  const f = (v, d = 1) => v.toFixed(d);
  if (p.about) out.push(`About: ${p.about}`);
  out.push(`At the end: mood ${state.mood}, pulse ${state.pulse}, ${state.bpm} BPM, line speed x${state.speed}`);
  out.push(`Line: ${closed ? 'closed loop' : 'open, back and forth'}, one round = ${f(round, 2)} s` + (round ? ` = ${f(round * state.bpm / 240, 2)} bars of 4 beats` : ' (a dot, stays put)'));
  out.push('', `Average level ${f(a.level)} dB, highest peak ${f(a.peak)} dB${a.peak > -0.1 ? '  <-- TOO LOUD, distorts' : ''}`);
  out.push(`Left and right alike: ${f(a.alike, 2)} (1 = mono, 0 = very wide)`);
  out.push('', 'Share of the energy, in dB (0 = all of it, -20 = a hundredth):');
  for (const [name, v] of a.bands) out.push(`  ${name.padEnd(28)} ${f(v).padStart(6)}  ${'#'.repeat(Math.max(0, Math.round((v + 60) / 2)))}`);
  out.push('', 'Strongest notes over the whole take:', '  ' + a.notes.map(n => `${n.name} (${f(n.hz, 0)} Hz, ${f(n.level - a.notes[0].level, 0)} dB)`).join(', '));
  out.push('', 'Over time:   across/height   level        as heard     brightness (middle of the sound)');
  const parts = 16;
  for (let i = 0; i < parts; i++) {
    const from = p.seconds * i / parts, to = p.seconds * (i + 1) / parts;
    const fr = a.frames.filter(x => x.t >= from && x.t < to), pos = take.path.filter(x => x[0] >= from && x[0] < to);
    if (!fr.length || !pos.length) continue;
    const mean = (l, g) => l.reduce((s, x) => s + g(x), 0) / l.length;
    out.push(`  ${f(from).padStart(5)} s     ${f(mean(pos, x => x[1]), 0).padStart(3)} / ${f(mean(pos, x => x[2]), 0).padEnd(3)}   ${f(db(mean(fr, x => 10 ** (x.level / 10)))).padStart(7)} dB   ${f(db(mean(fr, x => 10 ** (x.heard / 10)))).padStart(7)} dB   ${f(mean(fr, x => x.bright), 0).padStart(5)} Hz`);
  }
  return out.join('\n');
}

// Time runs to the right, pitch upwards, brighter = stronger. The thin orange line is loudness.
function picture(p, a) {
  const W = 1100, H = 560, left = 64, top = 16, foot = 100, c = document.createElement('canvas');
  c.width = left + W + 16; c.height = top + H + foot + 34;
  const g = c.getContext('2d'), LOW = 27.5, HIGH = 14080, octaves = Math.log2(HIGH / LOW);
  g.fillStyle = '#0b0c0e'; g.fillRect(0, 0, c.width, c.height);
  const im = g.createImageData(W, H);
  for (let x = 0; x < W; x++) {
    const s = a.frames[x].spectrum;
    for (let y = 0; y < H; y++) {
      const lo = LOW * 2 ** ((1 - (y + 1) / H) * octaves) * FFT / RATE, hi = LOW * 2 ** ((1 - y / H) * octaves) * FFT / RATE;
      let v = 0;
      if (hi - lo < 1) { const k = Math.floor(lo), u = lo - k; v = s[k] * (1 - u) + s[k + 1] * u; }
      else for (let k = Math.floor(lo); k <= hi; k++) v = Math.max(v, s[k]);
      const b = 255 * Math.max(0, Math.min(1, (db(v) + 90) / 75)), i = 4 * (y * W + x);
      im.data[i] = im.data[i + 1] = b; im.data[i + 2] = Math.min(255, b + 12); im.data[i + 3] = 255;
    }
  }
  g.putImageData(im, left, top);
  g.font = '13px sans-serif'; g.fillStyle = '#b9bfc4'; g.strokeStyle = 'rgba(127,162,255,.35)'; g.textAlign = 'right';
  for (let o = 0, hz = 36.708; hz < HIGH; o++, hz *= 2) {
    const y = top + H * (1 - Math.log2(hz / LOW) / octaves);
    g.beginPath(); g.moveTo(left, y); g.lineTo(left + W, y); g.stroke();
    g.fillText('D' + (o + 1), left - 8, y + 4);
  }
  const base = top + H + foot;
  g.fillText('loudness', left - 4, base - foot / 2);
  g.strokeStyle = '#ff7a4d'; g.beginPath();
  a.frames.forEach((x, i) => g.lineTo(left + i, base - Math.max(0, (x.heard + 50) / 50) * (foot - 10)));
  g.stroke();
  g.textAlign = 'center';
  for (let i = 0; i <= 10; i++) g.fillText((p.seconds * i / 10).toFixed(1) + ' s', left + W * i / 10 - (i === 10 ? 12 : 0), base + 22);
  return c.toDataURL('image/png').split(',')[1];
}

function wav(sound) {
  const n = sound.length, v = new DataView(new ArrayBuffer(44 + n * 4));
  const text = (at, s) => [...s].forEach((ch, i) => v.setUint8(at + i, ch.charCodeAt(0)));
  text(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); text(8, 'WAVEfmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, RATE, true); v.setUint32(28, RATE * 4, true);
  v.setUint16(32, 4, true); v.setUint16(34, 16, true); text(36, 'data'); v.setUint32(40, n * 4, true);
  const ch = [sound.getChannelData(0), sound.getChannelData(1)];
  for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) v.setInt16(44 + i * 4 + c * 2, Math.max(-1, Math.min(1, ch[c][i])) * 32767, true);
  const bytes = new Uint8Array(v.buffer);
  let s = '';
  for (let i = 0; i < bytes.length; i += 32766) s += btoa(String.fromCharCode(...bytes.subarray(i, i + 32766)));
  return s;
}

// Chrome saves the page once it has loaded. An unfinished frame inside it delays that until the sound is ready.
const wait = document.body.appendChild(document.createElement('iframe'));
wait.contentDocument.open();
(async () => {
  const put = (id, text) => { document.getElementById(id).textContent = text; };
  try {
    const p = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(location.hash.slice(1)), ch => ch.charCodeAt(0))));
    check(p);
    const take = await play(p), a = analyse(take.sound, 1100);
    put('image', picture(p, a));
    put('wav', wav(take.sound));
    put('report', report(p, take, a) + '\n\nDONE');
  } catch (e) { put('report', 'ERROR: ' + e.message); }
  wait.contentDocument.close();
})();
