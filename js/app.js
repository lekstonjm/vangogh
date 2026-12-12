import { dims, PAPER, clamp, rng, hexToRgb, rgbToHex } from './config.js';
import { PALETTES, paletteById } from './palettes.js';
import { TEMPLATES, templateById } from './templates.js';
import { BRUSHES } from './brushes.js';
import { floodFill } from './fill.js';
import { History } from './history.js';
import { buildRegionMap, drawRegionEdges, fillRegion, countPainted } from './regions.js';
import { saveWork, loadWork, listWorks, loadPrefs, savePrefs, requestPersistence } from './storage.js';

const $ = (id) => document.getElementById(id);

/* ------------------------------------------------------------------ */
/* Canvas                                                               */
/* ------------------------------------------------------------------ */
const stage = $('stage');
const paperCtx = $('paper').getContext('2d');
const paintCtx = $('paint').getContext('2d');
const strokeCanvas = $('stroke');
const strokeCtx = strokeCanvas.getContext('2d');
const linesCanvas = $('lines');
const linesCtx = linesCanvas.getContext('2d', { willReadFrequently: true });
const cursorEl = $('cursor');

const history = new History(paintCtx);
let lineData = null;

// Taille de la toile en cours (reprise de dims, partagée avec les autres modules).
let W = dims.W;
let H = dims.H;

// Mode « tableau » : on recolore une reproduction en gardant sa lumière.
let mode = 'lines';
let regionMap = null;
let currentImage = null;
const regionMaps = new Map();
const images = new Map();

const TOOL_HINTS = {
  pot: "Remplit une zone délimitée par les contours. Cliquez sur une surface déjà peinte pour en changer la couleur.",
  pipette: 'Prélève une couleur sur la toile.',
};
const PAINTING_HINTS = {
  pot: "Touchez une zone du tableau pour la recolorer : la lumière et les touches du peintre restent visibles.",
  gomme: "Efface votre couleur et révèle le tableau d'origine.",
};
const hintFor = (tool) => (mode === 'painting' && PAINTING_HINTS[tool]) || BRUSHES[tool]?.hint || TOOL_HINTS[tool];

function setDims(w, h) {
  if (w === W && h === H) return;
  W = dims.W = w;
  H = dims.H = h;
  for (const id of ['paper', 'paint', 'stroke', 'lines']) {
    $(id).width = w;
    $(id).height = h;
  }
  history.resize();
  stage.style.setProperty('--ar', String(w / h));
  updateCursorSize();
}

function loadImage(src) {
  if (!images.has(src)) {
    const img = new Image();
    img.src = src;
    images.set(src, img.decode().then(() => img));
  }
  return images.get(src);
}

/* ------------------------------------------------------------------ */
/* État                                                                 */
/* ------------------------------------------------------------------ */
const prefs = loadPrefs();
const state = {
  templateId: prefs.templateId || null,
  paletteId: prefs.paletteId || PALETTES[0].id,
  color: prefs.color || PALETTES[0].colors[1],
  tool: prefs.tool && (BRUSHES[prefs.tool] || TOOL_HINTS[prefs.tool]) ? prefs.tool : 'gouache',
  size: prefs.size || 24,
  opacity: prefs.opacity || 1,
  showLines: prefs.showLines !== false,
  lastBrush: 'gouache',
};

function persistPrefs() {
  const { templateId, paletteId, color, tool, size, opacity, showLines } = state;
  savePrefs({ templateId, paletteId, color, tool, size, opacity, showLines });
}

/* ------------------------------------------------------------------ */
/* Papier : une toile apprêtée, légèrement grenée                       */
/* ------------------------------------------------------------------ */
function paintPaper() {
  const img = paperCtx.createImageData(W, H);
  const d = img.data;
  const [r, g, b] = hexToRgb(PAPER);
  const rand = rng(7);
  for (let y = 0; y < H; y++) {
    const wy = Math.sin(y * 1.7) * 1.6;
    for (let x = 0; x < W; x++) {
      const n = (rand() - 0.5) * 9 + wy + Math.sin(x * 1.7) * 1.6;
      const i = (y * W + x) * 4;
      d[i] = r + n; d[i + 1] = g + n; d[i + 2] = b + n * 1.1; d[i + 3] = 255;
    }
  }
  paperCtx.putImageData(img, 0, 0);
}

