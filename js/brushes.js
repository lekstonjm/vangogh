// Les outils tracent un masque : là où il est posé, le tableau apparaît
// (dans la nuance choisie). Deux outils seulement : la brosse et la gomme.
import { clamp } from './config.js';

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

function prep(ctx) {
  ctx.strokeStyle = '#000';
  ctx.fillStyle = '#000';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = 1;
}

export const BRUSHES = {
  // Un cœur plein qui couvre bien, des poils sur les bords qui laissent leur trace.
  brosse: {
    label: 'Brosse',
    init(s) {
      const n = clamp(Math.round(s.size / 4), 5, 16);
      s.bristles = [];
      for (let i = 0; i < n; i++) {
        s.bristles.push({
          off: (i + 0.5) / n - 0.5 + (s.rand() - 0.5) * 0.05,
          a: 0.3 + s.rand() * 0.6,
          w: 0.6 + s.rand() * 0.8,
        });
      }
      s.acc = 0;
      s.ang = null;
    },
    seg(ctx, a, b, s) {
      const size = s.size * b.pr;
      prep(ctx);
      segLine(ctx, a, b, Math.max(1, size * 0.72));
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d < 0.01) return;
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      if (s.ang === null) s.ang = ang;
      let delta = ang - s.ang;
      delta = Math.atan2(Math.sin(delta), Math.cos(delta));
      s.ang += delta * 0.3;
      s.acc += d;
      if (s.acc < Math.max(1.5, size * 0.12)) return;
      s.acc = 0;
      const dx = Math.cos(s.ang), dy = Math.sin(s.ang);
      const len = size * 0.45;
      const bw = (size / s.bristles.length) * 1.3;
      for (const br of s.bristles) {
        const cx = b.x - dy * br.off * size;
        const cy = b.y + dx * br.off * size;
        ctx.globalAlpha = br.a * (0.75 + s.rand() * 0.25);
        ctx.lineWidth = bw * br.w;
        ctx.beginPath();
        ctx.moveTo(cx - (dx * len) / 2, cy - (dy * len) / 2);
        ctx.lineTo(cx + (dx * len) / 2, cy + (dy * len) / 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    },
  },
  gomme: {
    label: 'Gomme',
    erase: true,
    seg(ctx, a, b, s) {
      prep(ctx);
      segLine(ctx, a, b, Math.max(1, s.size * b.pr));
    },
  },
};
