import { Graph, polar } from '../graph.js';
import { FLAT, MINOR, SHARP } from '../theory.js';

export default {
  id: 'quintas',
  label: 'Ciclo de quintas',
  center: 'quintas',
  about: 'Vizinhos no anel estão a uma quinta. Cada maior se liga à sua relativa menor, e o diminuto de dentro é o vii° da tonalidade, que resolve no maior.',

  build() {
    const g = new Graph();
    [400, 275, 160].forEach((r) => g.ring(r));
    const majors = [];
    const minors = [];
    const dims = [];

    for (let k = 0; k < 12; k++) {
      const r = (7 * k) % 12;
      const a = -90 + 30 * k;
      majors.push(g.add(FLAT[r], 'maj', r, 'maj', 400, a, 30));
      minors.push(g.add(MINOR[(r + 9) % 12] + 'm', 'min', r + 9, 'min', 275, a, 26));
      dims.push(g.add(SHARP[(r + 11) % 12] + '°', 'dim', r + 11, 'dim', 160, a, 22));
    }

    for (let k = 0; k < 12; k++) {
      const next = (k + 1) % 12;
      g.arc(majors[k], majors[next]);
      g.arc(minors[k], minors[next]);
      g.line(minors[k], majors[k], { both: true });
      g.line(dims[k], minors[k], { kind: 'dash', both: true });
      g.curve(dims[k], majors[k], polar(300, majors[k].angle + 13), { kind: 'dash' });
    }
    return g;
  },
};
