// Zoom et déplacement de la toile.
// Deux doigts pincent et déplacent ; à la souris, molette pour zoomer,
// et glisser avec la barre d'espace (ou le bouton du milieu) pour déplacer.
const MIN = 1;
const MAX = 8;

export class Zoom {
  constructor(frame, stage) {
    this.frame = frame;
    this.stage = stage;
    this.s = 1;
    this.tx = 0;
    this.ty = 0;
    this.pinch = null;
    this.panning = false;
    this.space = false;

    frame.addEventListener('wheel', (e) => {
      e.preventDefault();
      // Pincement sur pavé tactile (ctrl) : plus sensible.
      const k = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
      this.zoomAt(e.clientX, e.clientY, this.s * k);
    }, { passive: false });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' && !e.target.closest('input, button, select, textarea')) {
        this.space = true;
        frame.classList.add('grab');
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') { this.space = false; frame.classList.remove('grab'); }
    });

    // Déplacement à la souris (capture : passe avant la peinture)
    frame.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || !(this.space || e.button === 1)) return;
      e.preventDefault();
      e.stopPropagation();
      this.panning = { x: e.clientX, y: e.clientY, id: e.pointerId };
      frame.setPointerCapture(e.pointerId);
    }, true);
    frame.addEventListener('pointermove', (e) => {
      if (!this.panning || e.pointerId !== this.panning.id) return;
      this.tx += e.clientX - this.panning.x;
      this.ty += e.clientY - this.panning.y;
      this.panning.x = e.clientX;
      this.panning.y = e.clientY;
      this.apply();
    });
    const stop = (e) => { if (this.panning && e.pointerId === this.panning.id) this.panning = false; };
    frame.addEventListener('pointerup', stop);
    frame.addEventListener('pointercancel', stop);
  }

  apply() {
    this.clamp(false);
    this.stage.style.transform = `translate(${this.tx}px, ${this.ty}px) scale(${this.s})`;
    this.frame.dataset.zoomed = String(this.s > 1.01);
  }

  // Garde au moins une partie de la toile à l'écran.
  clamp(apply = true) {
    const f = this.frame.getBoundingClientRect();
    const w = this.stage.offsetWidth, h = this.stage.offsetHeight;
    const ox = this.stage.offsetLeft, oy = this.stage.offsetTop;
    const keep = 0.25;
    const minX = -ox - w * this.s + f.width * keep, maxX = f.width * (1 - keep) - ox;
    const minY = -oy - h * this.s + f.height * keep, maxY = f.height * (1 - keep) - oy;
    if (this.s <= 1.01) { this.tx = 0; this.ty = 0; }
    this.tx = Math.min(maxX, Math.max(minX, this.tx));
    this.ty = Math.min(maxY, Math.max(minY, this.ty));
    if (apply) this.apply();
  }

  // Zoome en gardant fixe le point de l'écran (cx, cy).
  zoomAt(cx, cy, s) {
    s = Math.min(MAX, Math.max(MIN, s));
    const r = this.stage.getBoundingClientRect();
    const ux = (cx - r.left) / this.s;
    const uy = (cy - r.top) / this.s;
    this.tx += ux * (this.s - s);
    this.ty += uy * (this.s - s);
    this.s = s;
    this.apply();
  }

  step(k) {
    const f = this.frame.getBoundingClientRect();
    this.zoomAt(f.left + f.width / 2, f.top + f.height / 2, this.s * k);
  }

  fit() {
    this.s = 1;
    this.tx = 0;
    this.ty = 0;
    this.apply();
  }

  startPinch([a, b]) {
    this.pinch = {
      d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
      x: (a.clientX + b.clientX) / 2,
      y: (a.clientY + b.clientY) / 2,
    };
  }

  movePinch([a, b]) {
    if (!this.pinch) return this.startPinch([a, b]);
    const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const x = (a.clientX + b.clientX) / 2;
    const y = (a.clientY + b.clientY) / 2;
    this.tx += x - this.pinch.x;
    this.ty += y - this.pinch.y;
    this.apply();
    this.zoomAt(x, y, this.s * (d / Math.max(1, this.pinch.d)));
    this.pinch = { d, x, y };
  }

  endPinch() { this.pinch = null; }
}
