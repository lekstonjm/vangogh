import { dims, clamp, rng } from './config.js';
import { BASE, BONUS, paintingById } from './catalog.js';
import { BRUSHES } from './brushes.js';
import { History } from './history.js';
import { loadPainting, colorMask, edgesCanvas, drawNumbers, coverage } from './zones.js';
import { saveWork, loadWork, listWorks, loadPrefs, savePrefs, requestPersistence } from './storage.js';
import { Zoom } from './zoom.js';
import { Lights } from './lights.js';

const $ = (id) => document.getElementById(id);

/* ------------------------------------------------------------------ */
/* Calques                                                              */
/*   base    : esquisse au crayon, contours et numéros                  */
/*   guide   : zones du numéro choisi, légèrement teintées              */
/*   paint   : ce que le joueur a révélé du tableau                     */
/*   tone, glow : les lumières vivantes, sur les parties révélées       */
/*   preview : le geste en cours                                        */
/* ------------------------------------------------------------------ */
const frame = $('frame');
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
const zoom = new Zoom(frame, stage);
const lights = new Lights($('tone'), $('glow'));
lights.paint = $('paint');

let pt = null; // le tableau chargé (zones, palette, images)
let edges = null;
const loaded = new Map();

/* ------------------------------------------------------------------ */
/* État                                                                 */
/* ------------------------------------------------------------------ */
const prefs = loadPrefs();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Mode debug (?debug dans l'adresse) : tout révéler, forcer les lumières, régler leur intensité.
const DEBUG = new URLSearchParams(location.search).has('debug');
const state = {
  paintingId: prefs.paintingId || null,
  tool: BRUSHES[prefs.tool] ? prefs.tool : 'brosse',
  size: prefs.size || 30,
  colorIndex: 0, // numéro choisi (0 = n°1), ou null pour une nuance libre
  custom: prefs.custom || '#c84b31',
  beginner: prefs.beginner === true, // mode débutant : zones du numéro en surbrillance
  clip: prefs.clip !== false,        // ne pas déborder des zones du numéro
  numbers: prefs.numbers !== false,
  lights: prefs.lights ?? !reducedMotion,
  original: false,
  gain: prefs.gain ?? 0.6,
  forceLights: false, // debug
  complete: false,    // toutes les zones peintes : les lumières s'allument
  done: new Set(prefs.done || []), // tableaux entièrement révélés
};

// Les tableaux bonus apparaissent une fois les trois tableaux de départ révélés.
const unlocked = () => BASE.every((p) => state.done.has(p.id));
const available = () => (unlocked() ? [...BASE, ...BONUS] : BASE);

function persistPrefs() {
  const { paintingId, tool, size, custom, beginner, clip, numbers, lights: l, gain } = state;
  savePrefs({ paintingId, tool, size, custom, beginner, clip, numbers, lights: l, gain, done: [...state.done] });
}

const W = () => dims.W;
const H = () => dims.H;

/* ------------------------------------------------------------------ */
/* Messages furtifs                                                     */
/* ------------------------------------------------------------------ */
let toastTimer = null;
function toast(text, ms = 2600) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  if (ms) toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}
const hideToast = () => { clearTimeout(toastTimer); $('toast').classList.remove('show'); };

/* ------------------------------------------------------------------ */
/* Le menu                                                              */
/* ------------------------------------------------------------------ */
const drawer = $('drawer');
function openMenu() {
  if (state.original) showOriginal(false);
  updateProgress();
  drawer.inert = false;
  drawer.classList.add('open');
  $('scrim').hidden = false;
  $('menuBtn').setAttribute('aria-expanded', 'true');
}
function closeMenu() {
  drawer.classList.remove('open');
  drawer.inert = true;
  $('scrim').hidden = true;
  $('menuBtn').setAttribute('aria-expanded', 'false');
}
const menuOpen = () => drawer.classList.contains('open');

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
  lights.setup(pt, p.effects);
  state.complete = false;
  lastCoverage = null;
  updateProgress(); // allume les lumières si le tableau est déjà terminé
  syncLights();
  selectColor(firstUnfinished());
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
    b.addEventListener('click', () => { selectColor(k, true); closeMenu(); });
    box.append(b);
  });
}

const currentHex = () => (state.colorIndex === null ? state.custom : pt.palette[state.colorIndex].hex);

function firstUnfinished() {
  const left = lastCoverage?.left || [];
  const k = left.findIndex((n) => n > 0);
  return k < 0 ? 0 : k;
}

