// The terminal at the side: live readings on top, a running log below. Shows only real values
// from the synth and the drone; it never changes them.
class Terminal {
  static ROWS = ['version', 'status', 'mood', 'chord', 'bass', 'position', 'speed', 'line', 'round', 'tempo', 'tone', 'rumble', 'level', 'engine'];
  static LOG_LINES = 200;
  static NOTES = 8; // the strongest ones
  seen = {}; // what the log has already reported
  constructor(root, synth) {
    this.synth = synth;
    const add = (parent, tag, text = '', name = '') => {
      const e = parent.appendChild(document.createElement(tag));
      e.textContent = text;
      e.className = name;
      return e;
    };
    // A part of the terminal that folds away. The page remembers which parts are folded.
    let folded = ['stereo figure']; // on the first visit
    try { folded = JSON.parse(localStorage.getItem('folded')) ?? folded; } catch {}
    const section = name => {
      const part = add(root, 'section', '', name === 'log' ? 'grows' : ''), head = add(part, 'button'), body = add(part, 'div', '', 'body');
      head.innerHTML = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5 5 6.5 8 3.5"/></svg>';
      add(head, 'span', name);
      const show = open => { body.hidden = !open; head.setAttribute('aria-expanded', open); };
      show(!folded.includes(name));
      head.addEventListener('click', e => {
        show(body.hidden);
        folded = folded.filter(n => n !== name).concat(body.hidden ? name : []);
        try { localStorage.setItem('folded', JSON.stringify(folded)); } catch {}
        if (this.log) this.log.scrollTop = this.log.scrollHeight;
        if (e.detail) head.blur(); // after a mouse click, Space controls the sound again
      });
      return body;
    };
    this.graphs = new Graphs(section);
    const table = add(section('readings'), 'div', '', 'readings');
    this.rows = Object.fromEntries(Terminal.ROWS.map(name => {
      const row = add(table, 'div');
      add(row, 'span', name);
      return [name, add(row, 'b')];
    }));
    this.rows.version.textContent = document.querySelector('meta[name=version]').content;
    this.notes = add(section('strongest notes'), 'pre', '', 'notes');
    this.log = section('log');
    this.lines = [];
    this.began = performance.now();
    this.say('ready. draw a line to begin');
  }
  static bar(share, width = 16) {
    const n = Math.round(Math.max(0, Math.min(1, share)) * width);
    return '━'.repeat(n) + '·'.repeat(width - n);
  }
  static db(v) { return (v > -99 ? v.toFixed(1).replace('-', '−') : '−∞') + ' dB'; }
  say(text) {
    const s = (performance.now() - this.began) / 1000;
    this.lines.push(`${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(1).padStart(4, '0')}  ${text}`);
    if (this.lines.length > Terminal.LOG_LINES) this.lines.shift();
    this.log.textContent = this.lines.join('\n');
    this.log.scrollTop = this.log.scrollHeight; // the newest line is at the bottom
  }
  // Runs `report` when a value differs from the last time. The first value is only remembered.
  watch(key, value, report) {
    const before = this.seen[key];
    this.seen[key] = value;
    if (before !== undefined && before !== value) report(before);
  }
  update(drone) {
    const { state } = this.synth, { line, sounding, drag, x, mood, pulse, bpm } = state;
    const height = 100 - state.y, now = performance.now() / 1000;
    const moving = sounding && !drag && !!line && line.duration > 0;
    const put = (name, text) => { if (this.rows[name].textContent !== text) this.rows[name].textContent = text; };

    const status = !sounding ? 'silent' : drag ? 'following your hand' : moving ? 'playing the line' : 'holding one place';
    put('status', status);
    const mix = mood === 0 ? 'Ominous' : mood === 100 ? 'Longing' : `Ominous ${100 - mood} / Longing ${mood}`;
    put('mood', mix);
    const chords = Object.values(Drone.MOODS).map(m => m.chord);
    const chord = mood === 0 ? chords[0] : mood === 100 ? chords[1] : chords.join('  +  ');
    put('chord', chord);
    put('position', `across ${x.toFixed(0).padStart(3)}   height ${height.toFixed(0).padStart(3)}`);

    // How fast the sound moves over the canvas, on the same scale as the colour of the line.
    const p = this.place ??= { x, y: state.y, t: now, v: 0 };
    if (now > p.t) {
      const w = pad.clientWidth, h = pad.clientHeight;
      const v = Math.hypot((x - p.x) * w, (state.y - p.y) * h) / 100 / Math.hypot(w, h) / (now - p.t);
      this.place = { x, y: state.y, t: now, v: p.v + (v - p.v) * 0.4 };
    }
    const v = sounding ? this.place.v : 0, scale = Math.log(Math.max(v, SLOW) / SLOW) / Math.log(FAST / SLOW);
    put('speed', `${Terminal.bar(v < 0.005 ? 0 : 0.06 + scale * 0.94)}  ${v < 0.005 ? 'still' : scale < 0.33 ? 'slow' : scale < 0.67 ? 'medium' : 'fast'}`);

    const rate = line && line.duration ? this.synth.rate(line) : 1;
    const round = line ? (line.closed ? 1 : 2) * line.duration / rate : 0;
    const length = `${round.toFixed(1)} s` + (pulse ? `, ${(round * bpm / 240).toFixed(1)} bars` : '');
    put('line', !line ? 'none' : !line.duration ? 'a single point' : drag ? `drawing, ${line.duration.toFixed(1)} s` : `${line.closed ? 'loop' : 'back and forth'}, ${length}`);
    const gone = !moving ? 0 : line.closed ? line.at / line.duration : (line.dir > 0 ? line.at : 2 * line.duration - line.at) / (2 * line.duration);
    put('round', moving ? `${Terminal.bar(gone)}  no. ${(line.rounds || 0) + 1}` : '–');

    const live = drone && drone.readings();
    put('tempo', !pulse ? 'no pulse' : `${bpm} BPM   ` + (live && live.beat ? [1, 2, 3, 4].map(n => n === live.beat ? '●' : '·').join(' ') : ''));
    put('bass', live && sounding ? `${live.bass.padEnd(2)}   moves in ${Math.ceil(live.bassLeft)} s` : '–');
    put('tone', live ? `opens to ${live.cutoff.toFixed(0)} Hz` : '–');
    put('rumble', live ? Terminal.bar(sounding ? live.rumble : 0) : '–');
    put('level', live ? `${Terminal.bar((live.level + 48) / 48)}  ${Terminal.db(live.level)}` : '–');
    put('engine', live ? `${(live.rate / 1000).toFixed(1)} kHz, delay ${(live.delay * 1000).toFixed(0)} ms` : 'waiting for a click');

    const notes = live && sounding ? live.notes : [];
    const top = Math.max(-200, ...notes.map(n => n.level));
    const heard = notes.filter(n => n.level > top - 30 && n.level > -60).sort((a, b) => b.level - a.level).slice(0, Terminal.NOTES).sort((a, b) => b.hz - a.hz);
    this.heard = heard; // for the graphs
    const text = heard.map(n => `${n.name.padEnd(4)}${Terminal.bar((n.level - top + 30) / 30)}  ${n.hz.toFixed(1).padStart(5)} Hz`).join('\n') || 'none';
    if (this.notes.textContent !== text) this.notes.textContent = text;

    // The log: what changed, and one line of values every second while it sounds.
    this.watch('status', status, () => this.say(status));
    this.watch('shape', moving ? line.trail : null, () => { if (moving) this.say(line.closed ? `line joined into a loop, ${length}` : `line runs back and forth, ${length}`); });
    this.watch('round', moving ? line.rounds || 0 : 0, () => { if (moving && line.rounds) this.say(`round ${line.rounds} done`); });
    this.watch('bass', live && sounding ? live.bass : undefined, () => this.say(`bass moves to ${live.bass}`));
    this.settle('mood', mood, () => `mood ${mix}`);
    this.settle('pulse', pulse, () => pulse ? `pulse ${pulse}` : 'pulse off');
    this.settle('bpm', bpm, () => `${bpm} BPM`);
    this.settle('speed', state.speed, () => `line speed ×${state.speed.toFixed(2)}`);
    if (sounding && live && now - (this.lastLine || 0) >= 1) {
      this.lastLine = now;
      const strongest = [...heard].sort((a, b) => b.level - a.level).slice(0, 4).sort((a, b) => a.hz - b.hz).map(n => n.name);
      this.say(`${strongest.join(' ')}  ${Terminal.db(live.level)}`);
    }
  }
  draw(drone) { this.graphs.draw(drone, this.heard || []); }
  // Sliders pass through many values; report only where they come to rest.
  settle(key, value, text) {
    const s = this.seen['~' + key] ??= { value, said: value, since: 0 }, now = performance.now();
    if (s.value !== value) { s.value = value; s.since = now; }
    if (s.said !== value && now - s.since > 400) { s.said = value; this.say(text()); }
  }
}