/* ------------------------------------------------------------------ */
/* Œuvres                                                               */
/* ------------------------------------------------------------------ */
let saveTimer = null;
let dirty = false;

async function openTemplate(id, { first = false } = {}) {
  if (state.templateId && dirty) await flushSave();
  const t = templateById(id);
  state.templateId = t.id;
  mode = t.kind === 'painting' ? 'painting' : 'lines';
  document.body.dataset.mode = mode;
  setDims(t.width || 1600, t.height || 1200);

  linesCtx.clearRect(0, 0, W, H);
  if (mode === 'painting') {
    currentImage = await loadImage(t.image);
    paperCtx.drawImage(currentImage, 0, 0, W, H);
    if (!regionMaps.has(t.id)) regionMaps.set(t.id, buildRegionMap(t.regions, W, H));
    regionMap = regionMaps.get(t.id);
    drawRegionEdges(linesCtx, regionMap);
    lineData = null;
  } else {
    paintPaper();
    t.draw(linesCtx);
    lineData = linesCtx.getImageData(0, 0, W, H);
    regionMap = null;
    currentImage = null;
  }
  // En mode tableau, la peinture se mêle à l'image en mode « couleur » :
  // elle apporte la teinte, le tableau garde sa lumière et ses empâtements.
  $('paint').style.mixBlendMode = mode === 'painting' ? 'color' : 'normal';

  paintCtx.clearRect(0, 0, W, H);
  history.reset();
  setTool(state.tool);

  let saved = null;
  try { saved = await loadWork(t.id); } catch (e) { console.warn(e); }
  if (saved?.blob) {
    const bmp = await createImageBitmap(saved.blob);
    paintCtx.drawImage(bmp, 0, 0);
    setStatus(`Repris · ${formatTime(saved.updatedAt)}`);
  } else {
    setStatus('Nouvelle toile');
    if (!first) setPalette(t.palette);
  }

  $('wtTitle').textContent = t.title;
  $('wtArtist').textContent = `${t.artist} · ${t.date}`;
  document.title = `${t.title} · Vangogh`;
  updateProgress();
  persistPrefs();
}

function updateProgress() {
  const box = $('progress');
  if (mode !== 'painting') { box.hidden = true; return; }
  const { done, total } = countPainted(paintCtx, regionMap);
  box.hidden = false;
  $('progressText').textContent = `${done} / ${total}`;
  $('progressBar').style.width = `${Math.round((done / total) * 100)}%`;
}

function fillCartel() {
  const t = templateById(state.templateId);
  $('cArtist').textContent = t.artist;
  $('cTitle').textContent = t.title;
  $('cMeta').innerHTML = '';
  for (const s of [t.date, t.medium, t.place, t.credit].filter(Boolean)) {
    $('cMeta').append(s, document.createElement('br'));
  }
  $('cText').textContent = t.text;
  $('cTip').textContent = t.tip;
}

/* ------------------------------------------------------------------ */
/* Sauvegarde automatique                                               */
/* ------------------------------------------------------------------ */
function scheduleSave() {
  dirty = true;
  setStatus('Modifications…');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 700);
}

function flushSave() {
  clearTimeout(saveTimer);
  if (!dirty || !state.templateId) return Promise.resolve();
  dirty = false;
  const id = state.templateId;
  return new Promise((resolve) => {
    $('paint').toBlob(async (blob) => {
      try {
        await saveWork(id, blob);
        setStatus(`Enregistré · ${formatTime(Date.now())}`);
        if (id === state.templateId) updateProgress();
      } catch (e) {
        console.error(e);
        dirty = true;
        setStatus("Échec de l'enregistrement");
      }
      resolve();
    }, 'image/png');
  });
}

function setStatus(text) { $('saveStatus').textContent = text; }
function formatTime(t) {
  return new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

/* ------------------------------------------------------------------ */
/* Palette et couleur                                                   */
/* ------------------------------------------------------------------ */
function buildPaletteSelect() {
  const sel = $('paletteSelect');
  for (const p of PALETTES) {
    const o = document.createElement('option');
    o.value = p.id;
    o.textContent = p.name;
    sel.append(o);
  }
  sel.addEventListener('change', () => setPalette(sel.value, true));
}

function setPalette(id, pickColor = false) {
  const p = paletteById(id);
  state.paletteId = p.id;
  $('paletteSelect').value = p.id;
  $('paletteArtist').textContent = p.artist;
  $('paletteNote').textContent = p.note;
  const box = $('swatches');
  box.innerHTML = '';
  for (const c of p.colors) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch';
    b.style.background = c;
    b.dataset.color = c;
    b.setAttribute('role', 'option');
    b.setAttribute('aria-label', c);
    b.addEventListener('click', () => setColor(c));
    box.append(b);
  }
  if (pickColor || !p.colors.includes(state.color)) setColor(p.colors[1]);
  else setColor(state.color);
}