function selectColor(k, announce = false) {
  state.colorIndex = k;
  const hex = currentHex();
  for (const s of $('swatches').children) s.setAttribute('aria-selected', String(+s.dataset.k === k));
  $('colorChip').style.background = hex;
  $('colorInput').value = state.custom;
  const dot = $('burgerColor');
  dot.style.setProperty('--c', hex);
  dot.textContent = k === null ? '' : String(k + 1);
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
  if (state.tool !== 'brosse') setTool('brosse');
  if (announce) {
    toast(k === null
      ? 'Votre nuance : le tableau apparaît dans votre couleur.'
      : `${k + 1} · ${pt.palette[k].name}${state.beginner ? ' — ses zones sont éclairées' : ''}`);
  }
}

// Le tableau tel que la brosse va le révéler :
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
  if (!maskCanvas || !state.beginner) return;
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
  if (!pt) return;
  const before = lastCoverage;
  lastCoverage = coverage(paintCtx, pt);
  const { done, total, left } = lastCoverage;
  $('progressText').textContent = `${done} / ${total} zones`;
  $('progressBar').style.width = `${(done / total) * 100}%`;
  for (const s of $('swatches').children) s.classList.toggle('done', left[+s.dataset.k] === 0);
  updateColorInfo();
  const k = state.colorIndex;
  if (before && k !== null && before.left[k] > 0 && left[k] === 0) {
    toast(`Toutes les zones n°${k + 1} sont peintes !`);
  }
  const complete = done === total;
  if (complete !== state.complete) {
    state.complete = complete;
    syncLights(complete);
    if (complete && !state.done.has(state.paintingId)) {
      const wasUnlocked = unlocked();
      state.done.add(state.paintingId);
      persistPrefs();
      if (before && !wasUnlocked && unlocked()) {
        setTimeout(() => toast(`Bravo ! ${BONUS.length} nouveaux tableaux vous attendent dans la galerie.`, 7000), 6500);
      }
    }
    if (complete && before) {
      closeMenu();
      toast(state.lights ? 'Le tableau est entièrement révélé… regardez-le s\'éveiller.' : 'Le tableau est entièrement révélé. Bravo !', 6000);
    }
  }
  $('lightsInfo').textContent = complete ? '' : 'quand le tableau sera révélé';
}

