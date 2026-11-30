import { Graph } from '../graph.js';
import { FLAT, MINOR } from '../theory.js';

export default {
  id: 'jazz',
  label: 'ii–V–I do jazz',
  center: 'ii–V–I',
  dashedLabel: 'Substituto tritonal',
  about: 'Tonalidades em quartas ao redor. De dentro para fora: ii m7, depois V7 (cheio) ou seu substituto tritonal (tracejado), resolvendo no IΔ. Os dominantes também se encadeiam entre si.',

  build() {
    const g = new Graph();
    [420, 315, 205].forEach((r) => g.ring(r));
    const I = [];
    const V = [];
    const sub = [];
    const II = [];

    for (let k = 0; k < 12; k++) {
      const r = (5 * k) % 12;
      const a = -90 + 30 * k;
      I.push(g.add(FLAT[r] + 'Δ', 'maj', r, 'maj7', 420, a, 28));
      V.push(g.add(FLAT[(r + 7) % 12] + '7', 'dom', r + 7, 'dom', 315, a - 7.5, 23));
      sub.push(g.add(FLAT[(r + 1) % 12] + '7', 'dom', r + 1, 'dom', 315, a + 7.5, 23, { dashed: true }));
      II.push(g.add(MINOR[(r + 2) % 12] + 'm7', 'min', r + 2, 'm7', 205, a, 25));
    }
    for (let k = 0; k < 12; k++) {
      const next = (k + 1) % 12;
      g.arc(I[k], I[next]);
      g.line(II[k], V[k]);
      g.line(II[k], sub[k]);
      g.line(V[k], I[k]);
      g.line(sub[k], I[k]);
      g.line(V[k], sub[k], { kind: 'dash', both: true });
      g.bend(V[k], V[next], 255);
    }
    return g;
  },
};
