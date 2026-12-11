// Les outils de peinture.
//   layer 'stroke' : tracé sur un calque temporaire, fondu à la fin du geste
//                    (opacité uniforme, sans surcharge aux recouvrements).
//   layer 'direct' : déposé directement sur la peinture, touche après touche
//                    (la matière s'accumule, comme dans la réalité).
//   layer 'erase'  : le calque temporaire sert de masque d'effacement.
import { clamp, rgbToHsl, hsl } from './config.js';

function segLine(ctx, a, b, w) {
  if (Math.hypot(b.x - a.x, b.y - a.y) < 0.01) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, w / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function prepLine(ctx, color) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

export const BRUSHES = {
  plume: {
    label: 'Plume',
    hint: "Encre : le trait s'affine quand la main accélère.",
    layer: 'stroke',
    init(s) { s.w = s.size * 0.6; },
    seg(ctx, a, b, s) {
      prepLine(ctx, s.color);
      const target = s.size * b.pr * clamp(1.3 - b.v * 0.22, 0.3, 1.3);
      s.w += (target - s.w) * 0.12;
      segLine(ctx, a, b, Math.max(0.8, s.w));
    },
  },
  gouache: {
    label: 'Gouache',
    hint: 'Pinceau rond, couleur couvrante et mate.',
    layer: 'stroke',
    seg(ctx, a, b, s) {
      prepLine(ctx, s.color);
      segLine(ctx, a, b, Math.max(1, s.size * b.pr));
    },
  },
  lavis: {
    label: 'Lavis',
    hint: "Aquarelle : les couleurs se superposent par transparence, comme un glacis.",
    layer: 'stroke',
    blend: 'multiply',
    seg(ctx, a, b, s) {
      prepLine(ctx, s.color);
      segLine(ctx, a, b, Math.max(1, s.size * b.pr));
    },
  },
  empatement: {
    label: 'Empâtement',
    hint: 'Pâte épaisse : chaque poil laisse sa trace, la touche suit le geste.',
    layer: 'direct',
    init(s) {
      const [h, sat, l] = rgbToHsl(...s.rgb);
      const n = clamp(Math.round(s.size / 4), 5, 18);
      s.bristles = [];
      for (let i = 0; i < n; i++) {
        const r = s.rand();
        let dl = (s.rand() - 0.5) * 0.18;
        if (r > 0.9) dl += 0.16; // reflets de lumière
        else if (r < 0.08) dl -= 0.14; // sillons sombres
        s.bristles.push({
          off: (i + 0.5) / n - 0.5 + (s.rand() - 0.5) * 0.04,
          col: hsl(h + (s.rand() - 0.5) * 10, sat + (s.rand() - 0.5) * 0.12, l + dl),
          w: 0.9 + s.rand() * 0.9,
        });
      }
      s.acc = 0;
      s.ang = null;
    },
    seg(ctx, a, b, s) {
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d < 0.01) return;
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      if (s.ang === null) s.ang = ang;
      // Lissage de la direction (en tenant compte du passage -π / π)
      let delta = ang - s.ang;
      delta = Math.atan2(Math.sin(delta), Math.cos(delta));
      s.ang += delta * 0.25;
      const size = s.size * b.pr;
      const spacing = Math.max(2, size * 0.18);
      s.acc += d;
      if (s.acc < spacing) return;
      s.acc = 0;
      const dx = Math.cos(s.ang), dy = Math.sin(s.ang);
      const px = -dy, py = dx;
      const len = size * 0.5;
      const bw = (size / s.bristles.length) * 1.5;
      ctx.lineCap = 'round';
      for (const br of s.bristles) {
        const cx = b.x + px * br.off * size;
        const cy = b.y + py * br.off * size;
        ctx.strokeStyle = br.col;
        ctx.globalAlpha = s.opacity * (0.8 + s.rand() * 0.2);
        ctx.lineWidth = bw * br.w;
        ctx.beginPath();
        ctx.moveTo(cx - dx * len / 2, cy - dy * len / 2);
        ctx.lineTo(cx + dx * len / 2, cy + dy * len / 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    },
  },
  fusain: {
    label: 'Fusain',
    hint: 'Grain sec qui accroche la toile ; repassez pour densifier.',
    layer: 'direct',
    init(s) { s.acc = 0; },
    seg(ctx, a, b, s) {
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      const size = Math.max(2, s.size * b.pr);
      const spacing = Math.max(1, size * 0.1);
      s.acc += d;
      if (d > 0.01 && s.acc < spacing) return;
      s.acc = 0;
      ctx.fillStyle = s.color;
      const n = clamp(Math.round(size * 1.6), 6, 90);
      const dot = clamp(size / 18, 0.7, 2.6);
      for (let i = 0; i < n; i++) {
        const r = (size / 2) * Math.sqrt(s.rand());
        const t = s.rand() * Math.PI * 2;
        const k = dot * (0.5 + s.rand());
        ctx.globalAlpha = s.opacity * 0.45 * (0.4 + s.rand());
        ctx.fillRect(b.x + Math.cos(t) * r, b.y + Math.sin(t) * r, k, k);
      }
      ctx.globalAlpha = 1;
    },
  },
  gomme: {
    label: 'Gomme',
    hint: 'Efface la peinture ; à faible opacité, elle éclaircit.',
    layer: 'erase',
    seg(ctx, a, b, s) {
      prepLine(ctx, '#000');
      segLine(ctx, a, b, Math.max(1, s.size * b.pr));
    },
  },
};
