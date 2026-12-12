// Historique annuler / rétablir.
// Seule la zone touchée par chaque geste est conservée (avant / après),
// ce qui garde la mémoire raisonnable même sur tablette.
import { dims } from './config.js';

export class History {
  constructor(ctx, limit = 60) {
    this.ctx = ctx;
    this.limit = limit;
    this.undoStack = [];
    this.redoStack = [];
    // Copie de la peinture au début du geste en cours.
    this.before = document.createElement('canvas');
    this.beforeCtx = this.before.getContext('2d');
    this.resize();
    this.onChange = () => {};
  }

  resize() {
    this.before.width = dims.W;
    this.before.height = dims.H;
  }

  begin() {
    const { W, H } = dims;
    this.beforeCtx.clearRect(0, 0, W, H);
    this.beforeCtx.drawImage(this.ctx.canvas, 0, 0);
  }

  commit(box) {
    const { W, H } = dims;
    const x = Math.max(0, Math.floor(box.x));
    const y = Math.max(0, Math.floor(box.y));
    const w = Math.min(W, Math.ceil(box.x + box.w)) - x;
    const h = Math.min(H, Math.ceil(box.y + box.h)) - y;
    if (w <= 0 || h <= 0) return;
    this.undoStack.push({
      x, y,
      before: this.beforeCtx.getImageData(x, y, w, h),
      after: this.ctx.getImageData(x, y, w, h),
    });
    if (this.undoStack.length > this.limit) this.undoStack.shift();
    this.redoStack = [];
    this.onChange();
  }

  undo() {
    const e = this.undoStack.pop();
    if (!e) return false;
    this.ctx.putImageData(e.before, e.x, e.y);
    this.redoStack.push(e);
    this.onChange();
    return true;
  }

  redo() {
    const e = this.redoStack.pop();
    if (!e) return false;
    this.ctx.putImageData(e.after, e.x, e.y);
    this.undoStack.push(e);
    this.onChange();
    return true;
  }

  reset() {
    this.undoStack = [];
    this.redoStack = [];
    this.onChange();
  }

  get canUndo() { return this.undoStack.length > 0; }
  get canRedo() { return this.redoStack.length > 0; }
}
