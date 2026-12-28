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
  const { x, y, sounding, strokes } = synth.state;
  const lines = $('lines');
  while (lines.children.length > strokes.length) lines.lastChild.remove();
  while (lines.children.length < strokes.length) lines.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'path'));
  strokes.forEach((s, i) => { if (lines.children[i].getAttribute('d') !== s.d) lines.children[i].setAttribute('d', s.d); });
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
  return [pct((e.clientX - b.left) / b.width), pct((e.clientY - b.top) / b.height)];
}
// Stop the browser from selecting or dragging things while the user draws.
pad.addEventListener('mousedown', e => e.preventDefault());
pad.addEventListener('pointerdown', e => {
  if (e.button !== 0 || !e.isPrimary) return;
  pad.setPointerCapture(e.pointerId);
  wakeAudio();
  synth.down(...at(e));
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
render();
