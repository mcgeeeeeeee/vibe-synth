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
requestAnimationFrame(function frame() { terminal.draw(drone); requestAnimationFrame(frame); });
const calm = matchMedia('(prefers-reduced-motion: reduce)');
// Keep the sound travelling and the beat going. A timer, not animation frames, so it also works in a background tab.
let before = performance.now();
setInterval(() => {
  const now = performance.now();
  synth.advance((now - before) / 1000);
  before = now;
  if (!drone) return;
  drone.schedule(synth.state);
  const swell = calm.matches ? 0 : drone.hit() * synth.state.pulse / 100;
  $('beat').setAttribute('transform', `scale(${(1 + 0.7 * swell).toFixed(3)})`);
}, 25);
render();