let progressTimer = null;
function scheduleProgress() {
  clearTimeout(progressTimer);
  progressTimer = setTimeout(updateProgress, 300);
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
  lights.updateMask();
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
function setTool(tool) {
  state.tool = tool;
  for (const b of document.querySelectorAll('.seg')) b.setAttribute('aria-checked', String(b.dataset.tool === tool));
  $('burgerTool').hidden = tool !== 'gomme';
  persistPrefs();
}

function setSize(v) {
  state.size = clamp(Math.round(v), 4, 160);
  $('sizeInput').value = state.size;
  $('sizeOut').textContent = state.size;
  updateCursorSize();
  persistPrefs();
}

const setSwitch = (btn, on) => btn.setAttribute('aria-checked', String(on));

function setBeginner(on) {
  state.beginner = on;
  setSwitch($('beginnerBtn'), on);
  if (pt) drawGuide();
  persistPrefs();
}

function setClip(on) {
  state.clip = on;
  setSwitch($('clipBtn'), on);
  persistPrefs();
}

function setNumbers(on) {
  state.numbers = on;
  setSwitch($('numbersBtn'), on);
  if (pt && !state.original) drawBase();
  persistPrefs();
}

function setLights(on) {
  state.lights = on;
  setSwitch($('lightsBtn'), on);
  syncLights();
  persistPrefs();
}

// Les lumières sont la récompense : elles s'allument quand tout est révélé.
function syncLights(fade = false) {
  lights.gain = state.gain;
  lights.setOn(state.lights && (state.complete || state.forceLights), fade);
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

function undo() { if (!stroke && history.undo()) { changed(); return true; } return false; }
function redo() { if (!stroke && history.redo()) { changed(); return true; } return false; }

// Voir le tableau original, tout entier et tout animé.
function showOriginal(on) {
  if (!pt) return;
  state.original = on;
  $('paint').style.visibility = on ? 'hidden' : '';
  $('guide').style.visibility = on ? 'hidden' : '';
  if (on) baseCtx.drawImage(pt.painting, 0, 0);
  else drawBase();
  lights.setFull(on);
  if (on) toast("Le tableau original. Touchez la toile pour revenir à votre peinture.", 0);
  else hideToast();
}

/* ------------------------------------------------------------------ */
/* Le geste                                                             */
/* ------------------------------------------------------------------ */
let stroke = null;
let renderQueued = false;
const LONG_PRESS = 480;

function toCanvas(e) {
  const r = stage.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * W();
  const y = ((e.clientY - r.top) / r.height) * H();
  const pr = e.pointerType === 'pen' && e.pressure > 0 ? 0.25 + 0.75 * e.pressure : 1;
  return { x, y, pr };
}

function startStroke(p, e) {
  const brush = BRUSHES[state.tool];
  history.begin();
  const s = { size: state.size, rand: rng((Math.random() * 1e9) | 0) };
  brush.init?.(s);
  stroke = {
    brush, s, last: p, lastMid: p, start: p,
    box: { x0: p.x, y0: p.y, x1: p.x, y1: p.y },
    sx: e.clientX, sy: e.clientY, still: true,
  };
  // Appui long sans bouger : on prend la couleur de la zone.
  stroke.timer = setTimeout(() => { if (stroke?.still) pickColor(stroke.start); }, LONG_PRESS);
  strokeCtx.clearRect(0, 0, W(), H());
  previewCanvas.style.opacity = brush.erase ? 0 : 1;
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
    paintCtx.drawImage(strokeCanvas, 0, 0);
    paintCtx.restore();
    return;
  }
  // Le geste, limité aux zones du numéro si « ne pas déborder » est actif, rempli du tableau.
  previewCtx.globalCompositeOperation = 'copy';
  previewCtx.drawImage(strokeCanvas, 0, 0);
  if (state.clip && maskCanvas) {
    previewCtx.globalCompositeOperation = 'destination-in';
    previewCtx.drawImage(maskCanvas, 0, 0);
  }
  previewCtx.globalCompositeOperation = 'source-in';
  previewCtx.drawImage(revealCanvas, 0, 0);
  previewCtx.globalCompositeOperation = 'source-over';
}

function endStroke() {
  if (!stroke) return;
  clearTimeout(stroke.timer);
  emit(stroke.lastMid, stroke.last);
  render();
  if (!stroke.brush.erase) {
    paintCtx.drawImage(previewCanvas, 0, 0);
    previewCtx.clearRect(0, 0, W(), H());
  }
  const { box } = stroke;
  history.commit({ x: box.x0, y: box.y0, w: box.x1 - box.x0, h: box.y1 - box.y0 });
  stroke = null;
  changed();
}

// Geste interrompu (deuxième doigt, appui long) : on l'efface sans trace.
function abortStroke() {
  if (!stroke) return;
  clearTimeout(stroke.timer);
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

function pickColor(p) {
  abortStroke();
  paintPointer = null;
  blocked = true; // on attend que le doigt se lève
  const z = zoneAt(p);
  if (z < 0 || pt.colorOf[z] === undefined || pt.colorOf[z] < 0) return;
  selectColor(pt.colorOf[z], true);
  navigator.vibrate?.(12);
}

function moveCursor(e) {
  if (e.pointerType === 'touch') {
    cursorEl.style.display = 'none';
    return;
  }
  const r = stage.getBoundingClientRect();
  const k = stage.clientWidth / r.width; // compense le zoom
  cursorEl.style.display = 'block';
  cursorEl.style.left = `${(e.clientX - r.left) * k}px`;
  cursorEl.style.top = `${(e.clientY - r.top) * k}px`;
}

// Un doigt peint ; deux doigts zooment et déplacent la toile.
// Un toucher bref à deux doigts annule le dernier geste.
const touches = new Map();
let paintPointer = null;
let blocked = false; // après un zoom ou un appui long, on attend que tous les doigts soient levés
let twoTap = null;

// Œuf de Pâques : sur un tableau révélé, toucher l'animal le libère.
let eggTap = null;
function eggHit(e) {
  const egg = paintingById(state.paintingId).easterEgg;
  if (!egg || !state.complete) return false;
  const p = toCanvas(e);
  return ((p.x - egg.x) / egg.rx) ** 2 + ((p.y - egg.y) / egg.ry) ** 2 <= 1;
}
function openEgg() {
  const egg = paintingById(state.paintingId).easterEgg;
  $('eggQr').src = egg.qr;
  $('eggLink').href = egg.url;
  closeMenu();
  $('escaped').showModal();
}

function pinchState() {
  const [a, b] = [...touches.values()];
  return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 };
}

frame.addEventListener('pointerdown', (e) => {
  if (zoom.panning || e.target.closest('.burger')) return;
  if (state.original) {
    showOriginal(false);
    blocked = true;
    if (e.pointerType === 'touch') touches.set(e.pointerId, e);
    return;
  }
  if (e.pointerType === 'touch') {
    touches.set(e.pointerId, e);
    if (touches.size === 2) {
      const wasStill = !stroke || (stroke.still && performance.now() - stroke.t < 200);
      abortStroke();
      paintPointer = null;
      blocked = true;
      zoom.startPinch([...touches.values()]);
      twoTap = wasStill ? { t: performance.now(), ...pinchState() } : null;
      return;
    }
    if (touches.size > 2) { twoTap = null; return; }
  }
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (blocked || paintPointer !== null || !pt) return;
  if (eggHit(e)) { e.preventDefault(); eggTap = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; }
  e.preventDefault();
  paintPointer = e.pointerId;
  frame.setPointerCapture(e.pointerId);
  startStroke(toCanvas(e), e);
  stroke.t = performance.now();
});

frame.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch' && touches.has(e.pointerId)) {
    touches.set(e.pointerId, e);
    if (touches.size >= 2) {
      if (twoTap) {
        const s = pinchState();
        if (Math.abs(s.d - twoTap.d) > 12 || Math.hypot(s.x - twoTap.x, s.y - twoTap.y) > 12) twoTap = null;
      }
      if (touches.size === 2 && !twoTap) zoom.movePinch([...touches.values()]);
      return;
    }
  }
  if (e.target.closest?.('.burger')) { cursorEl.style.display = 'none'; return; }
  moveCursor(e);
  if (e.pointerId !== paintPointer || !stroke) return;
  if (stroke.still && Math.hypot(e.clientX - stroke.sx, e.clientY - stroke.sy) > 8) stroke.still = false;
  const events = e.getCoalescedEvents?.() || [];
  for (const ev of events.length ? events : [e]) addPoint(toCanvas(ev));
});

