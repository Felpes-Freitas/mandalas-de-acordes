import { Graph, polar } from '../graph.js';
import { FLAT, MINOR, SHARP } from '../theory.js';

export default {
  id: 'secundarios',
  label: 'Dominantes secundários',
  center: '3 níveis',
  about: 'Anel de fora: os 24 acordes no ciclo de quintas. Meio: o dominante com sétima de cada um. Dentro: o diminuto que substitui esse dominante. As estrelas lilás ligam diminutos com as mesmas notas.',

  build() {
    const g = new Graph();
    [430, 318, 208].forEach((r) => g.ring(r));
    const outer = [];
    const doms = [];
    const dims = [];

    for (let k = 0; k < 12; k++) {
      const r = (7 * k) % 12;
      const a = -97.5 + 30 * k;
      const m = (r + 9) % 12;
      outer.push(g.add(FLAT[r], 'maj', r, 'maj', 430, a, 27));
      outer.push(g.add(MINOR[m] + 'm', 'min', m, 'min', 430, a + 15, 27));
    }
    for (const target of outer) {
      const d = (target.root + 7) % 12;
      const v = (target.root + 11) % 12;
      doms.push(g.add(FLAT[d] + '7', 'dom', d, 'dom', 318, target.angle, 24));
      dims.push(g.add(SHARP[v] + '°', 'dim', v, 'dim7', 208, target.angle, 21));
    }

    for (let i = 0; i < 24; i++) {
      g.arc(outer[i], outer[(i + 1) % 24]);
      g.line(doms[i], outer[i]);
      g.line(dims[i], doms[i], { kind: 'dash', both: true });
      g.curve(dims[i], outer[i], polar(305, outer[i].angle + 11), { kind: 'dash' });
    }
    // ii → V7
    outer.forEach((target, i) => {
      if (target.type !== 'maj') return;
      const ii = outer.find((o) => o.type === 'min' && o.root === (target.root + 2) % 12);
      g.line(ii, doms[i]);
    });
    // V7 → V7 (dominante do dominante)
    doms.forEach((d) => {
      const j = outer.findIndex((o) => o.type === 'maj' && o.root === d.root);
      g.bend(d, doms[j], 215);
    });
    // Diminutos com as mesmas notas (mesma classe mod 3)
    [0, 1, 2].forEach((c) => {
      const same = dims.filter((x) => x.root % 3 === c);
      same.forEach((x, k) => g.line(x, same[(k + 1) % same.length], { kind: 'ring', both: true, arrow: false }));
    });
    return g;
  },
};
