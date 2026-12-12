import { dims, clamp, rng } from './config.js';
import { PAINTINGS, paintingById } from './catalog.js';
import { BRUSHES } from './brushes.js';
import { History } from './history.js';
import { loadPainting, colorMask, zoneMask, edgesCanvas, drawNumbers, coverage } from './zones.js';
import { saveWork, loadWork, listWorks, loadPrefs, savePrefs, requestPersistence } from './storage.js';
import { Zoom } from './zoom.js';

const $ = (id) => document.getElementById(id);

/* ------------------------------------------------------------------ */
/* Calques                                                              */
/*   base    : esquisse au crayon, contours et numéros                  */
/*   guide   : zones du numéro choisi, légèrement teintées              */
/*   paint   : ce que le joueur a révélé du tableau                     */
/*   preview : le geste en cours                                        */
/* ------------------------------------------------------------------ */
const stage = $('stage');
const baseCtx = $('base').getContext('2d');
const guideCtx = $('guide').getContext('2d');
const paintCtx = $('paint').getContext('2d', { willReadFrequently: true });
const previewCanvas = $('preview');
const previewCtx = previewCanvas.getContext('2d');
const cursorEl = $('cursor');

// Hors écran : le masque du geste, et le tableau dans la nuance choisie.
const strokeCanvas = document.createElement('canvas');
const strokeCtx = strokeCanvas.getContext('2d');
const revealCanvas = document.createElement('canvas');
const revealCtx = revealCanvas.getContext('2d');
let maskCanvas = null; // zones du numéro choisi

const history = new History(paintCtx);
const zoom = new Zoom($('frame'), stage);

let pt = null; // le tableau chargé (zones, palette, images)
let edges = null;
const loaded = new Map();

/* ------------------------------------------------------------------ */
/* État                                                                 */
/* ------------------------------------------------------------------ */
const prefs = loadPrefs();
const state = {
  paintingId: prefs.paintingId || null,
  tool: BRUSHES[prefs.tool] || prefs.tool === 'pot' ? prefs.tool : 'pinceau',
  size: prefs.size || 30,
  opacity: prefs.opacity || 1,
  colorIndex: 0, // numéro choisi (0 = n°1), ou null pour une nuance libre
  custom: prefs.custom || '#c84b31',
  guide: prefs.guide !== false,
  numbers: prefs.numbers !== false,
};

function persistPrefs() {
  const { paintingId, tool, size, opacity, custom, guide, numbers } = state;
  savePrefs({ paintingId, tool, size, opacity, custom, guide, numbers });
}

const W = () => dims.W;
const H = () => dims.H;

/* ------------------------------------------------------------------ */
/* Ouverture d'un tableau                                               */
/* ------------------------------------------------------------------ */
let saveTimer = null;
let dirty = false;

async function openPainting(id) {
  if (state.paintingId && dirty) await flushSave();
  const p = paintingById(id);
  state.paintingId = p.id;
  $('loading').hidden = false;

  if (!loaded.has(p.id)) loaded.set(p.id, loadPainting(p));
  pt = await loaded.get(p.id);
  edges = edgesCanvas(pt);

  dims.W = pt.W;
  dims.H = pt.H;
  for (const c of [$('base'), $('guide'), $('paint'), previewCanvas, strokeCanvas, revealCanvas]) {
    c.width = pt.W;
    c.height = pt.H;
  }
  history.resize();
  history.reset();
  stage.style.setProperty('--ar', String(pt.W / pt.H));
  zoom.fit();

  drawBase();
  paintCtx.clearRect(0, 0, W(), H());
  let saved = null;
  try { saved = await loadWork(p.id); } catch (e) { console.warn(e); }
  if (saved?.blob) {
    paintCtx.drawImage(await createImageBitmap(saved.blob), 0, 0);
    setStatus(`Repris · ${formatTime(saved.updatedAt)}`);
  } else {
    setStatus('Nouvelle esquisse');
  }

  $('wtTitle').textContent = p.title;
  $('wtArtist').textContent = `${p.artist} · ${p.date}`;
  document.title = `${p.title} · Vangogh`;
  buildSwatches();
  updateProgress();
  selectColor(0);
  updateCursorSize();
  $('loading').hidden = true;
  persistPrefs();
}