const release = (e) => {
  if (eggTap && eggTap.id === e.pointerId) {
    const still = Math.hypot(e.clientX - eggTap.x, e.clientY - eggTap.y) < 14;
    eggTap = null;
    if (still && e.type === 'pointerup' && touches.size <= 1) openEgg();
  }
  touches.delete(e.pointerId);
  if (touches.size < 2) zoom.endPinch();
  if (touches.size === 0) {
    blocked = false;
    if (twoTap && performance.now() - twoTap.t < 320 && e.type === 'pointerup') {
      toast(undo() ? 'Dernier geste annulé' : 'Rien à annuler', 1400);
    }
    twoTap = null;
  }
  if (e.pointerId !== paintPointer) return;
  paintPointer = null;
  endStroke();
};
frame.addEventListener('pointerup', release);
frame.addEventListener('pointercancel', release);
frame.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') cursorEl.style.display = 'none'; });

/* ------------------------------------------------------------------ */
/* Galerie et cartel                                                    */
/* ------------------------------------------------------------------ */
// Vignette recadrée (comme object-fit: cover) sans déformer le tableau.
function drawCover(c, img, focus = 'center') {
  const [fx, fy] = focus.split(' ').map((v) => (v === 'center' ? 0.5 : parseFloat(v) / 100));
  const s = Math.max(c.width / img.width, c.height / img.height);
  const w = c.width / s, h = c.height / s;
  c.getContext('2d').drawImage(img, (img.width - w) * fx, (img.height - h) * (fy ?? 0.5), w, h, 0, 0, c.width, c.height);
}

