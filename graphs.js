// The three pictures at the top of the terminal: which pitches sound now, the shape of the sound wave,
// and how left and right differ.
class Graphs {
  static LOW = 25; static HIGH = 10000; // Hz, from edge to edge
  static FLOOR = -95; static TOP = -18; // dB, from bottom to top
  static WINDOW = 0.07; // seconds of sound in the wave picture, about two and a half swings of the deepest note
  constructor(section) {
    const canvas = (name, height) => {
      const c = section(name).appendChild(document.createElement('canvas'));
      c.style.height = height + 'px';
      return c;
    };
    this.pitch = canvas('frequency', 104);
    this.wave = canvas('oscilloscope', 72);
    this.stereo = canvas('stereo figure', 130);
  }
  // Clears a canvas and fits it to its size and the sharpness of the screen. Null when it is hidden.
  start(canvas) {
    const w = canvas.clientWidth, h = canvas.clientHeight, r = devicePixelRatio || 1;
    if (!w) return null;
    if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(h * r)) { canvas.width = Math.round(w * r); canvas.height = Math.round(h * r); }
    const g = canvas.getContext('2d');
    g.setTransform(r, 0, 0, r, 0, 0);
    g.clearRect(0, 0, w, h);
    g.font = '10px Consolas, monospace';
    g.lineWidth = 1;
    return { g, w, h };
  }
  draw(drone, notes) {
    if (drone) {
      this.bins ??= new Float32Array(drone.spectrum.frequencyBinCount);
      drone.spectrum.getFloatFrequencyData(this.bins);
      this.perHz = drone.spectrum.fftSize / drone.ctx.sampleRate;
    }
    this.drawPitch(drone, notes);
    this.drawWave(drone);
    this.drawStereo(drone);
  }
  // How strong the sound is in step i of n from the lowest to the highest pitch, 0 to 1.
  strength(i, n) {
    const { LOW, HIGH, FLOOR, TOP } = Graphs, data = this.bins;
    const a = LOW * (HIGH / LOW) ** (i / n) * this.perHz, b = LOW * (HIGH / LOW) ** ((i + 1) / n) * this.perHz;
    let v = -Infinity;
    if (b - a < 1) { const k = Math.floor(a), u = a - k; v = data[k] + (data[k + 1] - data[k]) * u; } // few values: join them
    else for (let k = Math.floor(a); k <= b; k++) v = Math.max(v, data[k]);
    return Math.max(0, Math.min(1, (v - FLOOR) / (TOP - FLOOR))) || 0;
  }
  drawPitch(drone, notes) {
    const c = this.start(this.pitch);
    if (!c) return;
    const { g, w } = c, top = 14, h = c.h - 14; // note names above, Hz below
    const { LOW, HIGH } = Graphs;
    const at = hz => Math.log(hz / LOW) / Math.log(HIGH / LOW) * w;
    g.textAlign = 'center';
    for (const [hz, text] of [[50, '50'], [100, '100'], [200, '200'], [500, '500'], [1000, '1k'], [2000, '2k'], [5000, '5k']]) {
      const x = Math.round(at(hz)) + 0.5;
      g.strokeStyle = '#1b1e22';
      g.beginPath(); g.moveTo(x, top); g.lineTo(x, h); g.stroke();
      g.fillStyle = '#8d949a';
      g.fillText(text, x, c.h - 2);
    }
    g.strokeStyle = '#d8dde0';
    g.beginPath();
    if (!drone) { g.moveTo(0, h - 0.5); g.lineTo(w, h - 0.5); g.stroke(); return; }
    for (let x = 0; x <= w; x++) g.lineTo(x, h - 0.5 - this.strength(x, w) * (h - top));
    g.stroke();
    // Name the strongest notes, as long as there is room for the name.
    const taken = [];
    g.fillStyle = '#b9bfc4';
    for (const n of [...notes].sort((a, b) => b.level - a.level)) {
      const x = Math.max(10, at(n.hz));
      if (taken.some(t => Math.abs(t - x) < 24)) continue;
      taken.push(x);
      g.fillText(n.name, x, 9);
    }
  }
  // Each moment of sound is a point: up and down is what both sides share, sideways is where they differ.
  // A sound in the middle is an upright line, a wide one opens into a tangle.
  drawStereo(drone) {
    const c = this.start(this.stereo);
    if (!c) return;
    const { g, w, h } = c, x = w / 2, y = h / 2, size = h / 2 - 2;
    g.strokeStyle = '#1b1e22';
    g.beginPath(); g.moveTo(x - size, y - size); g.lineTo(x + size, y + size); g.moveTo(x + size, y - size); g.lineTo(x - size, y + size); g.stroke();
    g.fillStyle = '#8d949a';
    g.textAlign = 'right'; g.fillText('left', x - size - 6, 10);
    g.textAlign = 'left'; g.fillText('right', x + size + 6, 10);
    if (!drone) return;
    const [L, R] = this.sides ??= drone.sides.map(a => new Float32Array(a.fftSize));
    drone.sides.forEach((a, i) => a.getFloatTimeDomainData(this.sides[i]));
    g.strokeStyle = 'rgba(216,221,224,.6)';
    g.beginPath();
    for (let i = 0; i < L.length; i += 2) g.lineTo(x + (R[i] - L[i]) * size, y - (L[i] + R[i]) / 2 * size * 1.4);
    g.stroke();
  }
  drawWave(drone) {
    const c = this.start(this.wave);
    if (!c) return;
    const { g, w, h } = c, middle = h / 2;
    g.strokeStyle = '#1b1e22';
    g.beginPath(); g.moveTo(0, Math.round(middle) + 0.5); g.lineTo(w, Math.round(middle) + 0.5); g.stroke();
    g.strokeStyle = '#d8dde0';
    g.beginPath();
    if (!drone) { g.moveTo(0, middle); g.lineTo(w, middle); g.stroke(); return; }
    const data = this.samples ??= new Float32Array(drone.meter.fftSize);
    drone.meter.getFloatTimeDomainData(data);
    const n = Math.round(drone.ctx.sampleRate * Graphs.WINDOW);
    // Start where the wave rises through zero and looks most like the last picture, so that it stands still.
    let from = 0, best = -Infinity;
    for (let i = 1; i < data.length - n; i++) {
      if (!(data[i - 1] < 0 && data[i] >= 0)) continue;
      let like = 0;
      for (let k = 0; k < n; k += 16) like += data[i + k] * (this.last ? this.last[k] : k < n / 8 ? 1 : 0);
      if (like > best) { best = like; from = i; }
    }
    this.last = data.slice(from, from + n);
    for (let x = 0; x <= w; x++) g.lineTo(x, middle - Math.max(-1, Math.min(1, this.last[Math.min(n - 1, Math.round(x / w * n))])) * (middle - 1));
    g.stroke();
  }
}