function drawBase() {
  baseCtx.drawImage(pt.sketch, 0, 0);
  baseCtx.drawImage(edges, 0, 0);
  if (state.numbers) drawNumbers(baseCtx, pt);
}

/* ------------------------------------------------------------------ */
/* Couleurs                                                             */
/* ------------------------------------------------------------------ */
function buildSwatches() {
  const box = $('swatches');
  box.innerHTML = '';
  pt.palette.forEach((c, k) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch';
    b.style.setProperty('--c', c.hex);
    b.dataset.k = k;
    b.title = `${k + 1} · ${c.name}`;
    b.setAttribute('role', 'option');
    b.setAttribute('aria-label', `${k + 1}, ${c.name}`);
    b.innerHTML = `<span class="num">${k + 1}</span>`;
    b.addEventListener('click', () => selectColor(k));
    box.append(b);
  });
}

const currentHex = () => (state.colorIndex === null ? state.custom : pt.palette[state.colorIndex].hex);

function selectColor(k) {
  state.colorIndex = k;
  const hex = currentHex();
  for (const s of $('swatches').children) s.setAttribute('aria-selected', String(+s.dataset.k === k));
  $('colorChip').style.background = hex;
  $('colorInput').value = state.custom;
  if (k === null) {
    $('colorName').textContent = 'Votre nuance';
    $('colorInfo').textContent = 'Le tableau, dans votre couleur';
  } else {
    $('colorName').textContent = `${k + 1} · ${pt.palette[k].name}`;
    updateColorInfo();
  }
  maskCanvas = k === null ? null : colorMask(pt, k);
  buildReveal(hex);
  drawGuide();
  $('hint').textContent = k === null
    ? 'Nuance libre : le pinceau révèle le tableau dans votre couleur, partout.'
    : `Peignez les zones n°${k + 1} : le tableau y apparaît dans ses vraies couleurs. Ailleurs, il prend la teinte « ${pt.palette[k].name} ».`;
}

// Le tableau tel que le pinceau va le révéler :
// fidèle dans les zones du numéro choisi, teinté de la nuance ailleurs.
function buildReveal(hex) {
  const w = W(), h = H();
  revealCtx.globalCompositeOperation = 'source-over';
  revealCtx.drawImage(pt.painting, 0, 0);
  const tint = document.createElement('canvas');
  tint.width = w; tint.height = h;
  const t = tint.getContext('2d');
  t.fillStyle = hex;
  t.fillRect(0, 0, w, h);
  if (maskCanvas) {
    t.globalCompositeOperation = 'destination-out';
    t.drawImage(maskCanvas, 0, 0);
  }
  // Mode « couleur » : la teinte de la nuance, la lumière du tableau.
  revealCtx.globalCompositeOperation = 'color';
  revealCtx.drawImage(tint, 0, 0);
  revealCtx.globalCompositeOperation = 'source-over';
}

function drawGuide() {
  guideCtx.clearRect(0, 0, W(), H());
  if (!maskCanvas || !state.guide) return;
  guideCtx.globalAlpha = 0.4;
  guideCtx.fillStyle = currentHex();
  guideCtx.fillRect(0, 0, W(), H());
  guideCtx.globalAlpha = 1;
  guideCtx.globalCompositeOperation = 'destination-in';
  guideCtx.drawImage(maskCanvas, 0, 0);
  guideCtx.globalCompositeOperation = 'source-over';
}

let lastCoverage = null;
function updateColorInfo() {
  const k = state.colorIndex;
  if (k === null || !lastCoverage) return;
  const left = lastCoverage.left[k];
  $('colorInfo').textContent = left ? `${left} zone${left > 1 ? 's' : ''} à peindre` : 'Toutes ses zones sont peintes';
}

function updateProgress() {
  lastCoverage = coverage(paintCtx, pt);
  const { done, total, left } = lastCoverage;
  $('progressText').textContent = `${done} / ${total}`;
  $('progressBar').style.width = `${(done / total) * 100}%`;
  for (const s of $('swatches').children) s.classList.toggle('done', left[+s.dataset.k] === 0);
  updateColorInfo();
}

