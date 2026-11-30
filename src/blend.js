// Transforma um ponto do plano em pesos de acordes.
//
// - Dentro do círculo de um nó: só aquele acorde (peso 1).
// - Sobre uma ligação, com "Seguir linhas": mistura linear entre as duas pontas.
// - Fora disso: inverso da distância (até a borda) aos 4 nós mais próximos.

const NEIGHBOURS = 4;
const FALLOFF = 2.2;

/** Distância de `p` até a polilinha da ligação e posição relativa (0 = a, 1 = b). */
export function distanceToEdge(edge, p) {
  const { pts, cum } = edge;
  const total = cum[cum.length - 1] || 1;
  let best = Infinity;
  let bestT = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy || 1;
    const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
    const d = Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
    if (d < best) {
      best = d;
      bestT = (cum[i - 1] + u * (cum[i] - cum[i - 1])) / total;
    }
  }
  return { d: best, t: bestT };
}

/** Nó mais próximo, medindo até a borda do círculo (negativo = dentro). */
export function nearestNode(nodes, p) {
  let node = null;
  let d = Infinity;
  for (const n of nodes) {
    const dn = Math.hypot(p.x - n.x, p.y - n.y) - n.r;
    if (dn < d) { d = dn; node = n; }
  }
  return { node, d };
}

/**
 * Calcula os pesos em `p`.
 * @param {Graph} graph
 * @param {{x,y}} p
 * @param {object} opts
 *   snap:      seguir linhas ligado?
 *   tolerance: distância (em unidades do mundo) para "pegar" uma ligação
 *   sticky:    ligação seguida no quadro anterior, para não pular em cruzamentos
 * @returns {{ ws: Array<{n, w}>, edge: object|null }}
 */
export function weightsAt(graph, p, { snap = false, tolerance = 16, sticky = null } = {}) {
  const scored = graph.nodes.map((n) => ({ n, d: Math.hypot(p.x - n.x, p.y - n.y) - n.r }));
  scored.sort((a, b) => a.d - b.d);
  if (scored[0].d <= 0) return { ws: [{ n: scored[0].n, w: 1 }], edge: null };

  if (snap) {
    let hit = null;
    if (sticky) {
      const r = distanceToEdge(sticky, p);
      if (r.d < tolerance * 1.75) hit = { edge: sticky, t: r.t };
    }
    if (!hit) {
      let best = tolerance;
      for (const edge of graph.edges) {
        const r = distanceToEdge(edge, p);
        if (r.d < best) { best = r.d; hit = { edge, t: r.t }; }
      }
    }
    if (hit) {
      const ws = [{ n: hit.edge.a, w: 1 - hit.t }, { n: hit.edge.b, w: hit.t }].filter((o) => o.w > 0);
      return { ws, edge: hit.edge };
    }
  }

  const near = scored.slice(0, NEIGHBOURS);
  const raw = near.map((o) => 1 / Math.pow(o.d, FALLOFF));
  const sum = raw.reduce((a, b) => a + b, 0);
  return { ws: near.map((o, i) => ({ n: o.n, w: raw[i] / sum })), edge: null };
}

/** Nó de maior peso. */
export const strongest = (ws) => ws.reduce((a, b) => (b.w > a.w ? b : a));
