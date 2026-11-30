// Câmera com pan e zoom fluidos.
//
// Mudar o viewBox de um SVG grande a cada movimento força o navegador a
// redesenhar tudo, e é isso que deixava o pan picotado. Aqui o SVG fica
// parado num estado "fixado" (commit) e, durante o gesto, só a camada que o
// contém recebe um `transform` CSS, que a GPU aplica sem redesenhar. Quando o
// gesto termina, o estado vivo vira o novo viewBox (um redesenho só, nítido).

const MIN_WIDTH = 160;  // unidades do mundo visíveis no lado menor (zoom máximo)
const MAX_WIDTH = 3200; // zoom mínimo
const COMMIT_DELAY = 140;

export class Camera {
  /**
   * @param {HTMLElement} stage   área visível (tamanho e posição na tela)
   * @param {HTMLElement} layer   elemento que recebe o transform (contém os SVGs)
   * @param {SVGSVGElement[]} svgs SVGs cujo viewBox acompanha a câmera
   */
  constructor(stage, layer, svgs) {
    this.stage = stage;
    this.layer = layer;
    this.svgs = svgs;
    this.live = { x: 0, y: 0, ppu: 1 };   // ppu = pixels por unidade do mundo
    this.fixed = { ...this.live };
    this.frame = 0;
    this.commitTimer = 0;
    this.flight = 0;
    this.measure();
    new ResizeObserver(() => { this.measure(); this.commit(); }).observe(stage);
  }

  measure() {
    const r = this.stage.getBoundingClientRect();
    const keepWidth = this.W ? this.width : 960;
    Object.assign(this, { W: r.width || 1, H: r.height || 1, left: r.left, top: r.top });
    this.live.ppu = this.#short / keepWidth;
  }

  get #short() { return Math.min(this.W, this.H); }
  /** Unidades do mundo visíveis no lado menor da tela. */
  get width() { return this.#short / this.live.ppu; }
  /** Unidades do mundo por pixel de tela (para tolerâncias de toque). */
  get unitsPerPixel() { return 1 / this.live.ppu; }

  toWorld(clientX, clientY) {
    const { live } = this;
    return {
      x: live.x + (clientX - this.left - this.W / 2) / live.ppu,
      y: live.y + (clientY - this.top - this.H / 2) / live.ppu,
    };
  }

  panBy(dxPx, dyPx) {
    this.#stopFlight();
    this.live.x -= dxPx / this.live.ppu;
    this.live.y -= dyPx / this.live.ppu;
    this.#schedule();
  }

  zoomAt(clientX, clientY, factor) {
    this.#stopFlight();
    const p = this.toWorld(clientX, clientY);
    const width = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, this.width * factor));
    this.live.ppu = this.#short / width;
    this.live.x = p.x - (clientX - this.left - this.W / 2) / this.live.ppu;
    this.live.y = p.y - (clientY - this.top - this.H / 2) / this.live.ppu;
    this.#schedule();
  }

  zoomCenter(factor) {
    this.zoomAt(this.left + this.W / 2, this.top + this.H / 2, factor);
  }

  /** Posiciona sem animar. */
  set({ x, y, width }) {
    this.#stopFlight();
    Object.assign(this.live, { x, y, ppu: this.#short / width });
    this.commit();
  }

  /** Viaja até o alvo com easing. */
  flyTo({ x, y, width }, ms = 900) {
    this.#stopFlight();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) ms = 1;
    const from = { x: this.live.x, y: this.live.y, w: this.width };
    const t0 = performance.now();
    const step = (now) => {
      const u = Math.min(1, (now - t0) / ms);
      const k = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      this.live.x = from.x + (x - from.x) * k;
      this.live.y = from.y + (y - from.y) * k;
      this.live.ppu = this.#short / (from.w + (width - from.w) * k);
      this.#apply();
      if (u < 1) this.flight = requestAnimationFrame(step);
      else { this.flight = 0; this.commit(); }
    };
    this.flight = requestAnimationFrame(step);
  }

  #stopFlight() {
    if (this.flight) cancelAnimationFrame(this.flight);
    this.flight = 0;
  }

  #schedule() {
    if (!this.frame) this.frame = requestAnimationFrame(() => { this.frame = 0; this.#apply(); });
    clearTimeout(this.commitTimer);
    this.commitTimer = setTimeout(() => this.commit(), COMMIT_DELAY);
  }

  /** Transform que leva o SVG fixado até a posição viva. */
  #apply() {
    const { live, fixed, W, H } = this;
    const k = live.ppu / fixed.ppu;
    const tx = (W / 2) * (1 - k) + (fixed.x - live.x) * live.ppu;
    const ty = (H / 2) * (1 - k) + (fixed.y - live.y) * live.ppu;
    this.layer.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${k})`;
  }

  /** Grava o estado vivo no viewBox e zera o transform. */
  commit() {
    clearTimeout(this.commitTimer);
    if (this.flight) return;
    this.fixed = { ...this.live };
    const { x, y, ppu } = this.fixed;
    const w = this.W / ppu;
    const h = this.H / ppu;
    const box = `${(x - w / 2).toFixed(2)} ${(y - h / 2).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}`;
    for (const svg of this.svgs) svg.setAttribute('viewBox', box);
    this.layer.style.transform = 'translate3d(0, 0, 0)';
  }
}
