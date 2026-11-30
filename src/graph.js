// Grafo de acordes: nós posicionados no plano e ligações com geometria.
// A geometria de cada ligação é guardada como uma polilinha (`pts`) para o
// modo "Seguir linhas" medir a distância do dedo até ela.

import { QUALITY, voicing, bassNote, pc } from './theory.js';

const DEG = Math.PI / 180;
const fmt = (v) => v.toFixed(1);

/** Ponto a `R` unidades do centro, no ângulo `deg` (0° = leste, sentido horário na tela). */
export const polar = (R, deg, cx = 0, cy = 0) => ({
  x: cx + R * Math.cos(deg * DEG),
  y: cy + R * Math.sin(deg * DEG),
});

/** Ponto a `d` unidades de `p` na direção de `q`. */
const toward = (p, q, d) => {
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: p.x + (dx / len) * d, y: p.y + (dy / len) * d };
};

const quadPoints = (s, c, t, steps = 16) => {
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const v = 1 - u;
    out.push({ x: v * v * s.x + 2 * v * u * c.x + u * u * t.x, y: v * v * s.y + 2 * v * u * c.y + u * u * t.y });
  }
  return out;
};

export class Graph {
  constructor() {
    this.nodes = [];
    this.edges = [];
    this.rings = [];
    this.byId = new Map();
  }

  /**
   * Adiciona um acorde em coordenadas polares.
   * @param {string} name    rótulo exibido
   * @param {string} type    categoria de cor: maj | min | dom | dim | aug
   * @param {number} root    fundamental (qualquer inteiro, vira 0–11)
   * @param {string} quality chave de QUALITY
   * @param {number} R       raio do anel
   * @param {number} angle   ângulo em graus
   * @param {number} r       raio do círculo do nó
   * @param {object} extra   campos extras (id, deg, op, dashed, cx, cy, …)
   */
  add(name, type, root, quality, R, angle, r, extra = {}) {
    const cx = extra.cx ?? 0;
    const cy = extra.cy ?? 0;
    const rootPc = pc(root);
    const pcs = QUALITY[quality].map((i) => rootPc + i);
    const node = {
      id: `n${this.nodes.length}`,
      name, type, quality, root: rootPc, pcs,
      R, angle, r, cx, cy,
      op: 1,
      edges: [],
      ...polar(R, angle, cx, cy),
      ...extra,
    };
    node.notes = [bassNote(rootPc), ...voicing(pcs)];
    this.nodes.push(node);
    this.byId.set(node.id, node);
    return node;
  }

  ring(r, { x = 0, y = 0, op = 1 } = {}) {
    this.rings.push({ x, y, r, op });
  }

  #edge(a, b, d, pts, { kind = '', both = false, arrow = true } = {}) {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) {
      cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    }
    const edge = { id: `e${this.edges.length}`, a, b, d, pts, cum, kind, both, arrow };
    this.edges.push(edge);
    a.edges.push(edge);
    b.edges.push(edge);
    return edge;
  }

  /** Linha reta entre as bordas dos dois nós. */
  line(a, b, opts = {}) {
    const arrow = opts.arrow ?? true;
    const s = toward(a, b, a.r + 3);
    const t = toward(b, a, b.r + (arrow ? 5 : 3));
    return this.#edge(a, b, `M${fmt(s.x)} ${fmt(s.y)}L${fmt(t.x)} ${fmt(t.y)}`, [s, t], { ...opts, arrow });
  }

  /** Curva quadrática com ponto de controle `c`. */
  curve(a, b, c, opts = {}) {
    const s = toward(a, c, a.r + 3);
    const t = toward(b, c, b.r + 5);
    return this.#edge(a, b, `M${fmt(s.x)} ${fmt(s.y)}Q${fmt(c.x)} ${fmt(c.y)} ${fmt(t.x)} ${fmt(t.y)}`, quadPoints(s, c, t), opts);
  }

  /** Curva puxada em direção ao centro do anel de `a`, até o raio `radius`. */
  bend(a, b, radius, opts = {}) {
    const mx = (a.x + b.x) / 2 - a.cx;
    const my = (a.y + b.y) / 2 - a.cy;
    const len = Math.hypot(mx, my) || 1;
    return this.curve(a, b, { x: a.cx + (mx / len) * radius, y: a.cy + (my / len) * radius }, opts);
  }

  /** Arco no sentido horário ao longo do anel de `a` até `b` (mesmo raio). */
  arc(a, b, opts = {}) {
    const R = a.R;
    const a1 = a.angle + ((a.r + 4) / R) / DEG;
    let a2 = b.angle - ((b.r + 6) / R) / DEG;
    while (a2 < a1) a2 += 360;
    const pts = [];
    for (let i = 0; i <= 20; i++) pts.push(polar(R, a1 + ((a2 - a1) * i) / 20, a.cx, a.cy));
    const s = pts[0];
    const t = pts[pts.length - 1];
    const d = `M${fmt(s.x)} ${fmt(s.y)}A${R} ${R} 0 0 1 ${fmt(t.x)} ${fmt(t.y)}`;
    return this.#edge(a, b, d, pts, { both: true, ...opts });
  }
}