function setColor(hex) {
  state.color = hex.toLowerCase();
  $('colorChip').style.background = state.color;
  $('colorInput').value = state.color;
  $('colorCode').textContent = state.color;
  for (const s of $('swatches').children) {
    s.setAttribute('aria-selected', String(s.dataset.color === state.color));
  }
  persistPrefs();
}

/* ------------------------------------------------------------------ */
/* Outils et réglages                                                   */
/* ------------------------------------------------------------------ */
function setTool(tool) {
  state.tool = tool;
  for (const b of document.querySelectorAll('.tool')) {
    b.setAttribute('aria-pressed', String(b.dataset.tool === tool));
  }
  const brush = BRUSHES[tool];
  if (brush) state.lastBrush = tool;
  $('hint').textContent = hintFor(tool);
  stage.dataset.cursor = brush ? 'ring' : 'cross';
  if (!brush) cursorEl.style.display = 'none';
  persistPrefs();
}

function setSize(v) {
  state.size = clamp(Math.round(v), 1, 150);
  $('sizeInput').value = state.size;
  $('sizeOut').textContent = state.size;
  updateCursorSize();
  persistPrefs();
}

function setOpacity(v) {
  state.opacity = clamp(v, 0.05, 1);
  $('opacityInput').value = Math.round(state.opacity * 100);
  $('opacityOut').textContent = `${Math.round(state.opacity * 100)} %`;
  persistPrefs();
}

function setLines(show) {
  state.showLines = show;
  linesCanvas.classList.toggle('hidden', !show);
  const btn = $('linesBtn');
  btn.setAttribute('aria-pressed', String(show));
  btn.querySelector('span').textContent = show ? 'Contours visibles' : 'Contours masqués';
  persistPrefs();
}

function updateCursorSize() {
  const scale = stage.clientWidth / W;
  const px = Math.max(4, state.size * scale);
  cursorEl.style.width = `${px}px`;
  cursorEl.style.height = `${px}px`;
}

function updateHistoryButtons() {
  $('undoBtn').disabled = !history.canUndo;
  $('redoBtn').disabled = !history.canRedo;
}
history.onChange = updateHistoryButtons;

function undo() { if (!stroke && history.undo()) scheduleSave(); }
function redo() { if (!stroke && history.redo()) scheduleSave(); }

/* ------------------------------------------------------------------ */
/* Le geste                                                             */
/* ------------------------------------------------------------------ */
let stroke = null;
let activePointer = null;
let renderQueued = false;

function toCanvas(e, last) {
  const r = stage.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * W;
  const y = ((e.clientY - r.top) / r.height) * H;
  const pr = e.pointerType === 'pen' && e.pressure > 0 ? 0.2 + 0.8 * e.pressure : 1;
  let v = 0;
  if (last) {
    const dt = Math.max(1, e.timeStamp - last.t);
    v = Math.hypot(x - last.x, y - last.y) / dt;
    v = last.v * 0.6 + v * 0.4;
  }
  return { x, y, pr, v, t: e.timeStamp };
}

function extend(box, p, r) {
  box.x0 = Math.min(box.x0, p.x - r);
  box.y0 = Math.min(box.y0, p.y - r);
  box.x1 = Math.max(box.x1, p.x + r);
  box.y1 = Math.max(box.y1, p.y + r);
}

function startStroke(p) {
  const brush = BRUSHES[state.tool];
  history.begin();
  const s = {
    color: state.color,
    rgb: hexToRgb(state.color),
    size: state.size,
    opacity: state.opacity,
    rand: rng((Math.random() * 1e9) | 0),
  };
  brush.init?.(s);
  stroke = { brush, s, last: p, lastMid: p, box: { x0: p.x, y0: p.y, x1: p.x, y1: p.y } };

  strokeCtx.clearRect(0, 0, W, H);
  if (brush.layer === 'stroke') {
    strokeCanvas.style.opacity = state.opacity;
    strokeCanvas.style.mixBlendMode = mode === 'painting' ? 'color' : brush.blend || 'normal';
  } else {
    strokeCanvas.style.opacity = 0;
  }
  emit(p, p);
  queueRender();
}

