// Motor de som: recebe uma lista de pesos [{ n: nó, w: peso }] e faz soar a mistura.
//
// Dois modos de transição:
//  - 'glide': um único acorde cujas 5 vozes ficam na média ponderada (em semitons)
//             das notas dos nós; ao mudar, cada voz escorrega até o alvo.
//  - 'mix':   um acorde por nó, todos soando, com volume √peso (potência constante).

import { createOutput, ChordVoice } from './synth.js';

const blendNotes = (ws) => [0, 1, 2, 3, 4].map((v) => ws.reduce((s, o) => s + o.w * o.n.notes[v], 0));

export class SoundEngine {
  constructor(getVolume) {
    this.getVolume = getVolume;
    this.output = null;
    this.mode = null;
    this.glide = null;
    this.voices = new Map(); // id do nó → ChordVoice (modo mix)
  }

  get active() { return this.mode !== null; }

  /** Precisa ser chamado dentro de um gesto do usuário (política de autoplay). */
  unlock() {
    if (!this.output) this.output = createOutput(this.getVolume());
    this.output.resume();
  }

  setVolume(v) { this.output?.setVolume(v); }

  start(ws, mode) {
    this.unlock();
    this.stop(0.08);
    this.mode = mode;
    if (mode === 'glide') {
      this.glide = new ChordVoice(this.output, blendNotes(ws));
      this.glide.setGain(1, { tc: 0.012 });
    } else {
      this.to(ws, { tc: 0.012 });
    }
  }

  /** Move a mistura para `ws`. `how`: { ramp: s } ou { tc: s }. */
  to(ws, how) {
    if (this.mode === 'glide') {
      this.glide.setNotes(blendNotes(ws), how);
      return;
    }
    const seen = new Set();
    const life = (how.ramp ?? how.tc * 4) + 0.6;
    for (const { n, w } of ws) {
      let voice = this.voices.get(n.id);
      if (!voice || voice.stopped) {
        voice = new ChordVoice(this.output, n.notes);
        this.voices.set(n.id, voice);
      }
      clearTimeout(voice.killTimer);
      voice.killTimer = null;
      voice.setGain(Math.sqrt(w), how);
      seen.add(n.id);
    }
    for (const [id, voice] of this.voices) {
      if (seen.has(id) || voice.killTimer) continue;
      voice.setGain(0, how);
      voice.killTimer = setTimeout(() => {
        voice.stop(0.05);
        if (this.voices.get(id) === voice) this.voices.delete(id);
      }, life * 1000);
    }
  }

  stop(release = 0.7) {
    this.glide?.stop(release);
    this.glide = null;
    for (const voice of this.voices.values()) voice.stop(release);
    this.voices.clear();
    this.mode = null;
  }
}
