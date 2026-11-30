import { Graph } from '../graph.js';
import { FLAT, MINOR } from '../theory.js';

export default {
  id: 'neo-riemann',
  label: 'Neo-Riemann',
  center: 'P · L · R',
  about: 'O anel alterna as transformações L e R (C→Em→G→Bm…), cada passo mudando uma nota só. As linhas azuis são P (maior↔menor paralelo). No centro, os aumentados ligam os seis acordes de cada sistema hexatônico.',

  build() {
    const g = new Graph();
    [400, 140].forEach((r) => g.ring(r));
    const ring = [];

    for (let k = 0; k < 12; k++) {
      const r = (7 * k) % 12;
      const a = -90 + 30 * k;
      const m = (r + 4) % 12;
      ring.push(g.add(FLAT[r], 'maj', r, 'maj', 400, a, 26));
      ring.push(g.add(MINOR[m] + 'm', 'min', m, 'min', 400, a + 15, 26));
    }
    for (let i = 0; i < 24; i++) g.arc(ring[i], ring[(i + 1) % 24]);

    for (const major of ring.filter((o) => o.type === 'maj')) {
      const parallel = ring.find((o) => o.type === 'min' && o.root === major.root);
      g.line(major, parallel, { kind: 'p', both: true });
    }

    // Sistemas hexatônicos: cada aumentado está a um semitom de 3 maiores e 3 menores.
    ['C+', 'Db+', 'D+', 'Eb+'].forEach((name, c) => {
      const aug = g.add(name, 'aug', c, 'aug', 140, -45 + 90 * c, 26);
      for (const o of ring) {
        const d = (((o.root - c) % 12) + 12) % 12;
        const member = (o.type === 'maj' && d % 4 === 0) || (o.type === 'min' && d % 4 === 1);
        if (member) g.line(aug, o, { kind: 'ring', arrow: false });
      }
    });
    return g;
  },
};
