// Ponto de entrada: liga mapas, câmera, desenho, som e gestos.

import { MAPS, findMap } from './maps/index.js';
import { FLAT, noteNames } from './theory.js';
import { COLORS, TYPE_LABEL } from './theme.js';
import { Camera } from './camera.js';
import { Renderer } from './renderer.js';
import { Gestures } from './input.js';
import { SoundEngine } from './audio/engine.js';
import { weightsAt, nearestNode, strongest } from './blend.js';
import { createSettings, bindPanel } from './settings.js';

const $ = (id) => document.getElementById(id);
const HOLD_MINIMUM = 380; // ms: um toque rápido no modo "segurar" ainda soa
const HOME_WIDTH = 960;

const settings = createSettings();
const engine = new SoundEngine(() => settings.get('volume') * 0.8);
const camera = new Camera($('stage'), $('layer'), [$('scene'), $('overlay')]);
const renderer = new Renderer($('scene'), $('overlay'));

const app = {
  map: null,
  graph: null,
  key: 0,
  /** Onde o som está: { p, ws, edge, exact }. null = silêncio. */
  focus: null,
  /** Toque em andamento. */
  touch: null,
  session: 0,
};

/* ---------- textos e centro ---------- */

const origin = () => app.map.origin?.() ?? { x: 0, y: 0 };

function idleLabels() {
  const { map, key } = app;
  const title = map.title ? map.title(key) : map.usesKey ? FLAT[key] : '♪';
  const sub = map.subtitle ? map.subtitle() : map.center;
  return { title, sub };
}

let lastStatus = '';
function setStatus(html) {
  if (html === lastStatus) return;
  lastStatus = html;
  $('now').innerHTML = html;
}

function describe(ws) {
  if (!ws) {
    const { title, sub } = idleLabels();
    renderer.setCenter(origin(), title, sub);
    setStatus('Toque num acorde');
    return;
  }
  const ranked = [...ws].sort((a, b) => b.w - a.w);
  const top = ranked[0];
  if (top.w > 0.995) {
    const n = top.n;
    const notes = noteNames(n.notes.slice(1));
    renderer.setCenter(origin(), n.name, notes);
    setStatus(`<b>${n.name}</b>${n.deg ? ` (${n.deg})` : ''} · ${notes}`);
  } else {
    const shown = ranked.slice(0, 3).filter((o) => o.w > 0.04);
    renderer.setCenter(origin(), `${top.n.name}…`, shown.map((o) => o.n.name).join(' → '));
    setStatus(shown.map((o) => `<b>${o.n.name}</b> ${Math.round(o.w * 100)}%`).join(' · '));
  }
}

/* ---------- foco sonoro ---------- */

function setFocus(focus) {
  app.focus = focus;
  renderer.setWeights(focus.ws);
  renderer.setFocus(strongest(focus.ws).n);
  renderer.setSnap(focus.edge);
  renderer.setCursor(focus.exact ? null : focus.p, focus.ws);
  describe(focus.ws);
  syncStopButton();
}

function silence(release = 0.7) {
  engine.stop(release);
  app.focus = null;
  renderer.clearHighlights();
  describe(null);
  syncStopButton();
}

function syncStopButton() {
  $('stop').hidden = !(engine.active && settings.get('activation') === 'latch');
}

const exactFocus = (node) => ({ p: { x: node.x, y: node.y }, ws: [{ n: node, w: 1 }], edge: null, exact: true });

/* ---------- ações vindas das mandalas dinâmicas ---------- */

function applyAction(action) {
  if (!action) return;
  if (action.ghost) renderer.ghost();
  if (action.rebuild) {
    app.graph = app.map.build(app.key);
    renderer.render(app.graph, { fadeNew: true });
    if (app.focus) {
      const ws = app.focus.ws.map(({ n, w }) => ({ n: app.graph.byId.get(n.id) ?? n, w }));
      setFocus({ ...app.focus, ws, edge: null });
    } else {
      describe(null);
    }
  }
  if (action.fly) camera.flyTo(action.fly);
}

/* ---------- gestos ---------- */

function hit(p) {
  const upp = camera.unitsPerPixel;
  const { focus } = app;
  // No modo "tocar e manter", dá para pegar o ponto de foco e continuar arrastando.
  if (focus && !focus.exact && engine.active && settings.get('activation') === 'latch'
      && Math.hypot(p.x - focus.p.x, p.y - focus.p.y) < 24 * upp) {
    return { kind: 'focus' };
  }
  const { node, d } = nearestNode(app.graph.nodes, p);
  return node && d < Math.max(10, 14 * upp) ? { kind: 'node', node } : null;
}