let progressTimer = null;
function scheduleProgress() {
  clearTimeout(progressTimer);
  progressTimer = setTimeout(updateProgress, 250);
}

/* ------------------------------------------------------------------ */
/* Sauvegarde automatique                                               */
/* ------------------------------------------------------------------ */
function changed() {
  dirty = true;
  setStatus('Modifications…');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 800);
  scheduleProgress();
}

function flushSave() {
  clearTimeout(saveTimer);
  if (!dirty || !state.paintingId) return Promise.resolve();
  dirty = false;
  const id = state.paintingId;
  return new Promise((resolve) => {
    $('paint').toBlob(async (blob) => {
      try {
        await saveWork(id, blob);
        setStatus(`Enregistré · ${formatTime(Date.now())}`);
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
/* Outils et réglages                                                   */
/* ------------------------------------------------------------------ */
const TOOL_HINTS = { pot: "Touchez une zone pour la remplir d'un coup." };

function setTool(tool) {
  state.tool = tool;
  for (const b of document.querySelectorAll('.tool')) b.setAttribute('aria-pressed', String(b.dataset.tool === tool));
  $('hint').textContent = BRUSHES[tool]?.hint || TOOL_HINTS[tool];
  stage.dataset.cursor = BRUSHES[tool] ? 'ring' : 'cross';
  if (!BRUSHES[tool]) cursorEl.style.display = 'none';
  persistPrefs();
}

function setSize(v) {
  state.size = clamp(Math.round(v), 2, 160);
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

const setToggle = (btn, on) => btn.setAttribute('aria-pressed', String(on));

function setGuide(on) {
  state.guide = on;
  setToggle($('guideBtn'), on);
  if (pt) drawGuide();
  persistPrefs();
}

function setNumbers(on) {
  state.numbers = on;
  setToggle($('numbersBtn'), on);
  if (pt) drawBase();
  persistPrefs();
}

function updateCursorSize() {
  const px = Math.max(4, state.size * (stage.clientWidth / W()));
  cursorEl.style.width = `${px}px`;
  cursorEl.style.height = `${px}px`;
}

function updateHistoryButtons() {
  $('undoBtn').disabled = !history.canUndo;
  $('redoBtn').disabled = !history.canRedo;
}
history.onChange = updateHistoryButtons;

function undo() { if (!stroke && history.undo()) changed(); }
function redo() { if (!stroke && history.redo()) changed(); }

/* ------------------------------------------------------------------ */
/* Le geste                                                             */
/* ------------------------------------------------------------------ */
let stroke = null;
let renderQueued = false;

function toCanvas(e) {
  const r = stage.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * W();
  const y = ((e.clientY - r.top) / r.height) * H();
  const pr = e.pointerType === 'pen' && e.pressure > 0 ? 0.25 + 0.75 * e.pressure : 1;
  return { x, y, pr };
}

function startStroke(p) {
  const brush = BRUSHES[state.tool];
  history.begin();
  const s = { size: state.size, rand: rng((Math.random() * 1e9) | 0) };
  brush.init?.(s);
  stroke = { brush, s, last: p, lastMid: p, box: { x0: p.x, y0: p.y, x1: p.x, y1: p.y } };
  strokeCtx.clearRect(0, 0, W(), H());
  previewCanvas.style.opacity = brush.erase ? 0 : state.opacity;
  emit(p, p);
  queueRender();
}

function emit(a, b) {
  stroke.brush.seg(strokeCtx, a, b, stroke.s);
  const r = state.size * 0.8 + 4;
  const box = stroke.box;
  box.x0 = Math.min(box.x0, b.x - r); box.y0 = Math.min(box.y0, b.y - r);
  box.x1 = Math.max(box.x1, b.x + r); box.y1 = Math.max(box.y1, b.y + r);
}

function addPoint(p) {
  const a = stroke.last;
  const m0 = stroke.lastMid;
  const m1 = { x: (a.x + p.x) / 2, y: (a.y + p.y) / 2, pr: (a.pr + p.pr) / 2 };
  // Courbe lissée du milieu précédent au nouveau milieu, contrôlée par le point brut.
  const len = Math.hypot(a.x - m0.x, a.y - m0.y) + Math.hypot(m1.x - a.x, m1.y - a.y);
  const steps = Math.max(1, Math.ceil(len / 2));
  let prev = m0;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, u = 1 - t;
    const q = {
      x: u * u * m0.x + 2 * u * t * a.x + t * t * m1.x,
      y: u * u * m0.y + 2 * u * t * a.y + t * t * m1.y,
      pr: m0.pr + (m1.pr - m0.pr) * t,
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
    if (stroke) render();
  });
}

function render() {
  if (stroke.brush.erase) {
    paintCtx.save();
    paintCtx.globalCompositeOperation = 'copy';
    paintCtx.drawImage(history.before, 0, 0);
    paintCtx.globalCompositeOperation = 'destination-out';
    paintCtx.globalAlpha = state.opacity;
    paintCtx.drawImage(strokeCanvas, 0, 0);
    paintCtx.restore();
    return;
  }
  // Le geste, limité aux zones du numéro si le guide est actif, rempli du tableau.
  previewCtx.globalCompositeOperation = 'copy';
  previewCtx.drawImage(strokeCanvas, 0, 0);
  if (state.guide && maskCanvas) {
    previewCtx.globalCompositeOperation = 'destination-in';
    previewCtx.drawImage(maskCanvas, 0, 0);
  }
  previewCtx.globalCompositeOperation = 'source-in';
  previewCtx.drawImage(revealCanvas, 0, 0);
  previewCtx.globalCompositeOperation = 'source-over';
}

function endStroke() {
  if (!stroke) return;
  emit(stroke.lastMid, stroke.last);
  render();
  if (!stroke.brush.erase) {
    paintCtx.save();
    paintCtx.globalAlpha = state.opacity;
    paintCtx.drawImage(previewCanvas, 0, 0);
    paintCtx.restore();
    previewCtx.clearRect(0, 0, W(), H());
  }
  const { box } = stroke;
  history.commit({ x: box.x0, y: box.y0, w: box.x1 - box.x0, h: box.y1 - box.y0 });
  stroke = null;
  changed();
}

// Geste interrompu (deuxième doigt posé pour zoomer) : on l'efface sans trace.
function abortStroke() {
  if (!stroke) return;
  paintCtx.save();
  paintCtx.globalCompositeOperation = 'copy';
  paintCtx.drawImage(history.before, 0, 0);
  paintCtx.restore();
  previewCtx.clearRect(0, 0, W(), H());
  stroke = null;
}

function zoneAt(p) {
  const x = Math.floor(p.x), y = Math.floor(p.y);
  if (x < 0 || y < 0 || x >= W() || y >= H()) return -1;
  return pt.zone[y * W() + x];
}

function fillZone(p) {
  const z = zoneAt(p);
  if (z < 0) return;
  const k = pt.colorOf[z];
  if (state.guide && state.colorIndex !== null && k !== state.colorIndex) {
    $('hint').textContent = `Cette zone porte le n°${k + 1} (${pt.palette[k].name}). Choisissez cette couleur, ou désactivez le guide pour peindre librement.`;
    return;
  }
  history.begin();
  const m = zoneMask(pt, z);
  const ctx = m.canvas.getContext('2d');
  ctx.globalCompositeOperation = 'source-in';
  ctx.drawImage(revealCanvas, m.x, m.y, m.w, m.h, 0, 0, m.w, m.h);
  paintCtx.save();
  paintCtx.globalAlpha = state.opacity;
  paintCtx.drawImage(m.canvas, m.x, m.y);
  paintCtx.restore();
  history.commit({ x: m.x, y: m.y, w: m.w, h: m.h });
  changed();
}

function moveCursor(e) {
  if (!BRUSHES[state.tool] || e.pointerType === 'touch') {
    cursorEl.style.display = 'none';
    return;
  }
  const r = stage.getBoundingClientRect();
  const k = stage.clientWidth / r.width; // compense le zoom
  cursorEl.style.display = 'block';
  cursorEl.style.left = `${(e.clientX - r.left) * k}px`;
  cursorEl.style.top = `${(e.clientY - r.top) * k}px`;
}

// Un seul doigt peint ; deux doigts zooment et déplacent la toile.
const touches = new Map();
let paintPointer = null;
let blocked = false; // après un zoom, on attend que tous les doigts soient levés

stage.addEventListener('pointerdown', (e) => {
  if (zoom.panning) return;
  if (e.pointerType === 'touch') {
    touches.set(e.pointerId, e);
    if (touches.size >= 2) {
      abortStroke();
      paintPointer = null;
      blocked = true;
      zoom.startPinch([...touches.values()]);
      return;
    }
  }
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (blocked || paintPointer !== null || !pt) return;
  e.preventDefault();
  const p = toCanvas(e);
  if (state.tool === 'pot') return fillZone(p);
  paintPointer = e.pointerId;
  stage.setPointerCapture(e.pointerId);
  startStroke(p);
});

stage.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch' && touches.has(e.pointerId)) {
    touches.set(e.pointerId, e);
    if (touches.size >= 2) { zoom.movePinch([...touches.values()]); return; }
  }
  moveCursor(e);
  if (e.pointerId !== paintPointer || !stroke) return;
  const events = e.getCoalescedEvents?.() || [];
  for (const ev of events.length ? events : [e]) addPoint(toCanvas(ev));
});

const release = (e) => {
  touches.delete(e.pointerId);
  if (touches.size < 2) zoom.endPinch();
  if (touches.size === 0) blocked = false;
  if (e.pointerId !== paintPointer) return;
  paintPointer = null;
  endStroke();
};
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);
stage.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') cursorEl.style.display = 'none'; });

/* ------------------------------------------------------------------ */
/* Galerie et cartel                                                    */
/* ------------------------------------------------------------------ */
async function openGallery() {
  if (dirty) await flushSave();
  let works = [];
  try { works = await listWorks(); } catch (e) { console.warn(e); }
  const byId = Object.fromEntries(works.map((w) => [w.id, w]));
  const cards = $('cards');
  cards.innerHTML = '';
  for (const p of PAINTINGS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'card';
    if (p.id === state.paintingId) btn.setAttribute('aria-current', 'true');
    const imgBox = document.createElement('div');
    imgBox.className = 'card-img';
    const img = document.createElement('img');
    img.src = `paintings/${p.id}/sketch.jpg`;
    img.alt = '';
    imgBox.append(img);
    if (byId[p.id]) {
      const c = document.createElement('canvas');
      c.width = 400; c.height = 320;
      createImageBitmap(byId[p.id].blob).then((b) => c.getContext('2d').drawImage(b, 0, 0, c.width, c.height)).catch(() => {});
      imgBox.append(c);
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = 'En cours';
      imgBox.append(badge);
    }
    const title = document.createElement('span');
    title.className = 'card-title';
    title.textContent = p.title;
    const artist = document.createElement('span');
    artist.className = 'card-artist';
    artist.textContent = `${p.artist} · ${p.date}`;
    btn.append(imgBox, title, artist);
    btn.addEventListener('click', async () => {
      $('gallery').close();
      if (p.id !== state.paintingId) await openPainting(p.id);
    });
    cards.append(btn);
  }
  $('gallery').showModal();
}

function openCartel() {
  const p = paintingById(state.paintingId);
  $('cArtist').textContent = p.artist;
  $('cTitle').textContent = p.title;
  $('cMeta').innerHTML = '';
  for (const s of [p.date, p.medium, p.place, p.credit]) $('cMeta').append(s, document.createElement('br'));
  $('cText').textContent = p.text;
  $('cTip').textContent = p.tip;
  $('cartel').showModal();
}

/* ------------------------------------------------------------------ */
/* Export                                                               */
/* ------------------------------------------------------------------ */
function exportImage() {
  const out = document.createElement('canvas');
  out.width = W(); out.height = H();
  const ctx = out.getContext('2d');
  ctx.drawImage(pt.sketch, 0, 0);
  ctx.drawImage($('paint'), 0, 0);
  out.toBlob((blob) => {
    const a = document.createElement('a');
    a.download = `vangogh-${state.paintingId}-${new Date().toISOString().slice(0, 10)}.png`;
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, 'image/png');
}

/* ------------------------------------------------------------------ */
/* Branchements                                                         */
/* ------------------------------------------------------------------ */
for (const b of document.querySelectorAll('.tool')) b.addEventListener('click', () => setTool(b.dataset.tool));
$('sizeInput').addEventListener('input', (e) => setSize(+e.target.value));
$('opacityInput').addEventListener('input', (e) => setOpacity(+e.target.value / 100));
$('colorInput').addEventListener('input', (e) => {
  state.custom = e.target.value;
  persistPrefs();
  selectColor(null);
});
$('undoBtn').addEventListener('click', undo);
$('redoBtn').addEventListener('click', redo);
$('helpBtn').addEventListener('click', () => $('help').showModal());
$('galleryBtn').addEventListener('click', openGallery);
$('exportBtn').addEventListener('click', exportImage);
$('workTitle').addEventListener('click', openCartel);
$('guideBtn').addEventListener('click', () => setGuide(!state.guide));
$('numbersBtn').addEventListener('click', () => setNumbers(!state.numbers));
$('zoomIn').addEventListener('click', () => zoom.step(1.5));
$('zoomOut').addEventListener('click', () => zoom.step(1 / 1.5));
$('zoomFit').addEventListener('click', () => zoom.fit());
$('clearBtn').addEventListener('click', () => $('confirm').showModal());
$('confirm').addEventListener('close', () => {
  if ($('confirm').returnValue !== 'ok') return;
  history.begin();
  paintCtx.clearRect(0, 0, W(), H());
  history.commit({ x: 0, y: 0, w: W(), h: H() });
  changed();
});

// Maintenir pour revoir le tableau original.
const compareBtn = $('compareBtn');
function showOriginal(on) {
  if (!pt) return;
  setToggle(compareBtn, on);
  $('paint').style.visibility = on ? 'hidden' : '';
  $('guide').style.visibility = on ? 'hidden' : '';
  if (on) baseCtx.drawImage(pt.painting, 0, 0);
  else drawBase();
}
compareBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); showOriginal(true); });
for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) {
  compareBtn.addEventListener(ev, () => { if (compareBtn.getAttribute('aria-pressed') === 'true') showOriginal(false); });
}