function emit(a, b) {
  const { brush, s, box } = stroke;
  const ctx = brush.layer === 'direct' ? paintCtx : strokeCtx;
  brush.seg(ctx, a, b, s);
  extend(box, b, state.size * 1.2 + 4);
}

const lerp = (a, b, t) => a + (b - a) * t;

function addPoint(p) {
  const a = stroke.last;
  const m0 = stroke.lastMid;
  const m1 = { x: (a.x + p.x) / 2, y: (a.y + p.y) / 2, pr: (a.pr + p.pr) / 2, v: p.v };
  // Courbe lissée : du milieu précédent au nouveau milieu, contrôlée par le point brut.
  const len = Math.hypot(a.x - m0.x, a.y - m0.y) + Math.hypot(m1.x - a.x, m1.y - a.y);
  const steps = Math.max(1, Math.ceil(len / 2));
  let prev = m0;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    const q = {
      x: u * u * m0.x + 2 * u * t * a.x + t * t * m1.x,
      y: u * u * m0.y + 2 * u * t * a.y + t * t * m1.y,
      pr: lerp(m0.pr, m1.pr, t),
      v: lerp(m0.v, m1.v, t),
    };
    emit(prev, q);
    prev = q;
  }
  stroke.lastMid = m1;
  stroke.last = p;
  queueRender();
}

function queueRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    renderQueued = false;
    if (stroke?.brush.layer === 'erase') applyErase();
  });
}

// La gomme : peinture d'origine moins le masque du geste.
function applyErase() {
  paintCtx.save();
  paintCtx.globalCompositeOperation = 'copy';
  paintCtx.drawImage(history.before, 0, 0);
  paintCtx.globalCompositeOperation = 'destination-out';
  paintCtx.globalAlpha = stroke.s.opacity;
  paintCtx.drawImage(strokeCanvas, 0, 0);
  paintCtx.restore();
}

function endStroke() {
  if (!stroke) return;
  const { brush, box } = stroke;
  emit(stroke.lastMid, stroke.last);
  if (brush.layer === 'stroke') {
    paintCtx.save();
    paintCtx.globalAlpha = stroke.s.opacity;
    paintCtx.globalCompositeOperation = brush.blend || 'source-over';
    paintCtx.drawImage(strokeCanvas, 0, 0);
    paintCtx.restore();
  } else if (brush.layer === 'erase') {
    applyErase();
  }
  strokeCtx.clearRect(0, 0, W, H);
  strokeCanvas.style.opacity = 0;
  history.commit({ x: box.x0, y: box.y0, w: box.x1 - box.x0, h: box.y1 - box.y0 });
  stroke = null;
  scheduleSave();
}

function regionAt(p) {
  if (!regionMap) return null;
  const x = Math.floor(p.x), y = Math.floor(p.y);
  if (x < 0 || y < 0 || x >= W || y >= H) return null;
  const id = regionMap.label[y * W + x];
  return id ? { id, region: templateById(state.templateId).regions[id - 1] } : null;
}

function doFill(p) {
  history.begin();
  let box;
  if (mode === 'painting') {
    const hit = regionAt(p);
    if (!hit) return;
    box = fillRegion(paintCtx, regionMap, hit.id, hexToRgb(state.color), state.opacity);
    const { name, note } = hit.region;
    $('hint').textContent = note ? `${name} — ${note}` : name;
  } else {
    box = floodFill(paintCtx, lineData, p.x, p.y, hexToRgb(state.color), state.opacity);
  }
  if (box) {
    history.commit(box);
    scheduleSave();
    updateProgress();
  }
}

// Survol en mode tableau : le nom de la zone s'affiche sous la toile.
let hoverId = 0;
function hoverRegion(p) {
  const hit = regionAt(p);
  const id = hit?.id || 0;
  if (id === hoverId) return;
  hoverId = id;
  $('hint').textContent = hit ? hit.region.name : hintFor(state.tool);
}

