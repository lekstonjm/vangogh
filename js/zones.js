// Données d'un tableau préparé : carte des zones, palette numérotée, esquisse.

async function loadBitmap(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Chargement impossible : ${url}`);
  // Aucune conversion de couleur : la carte des zones doit être lue au pixel près.
  return createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
}

export async function loadPainting(p) {
  const base = `paintings/${p.id}/`;
  const [data, painting, sketch, zonesBmp] = await Promise.all([
    fetch(base + 'data.json').then((r) => r.json()),
    loadBitmap(base + 'painting.jpg'),
    loadBitmap(base + 'sketch.jpg'),
    loadBitmap(base + 'zones.png'),
  ]);
  const { width: W, height: H } = data;

  const c = new OffscreenCanvas(W, H);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(zonesBmp, 0, 0);
  const d = ctx.getImageData(0, 0, W, H).data;
  const zone = new Uint16Array(W * H);
  for (let i = 0; i < zone.length; i++) zone[i] = d[i * 4] + 256 * d[i * 4 + 1];

  const n = data.zones.length;
  const colorOf = new Uint8Array(n);
  data.zones.forEach((z, i) => { if (z) colorOf[i] = z[0]; });

  // Boîte englobante et surface de chaque zone
  const box = new Int32Array(n * 4).fill(-1);
  const area = new Uint32Array(n);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const z = zone[y * W + x];
      const b = z * 4;
      area[z]++;
      if (box[b] === -1 || x < box[b]) box[b] = x;
      if (box[b + 1] === -1 || y < box[b + 1]) box[b + 1] = y;
      if (x > box[b + 2]) box[b + 2] = x;
      if (y > box[b + 3]) box[b + 3] = y;
    }
  }

  const palette = data.palette.map((c, i) => ({
    hex: c.hex,
    name: p.colors?.[i] || `Couleur ${i + 1}`,
    zones: data.zones.filter((z) => z && z[0] === i).length,
  }));

  return { W, H, painting, sketch, zone, colorOf, labels: data.zones, palette, box, area };
}

// Masque (alpha plein) des zones d'un numéro de couleur.
export function colorMask(pt, k) {
  const { W, H, zone, colorOf } = pt;
  const c = new OffscreenCanvas(W, H);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;
  for (let i = 0; i < zone.length; i++) if (colorOf[zone[i]] === k) d[i * 4 + 3] = 255;
  ctx.putImageData(img, 0, 0);
  return c;
}

// Masque d'une seule zone, limité à sa boîte englobante.
export function zoneMask(pt, z) {
  const { W, zone, box } = pt;
  const x0 = box[z * 4], y0 = box[z * 4 + 1];
  const w = box[z * 4 + 2] - x0 + 1, h = box[z * 4 + 3] - y0 + 1;
  const c = new OffscreenCanvas(w, h);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    const row = (y0 + y) * W + x0;
    for (let x = 0; x < w; x++) if (zone[row + x] === z) img.data[(y * w + x) * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return { canvas: c, x: x0, y: y0, w, h };
}

// Contours des zones, en trait de graphite.
export function edgesCanvas(pt) {
  const { W, H, zone } = pt;
  const c = new OffscreenCanvas(W, H);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const z = zone[i];
      if ((x < W - 1 && zone[i + 1] !== z) || (y < H - 1 && zone[i + W] !== z)) {
        d[i * 4] = 70; d[i * 4 + 1] = 62; d[i * 4 + 2] = 54; d[i * 4 + 3] = 150;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// Les numéros, au cœur de chaque zone.
export function drawNumbers(ctx, pt) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#5b5047';
  for (const z of pt.labels) {
    if (!z) continue;
    const [k, x, y, r] = z;
    const size = Math.max(7, Math.min(24, r * 1.05));
    ctx.font = `${size}px Georgia, "Times New Roman", serif`;
    ctx.fillText(String(k + 1), x, y + size * 0.05);
  }
  ctx.restore();
}

// Zones « peintes » : couvertes à 85 % au moins. Renvoie le total et le détail par couleur.
export function coverage(paintCtx, pt) {
  const { W, H, zone, area, colorOf, palette } = pt;
  const d = paintCtx.getImageData(0, 0, W, H).data;
  const covered = new Uint32Array(area.length);
  for (let i = 0; i < zone.length; i += 2) if (d[i * 4 + 3] > 128) covered[zone[i]] += 2;
  let done = 0;
  const left = new Uint32Array(palette.length);
  for (let z = 0; z < area.length; z++) {
    if (!area[z]) continue;
    if (covered[z] >= area[z] * 0.85) done++;
    else left[colorOf[z]]++;
  }
  return { done, total: area.filter((a) => a > 0).length, left };
}
