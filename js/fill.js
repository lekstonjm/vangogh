// Pot de peinture : remplissage par balayage de lignes.
// Les traits du dessin (calque « lines ») servent de frontière ; la couleur
// déborde ensuite légèrement sous les traits pour ne laisser aucun liseré.
import { dims } from './config.js';

const LINE_ALPHA = 110;
const TOLERANCE = 48;

export function floodFill(paintCtx, lineData, x0, y0, rgb, opacity) {
  const { W, H } = dims;
  const x = Math.floor(x0), y = Math.floor(y0);
  if (x < 0 || y < 0 || x >= W || y >= H) return null;
  const L = lineData.data;
  if (L[(y * W + x) * 4 + 3] > LINE_ALPHA) return null; // clic sur un trait

  const img = paintCtx.getImageData(0, 0, W, H);
  const d = img.data;
  const s = (y * W + x) * 4;
  const tr = d[s], tg = d[s + 1], tb = d[s + 2], ta = d[s + 3];

  const match = (i) => {
    const j = i * 4;
    if (L[j + 3] > LINE_ALPHA) return false;
    if (ta === 0) return d[j + 3] < 8;
    return Math.abs(d[j] - tr) + Math.abs(d[j + 1] - tg) + Math.abs(d[j + 2] - tb) + Math.abs(d[j + 3] - ta) <= TOLERANCE;
  };

  const mask = new Uint8Array(W * H);
  let minX = x, maxX = x, minY = y, maxY = y;
  const stack = [x, y];
  while (stack.length) {
    const sy = stack.pop(), sx = stack.pop();
    const row = sy * W;
    if (mask[row + sx] || !match(row + sx)) continue;
    let lx = sx, rx = sx;
    while (lx > 0 && !mask[row + lx - 1] && match(row + lx - 1)) lx--;
    while (rx < W - 1 && !mask[row + rx + 1] && match(row + rx + 1)) rx++;
    for (let i = lx; i <= rx; i++) mask[row + i] = 1;
    if (lx < minX) minX = lx;
    if (rx > maxX) maxX = rx;
    if (sy < minY) minY = sy;
    if (sy > maxY) maxY = sy;
    for (const ny of [sy - 1, sy + 1]) {
      if (ny < 0 || ny >= H) continue;
      const nrow = ny * W;
      let inSpan = false;
      for (let i = lx; i <= rx; i++) {
        if (!mask[nrow + i] && match(nrow + i)) {
          if (!inSpan) { stack.push(i, ny); inSpan = true; }
        } else inSpan = false;
      }
    }
  }

  // Débord sous les traits (3 px), pour une jonction nette avec l'encre.
  for (let pass = 2; pass <= 4; pass++) {
    minX = Math.max(0, minX - 1); maxX = Math.min(W - 1, maxX + 1);
    minY = Math.max(0, minY - 1); maxY = Math.min(H - 1, maxY + 1);
    for (let yy = minY; yy <= maxY; yy++) {
      for (let xx = minX; xx <= maxX; xx++) {
        const i = yy * W + xx;
        if (mask[i] || L[i * 4 + 3] < 20) continue;
        if ((xx > 0 && mask[i - 1] && mask[i - 1] < pass) ||
            (xx < W - 1 && mask[i + 1] && mask[i + 1] < pass) ||
            (yy > 0 && mask[i - W] && mask[i - W] < pass) ||
            (yy < H - 1 && mask[i + W] && mask[i + W] < pass)) mask[i] = pass;
      }
    }
  }

  // Composition « source sur destination » avec l'opacité choisie.
  const [r, g, b] = rgb;
  const a = opacity;
  for (let yy = minY; yy <= maxY; yy++) {
    for (let xx = minX; xx <= maxX; xx++) {
      const i = yy * W + xx;
      if (!mask[i]) continue;
      const j = i * 4;
      const da = d[j + 3] / 255;
      const oa = a + da * (1 - a);
      d[j] = Math.round((r * a + d[j] * da * (1 - a)) / oa);
      d[j + 1] = Math.round((g * a + d[j + 1] * da * (1 - a)) / oa);
      d[j + 2] = Math.round((b * a + d[j + 2] * da * (1 - a)) / oa);
      d[j + 3] = Math.round(oa * 255);
    }
  }
  const box = { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
  paintCtx.putImageData(img, 0, 0, box.x, box.y, box.w, box.h);
  return box;
}