function pickColor(p) {
  const x = clamp(Math.floor(p.x), 0, W - 1), y = clamp(Math.floor(p.y), 0, H - 1);
  const [r, g, b, a] = paintCtx.getImageData(x, y, 1, 1).data;
  if (mode === 'painting') {
    // Couleur posée si elle existe, sinon celle du tableau.
    const src = a > 10 ? [r, g, b] : paperCtx.getImageData(x, y, 1, 1).data;
    setColor(rgbToHex(src[0], src[1], src[2]));
    return setTool(state.lastBrush);
  }
  if (a < 10) return setColor(PAPER);
  // Mélange avec le papier pour retrouver la couleur perçue.
  const [pr, pg, pb] = hexToRgb(PAPER);
  const k = a / 255;
  setColor(rgbToHex(Math.round(r * k + pr * (1 - k)), Math.round(g * k + pg * (1 - k)), Math.round(b * k + pb * (1 - k))));
  setTool(state.lastBrush);
}

function moveCursor(e) {
  if (!BRUSHES[state.tool] || e.pointerType === 'touch') {
    cursorEl.style.display = 'none';
    return;
  }
  const r = stage.getBoundingClientRect();
  cursorEl.style.display = 'block';
  cursorEl.style.left = `${e.clientX - r.left}px`;
  cursorEl.style.top = `${e.clientY - r.top}px`;
}

stage.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (activePointer !== null) return; // un seul doigt à la fois
  e.preventDefault();
  const p = toCanvas(e);
  if (state.tool === 'pot') return doFill(p);
  if (state.tool === 'pipette') return pickColor(p);
  activePointer = e.pointerId;
  stage.setPointerCapture(e.pointerId);
  startStroke(p);
});

stage.addEventListener('pointermove', (e) => {
  moveCursor(e);
  if (mode === 'painting' && !stroke && e.pointerType !== 'touch') hoverRegion(toCanvas(e));
  if (e.pointerId !== activePointer || !stroke) return;
  const events = e.getCoalescedEvents?.() || [e];
  for (const ev of events.length ? events : [e]) addPoint(toCanvas(ev, stroke.last));
});

const release = (e) => {
  if (e.pointerId !== activePointer) return;
  activePointer = null;
  endStroke();
};
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);
stage.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') cursorEl.style.display = 'none'; });

/* ------------------------------------------------------------------ */
/* Galerie                                                              */
/* ------------------------------------------------------------------ */
async function openGallery() {
  if (dirty) await flushSave();
  let works = [];
  try { works = await listWorks(); } catch (e) { console.warn(e); }
  const byId = Object.fromEntries(works.map((w) => [w.id, w]));
  const cards = $('cards');
  cards.innerHTML = '';
  for (const t of TEMPLATES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'card';
    if (t.id === state.templateId) btn.setAttribute('aria-current', 'true');
    const imgBox = document.createElement('div');
    imgBox.className = 'card-img';
    const c = document.createElement('canvas');
    c.width = 400; c.height = 300;
    imgBox.append(c);
    if (byId[t.id]) {
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = 'En cours';
      imgBox.append(badge);
    }
    const title = document.createElement('span');
    title.className = 'card-title';
    title.textContent = t.title;
    if (t.variant) {
      const tag = document.createElement('span');
      tag.className = 'tag';
      tag.textContent = t.variant;
      imgBox.append(tag);
    }
    const artist = document.createElement('span');
    artist.className = 'card-artist';
    artist.textContent = `${t.artist} · ${t.date}`;
    btn.append(imgBox, title, artist);
    btn.addEventListener('click', async () => {
      $('gallery').close();
      if (t.id !== state.templateId) await openTemplate(t.id);
    });
    cards.append(btn);
    drawThumb(c, t, byId[t.id]?.blob);
  }
  $('gallery').showModal();
}

// Dessine une source en « object-fit: cover » dans la vignette.
function drawCover(ctx, src, sw, sh, c) {
  const k = Math.max(c.width / sw, c.height / sh);
  const w = c.width / k, h = c.height / k;
  ctx.drawImage(src, (sw - w) / 2, (sh - h) / 2, w, h, 0, 0, c.width, c.height);
}

async function drawThumb(c, t, blob) {
  const ctx = c.getContext('2d');
  if (t.kind === 'painting') {
    const img = await loadImage(t.image);
    drawCover(ctx, img, t.width, t.height, c);
    if (blob) {
      try {
        ctx.globalCompositeOperation = 'color';
        drawCover(ctx, await createImageBitmap(blob), t.width, t.height, c);
      } catch { /* vignette sans peinture */ }
    }
    return;
  }
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, c.width, c.height);
  if (blob) {
    try { ctx.drawImage(await createImageBitmap(blob), 0, 0, c.width, c.height); } catch { /* vignette sans peinture */ }
  }
  const lines = document.createElement('canvas');
  lines.width = 1600; lines.height = 1200;
  t.draw(lines.getContext('2d'));
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(lines, 0, 0, c.width, c.height);
}

