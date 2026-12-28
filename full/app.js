// Connects the Synth state to the page. Elements are created once and then updated,
// so sliders and drawing are never interrupted by a redraw.
const synth = new Synth();
const $ = id => document.getElementById(id);
const SVG = 'http://www.w3.org/2000/svg';
let queued = false;
function requestRender() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; render(); });
}
function set(el, attrs) {
  for (const [k, v] of Object.entries(attrs)) {
    if (el.getAttribute(k) !== String(v ?? '')) el.setAttribute(k, v ?? '');
  }
}
// Keep exactly n children in parent, creating them with make() when needed.
function pool(parent, n, make) {
  while (parent.children.length < n) parent.appendChild(make());
  while (parent.children.length > n) parent.lastChild.remove();
  return [...parent.children];
}
const svgPath = attrs => () => {
  const p = document.createElementNS(SVG, 'path');
  set(p, { fill: 'none', ...attrs });
  return p;
};
function buildSliders(container, list, key) {
  list.forEach((item, i) => {
    const label = document.createElement('label');
    label.innerHTML = '<span class="name"></span><input type="range" min="0" max="100">';
    const input = label.querySelector('input');
    input.value = item.v;
    input.setAttribute('aria-label', item.name);
    input.addEventListener('input', e => synth.renderVals()[key][i].set(e));
    container.appendChild(label);
  });
}
function render() {
  const v = synth.renderVals();
  v.moods.forEach((m, i) => {
    const name = $('moods').children[i].querySelector('.name');
    name.textContent = m.name + ' ' + m.v;
    name.style.setProperty('--dot', m.swatch);
  });
  v.sliders.forEach((s, i) => { $('sounds').children[i].querySelector('.name').textContent = s.name; });

  const land = v.land;
  for (const id of ['south', 'westLine', 'east', 'southEast', 'eastLine', 'coast']) set($(id), { d: land[id] || '' });
  set($('clip'), { d: land.east || '' });
  set($('base'), { fill: land.c2 || 'none' });
  set($('south'), { fill: land.c0 || 'none' });
  set($('east'), { fill: land.c1 || 'none' });
  set($('southEast'), { fill: land.c3 || 'none' });
  pool($('labels'), v.labels.length, () => document.createElement('div')).forEach((el, i) => {
    el.textContent = v.labels[i].label;
    el.style.left = v.labels[i].x;
    el.style.top = v.labels[i].y;
  });

  set($('origin'), { x: v.px, y: v.py });
  const pulse = $('pulse');
  pulse.style.setProperty('--amp', v.amp);
  if (pulse.dataset.anim !== v.anim) { pulse.dataset.anim = v.anim; pulse.style.animation = v.anim; }
  pool($('rings'), v.rings.length * 2, svgPath({ stroke: '#d8dde0' })).forEach((p, i) => {
    const ring = v.rings[i >> 1], ghost = i % 2;
    set(p, { d: ring.d, 'stroke-opacity': ghost ? ring.g : ring.o, 'stroke-width': ghost ? 0.5 : v.ringW, transform: ghost ? v.ghost : '' });
  });
  set($('core'), { r: v.core });
  pool($('lines'), v.lines.length, svgPath({ stroke: '#f2f4f5', 'stroke-opacity': 0.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' }))
    .forEach((p, i) => set(p, { d: v.lines[i].d, 'stroke-width': v.lineW }));

  $('status').textContent = v.status;
  $('log').textContent = v.log;
}
const first = synth.renderVals();
buildSliders($('moods'), first.moods, 'moods');
buildSliders($('sounds'), first.sliders, 'sliders');
const pad = $('pad');
// Stop the browser from selecting or dragging text while the user draws.
pad.addEventListener('mousedown', e => e.preventDefault());
pad.addEventListener('pointerdown', e => { pad.setPointerCapture(e.pointerId); synth.renderVals().down(e); });
pad.addEventListener('pointermove', e => synth.renderVals().move(e));
pad.addEventListener('pointerup', () => synth.renderVals().up());
pad.addEventListener('pointercancel', () => synth.renderVals().up());
$('clear').addEventListener('click', () => synth.renderVals().clear());
$('newmap').addEventListener('click', () => synth.renderVals().shuffle());
render();