async function openGallery() {
  closeMenu();
  if (dirty) await flushSave();
  let works = [];
  try { works = await listWorks(); } catch (e) { console.warn(e); }
  const byId = Object.fromEntries(works.map((w) => [w.id, w]));
  const cards = $('cards');
  cards.innerHTML = '';
  for (const p of available()) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'card';
    if (p.id === state.paintingId) btn.setAttribute('aria-current', 'true');
    const imgBox = document.createElement('div');
    imgBox.className = 'card-img';
    const img = document.createElement('img');
    img.src = `paintings/${p.id}/sketch.jpg`;
    img.alt = '';
    img.style.objectPosition = p.thumb || 'center';
    imgBox.append(img);
    if (byId[p.id]) {
      const c = document.createElement('canvas');
      c.width = 400; c.height = 320;
      createImageBitmap(byId[p.id].blob).then((b) => drawCover(c, b, p.thumb)).catch(() => {});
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
  const n = BASE.filter((p) => state.done.has(p.id)).length;
  $('galleryHint').hidden = unlocked();
  $('galleryHint').textContent = `Révélez entièrement ces trois tableaux pour en découvrir d'autres… (${n} / ${BASE.length})`;
  $('gallery').showModal();
}

function openCartel() {
  closeMenu();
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
  closeMenu();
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
$('menuBtn').addEventListener('click', () => (menuOpen() ? closeMenu() : openMenu()));
$('closeMenu').addEventListener('click', closeMenu);
$('scrim').addEventListener('pointerdown', (e) => { e.preventDefault(); closeMenu(); });
for (const b of document.querySelectorAll('.seg')) {
  b.addEventListener('click', () => { setTool(b.dataset.tool); closeMenu(); });
}
$('sizeInput').addEventListener('input', (e) => setSize(+e.target.value));
$('colorInput').addEventListener('input', (e) => {
  state.custom = e.target.value;
  persistPrefs();
  selectColor(null);
});
$('colorInput').addEventListener('change', () => { selectColor(null, true); closeMenu(); });
$('undoBtn').addEventListener('click', undo);
$('redoBtn').addEventListener('click', redo);
$('originalBtn').addEventListener('click', () => { closeMenu(); showOriginal(true); });
$('fitBtn').addEventListener('click', () => { closeMenu(); zoom.fit(); });
$('helpBtn').addEventListener('click', () => { closeMenu(); $('help').showModal(); });
$('galleryBtn').addEventListener('click', openGallery);
$('exportBtn').addEventListener('click', exportImage);
$('workTitle').addEventListener('click', openCartel);
$('beginnerBtn').addEventListener('click', () => setBeginner(!state.beginner));
$('clipBtn').addEventListener('click', () => setClip(!state.clip));
$('numbersBtn').addEventListener('click', () => setNumbers(!state.numbers));
$('lightsBtn').addEventListener('click', () => setLights(!state.lights));
$('clearBtn').addEventListener('click', () => { closeMenu(); $('confirm').showModal(); });
$('confirm').addEventListener('close', () => {
  if ($('confirm').returnValue !== 'ok') return;
  history.begin();
  paintCtx.clearRect(0, 0, W(), H());
  history.commit({ x: 0, y: 0, w: W(), h: H() });
  changed();
});

// Debug : voir le résultat sans tout peindre.
if (DEBUG) {
  $('debugPanel').hidden = false;
  const setGain = (g) => {
    state.gain = g;
    $('gainInput').value = Math.round(g * 100);
    $('gainOut').textContent = g.toFixed(1).replace('.', ',');
    lights.gain = g;
    persistPrefs();
  };
  setGain(state.gain);
  $('gainInput').addEventListener('input', (e) => setGain(+e.target.value / 100));
  $('forceLightsBtn').addEventListener('click', () => {
    state.forceLights = !state.forceLights;
    setSwitch($('forceLightsBtn'), state.forceLights);
    syncLights();
  });
  const paintAll = (fill) => {
    history.begin();
    paintCtx.clearRect(0, 0, W(), H());
    if (fill) paintCtx.drawImage(pt.painting, 0, 0);
    history.commit({ x: 0, y: 0, w: W(), h: H() });
    changed();
    updateProgress();
  };
  $('revealAllBtn').addEventListener('click', () => paintAll(true));
  $('eraseAllBtn').addEventListener('click', () => paintAll(false));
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
  if (key === 'escape') { if (menuOpen()) closeMenu(); else if (state.original) showOriginal(false); }
  else if (key === 'm') menuOpen() ? closeMenu() : openMenu();
  else if (key === 'b') setTool('brosse');
  else if (key === 'e') setTool('gomme');
  else if (key === 'o') showOriginal(!state.original);
  else if (key === '[') setSize(state.size * 0.85);
  else if (key === ']') setSize(state.size * 1.18 + 1);
  else if (/^[1-9]$/.test(key) && pt && +key <= pt.palette.length) selectColor(+key - 1, true);
});

window.addEventListener('resize', () => { zoom.clamp(); updateCursorSize(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) flushSave(); });
window.addEventListener('pagehide', () => flushSave());

/* ------------------------------------------------------------------ */
/* Démarrage                                                            */
/* ------------------------------------------------------------------ */
async function init() {
  drawer.inert = true;
  setTool(state.tool);
  setSize(state.size);
  setBeginner(state.beginner);
  setClip(state.clip);
  setNumbers(state.numbers);
  setSwitch($('lightsBtn'), state.lights);
  $('colorInput').value = state.custom;
  updateHistoryButtons();
  requestPersistence();

  const firstVisit = !prefs.paintingId;
  try {
    const start = available().some((p) => p.id === state.paintingId) ? state.paintingId : BASE[0].id;
    await openPainting(start);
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
