export class RegionSelector {
  private ctx: CanvasRenderingContext2D;
  private pixels: Uint8ClampedArray;
  private width: number;
  private height: number;

  constructor(private sourceCanvas: HTMLCanvasElement, private selectionCanvas: HTMLCanvasElement) {
    this.width = sourceCanvas.width;
    this.height = sourceCanvas.height;
    const source = sourceCanvas.getContext("2d", { willReadFrequently: true });
    const selection = selectionCanvas.getContext("2d", { willReadFrequently: true });
    if (!source || !selection) throw new Error("Canvas 2D indisponible.");
    this.pixels = source.getImageData(0, 0, this.width, this.height).data;
    this.ctx = selection;
  }

  clear() {
    this.ctx.clearRect(0, 0, this.width, this.height);
  }

  select(x: number, y: number, tolerance: number): number {
    const start = (Math.floor(y) * this.width + Math.floor(x));
    if (start < 0 || start >= this.width * this.height) return 0;
    const target = start * 4;
    const tr = this.pixels[target], tg = this.pixels[target + 1], tb = this.pixels[target + 2];
    const total = this.width * this.height;
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0, tail = 0;
    queue[tail++] = start;
    visited[start] = 1;
    const mask = new Uint8ClampedArray(total * 4);
    const toleranceSq = tolerance * tolerance;
    const maxRegion = Math.floor(total * 0.22);

    while (head < tail && tail < maxRegion) {
      const p = queue[head++];
      const i = p * 4;
      const dr = this.pixels[i] - tr, dg = this.pixels[i + 1] - tg, db = this.pixels[i + 2] - tb;
      if (dr * dr + dg * dg + db * db > toleranceSq) continue;
      mask[i] = 80;
      mask[i + 1] = 210;
      mask[i + 2] = 255;
      mask[i + 3] = 175;

      const px = p % this.width;
      const candidates = [p - 1, p + 1, p - this.width, p + this.width];
      for (let k = 0; k < 4; k++) {
        const n = candidates[k];
        if (n < 0 || n >= total || visited[n]) continue;
        if ((k === 0 && px === 0) || (k === 1 && px === this.width - 1)) continue;
        visited[n] = 1;
        queue[tail++] = n;
      }
    }
    const imageData = new ImageData(mask, this.width, this.height);
    this.ctx.putImageData(imageData, 0, 0);
    return tail;
  }

  getCanvas() { return this.selectionCanvas; }
}
