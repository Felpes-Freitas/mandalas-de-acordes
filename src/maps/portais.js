// Mandala dinâmica: o campo harmônico de uma tonalidade, com o acorde
// diminuto no centro funcionando como portal para quatro tonalidades vizinhas.
//
// O portal é o diminuto com sétima da tonalidade (ex.: B°7 em Dó). Ele tem
// quatro nomes enarmônicos (B°7 = D°7 = F°7 = G#°7), cada um sensível de uma
// tônica: C, Eb, F# e A. A tonalidade atual é uma delas; as outras três ficam
// nos cantos, e o quarto canto é o modo paralelo (Dó menor harmônico, onde o
// B°7 nasce).

import { Graph, polar } from '../graph.js';
import { FLAT, MINOR, chordName } from '../theory.js';

const RING = 220;
const CORNER_DISTANCE = 560;
const DIM_OPACITY = 0.45;
const FOREIGN_OPACITY = 0.42;

/** Anel de 6 acordes no sentido horário a partir do norte, e o acorde do centro. */
const FIELDS = {
  maj: {
    ring: [[0, 'maj', 'I'], [2, 'min', 'ii'], [5, 'maj', 'IV'], [9, 'min', 'vi'], [7, 'maj', 'V'], [4, 'min', 'iii']],
    center: [11, 'hdim', 'viiø'],
  },
  min: { // menor harmônico
    ring: [[0, 'min', 'i'], [2, 'hdim', 'iiø'], [5, 'min', 'iv'], [8, 'maj', 'VI'], [7, 'maj', 'V'], [3, 'aug', 'III+']],
    center: [11, 'dim7', 'vii°7'],
  },
};
const COLOR_TYPE = { maj: 'maj', min: 'min', hdim: 'dim', dim7: 'dim', aug: 'aug' };
const CORNERS = { NE: [1, -1], SE: [1, 1], SW: [-1, 1], NW: [-1, -1] };

const keyId = (k) => k.t + k.mode;
const keyName = (k) => (k.mode === 'maj' ? `${FLAT[k.t]} maior` : `${MINOR[k.t]} menor`);
const keyShort = (k) => (k.mode === 'maj' ? FLAT[k.t] : `${MINOR[k.t]}m`);

/**
 * As quatro tonalidades do portal, com a posição de cada canto.
 * ±3 semitons ficam sempre em NE/SW. Trítono e modo paralelo são relações
 * que se desfazem com elas mesmas, então trocam de canto (`flip`) a cada uso:
 * assim o lugar de onde você veio sempre aparece no canto oposto ao da ida.
 */
function portalsOf(key, c, flip) {
  const at = (dir, k, rel) => ({
    key: k, rel, dir,
    c: { x: c.x + CORNERS[dir][0] * CORNER_DISTANCE, y: c.y + CORNERS[dir][1] * CORNER_DISTANCE },
  });
  const parallel = key.mode === 'maj' ? 'min' : 'maj';
  return [
    at('NE', { t: (key.t + 3) % 12, mode: key.mode }, 'up'),
    at('SW', { t: (key.t + 9) % 12, mode: key.mode }, 'down'),
    at(flip ? 'NW' : 'SE', { t: (key.t + 6) % 12, mode: key.mode }, 'tritone'),
    at(flip ? 'SE' : 'NW', { t: key.t, mode: parallel }, 'parallel'),
  ];
}