/* ------------------------------------------------------------------ */
/* Export                                                               */
/* ------------------------------------------------------------------ */
function exportImage() {
  const out = document.createElement('canvas');
  out.width = W; out.height = H;
  const ctx = out.getContext('2d');
  ctx.drawImage($('paper'), 0, 0);
  if (mode === 'painting') ctx.globalCompositeOperation = 'color';
  ctx.drawImage($('paint'), 0, 0);
  if (mode === 'lines' && state.showLines) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(linesCanvas, 0, 0);
  }
  out.toBlob((blob) => {
    const a = document.createElement('a');
    const date = new Date().toISOString().slice(0, 10);
    a.download = `vangogh-${state.templateId}-${date}.png`;
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, 'image/png');
}

/* ------------------------------------------------------------------ */
/* Branchements                                                         */
/* ------------------------------------------------------------------ */
for (const b of document.querySelectorAll('.tool')) {
  b.addEventListener('click', () => setTool(b.dataset.tool));
}
$('sizeInput').addEventListener('input', (e) => setSize(+e.target.value));
$('opacityInput').addEventListener('input', (e) => setOpacity(+e.target.value / 100));
$('colorInput').addEventListener('input', (e) => setColor(e.target.value));
$('undoBtn').addEventListener('click', undo);
$('redoBtn').addEventListener('click', redo);
$('galleryBtn').addEventListener('click', openGallery);
$('exportBtn').addEventListener('click', exportImage);
$('linesBtn').addEventListener('click', () => setLines(!state.showLines));
$('workTitle').addEventListener('click', () => { fillCartel(); $('cartel').showModal(); });
$('clearBtn').addEventListener('click', () => $('confirm').showModal());
// Maintenir pour revoir le tableau d'origine.
const compareBtn = $('compareBtn');
const showOriginal = (on) => {
  $('paint').style.visibility = on ? 'hidden' : '';
  compareBtn.setAttribute('aria-pressed', String(on));
};
compareBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); showOriginal(true); });
for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) compareBtn.addEventListener(ev, () => showOriginal(false));
compareBtn.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') showOriginal(true); });
compareBtn.addEventListener('keyup', () => showOriginal(false));
$('confirm').addEventListener('close', () => {
  if ($('confirm').returnValue !== 'ok') return;
  history.begin();
  paintCtx.clearRect(0, 0, W, H);
  history.commit({ x: 0, y: 0, w: W, h: H });
  scheduleSave();
});
// Un clic sur le fond referme les fenêtres
for (const d of document.querySelectorAll('dialog')) {
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
}

window.addEventListener('keydown', (e) => {
  if (e.target.closest('input, select, textarea') || document.querySelector('dialog[open]')) return;
  const mod = e.ctrlKey || e.metaKey;
  const k = e.key.toLowerCase();
  if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && k === 'y') { e.preventDefault(); redo(); return; }
  if (mod) return;
  const keys = { p: 'plume', b: 'gouache', l: 'lavis', i: 'empatement', f: 'fusain', g: 'pot', k: 'pipette', e: 'gomme' };
  if (keys[k]) setTool(keys[k]);
  else if (k === '[') setSize(state.size * 0.85);
  else if (k === ']') setSize(state.size * 1.18 + 1);
});

window.addEventListener('resize', updateCursorSize);
document.addEventListener('visibilitychange', () => { if (document.hidden) flushSave(); });
window.addEventListener('pagehide', () => flushSave());

/* ------------------------------------------------------------------ */
/* Démarrage                                                            */
/* ------------------------------------------------------------------ */
async function init() {
  buildPaletteSelect();
  setPalette(state.paletteId);
  setColor(state.color);
  setTool(state.tool);
  setSize(state.size);
  setOpacity(state.opacity);
  setLines(state.showLines);
  updateHistoryButtons();
  requestPersistence();

  const firstVisit = !state.templateId;
  await openTemplate(state.templateId || TEMPLATES[0].id, { first: !firstVisit });
  if (firstVisit) openGallery();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Service worker :', e));
  }
}

init();
