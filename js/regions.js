// Carte des zones d'un tableau : chaque pixel reçoit le numéro de sa zone.
// La carte sert au pot de peinture, aux contours affichés et au suivi de progression.

function addShape(path, s) {
  switch (s.type) {
    case 'rect':
      path.rect(s.x, s.y, s.w, s.h);
      break;
    case 'rects':
      for (const [x, y, w, h] of s.rects) path.rect(x, y, w, h);
      break;
    case 'circle':
      path.moveTo(s.x + s.r, s.y);
      path.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      break;
    case 'poly': {
      const p = s.pts;
      if (s.smooth === false) {
        path.moveTo(p[0][0], p[0][1]);
        for (let i = 1; i < p.length; i++) path.lineTo(p[i][0], p[i][1]);
      } else {
        // Contour lissé : courbes passant par les milieux des segments.
        const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const start = mid(p[p.length - 1], p[0]);
        path.moveTo(start[0], start[1]);
        for (let i = 0; i < p.length; i++) {
          const m = mid(p[i], p[(i + 1) % p.length]);
          path.quadraticCurveTo(p[i][0], p[i][1], m[0], m[1]);
        }
      }
      path.closePath();
      break;
    }
  }
}

function bounds(s, W, H) {
  let x0, y0, x1, y1;
  if (s.type === 'circle') [x0, y0, x1, y1] = [s.x - s.r, s.y - s.r, s.x + s.r, s.y + s.r];
  else if (s.type === 'rect') [x0, y0, x1, y1] = [s.x, s.y, s.x + s.w, s.y + s.h];
  else {
    const pts = s.type === 'rects' ? s.rects.flatMap(([x, y, w, h]) => [[x, y], [x + w, y + h]]) : s.pts;
    x0 = Math.min(...pts.map((p) => p[0])); x1 = Math.max(...pts.map((p) => p[0]));
    y0 = Math.min(...pts.map((p) => p[1])); y1 = Math.max(...pts.map((p) => p[1]));
  }
  x0 = Math.max(0, Math.floor(x0) - 2); y0 = Math.max(0, Math.floor(y0) - 2);
  x1 = Math.min(W, Math.ceil(x1) + 2); y1 = Math.min(H, Math.ceil(y1) + 2);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function buildRegionMap(regions, W, H) {
  const label = new Uint8Array(W * H); // 0 = aucune zone, sinon index + 1
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true });

  regions.forEach((r, i) => {
    const b = bounds(r.shape, W, H);
    if (b.w <= 0 || b.h <= 0) return;
    ctx.clearRect(b.x, b.y, b.w, b.h);
    const path = new Path2D();
    addShape(path, r.shape);
    ctx.fill(path);
    if (r.cut) {
      const cut = new Path2D();
      addShape(cut, r.cut);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fill(cut);
      ctx.globalCompositeOperation = 'source-over';
    }
    const d = ctx.getImageData(b.x, b.y, b.w, b.h).data;
    for (let y = 0; y < b.h; y++) {
      const row = (b.y + y) * W + b.x;
      for (let x = 0; x < b.w; x++) {
        if (d[(y * b.w + x) * 4 + 3] >= 128) label[row + x] = i + 1;
      }
    }
  });

  // Boîte englobante et surface réelles de chaque zone.
  const info = regions.map(() => ({ x0: W, y0: H, x1: -1, y1: -1, area: 0 }));
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const id = label[y * W + x];
      if (!id) continue;
      const k = info[id - 1];
      k.area++;
      if (x < k.x0) k.x0 = x;
      if (x > k.x1) k.x1 = x;
      if (y < k.y0) k.y0 = y;
      if (y > k.y1) k.y1 = y;
    }
  }
  return { label, info, W, H };
}

// Contours des zones, en fin liseré clair, sur un calque transparent.
export function drawRegionEdges(ctx, map) {
  const { label, W, H } = map;
  const img = ctx.createImageData(W, H);
  const d = img.data;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const l = label[i];
      const edge = (x < W - 1 && label[i + 1] !== l) || (y < H - 1 && label[i + W] !== l);
      if (edge) {
        const j = i * 4;
        d[j] = 255; d[j + 1] = 250; d[j + 2] = 235; d[j + 3] = 200;
        if (x < W - 1) { d[j + 4] = 20; d[j + 5] = 20; d[j + 6] = 30; d[j + 7] = 90; }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

// Flou en boîte séparable, appliqué deux fois (proche d'un flou gaussien).
function blur(m, w, h, r) {
  const tmp = new Float32Array(m.length);
  const n = 2 * r + 1;
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < h; y++) {
      let acc = 0;
      const row = y * w;
      for (let x = -r; x <= r; x++) acc += m[row + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) {
        tmp[row + x] = acc / n;
        acc += m[row + Math.min(w - 1, x + r + 1)] - m[row + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let y = -r; y <= r; y++) acc += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) {
        m[y * w + x] = acc / n;
        acc += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
      }
    }
  }
}

const FEATHER = 3;

// Remplit une zone entière (pot de peinture en mode tableau).
// Le bord est légèrement fondu, comme une couleur posée au pinceau.
export function fillRegion(paintCtx, map, id, rgb, opacity) {
  const { label, info, W, H } = map;
  const k = info[id - 1];
  if (!k || k.area === 0) return null;
  const pad = FEATHER * 2;
  const x0 = Math.max(0, k.x0 - pad), y0 = Math.max(0, k.y0 - pad);
  const x1 = Math.min(W - 1, k.x1 + pad), y1 = Math.min(H - 1, k.y1 + pad);
  const box = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };

  const m = new Float32Array(box.w * box.h);
  for (let y = 0; y < box.h; y++) {
    const row = (box.y + y) * W + box.x;
    for (let x = 0; x < box.w; x++) if (label[row + x] === id) m[y * box.w + x] = 1;
  }
  blur(m, box.w, box.h, FEATHER);

  const img = paintCtx.getImageData(box.x, box.y, box.w, box.h);
  const d = img.data;
  const [r, g, b] = rgb;
  for (let i = 0; i < m.length; i++) {
    const a = m[i] * opacity;
    if (a < 0.004) continue;
    const j = i * 4;
    const da = d[j + 3] / 255;
    const oa = a + da * (1 - a);
    d[j] = Math.round((r * a + d[j] * da * (1 - a)) / oa);
    d[j + 1] = Math.round((g * a + d[j + 1] * da * (1 - a)) / oa);
    d[j + 2] = Math.round((b * a + d[j + 2] * da * (1 - a)) / oa);
    d[j + 3] = Math.round(oa * 255);
  }
  paintCtx.putImageData(img, box.x, box.y);
  return box;
}

// Nombre de zones peintes (au moins 60 % de leur surface couverte).
export function countPainted(paintCtx, map) {
  const { label, info, W, H } = map;
  const d = paintCtx.getImageData(0, 0, W, H).data;
  const covered = new Uint32Array(info.length);
  for (let i = 0, n = W * H; i < n; i += 2) {
    const id = label[i];
    if (id && d[i * 4 + 3] > 40) covered[id - 1] += 2;
  }
  let done = 0;
  info.forEach((k, i) => { if (k.area && covered[i] >= k.area * 0.6) done++; });
  return { done, total: info.filter((k) => k.area > 0).length };
}
