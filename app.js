// Connects the state to the page, the pointer, the keyboard and the sound.
const synth = new Synth();
const $ = id => document.getElementById(id);
const pad = $('pad');
let drone = null;
let queued = false;

synth.onChange = () => {
  if (drone) drone.update(synth.state);
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; render(); });
};
function render() {
  const { x, y, sounding, line } = synth.state;
  renderLine(line);
  $('cursor').setAttribute('x', x + '%');
  $('cursor').setAttribute('y', y + '%');
  pad.classList.toggle('sounding', sounding);
  if (line) $('hint')?.remove(); // only until the first stroke
}
// The line's colour is its speed: cold blue = slow, pale = medium, hot orange = fast.
// Speed is measured in canvas diagonals per second, on a scale where each step is a multiple.
const SLOW = 0.06, FAST = 1.2, SHADES = 32;
const STOPS = [[92, 142, 255], [214, 210, 222], [255, 98, 48]];
for (let i = 0; i < SHADES; i++) {
  const t = i / (SHADES - 1) * 2, k = Math.min(1, Math.floor(t));
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('stroke', `rgb(${STOPS[k].map((c, n) => Math.round(c + (STOPS[k + 1][n] - c) * (t - k)))})`);
  $('line').appendChild(path);
}
// One path per shade, holding every piece of the line drawn at that speed.
// Only redrawn when the line, the window or the speed slider changes.
let drawnLine = null, drawnSize = '';
function renderLine(line) {
  const w = pad.clientWidth, h = pad.clientHeight, size = [w, h, synth.state.speed].join();
  if (line === drawnLine && size === drawnSize) return;
  drawnLine = line;
  drawnSize = size;
  const d = new Array(SHADES).fill('');
  if (line) {
    const p = line.trail.map(([x, y, t]) => [x * w / 100, y * h / 100, t]);
    const along = [0];
    for (let i = 1; i < p.length; i++) along.push(along[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const f = q => q[0].toFixed(1) + ' ' + q[1].toFixed(1);
    let lo = 0, hi = 0, previous = -1;
    for (let i = 1; i < p.length; i++) {
      // Average over a short moment, so mouse jitter does not make the colour flicker.
      while (p[i][2] - p[lo][2] > 0.08 && lo < i - 1) lo++;
      while (hi < p.length - 1 && (hi < i || p[hi][2] - p[i][2] < 0.08)) hi++;
      const speed = synth.state.speed * (along[hi] - along[lo]) / Math.max(0.001, p[hi][2] - p[lo][2]) / Math.hypot(w, h);
      const amount = Math.log(Math.max(speed, SLOW) / SLOW) / Math.log(FAST / SLOW);
      const shade = Math.round(Math.min(1, amount) * (SHADES - 1));
      d[shade] += (shade === previous ? '' : 'M' + f(p[i - 1])) + 'L' + f(p[i]);
      previous = shade;
    }
  }
  d.forEach((text, i) => $('line').children[i].setAttribute('d', text));
}
addEventListener('resize', () => synth.onChange());
// Browsers only allow sound after a click, tap or key press.
function wakeAudio() {
  if (!drone) drone = new Drone(new AudioContext());
  if (drone.ctx.state !== 'running') drone.ctx.resume();
}
function at(e) {
  const b = pad.getBoundingClientRect();
  const pct = n => Math.max(0, Math.min(100, n * 100));
  return [pct((e.clientX - b.left) / b.width), pct((e.clientY - b.top) / b.height), e.timeStamp / 1000];
}
// Stop the browser from selecting or dragging things while the user draws.
pad.addEventListener('mousedown', e => e.preventDefault());
pad.addEventListener('pointerdown', e => {
  if (e.button !== 0 || !e.isPrimary) return;
  pad.setPointerCapture(e.pointerId);
  wakeAudio();
  synth.down(at(e));
});
pad.addEventListener('pointermove', e => {
  if (!e.isPrimary) return;
  // Fast strokes: use every position the mouse reported, not one per frame.
  const all = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  synth.move((all.length ? all : [e]).map(at));
});
pad.addEventListener('pointerup', e => { if (e.isPrimary) { wakeAudio(); synth.up(); } }); // touch unlocks sound here
pad.addEventListener('pointercancel', e => { if (e.isPrimary) synth.up(); });
// With `end`, the slider runs from one named thing to another.
function addSlider(name, value, change, { min = 0, max = 100, show = () => '', end = '' } = {}) {
  const label = document.createElement('label');
  label.innerHTML = `<div><span></span><span>${end}</span></div><input type="range" min="${min}" max="${max}">`;
  if (end) label.className = 'wide';
  const text = label.querySelector('span'), input = label.querySelector('input');
  const write = () => { text.textContent = name + ' ' + show(Number(input.value)); };
  input.value = value;
  input.addEventListener('input', () => { change(Number(input.value)); write(); });
  write();
  $('sliders').appendChild(label);
}
addSlider('Ominous', synth.state.mood, v => synth.setMood(v), { end: 'Longing' });
addSlider('Pulse', synth.state.pulse, v => synth.setPulse(v));
addSlider('BPM', synth.state.bpm, v => synth.setBpm(v), { min: 30, max: 160, show: v => v });
// The middle is the speed you drew; every 10 steps doubles or halves it.
const times = v => 2 ** (v / 10);
addSlider('Line speed', 0, v => synth.setSpeed(times(v)), { min: -20, max: 20, show: v => '×' + times(v).toFixed(2) });
// Drop focus afterwards, so Space keeps controlling the sound and not the button.
$('reset').addEventListener('click', () => { synth.reset(); $('reset').blur(); });
addEventListener('keydown', e => {
  if (e.repeat || e.target.closest?.('button')) return;
  if (e.code === 'Space') { e.preventDefault(); wakeAudio(); synth.toggleSound(); }
  if (e.code === 'Escape') synth.clear();
});
const terminal = new Terminal($('terminal'), synth);
setInterval(() => terminal.update(drone), 100);
terminal.update(drone);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
// The ring shows the bass note. Deeper = wider, like a longer string. Each note has its own shape:
// D, the home note, is a circle; the more a note rubs against D, the more points it has.
// By half steps from D: [points, depth].
const SHAPES = { 0: [0, 0], 3: [3, 0.12], '-4': [4, 0.10], '-2': [5, 0.09], 1: [7, 0.08] }; // D, F, Bb, C, Eb
const RING = 30, WAVE_SPEED = 60, WAVE_LIFE = 3.5; // pixels, pixels per second, seconds
const LEAD = 6; // seconds before a move when the ring begins to turn into the next shape
const depths = {}; // points -> depth, on its way from the last shape to the next
let drawnAt = 0;
function outline(radius, parts) {
  let d = '';
  for (let i = 0; i < 160; i++) {
    const a = i / 160 * 2 * Math.PI;
    let r = radius;
    for (const [points, depth] of parts) r += radius * depth * Math.cos(points * a);
    d += (i ? 'L' : 'M') + (r * Math.sin(a)).toFixed(1) + ' ' + (-r * Math.cos(a)).toFixed(1); // the first point is at the top
  }
  return d + 'Z';
}
function renderBass() {
  if (!drone) return;
  const { bass } = drone, now = drone.ctx.currentTime - (drone.ctx.outputLatency || 0);
  // The shape runs ahead of the sound: it is complete when the bass moves.
  const u = bass.due == null ? 0 : Math.max(0, Math.min(1, 1 - (bass.due - now) / LEAD)), turned = u * u * (3 - 2 * u);
  const goal = {};
  for (const [shift, share] of [[bass.shift, 1 - turned], [drone.nextBass(synth.state.mood).shift, turned]]) {
    const [points, depth] = SHAPES[shift];
    goal[points] = (goal[points] || 0) + depth * share;
    depths[points] ??= 0;
  }
  const near = 1 - Math.exp(Math.min(0, drawnAt - now) / 0.4); // softens jumps, such as a new mood or a stop
  drawnAt = now;
  for (const n in depths) depths[n] += ((goal[n] || 0) - depths[n]) * near;
  const parts = Object.entries(depths).filter(([, v]) => v > 0.001);
  // Every pulse is a stone dropped in water: a wave in the shape of its note runs outwards.
  const waves = calm.matches ? [] : drone.throbs.filter(b => b.t <= now && now - b.t < WAVE_LIFE)
    .map(({ t, amount, shift }) => ({ r: 5 + WAVE_SPEED * (now - t), left: 1 - (now - t) / WAVE_LIFE, amount, shift }));
  const rest = RING * 2 ** (-drone.bassAt(now) / 12);
  const lift = waves.reduce((s, w) => s + 4 * w.amount * Math.exp(-(((w.r - rest) / 9) ** 2)), 0); // as a wave passes
  $('ring').setAttribute('d', outline(rest + lift, parts));
  const box = $('waves');
  while (box.children.length < waves.length) box.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'path'));
  while (box.children.length > waves.length) box.lastChild.remove();
  waves.forEach((w, i) => {
    box.children[i].setAttribute('d', outline(w.r, [SHAPES[w.shift] || SHAPES[0]]));
    box.children[i].style.strokeOpacity = 0.6 * w.amount * w.left ** 1.5;
  });
}
requestAnimationFrame(function frame() { terminal.draw(drone); renderBass(); requestAnimationFrame(frame); });
// Keep the sound travelling and the beat going. A timer, not animation frames, so it also works in a background tab.
let before = performance.now();
setInterval(() => {
  const now = performance.now();
  synth.advance((now - before) / 1000);
  before = now;
  if (!drone) return;
  drone.schedule(synth.state);
  const swell = calm.matches ? 0 : drone.hit();
  $('core').setAttribute('transform', `scale(${(1 + 0.7 * swell).toFixed(3)})`);
}, 25);
render();