/** Desenha o campo de `key` centrado em `c`. Devolve o centro e a tônica. */
function addField(g, key, c, isCurrent) {
  const F = FIELDS[key.mode];
  const id = keyId(key);
  const base = { cx: c.x, cy: c.y, key };
  const op = isCurrent ? 1 : FOREIGN_OPACITY;
  g.ring(RING, { x: c.x, y: c.y, op: isCurrent ? 1 : 0.4 });

  const ring = F.ring.map(([off, q, deg], k) =>
    g.add(chordName(key.t + off, q), COLOR_TYPE[q], key.t + off, q, RING, -90 + 60 * k, 34,
      { ...base, deg, id: `${id}|${k}`, op, foreign: !isCurrent }));
  const [cOff, cQ, cDeg] = F.center;
  const center = g.add(chordName(key.t + cOff, cQ), 'dim', key.t + cOff, cQ, 0, 0, 34,
    { ...base, deg: cDeg, id: `${id}|c`, op, foreign: !isCurrent, portal: isCurrent });

  for (let k = 0; k < 6; k++) g.arc(ring[k], ring[(k + 1) % 6], { kind: isCurrent ? '' : 'faint' });
  if (!isCurrent) return { center, tonic: ring[0] };

  // Funções dentro da tonalidade: vii → I, vii ~ V, V → I
  const around = (n, da) => polar(120, n.angle + da, c.x, c.y);
  g.curve(center, ring[0], around(ring[0], -32));
  g.curve(center, ring[4], around(ring[4], 32), { kind: 'dash', both: true });
  g.line(ring[4], ring[0]);

  // Satélites: para fora a sétima maior e a sétima menor; para dentro a qualidade trocada.
  ring.forEach((n, k) => {
    const q = F.ring[k][1];
    if (q !== 'maj' && q !== 'min') return;
    const major = q === 'maj';
    const label = major ? FLAT[n.root] : MINOR[n.root] + 'm';
    const s1 = g.add(label + 'Δ', major ? 'maj' : 'min', n.root, major ? 'maj7' : 'mM7', 305, n.angle, 25,
      { ...base, id: `${id}|${k}Δ`, op: DIM_OPACITY });
    const s2 = g.add(label + '7', major ? 'dom' : 'min', n.root, major ? 'dom' : 'm7', 372, n.angle, 25,
      { ...base, id: `${id}|${k}7`, op: DIM_OPACITY });
    const fq = major ? 'min' : 'maj';
    const flipped = g.add(chordName(n.root, fq), fq, n.root, fq, 128, n.angle, 24,
      { ...base, id: `${id}|${k}~`, op: DIM_OPACITY });
    g.line(n, s1, { kind: 'faint', both: true });
    g.line(s1, s2, { kind: 'faint', both: true });
    g.line(n, flipped, { kind: 'faint', both: true });
  });
  return { center, tonic: ring[0] };
}

export function createPortais() {
  const state = { key: { t: 0, mode: 'maj' }, c: { x: 0, y: 0 }, open: false, flip: false };

  return {
    id: 'portais',
    label: 'Portais diminutos',
    usesKey: true,
    hideCenter: true, // o centro já é um acorde
    about: 'O campo harmônico em volta, com o acorde meio diminuto no centro. Para fora de cada acorde aparecem as versões com sétima maior e sétima menor, e para dentro a versão com a qualidade trocada (maior↔menor). Toque no centro para abrir os portais: quatro tonalidades que compartilham o mesmo acorde diminuto. Toque num acorde de lá para modular e a câmera viaja até ele.',
    extraTypes: ['dom', 'aug'],

    reset(key) {
      Object.assign(state, { key: { t: key, mode: 'maj' }, c: { x: 0, y: 0 }, open: false, flip: false });
    },
    origin: () => state.c,
    title: () => keyShort(state.key),
    subtitle: () => `campo de ${keyName(state.key)}`,

    build() {
      const g = new Graph();
      const own = addField(g, state.key, state.c, true);
      if (!state.open) return g;
      for (const p of portalsOf(state.key, state.c, state.flip)) {
        const other = addField(g, p.key, p.c, false);
        g.line(other.center, other.tonic, { kind: 'pt faint' });
        g.line(own.center, other.center, { kind: 'pt', both: true });
        g.line(own.center, other.tonic, { kind: 'pt dash' });
        other.tonic.target = true;
      }
      own.tonic.target = true;
      return g;
    },

    /** Tocar no centro abre os portais e afasta a câmera. */
    onPress(node) {
      if (!node.portal || state.open) return null;
      state.open = true;
      return { rebuild: true, fly: { x: state.c.x, y: state.c.y, width: 1660 } };
    },

    /** Soltar sobre um acorde de outra tonalidade modula para ela. */
    onCommit(node) {
      if (!node.foreign) return null;
      const p = portalsOf(state.key, state.c, state.flip).find((x) => keyId(x.key) === keyId(node.key));
      if (!p) return null;
      if (p.rel === 'tritone' || p.rel === 'parallel') state.flip = !state.flip;
      Object.assign(state, { key: p.key, c: p.c, open: false });
      return { rebuild: true, ghost: true, fly: { x: p.c.x, y: p.c.y, width: 960 } };
    },
  };
}
