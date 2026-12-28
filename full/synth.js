// State, geometry and terminal text. No DOM and no audio code in this file.
class Synth {
  setState(u) { Object.assign(this.state, typeof u === "function" ? u(this.state) : u); requestRender(); }
  state = { seed: 7, x: 34, y: 64, drag: false, m: [70, 35, 45, 25], v: [55, 30, 50, 20],
    strokes: [[[10,78],[18,74],[26,70],[34,64]]],
    log: ['> engine armed. draw on the water.', '> osc[1-3] saw+tri phase-locked', '> 4 mood regions mapped', '> LFO1 → cutoff 0.07Hz', '> sub voice @ f0/2 engaged'] };
  moodData = [['Ominous','#1d1a29','D Phrygian'],['Sacred','#28251a','F Lydian'],['Longing','#17252d','A Aeolian'],['Night club','#2c1b1f','F# Dorian']];
  push(line) { this.setState(s => ({ log: [line, ...s.log].slice(0, 14) })); }
  at(e) {
    const b = e.currentTarget.getBoundingClientRect();
    const x = Math.round(Math.max(0, Math.min(100, (e.clientX - b.left) / b.width * 100)) * 100) / 100;
    const y = Math.round(Math.max(0, Math.min(100, (e.clientY - b.top) / b.height * 100)) * 100) / 100;
    this.setState({ x, y });
    return [x, y];
  }
  layout(m) {
    const total = m[0] + m[1] + m[2] + m[3];
    if (!total) return [];
    const lw = (m[0] + m[2]) / total * 100;
    const lt = m[0] + m[2] ? m[2] / (m[0] + m[2]) * 100 : 0;
    const rt = m[1] + m[3] ? m[1] / (m[1] + m[3]) * 100 : 0;
    return [
      { i: 0, l: 0, t: lt, w: lw, h: 100 - lt },
      { i: 1, l: lw, t: 0, w: 100 - lw, h: rt },
      { i: 2, l: 0, t: 0, w: lw, h: lt },
      { i: 3, l: lw, t: rt, w: 100 - lw, h: 100 - rt }
    ];
  }
  coast(seed) {
    let s = seed * 9301 + 49297;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647 - 0.5;
    const p = new Array(129).fill(0);
    p[0] = rnd(); p[128] = rnd();
    let amp = 1.4;
    for (let step = 128; step > 1; step /= 2) {
      for (let i = step / 2; i < 129; i += step) p[i] = (p[i - step / 2] + p[i + step / 2]) / 2 + rnd() * amp;
      amp *= 0.6;
    }
    const mean = p.reduce((a, b) => a + b, 0) / 129;
    const max = Math.max(...p.map(q => Math.abs(q - mean))) || 1;
    return p.map(q => (q - mean) / max);
  }
  border(at, seed) {
    const room = Math.max(0, Math.min(14, at * 0.7, (100 - at) * 0.7));
    return this.coast(seed).map(n => at + n * room);
  }
  smooth(pts, unease) {
    let q = pts;
    for (let pass = 0; pass < 4; pass++) {
      q = q.map((p, i) => (i === 0 || i === q.length - 1) ? p : [(q[i - 1][0] + 2 * p[0] + q[i + 1][0]) / 4, (q[i - 1][1] + 2 * p[1] + q[i + 1][1]) / 4]);
    }
    let dist = 0;
    q = q.map((p, i) => {
      if (i) dist += Math.hypot(p[0] - q[i - 1][0], p[1] - q[i - 1][1]);
      return [p[0] + Math.sin(dist * 0.5) * unease / 140, p[1] + Math.sin(dist * 0.35) * unease / 60];
    });
    const f = p => p[0].toFixed(2) + ' ' + p[1].toFixed(2);
    let d = 'M' + f(q[0]);
    for (let i = 1; i < q.length - 1; i++) d += 'Q' + f(q[i]) + ' ' + f([(q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2]);
    return d + 'L' + f(q[q.length - 1]);
  }
  ring(R, wob, i) {
    let d = '';
    for (let k = 0; k <= 90; k++) {
      const a = k / 90 * Math.PI * 2;
      const r = R + wob * Math.sin((5 + i) * a + i) + wob * 0.5 * Math.sin(17 * a);
      d += (k ? 'L' : 'M') + (r * Math.cos(a)).toFixed(1) + ' ' + (r * Math.sin(a)).toFixed(1);
    }
    return d + 'Z';
  }
  renderVals() {
    const { x, y, m, v, strokes, log } = this.state;
    const [fog, unease, weight, pulse] = v;
    const boxes = this.layout(m);
    const seed = this.state.seed;
    const lw = boxes.length ? boxes[0].w : 0, lt = boxes.length ? boxes[2].h : 0, rt = boxes.length ? boxes[1].h : 0;
    const vx = this.border(lw, seed), wy = this.border(lt, seed + 101), ey = this.border(rt, seed + 202);
    const sample = (c, t) => c[Math.round(t / 100 * 128)];
    const f = n => n.toFixed(2);
    const line = c => c.map((v, i) => (i ? 'L' : 'M') + f(i / 1.28) + ' ' + f(v)).join('');
    const coastPts = vx.map((v, i) => f(v) + ' ' + f(i / 1.28));
    const idx = x > sample(vx, y) ? (y > sample(ey, x) ? 3 : 1) : (y > sample(wy, x) ? 0 : 2);
    const mood = boxes.length ? this.moodData[idx] : null;
    const land = boxes.length ? {
      c0: this.moodData[0][1], c1: this.moodData[1][1], c2: this.moodData[2][1], c3: this.moodData[3][1],
      south: line(wy) + 'L100 100L0 100Z', southEast: line(ey) + 'L100 100L0 100Z',
      westLine: lt > 0 && lt < 100 && lw > 0 ? line(wy) : '', eastLine: rt > 0 && rt < 100 ? line(ey) : '',
      east: 'M' + coastPts.join('L') + 'L100 100L100 0Z', coast: lw > 0 && lw < 100 ? 'M' + coastPts.join('L') : ''
    } : {};
    if (boxes.length && lt > 0 && lt < 100) land.westLine = line(wy);
    const total = m.reduce((a, b) => a + b, 0) || 1;
    const bpm = 110 + Math.round(pulse / 6);
    const house = pulse >= 25;
    const oct = 1 + Math.floor((100 - y) / 25.1);
    const cut = Math.round(80 * Math.pow(2, x / 14));
    const names = ['Fog', 'Unease', 'Weight', 'Pulse'];
    const hints = ['reverb · more echo rings', 'detune · distortion', 'bass · larger core', 'drone → house · beat'];
    return {
      px: x + '%', py: y + '%',
      moods: this.moodData.map((d, i) => ({ name: d[0], swatch: d[1] === '#1d1a29' ? '#6d6494' : ['', '#948a5f', '#57859b', '#9c636d'][i], v: m[i], set: (e) => { const n = m.slice(); n[i] = Number(e.target.value); this.setState({ m: n }); this.push('> region.' + d[0].toLowerCase().replace(' ', '_') + ' := ' + n[i]); } })),
      land,
      labels: boxes.filter(b => b.w > 16 && b.h > 14).map(b => ({ x: (b.l + b.w / 2) + '%', y: (b.t + b.h / 2) + '%', label: this.moodData[b.i][0].toUpperCase() + '  ' + Math.round(m[b.i] / total * 100) + '%' })),
      shuffle: () => { this.setState(s => ({ seed: 1 + Math.floor(Math.random() * 9999) })); this.push('> terrain regenerated'); },
      rings: Array.from({ length: 3 + Math.round(fog / 12) }, (_, k) => { const i = k + 1, fade = 1 - k / (3 + Math.round(fog / 12)); return { d: this.ring(i * (18 + fog / 10), unease / 9, i), o: (0.6 * fade + 0.05).toFixed(2), g: (unease / 200 * fade).toFixed(2) }; }),
      ghost: 'rotate(' + (unease / 5) + ') translate(' + (unease / 7) + ' 0)',
      ringW: (0.5 + weight / 125).toFixed(2), core: 3 + weight / 6,
      lineW: (0.75 + weight / 200).toFixed(2),
      amp: (1.03 + pulse / 600).toFixed(3),
      anim: house ? 'beat ' + (60 / bpm).toFixed(2) + 's ease-out infinite' : 'breathe 9s ease-in-out infinite',
      lines: strokes.map(s => ({ d: this.smooth(s, unease) })),
      sliders: names.map((n, i) => ({ name: n + ' ' + v[i], hint: hints[i], v: v[i], set: (e) => { const nv = v.slice(); nv[i] = Number(e.target.value); this.setState({ v: nv }); this.push('> ' + n.toLowerCase() + ' := ' + nv[i] + '%'); } })),
      status: 'REGION  ' + (mood ? mood[0] + ' · ' + mood[2] : 'void') + '\nREG     ' + oct + '\nVCF     LP24 fc=' + cut + ' Hz  Q=' + (1 + unease / 20).toFixed(1) + '\nDETUNE  ±' + (unease / 3).toFixed(1) + ' cents\nVERB    wet ' + fog + '%  RT60 ' + (2 + fog / 10).toFixed(1) + 's\nSUB     -' + Math.round((100 - weight) / 5) + ' dB\nTEMPO   ' + (house ? bpm + ' BPM 4/4' : 'free time (drone)') + '\nSTROKES ' + strokes.length,
      log: log.join('\n'),
      clear: () => { this.setState({ strokes: [] }); this.push('> buffer cleared. silence.'); },
      down: (e) => { const p = this.at(e); this.setState(s => ({ drag: true, strokes: [...s.strokes, [p]].slice(-10) })); this.push('> gate ON  xy=(' + p[0] + ',' + p[1] + ')'); },
      move: (e) => { if (!this.state.drag) return; const p = this.at(e); this.setState(s => { if (!s.strokes.length) return {}; const all = s.strokes.slice(); all[all.length - 1] = [...all[all.length - 1], p].slice(-300); return { strokes: all }; }); },
      up: () => { if (this.state.drag) { this.setState({ drag: false }); this.push('> latch  ' + (mood ? mood[2] : 'void') + '  fc=' + cut + 'Hz'); } }
    };
  }
}
