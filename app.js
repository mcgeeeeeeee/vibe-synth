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
  $('line').setAttribute('d', line ? line.d : '');
  $('cursor').setAttribute('x', x + '%');
  $('cursor').setAttribute('y', y + '%');
  pad.classList.toggle('sounding', sounding);
}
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
// Drop focus afterwards, so Space keeps controlling the sound and not the button.
$('reset').addEventListener('click', () => { synth.reset(); $('reset').blur(); });
addEventListener('keydown', e => {
  if (e.repeat || e.target === $('reset')) return;
  if (e.code === 'Space') { e.preventDefault(); wakeAudio(); synth.toggleSound(); }
  if (e.code === 'Escape') synth.clear();
});
// Keep the sound travelling. A timer, not animation frames, so it also moves in a background tab.
let before = performance.now();
setInterval(() => {
  const now = performance.now();
  synth.advance((now - before) / 1000);
  before = now;
}, 25);
render();
