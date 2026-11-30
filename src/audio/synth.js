// Síntese: um "pad" de 5 vozes (baixo + 4 vozes) com filtro e reverb.

import { midiToHz } from '../theory.js';

/** Congela um AudioParam no valor atual para começar uma nova automação dali. */
function holdParam(param, t) {
  if (param.cancelAndHoldAtTime) {
    param.cancelAndHoldAtTime(t);
  } else {
    const v = param.value;
    param.cancelScheduledValues(t);
    param.setValueAtTime(v, t);
  }
}

/**
 * Aplica um alvo a um parâmetro.
 * `how.ramp` (s): rampa com duração definida. `how.tc` (s): aproximação suave.
 */
function moveParam(param, value, how, exponential = false) {
  const ctx = moveParam.ctx;
  const t = ctx.currentTime;
  holdParam(param, t);
  if (how.ramp) {
    if (exponential) param.exponentialRampToValueAtTime(value, t + how.ramp);
    else param.linearRampToValueAtTime(value, t + how.ramp);
  } else {
    param.setTargetAtTime(value, t, how.tc ?? 0.03);
  }
}

function impulseResponse(ctx, seconds = 2.4) {
  const len = (ctx.sampleRate * seconds) | 0;
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  }
  return buf;
}

/** Cria o contexto de áudio e a cadeia de saída. */
export function createOutput(volume) {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  moveParam.ctx = ctx;
  const compressor = ctx.createDynamicsCompressor();
  const master = ctx.createGain();
  master.gain.value = volume;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 2100;
  filter.Q.value = 0.5;
  const reverb = ctx.createConvolver();
  reverb.buffer = impulseResponse(ctx);
  const wet = ctx.createGain();
  wet.gain.value = 0.32;

  filter.connect(master);
  master.connect(compressor);
  master.connect(reverb);
  reverb.connect(wet);
  wet.connect(compressor);
  compressor.connect(ctx.destination);

  return {
    ctx,
    input: filter,
    setVolume(v) { master.gain.setTargetAtTime(v, ctx.currentTime, 0.05); },
    resume() { if (ctx.state !== 'running') ctx.resume().catch(() => {}); },
  };
}

/** Um acorde soando: 5 vozes, cada uma com 2 osciladores levemente desafinados. */
export class ChordVoice {
  constructor(output, notes) {
    const { ctx } = output;
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(output.input);
    this.oscillators = notes.map((note, i) => {
      const gain = ctx.createGain();
      gain.gain.value = i === 0 ? 0.34 : 0.14;
      gain.connect(this.out);
      const types = i === 0 ? ['triangle', 'sine'] : ['sawtooth', 'sawtooth'];
      return types.map((type, j) => {
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.detune.value = i === 0 ? 0 : j ? -7 : 7;
        osc.frequency.value = midiToHz(note);
        osc.connect(gain);
        osc.start();
        return osc;
      });
    });
  }

  setNotes(notes, how) {
    notes.forEach((note, i) => {
      for (const osc of this.oscillators[i]) moveParam(osc.frequency, midiToHz(note), how, true);
    });
  }

  setGain(value, how) {
    moveParam(this.out.gain, value, how);
  }

  stop(release = 0.7) {
    if (this.stopped) return;
    this.stopped = true;
    clearTimeout(this.killTimer);
    this.setGain(0, { tc: release / 4 });
    const end = this.ctx.currentTime + release * 2.2;
    for (const pair of this.oscillators) for (const osc of pair) osc.stop(end);
    setTimeout(() => this.out.disconnect(), release * 2400);
  }
}