function press(target) {
  engine.unlock();
  if (target.kind === 'focus') {
    app.touch = { pendingStop: false, t0: performance.now(), session: app.session };
    return;
  }
  const { node } = target;
  const latch = settings.get('activation') === 'latch';
  let pendingStop = false;

  if (latch && engine.active) {
    const f = app.focus;
    const already = f?.exact && f.ws[0].n.id === node.id;
    if (already) pendingStop = true;
    else engine.to([{ n: node, w: 1 }], { ramp: Math.max(0.02, settings.transitionTime(f?.p, node)) });
  } else {
    engine.start([{ n: node, w: 1 }], settings.get('transition'));
    app.session++;
  }
  setFocus(exactFocus(node));
  app.touch = { pendingStop, t0: performance.now(), session: app.session };
  applyAction(app.map.onPress?.(app.graph.byId.get(node.id) ?? node));
}

function drag(p) {
  if (!engine.active || !app.touch) return;
  app.touch.pendingStop = false;
  const { ws, edge } = weightsAt(app.graph, p, {
    snap: settings.get('snap'),
    tolerance: 16 * camera.unitsPerPixel,
    sticky: app.focus?.edge ?? null,
  });
  engine.to(ws, { tc: 0.03 });
  setFocus({ p, ws, edge, exact: ws.length === 1 && ws[0].w === 1 });
}

function release({ moved }) {
  const touch = app.touch;
  app.touch = null;
  if (!touch) return;

  if (settings.get('activation') === 'hold') {
    const wait = Math.max(0, HOLD_MINIMUM - (performance.now() - touch.t0));
    setTimeout(() => { if (app.session === touch.session && !app.touch) silence(); }, wait);
  } else if (!moved && touch.pendingStop) {
    silence();
    return;
  }
  // Tocar e manter: soltar não muda nada. O som fica onde o foco está.
  // Se o foco terminou dentro de um acorde de outra tonalidade, modula.
  const f = app.focus;
  if (f?.exact) applyAction(app.map.onCommit?.(f.ws[0].n));
  if (f) renderer.setSnap(null);
}

function hover(p) {
  if (engine.active || app.touch) return;
  if (!p) { renderer.setFocus(null); return; }
  const { node, d } = nearestNode(app.graph.nodes, p);
  renderer.setFocus(d < 10 ? node : null);
}

new Gestures($('touch'), camera, { hit, press, drag, release, hover });

/* ---------- mandalas ---------- */

function renderLegend() {
  const types = [...new Set([...app.graph.nodes.map((n) => n.type), ...(app.map.extraTypes ?? [])])];
  const dashed = app.graph.nodes.some((n) => n.dashed)
    ? `<span><i class="dashed"></i>${app.map.dashedLabel ?? 'Empréstimo modal'}</span>` : '';
  $('legend').innerHTML = types
    .map((t) => `<span><i style="border-color:${COLORS[t]}"></i>${TYPE_LABEL[t]}</span>`).join('') + dashed;
}

function loadMap(id) {
  if (app.map) silence(0.2);
  app.map = findMap(id);
  app.map.reset?.(app.key);
  app.graph = app.map.build(app.key);
  renderer.render(app.graph);
  $('map').value = app.map.id;
  $('key-box').hidden = !app.map.usesKey;
  $('about').textContent = app.map.about;
  $('scene').querySelector('.center').style.display = app.map.hideCenter ? 'none' : '';
  renderLegend();
  describe(null);
  camera.set({ ...origin(), width: HOME_WIDTH });
}

$('map').innerHTML = MAPS.map((m) => `<option value="${m.id}">${m.label}</option>`).join('');
$('map').addEventListener('change', (e) => { location.hash = e.target.value; });
$('key').innerHTML = FLAT.map((n, i) => `<option value="${i}">${n} maior</option>`).join('');
$('key').addEventListener('change', (e) => { app.key = Number(e.target.value); loadMap(app.map.id); });
window.addEventListener('hashchange', () => loadMap(location.hash.slice(1)));

/* ---------- controles ---------- */

$('stop').addEventListener('click', () => silence());
$('zoom-in').addEventListener('click', () => camera.zoomCenter(1 / 1.35));
$('zoom-out').addEventListener('click', () => camera.zoomCenter(1.35));
$('recenter').addEventListener('click', () => camera.flyTo({ ...origin(), width: HOME_WIDTH }, 500));

const setPanel = (open) => {
  $('panel').hidden = !open;
  $('gear').setAttribute('aria-expanded', String(open));
};
$('gear').addEventListener('click', () => setPanel($('panel').hidden));
$('touch').addEventListener('pointerdown', () => setPanel(false));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setPanel(false); });

bindPanel($('panel'), settings);
settings.onChange((k, v) => {
  if (k === 'activation' || k === 'transition') silence(0.3);
  if (k === 'volume') engine.setVolume(v * 0.8);
});

loadMap(location.hash.slice(1) || MAPS[0].id);
