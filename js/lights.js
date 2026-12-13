// Effets de lumière, discrets, sur les parties révélées du tableau.
//   · tone : des vagues de ton qui parcourent le ciel et tournent dans les
//            tourbillons (calque en « lumière douce »)
//   · glow : le scintillement des étoiles, la lumière de la lune qui respire,
//            les fenêtres du village qui vacillent (calque en « superposition »)
// Les deux calques ne s'affichent que là où le joueur a déjà peint.

const TW = 320, TH = 256; // résolution des vagues de ton (adoucie à l'affichage)
const FW = 800; // largeur des calques visibles (la hauteur suit le format du tableau)
const FRAME = 1000 / 30;

function boxBlur(src, w, h, r) {
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  const n = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    let acc = 0;
    for (let x = -r; x <= r; x++) acc += src[y * w + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      tmp[y * w + x] = acc / n;
      acc += src[y * w + Math.min(w - 1, x + r + 1)] - src[y * w + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let y = -r; y <= r; y++) acc += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = acc / n;
      acc += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
  return out;
}

function sprite(size, stops) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) grad.addColorStop(o, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

const STAR = sprite(128, [[0, 'rgba(255,252,225,1)'], [0.18, 'rgba(255,240,170,0.85)'], [0.5, 'rgba(250,225,140,0.28)'], [1, 'rgba(240,210,120,0)']]);
const HALO = sprite(256, [[0, 'rgba(255,240,170,0.9)'], [0.45, 'rgba(250,230,150,0.45)'], [0.75, 'rgba(215,235,190,0.15)'], [1, 'rgba(200,230,200,0)']]);
const RING = sprite(256, [[0, 'rgba(255,240,180,0)'], [0.78, 'rgba(255,240,180,0)'], [0.88, 'rgba(255,240,180,0.55)'], [1, 'rgba(255,240,180,0)']]);
const GLINT = sprite(64, [[0, 'rgba(255,255,250,1)'], [0.25, 'rgba(250,250,240,0.6)'], [1, 'rgba(240,245,255,0)']]);
const CANDLE = sprite(256, [[0, 'rgba(255,225,160,1)'], [0.12, 'rgba(255,190,110,0.75)'], [0.4, 'rgba(240,130,60,0.25)'], [1, 'rgba(200,90,40,0)']]);
const DAWN = sprite(256, [[0, 'rgba(255,190,175,0.9)'], [0.4, 'rgba(250,170,160,0.4)'], [1, 'rgba(240,160,160,0)']]);
const PETAL = sprite(32, [[0, 'rgba(255,245,240,1)'], [0.4, 'rgba(255,225,230,0.6)'], [1, 'rgba(255,215,225,0)']]);
const SOFT = sprite(256, [[0, 'rgba(255,252,240,0.9)'], [0.5, 'rgba(255,248,230,0.4)'], [1, 'rgba(255,245,225,0)']]);
const SUN = sprite(128, [[0, 'rgba(255,235,170,0.95)'], [0.5, 'rgba(255,220,140,0.45)'], [1, 'rgba(255,210,120,0)']]);
const WINDOW = sprite(64, [[0, 'rgba(255,215,120,1)'], [0.35, 'rgba(255,180,80,0.5)'], [1, 'rgba(255,160,60,0)']]);

export class Lights {
  constructor(toneCanvas, glowCanvas) {
    this.tone = toneCanvas;
    this.glow = glowCanvas;
    this.toneCtx = toneCanvas.getContext('2d');
    this.glowCtx = glowCanvas.getContext('2d');
    this.small = document.createElement('canvas');
    this.small.width = TW; this.small.height = TH;
    this.smallCtx = this.small.getContext('2d');
    this.img = this.smallCtx.createImageData(TW, TH);
    this.mask = document.createElement('canvas');
    this.maskCtx = this.mask.getContext('2d');
    this.fx = null;
    this.on = false;
    this.full = false; // tableau original affiché : tout s'anime
    this.gain = 1;     // intensité des effets
    this.fadeStart = 0; // apparition progressive (récompense)
    this.raf = 0;
    this.last = 0;
    this.loop = this.loop.bind(this);
    document.addEventListener('visibilitychange', () => this.sync());
  }

  // Prépare les vagues pour un tableau. fx : description dans le catalogue.
  setup(pt, fx) {
    this.fx = fx || null;
    this.pt = pt;
    this.terms = [];
    // Calques au format du tableau, pour que les lumières tombent juste.
    this.fw = FW;
    this.fh = Math.round((FW * pt.H) / pt.W);
    for (const c of [this.tone, this.glow, this.mask]) { c.width = this.fw; c.height = this.fh; }
    if (!fx) { this.clear(); this.sync(); return; }
    const sx = pt.W / TW, sy = pt.H / TH;

    // Luminance du tableau, en petit.
    const c = document.createElement('canvas');
    c.width = TW; c.height = TH;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(pt.painting, 0, 0, TW, TH);
    const px = g.getImageData(0, 0, TW, TH).data;

    // Le ciel : sous la ligne d'horizon, sans les couleurs exclues (cyprès, village).
    g.clearRect(0, 0, TW, TH);
    g.fillStyle = '#fff';
    g.beginPath();
    fx.sky.forEach(([x, y], i) => (i ? g.lineTo(x / sx, y / sy) : g.moveTo(x / sx, y / sy)));
    g.fill();
    const poly = g.getImageData(0, 0, TW, TH).data;
    const exclude = new Set(fx.skyExclude || []);
    const raw = new Float32Array(TW * TH);
    const L = new Float32Array(TW * TH);
    for (let y = 0, i = 0; y < TH; y++) {
      for (let x = 0; x < TW; x++, i++) {
        L[i] = (0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]) / 255;
        const z = pt.zone[Math.floor((y + 0.5) * sy) * pt.W + Math.floor((x + 0.5) * sx)];
        raw[i] = poly[i * 4 + 3] > 127 && !exclude.has(pt.colorOf[z]) ? 1 : 0;
      }
    }
    const sky = boxBlur(boxBlur(raw, TW, TH, 2), TW, TH, 2);
    this.sky = sky;
    this.L = L;

    // Chaque vague : amplitude × sin(phase − ω t), phase et amplitude précalculées.
    const term = (omega, fn) => {
      const s = new Float32Array(TW * TH), co = new Float32Array(TW * TH);
      for (let y = 0, i = 0; y < TH; y++) {
        for (let x = 0; x < TW; x++, i++) {
          const [w, p] = fn(x * sx, y * sy, i);
          s[i] = w * Math.sin(p);
          co[i] = w * Math.cos(p);
        }
      }
      this.terms.push({ omega, s, co });
    };
    // Un frémissement qui court le long des touches (suit la luminance).
    if (fx.shimmer !== false) term(fx.shimmer?.speed ?? 1.1, (x, y, i) => [sky[i] * (fx.shimmer?.amp ?? 0.5), L[i] * 16 + x * 0.012 + y * 0.004]);
    // Une flamme : toute la lumière qu'elle donne palpite avec elle, plus fort près de la source.
    for (const fl of fx.flames || []) {
      for (const [omega, amp] of [[2.3, 0.55], [5.1, 0.4], [8.7, 0.25]]) {
        term(omega, (x, y, i) => {
          const d = Math.hypot(x - fl.x, y - fl.y) / fl.r;
          return [sky[i] * amp * (fl.strength ?? 1) / (1 + d * d), Math.PI / 2 + d * 0.6];
        });
      }
    }
    // Des bandes de lumière qui tournent en spirale dans chaque tourbillon.
    for (const sw of fx.swirls || []) {
      term(sw.speed ?? 0.9, (x, y, i) => {
        const dx = x - sw.x, dy = y - sw.y;
        const d = Math.hypot(dx, dy) / sw.r;
        const w = sky[i] * Math.exp(-d * d * 1.2) * 1.1;
        return [w, (sw.arms ?? 2) * Math.atan2(dy, dx) * (sw.dir ?? 1) - (sw.twist ?? 7) * d];
      });
    }
    // De petites vagues qui courent le long d'une bande (ex. : la bande claire au-dessus du village).
    for (const band of fx.bands || []) {
      const pts = band.points;
      const cum = [0];
      for (let j = 1; j < pts.length; j++) cum.push(cum[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]));
      const k = (2 * Math.PI) / (band.wavelength ?? 60);
      term(band.speed ?? 2, (x, y, i) => {
        // Point le plus proche sur la ligne : abscisse le long de la bande, distance à la ligne.
        let best = Infinity, sAt = 0, side = 0;
        for (let j = 1; j < pts.length; j++) {
          const [ax, ay] = pts[j - 1], [bx, by] = pts[j];
          const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
          const u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2));
          const px = ax + u * dx, py = ay + u * dy;
          const d = Math.hypot(x - px, y - py);
          if (d < best) { best = d; sAt = cum[j - 1] + u * Math.sqrt(len2); side = (x - ax) * dy - (y - ay) * dx < 0 ? -d : d; }
        }
        const w = Math.exp(-((best / band.width) ** 2) * 2) * (band.strength ?? 1);
        // Crêtes légèrement obliques et ondulées, comme une houle.
        return [w * (0.4 + 0.6 * sky[i]), k * sAt + side * 0.05 + Math.sin(sAt * 0.013) * 1.5];
      });
    }
    this.updateMask();
    this.sync();
  }

  updateMask(paintCanvas) {
    if (paintCanvas) this.paint = paintCanvas;
    const m = this.maskCtx;
    m.globalCompositeOperation = 'copy';
    if (this.full || !this.paint) {
      m.fillStyle = '#000';
      m.fillRect(0, 0, this.fw, this.fh);
    } else {
      m.drawImage(this.paint, 0, 0, this.fw, this.fh);
    }
    m.globalCompositeOperation = 'source-over';
  }

  setFull(on) {
    this.full = on;
    this.updateMask();
  }

  // fade : les lumières s'allument lentement, comme une récompense.
  setOn(on, fade = false) {
    if (on && !this.on && fade) this.fadeStart = performance.now();
    this.on = on;
    this.sync();
  }

  sync() {
    const run = this.on && this.fx && !document.hidden;
    this.tone.hidden = this.glow.hidden = !run;
    if (run && !this.raf) this.raf = requestAnimationFrame(this.loop);
    if (!run && this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
    if (!run) this.clear();
  }

  clear() {
    this.toneCtx.clearRect(0, 0, this.fw, this.fh);
    this.glowCtx.clearRect(0, 0, this.fw, this.fh);
  }

  loop(now) {
    this.raf = requestAnimationFrame(this.loop);
    if (now - this.last < FRAME) return;
    this.last = now;
    const f = this.fadeStart ? Math.min(1, (now - this.fadeStart) / 3500) : 1;
    this.g = this.gain * f * f * (3 - 2 * f);
    this.draw(now / 1000);
  }

  draw(t) {
    this.drawTone(t);
    this.drawGlow(t);
  }

  drawTone(t) {
    const d = this.img.data;
    const { sky, L, terms } = this;
    const cs = terms.map((k) => Math.cos(k.omega * t));
    const sn = terms.map((k) => Math.sin(k.omega * t));
    const n = TW * TH;
    for (let i = 0; i < n; i++) {
      let v = 0;
      for (let j = 0; j < terms.length; j++) v += terms[j].s[i] * cs[j] - terms[j].co[i] * sn[j];
      const g = 128 + v * 95 * this.g * (0.55 + L[i]);
      const o = i * 4;
      d[o] = g + 6; d[o + 1] = g + 3; d[o + 2] = g - 2; // un soupçon de chaleur
      d[o + 3] = sky[i] * 255;
    }
    this.smallCtx.putImageData(this.img, 0, 0);
    const c = this.toneCtx;
    c.globalCompositeOperation = 'copy';
    c.imageSmoothingQuality = 'high';
    c.drawImage(this.small, 0, 0, this.fw, this.fh);
    c.globalCompositeOperation = 'destination-in';
    c.drawImage(this.mask, 0, 0);
    c.globalCompositeOperation = 'source-over';
  }

  drawGlow(t) {
    const c = this.glowCtx;
    const k = this.fw / this.pt.W;
    c.clearRect(0, 0, this.fw, this.fh);
    c.globalCompositeOperation = 'lighter';
    const A = (a) => Math.max(0, Math.min(1, a * this.g));
    for (const [i, l] of (this.fx.lights || []).entries()) {
      const ph = i * 2.399; // phases décalées, d'une lumière à l'autre
      const x = l.x * k, y = l.y * k, r = l.r * k;
      if (l.kind === 'moon') {
        // La lune respire lentement, et une onde de lumière s'en éloigne.
        const breath = 0.5 + 0.5 * Math.sin(t * 0.7);
        c.globalAlpha = A(0.3 + 0.25 * breath);
        const R = r * (1.05 + 0.1 * breath);
        c.drawImage(HALO, x - R, y - R, 2 * R, 2 * R);
        for (const off of [0, 0.5]) {
          const u = (t / 7 + off) % 1;
          const RR = r * (0.7 + 0.9 * u);
          c.globalAlpha = A(0.5 * Math.sin(Math.PI * u));
          c.drawImage(RING, x - RR, y - RR, 2 * RR, 2 * RR);
        }
      } else if (l.kind === 'candle') {
        // Une bougie : un vacillement irrégulier, jamais tout à fait le même.
        const f = 0.62 + 0.18 * Math.sin(t * 6.1 + ph) + 0.12 * Math.sin(t * 13.7 + ph * 2) + 0.08 * Math.sin(t * 23.3);
        c.globalAlpha = A(0.55 * f);
        const R = r * (0.92 + 0.12 * f);
        c.drawImage(CANDLE, x - R, y - R, 2 * R, 2 * R);
        c.globalAlpha = A(0.7 * f);
        const r2 = r * 0.22 * (0.9 + 0.2 * f);
        c.drawImage(CANDLE, x - r2, y - r2 * 1.3, 2 * r2, 2.6 * r2);
      } else if (l.kind === 'sparkle') {
        // Une étoile qui scintille, avec des rayons en croix qui tournent lentement.
        const f = 0.55 + 0.3 * Math.sin(t * (1.9 + (i % 3) * 0.4) + ph) + 0.15 * Math.sin(t * 5.3 + ph * 2);
        c.globalAlpha = A(0.85 * f);
        const R = r * (0.8 + 0.4 * f);
        c.drawImage(GLINT, x - R, y - R, 2 * R, 2 * R);
        c.save();
        c.translate(x, y);
        c.rotate(t * 0.15 + ph);
        c.globalAlpha = A(0.6 * f);
        for (let k = 0; k < 2; k++) {
          c.rotate(Math.PI / 2);
          c.drawImage(GLINT, -R * 3, -R * 0.12, R * 6, R * 0.24);
        }
        c.restore();
      } else if (l.kind === 'petals') {
        // Des pétales de lumière tombent en tournoyant.
        const n = l.count ?? 9;
        for (let j = 0; j < n; j++) {
          const life = 7 + (j % 3);
          const u = ((t + (j * life) / n + ph) % life) / life; // 0 → 1
          const px = x + Math.sin(u * 6 + j * 1.7) * r * 0.35 + (j - n / 2) * r * 0.06;
          const py = y + u * (l.fall ?? 400) * k;
          c.globalAlpha = A(Math.sin(Math.PI * u));
          const s = r * 0.18 * (0.7 + 0.3 * Math.sin(t * 3 + j));
          c.drawImage(PETAL, px - s, py - s, 2 * s, 2 * s);
        }
      } else if (l.kind === 'dawn') {
        // L'aube qui point à l'horizon : une lueur rose qui monte et redescend.
        const f = 0.5 + 0.5 * Math.sin(t * 0.45 + ph);
        c.globalAlpha = A(0.18 + 0.32 * f);
        const R = r * (0.9 + 0.15 * f);
        c.drawImage(DAWN, x - R, y - R * 0.6, 2 * R, 1.2 * R);
      } else if (l.kind === 'sound') {
        // La musique : des ondes qui partent de l'instrument, au rythme du jeu.
        const period = l.period ?? 2.4;
        for (const off of [0, 1 / 3, 2 / 3]) {
          const u = (t / period + off) % 1;
          const RR = r * (0.15 + 0.85 * u);
          c.globalAlpha = A(0.7 * Math.sin(Math.PI * u) * (1 - u));
          c.drawImage(RING, x - RR, y - RR, 2 * RR, 2 * RR);
        }
      } else if (l.kind === 'breath') {
        // Une respiration paisible : une lueur douce qui monte et redescend.
        const f = 0.5 + 0.5 * Math.sin(t * (l.rate ?? 1.4) + ph);
        c.globalAlpha = A(0.12 + 0.3 * f);
        const rx = r * (1 + 0.04 * f), ry = (l.ry ?? l.r) * k * (1 + 0.06 * f);
        c.drawImage(SOFT, x - rx, y - ry, 2 * rx, 2 * ry);
      } else if (l.kind === 'dapples') {
        // Des taches de soleil passent à travers les feuilles et glissent sur le sol.
        const n = l.count ?? 7;
        const ry = (l.ry ?? l.r) * k;
        for (let j = 0; j < n; j++) {
          const px = x + r * Math.sin(t * (0.07 + j * 0.013) + j * 2.1);
          const py = y + ry * Math.sin(t * (0.09 + j * 0.011) + j * 1.3);
          const f = 0.5 + 0.5 * Math.sin(t * (0.5 + j * 0.07) + j);
          c.globalAlpha = A(0.18 + 0.32 * f);
          const sz = (l.size ?? 60) * k * (0.7 + 0.5 * f);
          c.drawImage(SUN, px - sz, py - sz * 0.7, 2 * sz, 1.4 * sz);
        }
      } else if (l.kind === 'glint') {
        // Un reflet sur l'eau : bref éclat, puis plus rien.
        const f = Math.max(0, Math.sin(t * (1.7 + (i % 4) * 0.35) + ph)) ** 6;
        c.globalAlpha = A(0.9 * f);
        const R = r * (0.7 + 0.6 * f);
        c.drawImage(GLINT, x - R, y - R, 2 * R, 2 * R);
      } else if (l.kind === 'window') {
        const f = 0.5 + 0.3 * Math.sin(t * 3.1 + ph) + 0.2 * Math.sin(t * 7.3 + ph * 2);
        c.globalAlpha = A(0.35 + 0.5 * f);
        const R = r * 2.4;
        c.drawImage(WINDOW, x - R, y - R, 2 * R, 2 * R);
      } else {
        // Les étoiles scintillent, chacune à son rythme.
        const a = 0.5 + 0.5 * Math.sin(t * (1.3 + (i % 5) * 0.23) + ph);
        const b = 0.5 + 0.5 * Math.sin(t * (3.7 + (i % 3) * 0.6) + ph * 3);
        c.globalAlpha = A(0.22 + 0.5 * a * (0.5 + 0.5 * b));
        const R = r * (0.95 + 0.25 * a);
        c.drawImage(STAR, x - R, y - R, 2 * R, 2 * R);
      }
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'destination-in';
    c.drawImage(this.mask, 0, 0);
    c.globalCompositeOperation = 'source-over';
  }
}
