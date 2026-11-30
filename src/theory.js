// Teoria básica: nomes de notas, qualidades de acorde e voicings.

/** Nomes usados para tônicas maiores e dominantes (bemóis onde é costume). */
export const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
/** Nomes usados para tônicas menores (sustenidos onde é costume). */
export const MINOR = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
/** Nomes com sustenido, para diminutos (sensíveis). */
export const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** Nomes para exibir as notas de um voicing. */
export const NOTE = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

/** Intervalos (em semitons a partir da fundamental) de cada qualidade. */
export const QUALITY = {
  maj: [0, 4, 7],
  min: [0, 3, 7],
  dim: [0, 3, 6],
  aug: [0, 4, 8],
  dom: [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  mM7: [0, 3, 7, 11],
  dim7: [0, 3, 6, 9],
  hdim: [0, 3, 6, 10],
};

/** Classe de altura (0–11) de qualquer inteiro. */
export const pc = (n) => ((n % 12) + 12) % 12;

/** Nome padrão de um acorde a partir da fundamental e da qualidade. */
export function chordName(root, quality) {
  const r = pc(root);
  switch (quality) {
    case 'maj': return FLAT[r];
    case 'min': return MINOR[r] + 'm';
    case 'dim': return SHARP[r] + '°';
    case 'dim7': return SHARP[r] + '°7';
    case 'hdim': return SHARP[r] + 'ø';
    case 'aug': return FLAT[r] + '+';
    case 'dom': return FLAT[r] + '7';
    case 'maj7': return FLAT[r] + 'Δ';
    case 'm7': return MINOR[r] + 'm7';
    case 'mM7': return MINOR[r] + 'mΔ';
    default: return FLAT[r];
  }
}

/**
 * Escolhe a inversão em posição fechada cuja média fica mais perto de `center`
 * (MIDI). Tríades ganham a fundamental dobrada em cima, para todo acorde ter
 * 4 vozes e as vozes de acordes diferentes poderem deslizar umas para as outras.
 */
export function voicing(pcs, center = 64, floor = 53) {
  let best = null;
  let bestScore = Infinity;
  for (let i = 0; i < pcs.length; i++) {
    const rotation = [...pcs.slice(i), ...pcs.slice(0, i)].map(pc);
    const notes = [];
    let cursor = floor;
    for (const p of rotation) {
      let x = cursor;
      while (pc(x) !== p) x++;
      notes.push(x);
      cursor = x + 1;
    }
    if (pcs.length === 3) notes.push(notes[0] + 12);
    const score = Math.abs(notes.reduce((s, x) => s + x, 0) / notes.length - center);
    if (score < bestScore) { bestScore = score; best = notes; }
  }
  return best;
}

/** Baixo entre MIDI 34 e 45. */
export const bassNote = (root) => {
  const b = 36 + pc(root);
  return b > 45 ? b - 12 : b;
};

export const midiToHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

/** Nome das notas de um voicing, para mostrar na tela. */
export const noteNames = (midi) => midi.map((m) => NOTE[pc(Math.round(m))]).join(' ');