for (const d of document.querySelectorAll('dialog')) {
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
}

window.addEventListener('keydown', (e) => {
  if (e.target.closest('input, select, textarea') || document.querySelector('dialog[open]')) return;
  const mod = e.ctrlKey || e.metaKey;
  const key = e.key.toLowerCase();
  if (mod && key === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && key === 'y') { e.preventDefault(); redo(); return; }
  if (mod) return;
  const tools = { b: 'pinceau', r: 'brosse', g: 'pot', e: 'gomme' };
  if (tools[key]) setTool(tools[key]);
  else if (key === '[') setSize(state.size * 0.85);
  else if (key === ']') setSize(state.size * 1.18 + 1);
  else if (/^[1-9]$/.test(key) && pt && +key <= pt.palette.length) selectColor(+key - 1);
});

window.addEventListener('resize', () => { zoom.clamp(); updateCursorSize(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) flushSave(); });
window.addEventListener('pagehide', () => flushSave());

/* ------------------------------------------------------------------ */
/* Démarrage                                                            */
/* ------------------------------------------------------------------ */
async function init() {
  setTool(state.tool);
  setSize(state.size);
  setOpacity(state.opacity);
  setGuide(state.guide);
  setNumbers(state.numbers);
  $('colorInput').value = state.custom;
  updateHistoryButtons();
  requestPersistence();

  const firstVisit = !prefs.paintingId;
  try {
    await openPainting(state.paintingId || PAINTINGS[0].id);
  } catch (e) {
    console.error(e);
    $('loading').textContent = "Le tableau n'a pas pu être chargé. Vérifiez la connexion et rechargez la page.";
    return;
  }
  if (firstVisit) $('help').showModal();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Service worker :', e));
  }
}

init();
