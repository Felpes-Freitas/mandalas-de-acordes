import { Graph } from '../graph.js';
import { FLAT, chordName } from '../theory.js';

// Graus em ordem de quintas descendentes: I → IV → vii° → iii → vi → ii → V → I
const DEGREES = [
  { off: 0, q: 'maj', deg: 'I' },
  { off: 5, q: 'maj', deg: 'IV' },
  { off: 11, q: 'dim', deg: 'vii°' },
  { off: 4, q: 'min', deg: 'iii' },
  { off: 9, q: 'min', deg: 'vi' },
  { off: 2, q: 'min', deg: 'ii' },
  { off: 7, q: 'maj', deg: 'V' },
];

// Empréstimos do menor paralelo: [grau, índice do grau diatônico vizinho, semitons, qualidade]
const BORROWED = [
  ['i', 0, 0, 'min'],
  ['iv', 1, 5, 'min'],
  ['♭III', 3, 3, 'maj'],
  ['♭VI', 4, 8, 'maj'],
  ['ii°', 5, 2, 'dim'],
  ['♭VII', 6, 10, 'maj'],
];

export default {
  id: 'campo',
  label: 'Campo harmônico',
  center: 'campo',
  usesKey: true,
  about: 'Anel de fora: os 7 acordes da tonalidade em ciclo de quintas descendentes (I→IV→vii°→iii→vi→ii→V→I). Meio: dominantes secundários. Dentro, tracejados: empréstimos do modo menor paralelo.',
  title: (key) => FLAT[key],

  build(key) {
    const g = new Graph();
    [385, 262, 150].forEach((r) => g.ring(r));

    const tonal = DEGREES.map((d, j) =>
      g.add(chordName(key + d.off, d.q), d.q, key + d.off, d.q, 385, -90 + (j * 360) / 7, 32, { deg: d.deg }));
    tonal.forEach((t, j) => g.arc(t, tonal[(j + 1) % 7], { both: false }));

    const secondary = {};
    [0, 1, 3, 4, 5, 6].forEach((j) => {
      const r = (key + DEGREES[j].off + 7) % 12;
      secondary[j] = g.add(FLAT[r] + '7', 'dom', r, 'dom', 262, tonal[j].angle - 14, 26, {
        deg: j === 0 ? 'V7' : 'V7/' + DEGREES[j].deg,
      });
      g.line(secondary[j], tonal[j]);
    });
    [[3, 4], [4, 5], [5, 6], [6, 0], [0, 1]].forEach(([a, b]) => g.line(secondary[a], secondary[b]));

    const borrowed = BORROWED.map(([deg, j, off, q]) => {
      const n = g.add(chordName(key + off, q), q, key + off, q, 150, tonal[j].angle + 16, 24, { deg, dashed: true });
      g.line(n, tonal[j], { kind: 'dash', both: true });
      return n;
    });
    const [, iv, , bVI, iiDim, bVII] = borrowed;
    g.line(iv, tonal[0]);
    g.line(bVI, bVII);
    g.line(bVII, tonal[0]);
    g.line(iiDim, secondary[0]);
    return g;
  },
};
