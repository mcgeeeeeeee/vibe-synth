// State and line geometry. No DOM and no audio code in this file.
// Positions are 0-100 in both directions, so drawings survive a window resize.
// Every point is [x, y, time in seconds]: the line remembers how fast it was drawn.
// state.x, state.y is where the sound is right now: under the hand while drawing, then moving along the line.
class Synth {
  static LONGEST_REST = 1; // seconds; a longer stop of the hand is shortened to this
  static CLOSE = 4; // how near the start the hand must be for the line to join up
  static MOODS = ['Ominous', 'Sacred', 'Longing']; // same order as Drone.MOODS
  state = { x: 50, y: 60, drag: false, sounding: false, line: null, moods: [100, 0, 0],
    pulse: 0, bpm: 116, speed: 1 };
  onChange = () => {};
  setState(u) { Object.assign(this.state, u); this.onChange(); }

  down([x, y, time]) {
    this.lastTime = time;
    this.away = false; // has the hand moved clear of the start yet?
    this.setState({ x, y, line: this.shape([[x, y, 0]]), drag: true, sounding: true });
  }
  move(points) {
    if (!this.state.drag || !points.length) return;
    const pts = this.state.line.pts;
    for (const [x, y, time] of points) {
      const last = pts[pts.length - 1];
      if (Math.hypot(x - last[0], y - last[1]) < 0.3) continue;
      const gap = Math.max(0, Math.min(Synth.LONGEST_REST, time - this.lastTime));
      pts.push([x, y, last[2] + gap]);
      this.lastTime = time;
    }
    const [x, y] = points[points.length - 1];
    // Near the start the line joins up at once; moving on opens it again.
    const near = Math.hypot(x - pts[0][0], y - pts[0][1]);
    if (pts.some(p => Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1]) > 2.5 * Synth.CLOSE)) this.away = true;
    this.setState({ x, y, line: this.shape(pts, this.away && near < Synth.CLOSE) });
  }
  up() {
    if (!this.state.drag) return;
    const { line } = this.state;
    if (line.closed) {
      // Carry on round the loop from the point nearest the hand.
      const { x, y } = this.state, off = p => Math.hypot(p[0] - x, p[1] - y);
      const second = line.trail.slice(line.trail.length >> 1);
      line.at = second.reduce((best, p) => off(p) < off(best) ? p : best)[2];
      line.dir = 1;
    } else {
      line.at = line.duration; // the hand is at the end, so travel back from there
      line.dir = -1;
    }
    this.setState({ drag: false });
  }
  // How fast the line is replayed: 1 = as drawn. While there is a beat, this is nudged by a few
  // percent so that a whole number of beats fits the line's round (there and back on an open line).
  rate({ duration, closed }) {
    const { speed, pulse, bpm } = this.state;
    if (!pulse) return speed;
    const beat = 60 / bpm, round = closed ? duration : duration * 2;
    let rounds = 1; // short lines go round several times before they meet the beat again
    while (rounds * round / speed < 8 * beat) rounds *= 2;
    return rounds * round / (Math.round(rounds * round / speed / beat) * beat);
  }
  clear() { this.setState({ line: null, drag: false }); }
  setBpm(bpm) { this.setState({ bpm }); }
  setSpeed(speed) { this.setState({ speed }); }
  setPulse(pulse) { this.setState({ pulse }); }
  setMood(i, value) { this.setState({ moods: this.state.moods.map((m, k) => k === i ? value : m) }); }
  toggleSound() { this.setState({ sounding: !this.state.sounding }); }
  reset() { this.setState({ x: 50, y: 60, drag: false, sounding: false, line: null }); }

  // Replay the hand's movement: round and round a loop, back and forth on an open line. A single dot stays put.
  advance(seconds) {
    const { line, drag, sounding } = this.state;
    if (!line || drag || !sounding || !line.duration) return;
    // Count an open line as a round trip, so no time is lost at the turns and it stays on the beat.
    const D = line.duration, round = line.closed ? D : 2 * D;
    const pos = ((line.dir > 0 ? line.at : round - line.at) + seconds * this.rate(line)) % round;
    line.dir = line.closed || pos < D ? 1 : -1;
    const at = line.dir > 0 ? pos : round - pos;
    line.at = at;
    const t = line.trail;
    let i = 1;
    while (i < t.length - 1 && t[i][2] < at) i++;
    const a = t[i - 1], b = t[i], f = (at - a[2]) / (b[2] - a[2] || 1);
    this.setState({ x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f });
  }

  // Average out hand jitter (in position and in speed), then describe the line as curves: [control point, end point].
  shape(pts, closing) {
    let q = pts;
    for (let pass = 0; pass < 4; pass++) {
      q = q.map((p, i) => (i === 0 || i === q.length - 1) ? p : p.map((n, k) => (q[i - 1][k] + 2 * n + q[i + 1][k]) / 4));
    }
    const mid = (a, b) => a.map((n, k) => (n + b[k]) / 2);
    const ring = closing ? this.loop(q) : null;
    if (ring) q = ring;
    const start = ring ? mid(q[0], q[1]) : q[0];
    const curve = [[start, start]];
    for (let i = 1; i < q.length - 1; i++) curve.push([q[i], mid(q[i], q[i + 1])]);
    if (!ring) curve.push([mid(curve[curve.length - 1][1], q[q.length - 1]), q[q.length - 1]]);
    const trail = this.trail(curve).map(([x, y, t]) => [x, y, t - start[2]]);
    return { pts, trail, duration: trail[trail.length - 1][2], closed: !!ring };
  }
  // Join the end to the start. A short piece on both sides of the join is replaced by one
  // smooth bend, so there is no corner. Returns the points, or null if the line is too short.
  loop(q) {
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const along = [0];
    for (let i = 1; i < q.length; i++) along.push(along[i - 1] + dist(q[i], q[i - 1]));
    const total = along[along.length - 1], end = q[q.length - 1];
    const cut = Math.min(6, total * 0.12);
    const from = along.findIndex(s => s >= cut);
    let to = q.length - 1;
    while (to > 0 && total - along[to] < cut) to--;
    if (to - from < 2) return null;
    // Direction of travel at both cuts, measured over a small distance.
    let before = to - 1, after = from + 1;
    while (before > from && along[to] - along[before] < 1.5) before--;
    while (after < to && along[after] - along[from] < 1.5) after++;
    const A = q[to], B = q[from];
    const reach = Math.max(dist(A, B) * 0.38, cut * 0.6);
    const step = (a, b) => { const d = dist(a, b) || 1; return [(b[0] - a[0]) / d * reach, (b[1] - a[1]) / d * reach]; };
    const inn = step(q[before], A), out = step(B, q[after]);
    // One round takes as long as the drawing, plus the small gap at average speed.
    const round = end[2] + dist(end, q[0]) * end[2] / total;
    const kept = q.slice(from, to + 1);
    for (let k = 1; k < 12; k++) {
      const t = k / 12, u = 1 - t;
      const bend = i => u ** 3 * A[i] + 3 * u * u * t * (A[i] + inn[i]) + 3 * u * t * t * (B[i] - out[i]) + t ** 3 * B[i];
      kept.push([bend(0), bend(1), A[2] + (round + B[2] - A[2]) * t]);
    }
    for (const p of [kept[0], kept[1]]) kept.push([p[0], p[1], p[2] + round]);
    return kept;
  }
  // Points along the drawn curves, each with its time.
  trail(curve) {
    const out = [curve[0][1]];
    for (let i = 1; i < curve.length; i++) {
      const a = curve[i - 1][1], [c, b] = curve[i];
      for (let j = 1; j <= 8; j++) {
        const t = j / 8, u = 1 - t;
        out.push(a.map((n, k) => u * u * n + 2 * u * t * c[k] + t * t * b[k]));
      }
    }
    return out;
  }
}
