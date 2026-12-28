// State and line geometry. No DOM and no audio code in this file.
// Positions are 0-100 in both directions, so drawings survive a window resize.
class Synth {
  state = { x: 50, y: 60, drag: false, sounding: false, strokes: [] };
  onChange = () => {};
  setState(u) { Object.assign(this.state, u); this.onChange(); }

  down(x, y) {
    const strokes = [...this.state.strokes, { pts: [[x, y]], d: this.smooth([[x, y]]) }];
    this.setState({ x, y, strokes, drag: true, sounding: true });
  }
  move(points) {
    if (!this.state.drag || !points.length) return;
    const stroke = this.state.strokes[this.state.strokes.length - 1];
    for (const p of points) {
      const last = stroke.pts[stroke.pts.length - 1];
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) >= 0.3) stroke.pts.push(p);
    }
    stroke.d = this.smooth(stroke.pts);
    const [x, y] = points[points.length - 1];
    this.setState({ x, y });
  }
  up() { if (this.state.drag) this.setState({ drag: false }); }
  clear() { this.setState({ strokes: [], drag: false }); }
  reset() { this.setState({ x: 50, y: 60, drag: false, sounding: false, strokes: [] }); }
  toggleSound() { this.setState({ sounding: !this.state.sounding }); }

  // Average out hand jitter, then join the points with curves.
  smooth(pts) {
    let q = pts;
    for (let pass = 0; pass < 4; pass++) {
      q = q.map((p, i) => (i === 0 || i === q.length - 1) ? p
        : [(q[i - 1][0] + 2 * p[0] + q[i + 1][0]) / 4, (q[i - 1][1] + 2 * p[1] + q[i + 1][1]) / 4]);
    }
    const f = p => p[0].toFixed(2) + ' ' + p[1].toFixed(2);
    let d = 'M' + f(q[0]);
    for (let i = 1; i < q.length - 1; i++) {
      d += 'Q' + f(q[i]) + ' ' + f([(q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2]);
    }
    return d + 'L' + f(q[q.length - 1]);
  }
}
