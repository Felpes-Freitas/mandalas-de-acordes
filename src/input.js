// Gestos: tocar/arrastar acordes, pan com um dedo, pinça com dois, roda do mouse.
// Os eventos só guardam a posição; o trabalho pesado roda uma vez por quadro
// (requestAnimationFrame), não importa quantos eventos de ponteiro cheguem.

const DRAG_THRESHOLD = 6; // px

export class Gestures {
  /**
   * @param {HTMLElement} surface elemento que recebe os eventos
   * @param {Camera} camera
   * @param {object} handlers
   *   hit(p)              → alvo tocável em p (ou null para mover a câmera)
   *   press(target, p)    início de um toque num alvo
   *   drag(p)             arraste de um toque (uma vez por quadro)
   *   release({ moved })  fim do toque
   *   hover(p)            mouse parado sobre o palco, sem botão
   */
  constructor(surface, camera, handlers) {
    this.surface = surface;
    this.camera = camera;
    this.h = handlers;
    this.play = null;
    this.pans = new Map();
    this.wheel = null;
    this.hoverAt = null;
    this.frame = 0;

    surface.addEventListener('pointerdown', (e) => this.#down(e));
    surface.addEventListener('pointermove', (e) => this.#move(e));
    surface.addEventListener('pointerup', (e) => this.#up(e));
    surface.addEventListener('pointercancel', (e) => this.#up(e));
    surface.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse' && !this.play) { this.hoverAt = null; this.h.hover?.(null); }
    });
    surface.addEventListener('wheel', (e) => this.#wheel(e), { passive: false });
    surface.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  get playing() { return this.play !== null; }

  #schedule() {
    if (!this.frame) this.frame = requestAnimationFrame(() => this.#tick());
  }

  #down(e) {
    this.surface.setPointerCapture(e.pointerId);
    if (!this.play && this.pans.size === 0) {
      const p = this.camera.toWorld(e.clientX, e.clientY);
      const target = this.h.hit(p);
      if (target) {
        e.preventDefault();
        this.play = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: false, dirty: false };
        this.h.press(target, p);
        return;
      }
    }
    this.pans.set(e.pointerId, { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY });
    this.surface.classList.add('panning');
  }

  #move(e) {
    const { play } = this;
    if (play && e.pointerId === play.id) {
      play.x = e.clientX;
      play.y = e.clientY;
      if (!play.moved && Math.hypot(play.x - play.x0, play.y - play.y0) > DRAG_THRESHOLD) play.moved = true;
      if (play.moved) { play.dirty = true; this.#schedule(); }
      return;
    }
    const pan = this.pans.get(e.pointerId);
    if (pan) {
      pan.x = e.clientX;
      pan.y = e.clientY;
      this.#schedule();
      return;
    }
    if (e.pointerType === 'mouse' && !e.buttons && !play) {
      this.hoverAt = { x: e.clientX, y: e.clientY };
      this.#schedule();
    }
  }

  #up(e) {
    const { play } = this;
    if (play && e.pointerId === play.id) {
      if (play.dirty) this.h.drag(this.camera.toWorld(play.x, play.y));
      this.play = null;
      this.h.release({ moved: play.moved });
    }
    this.pans.delete(e.pointerId);
    if (this.pans.size === 0) this.surface.classList.remove('panning');
  }

  #wheel(e) {
    e.preventDefault();
    const factor = Math.exp(e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015));
    if (this.wheel) this.wheel.factor *= factor;
    else this.wheel = { factor, x: e.clientX, y: e.clientY };
    this.#schedule();
  }

  #tick() {
    this.frame = 0;
    const { play, camera } = this;

    if (play?.dirty) {
      play.dirty = false;
      this.h.drag(camera.toWorld(play.x, play.y));
    }

    const pans = [...this.pans.values()];
    if (pans.length === 1) {
      const [p] = pans;
      if (p.x !== p.lx || p.y !== p.ly) camera.panBy(p.x - p.lx, p.y - p.ly);
    } else if (pans.length >= 2) {
      const [a, b] = pans;
      const before = Math.hypot(a.lx - b.lx, a.ly - b.ly);
      const after = Math.hypot(a.x - b.x, a.y - b.y);
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      camera.panBy(mx - (a.lx + b.lx) / 2, my - (a.ly + b.ly) / 2);
      if (before > 0 && after > 0) camera.zoomAt(mx, my, before / after);
    }
    for (const p of pans) { p.lx = p.x; p.ly = p.y; }

    if (this.wheel) {
      camera.zoomAt(this.wheel.x, this.wheel.y, this.wheel.factor);
      this.wheel = null;
    }

    if (this.hoverAt && !play) {
      this.h.hover?.(camera.toWorld(this.hoverAt.x, this.hoverAt.y));
      this.hoverAt = null;
    }
  }
}
