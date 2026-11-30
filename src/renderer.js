// Desenha o grafo em SVG e aplica os destaques de forma incremental:
// só os elementos que mudam de estado são tocados a cada quadro.

import { COLORS } from './theme.js';

const fmt = (v) => v.toFixed(1);

function labelSize(n) {
  const factor = n.name.length > 4 ? 0.5 : n.name.length > 3 ? 0.58 : 0.7;
  return Math.round(n.r * factor);
}

function nodeHTML(n, isNew) {
  const cls = ['n', n.type, n.dashed && 'dashed', n.target && 'target', isNew && 'new'].filter(Boolean).join(' ');
  const ty = n.deg ? n.y - 7 : n.y;
  const halo = n.target ? `<circle class="halo" cx="${fmt(n.x)}" cy="${fmt(n.y)}" r="${n.r + 7}"/>` : '';
  const deg = n.deg ? `<text class="deg" x="${fmt(n.x)}" y="${fmt(n.y + 11)}">${n.deg}</text>` : '';
  const op = n.op < 1 ? ` style="opacity:${n.op}"` : '';
  return `<g class="${cls}" data-id="${n.id}"${op}>`
    + `<circle class="body" cx="${fmt(n.x)}" cy="${fmt(n.y)}" r="${n.r}"/>${halo}`
    + `<text x="${fmt(n.x)}" y="${fmt(ty)}" style="fill:${COLORS[n.type]};font-size:${labelSize(n)}px">${n.name}</text>${deg}</g>`;
}

function edgeHTML(e, isNew) {
  const markers = e.arrow ? ` marker-end="url(#arrow)"${e.both ? ' marker-start="url(#arrow)"' : ''}` : '';
  return `<path class="e ${e.kind}${isNew ? ' new' : ''}" data-id="${e.id}" d="${e.d}"${markers}/>`;
}

export class Renderer {
  constructor(scene, overlay) {
    this.scene = scene;
    this.overlay = overlay;
    const $ = (s) => scene.querySelector(s);
    this.layers = { guides: $('.guides'), ghost: $('.ghost'), edges: $('.edges'), nodes: $('.nodes') };
    this.center = { group: $('.center'), title: $('.center-title'), sub: $('.center-sub') };
    this.nodeEls = new Map();
    this.edgeEls = new Map();
    this.graph = null;
    this.#resetHighlights();
  }

  #resetHighlights() {
    this.lit = new Map();
    this.focused = null;
    this.snapped = null;
  }

  /** Redesenha tudo. Com `fadeNew`, o que não existia antes aparece com fade. */
  render(graph, { fadeNew = false } = {}) {
    const before = fadeNew && this.graph ? new Set(this.graph.nodes.map((n) => n.id)) : null;
    const isNew = (id) => before !== null && !before.has(id);

    this.layers.guides.innerHTML = graph.rings
      .map((r) => `<circle class="guide" cx="${r.x}" cy="${r.y}" r="${r.r}"${r.op < 1 ? ` style="opacity:${r.op}"` : ''}/>`)
      .join('');
    this.layers.edges.innerHTML = graph.edges.map((e) => edgeHTML(e, isNew(e.a.id) || isNew(e.b.id))).join('');
    this.layers.nodes.innerHTML = graph.nodes.map((n) => nodeHTML(n, isNew(n.id))).join('');

    this.nodeEls.clear();
    for (const el of this.layers.nodes.children) {
      this.nodeEls.set(el.dataset.id, { g: el, body: el.firstElementChild });
    }
    this.edgeEls.clear();
    for (const el of this.layers.edges.children) this.edgeEls.set(el.dataset.id, el);

    this.scene.classList.remove('focus');
    this.#resetHighlights();
    this.graph = graph;
  }

  /** Copia o desenho atual para a camada fantasma, que some com fade. */
  ghost() {
    const strip = (html) => html.replace(/ data-id="[^"]*"/g, '');
    const { ghost } = this.layers;
    ghost.innerHTML = strip(this.layers.edges.innerHTML) + strip(this.layers.nodes.innerHTML);
    ghost.classList.remove('out');
    void ghost.getBBox();
    ghost.classList.add('out');
    clearTimeout(this.ghostTimer);
    this.ghostTimer = setTimeout(() => { ghost.innerHTML = ''; }, 900);
  }

  /** Preenchimento proporcional ao peso de cada acorde. */
  setWeights(ws) {
    const next = new Map(ws.map((o) => [o.n.id, o.w]));
    for (const id of this.lit.keys()) {
      if (!next.has(id)) {
        const el = this.nodeEls.get(id);
        if (el) el.body.style.fillOpacity = '';
      }
    }
    for (const [id, w] of next) {
      if (this.lit.get(id) === w) continue;
      const el = this.nodeEls.get(id);
      if (el) el.body.style.fillOpacity = (0.1 + 0.75 * w).toFixed(2);
    }
    this.lit = next;
  }

  /** Destaca um nó e as ligações dele, apagando o resto. */
  setFocus(node) {
    if (this.focused?.id === node?.id) return;
    if (this.focused) {
      this.nodeEls.get(this.focused.id)?.g.classList.remove('active');
      for (const e of this.focused.edges) this.edgeEls.get(e.id)?.classList.remove('hi');
    }
    this.focused = node ?? null;
    this.scene.classList.toggle('focus', Boolean(node));
    if (node) {
      this.nodeEls.get(node.id)?.g.classList.add('active');
      for (const e of node.edges) this.edgeEls.get(e.id)?.classList.add('hi');
    }
  }

  /** Ligação sendo seguida no modo "Seguir linhas". */
  setSnap(edge) {
    if (this.snapped?.id === edge?.id) return;
    if (this.snapped) this.edgeEls.get(this.snapped.id)?.classList.remove('snap');
    this.snapped = edge ?? null;
    if (edge) this.edgeEls.get(edge.id)?.classList.add('snap');
  }

  /** Marcador do ponto de foco e fios até os acordes que estão soando. */
  setCursor(p, ws = []) {
    if (!p) { this.overlay.innerHTML = ''; return; }
    const lines = ws
      .map(({ n, w }) => `<line x1="${fmt(p.x)}" y1="${fmt(p.y)}" x2="${fmt(n.x)}" y2="${fmt(n.y)}" style="opacity:${(w * 0.9).toFixed(2)}"/>`)
      .join('');
    this.overlay.innerHTML = `${lines}<circle class="focus-ring" cx="${fmt(p.x)}" cy="${fmt(p.y)}" r="16"/><circle cx="${fmt(p.x)}" cy="${fmt(p.y)}" r="7"/>`;
  }

  setCenter(origin, title, sub) {
    const tr = `translate(${origin.x} ${origin.y})`;
    if (this.center.group.getAttribute('transform') !== tr) this.center.group.setAttribute('transform', tr);
    if (this.center.title.textContent !== title) this.center.title.textContent = title;
    if (this.center.sub.textContent !== sub) this.center.sub.textContent = sub;
  }

  clearHighlights() {
    this.setWeights([]);
    this.setFocus(null);
    this.setSnap(null);
    this.setCursor(null);
  }
}
