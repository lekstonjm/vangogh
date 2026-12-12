import { Renderer } from "./engine/Renderer";
import { RegionSelector } from "./engine/RegionSelector";
import { SaveManager } from "./storage/SaveManager";
import "./style.css";

type HistoryItem = ImageData;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const canvas = $("paintingCanvas") as HTMLCanvasElement;
const paletteEl = $("palette");
const paintButton = $("paintButton") as HTMLButtonElement;
const undoButton = $("undoButton") as HTMLButtonElement;
const redoButton = $("redoButton") as HTMLButtonElement;
const resetButton = $("resetButton") as HTMLButtonElement;
const toleranceInput = $("tolerance") as HTMLInputElement;
const toleranceValue = $("toleranceValue");
const selectionLabel = $("selectionLabel");
const saveStatus = $("saveStatus");
const progressValue = $("progressValue");
const progressBar = $("progressBar");
const selectedSwatch = $("selectedSwatch");
const selectedColorName = $("selectedColorName");
const canvasHint = $("canvasHint");

const colors = [
  { name: "Bleu nuit", hex: "#142d67" },
  { name: "Bleu cobalt", hex: "#2763b5" },
  { name: "Bleu glacier", hex: "#8fc8df" },
  { name: "Turquoise", hex: "#4b9d9c" },
  { name: "Jaune étoile", hex: "#f5d65b" },
  { name: "Ocre", hex: "#d99b42" },
  { name: "Vert cyprès", hex: "#315b4c" },
  { name: "Ivoire", hex: "#e8e1c8" }
];

let activeColor = colors[0];
let sourceImage: HTMLImageElement;
let renderer: Renderer;
let selector: RegionSelector;
let colorCanvas: HTMLCanvasElement;
let colorCtx: CanvasRenderingContext2D;
let selectionCanvas: HTMLCanvasElement;
let selectedPixels = 0;
let coloredRegions = 0;
const undoStack: HistoryItem[] = [];
const redoStack: HistoryItem[] = [];
const saveManager = new SaveManager();
let saveTimer: number | undefined;

function setStatus(message: string) { saveStatus.textContent = message; }

function imageDataCopy(ctx: CanvasRenderingContext2D, width: number, height: number) {
  return ctx.getImageData(0, 0, width, height);
}

function pushUndo() {
  undoStack.push(imageDataCopy(colorCtx, colorCanvas.width, colorCanvas.height));
  if (undoStack.length > 30) undoStack.shift();
  redoStack.length = 0;
  updateHistoryButtons();
}

function updateHistoryButtons() {
  undoButton.disabled = undoStack.length === 0;
  redoButton.disabled = redoStack.length === 0;
}

function scheduleSave() {
  setStatus("Sauvegarde…");
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(async () => {
    try {
      await saveManager.save(colorCanvas.toDataURL("image/png"));
      setStatus("Progression sauvegardée");
    } catch {
      setStatus("Sauvegarde indisponible");
    }
  }, 450);
}

function updateProgress() {
  const percent = coloredRegions === 0 ? 0 : Math.min(100, Math.round(coloredRegions * 4));
  progressValue.textContent = `${percent}%`;
  progressBar.style.width = `${percent}%`;
}

function buildPalette() {
  colors.forEach((color, index) => {
    const button = document.createElement("button");
    button.className = "swatch" + (index === 0 ? " active" : "");
    button.style.setProperty("--swatch", color.hex);
    button.title = color.name;
    button.setAttribute("aria-label", color.name);
    button.addEventListener("click", () => {
      activeColor = color;
      document.querySelectorAll(".swatch").forEach(el => el.classList.remove("active"));
      button.classList.add("active");
      selectedSwatch.style.background = color.hex;
      selectedColorName.textContent = color.name;
      if (selectedPixels > 0) paintSelectedRegion();
    });
    paletteEl.appendChild(button);
  });
  selectedSwatch.style.background = activeColor.hex;
  selectedColorName.textContent = activeColor.name;
}

function paintSelectedRegion() {
  if (!selectedPixels) return;
  const selection = selector.getCanvas().getContext("2d")!.getImageData(0, 0, selectionCanvas.width, selectionCanvas.height).data;
  const image = colorCtx.createImageData(colorCanvas.width, colorCanvas.height);
  const rgb = hexToRgb(activeColor.hex);
  for (let i = 0; i < selection.length; i += 4) {
    if (selection[i + 3] > 0) {
      image.data[i] = rgb.r;
      image.data[i + 1] = rgb.g;
      image.data[i + 2] = rgb.b;
      image.data[i + 3] = 255;
    } else {
      const existing = colorCtx.getImageData(i / 4 % colorCanvas.width, Math.floor(i / 4 / colorCanvas.width), 1, 1).data;
      image.data[i] = existing[0];
      image.data[i + 1] = existing[1];
      image.data[i + 2] = existing[2];
      image.data[i + 3] = existing[3];
    }
  }
  pushUndo();
  colorCtx.putImageData(image, 0, 0);
  renderer.updateColorMap(colorCanvas);
  selector.clear();
  renderer.updateSelection(selectionCanvas, false);
  selectedPixels = 0;
  selectionLabel.textContent = "Zone coloriée — sélectionnez-en une autre";
  canvasHint.textContent = "Touchez une autre zone pour continuer";
  paintButton.disabled = true;
  coloredRegions++;
  updateProgress();
  scheduleSave();
}

function hexToRgb(hex: string) {
  const value = hex.replace("#", "");
  return { r: parseInt(value.slice(0, 2), 16), g: parseInt(value.slice(2, 4), 16), b: parseInt(value.slice(4, 6), 16) };
}

function getCanvasPoint(event: PointerEvent) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(canvas.width - 1, Math.floor((event.clientX - rect.left) / rect.width * canvas.width))),
    y: Math.max(0, Math.min(canvas.height - 1, Math.floor((event.clientY - rect.top) / rect.height * canvas.height)))
  };
}

function restoreImageData(data: ImageData) {
  colorCtx.putImageData(data, 0, 0);
  renderer.updateColorMap(colorCanvas);
}

async function start() {
  buildPalette();
  sourceImage = new Image();
  sourceImage.src = "/images/starry-night.jpg";
  await sourceImage.decode();

  const sourceCanvas = document.createElement("canvas");
  sourceCanvas.width = sourceImage.naturalWidth;
  sourceCanvas.height = sourceImage.naturalHeight;
  const sourceCtx = sourceCanvas.getContext("2d", { willReadFrequently: true })!;
  sourceCtx.drawImage(sourceImage, 0, 0);

  colorCanvas = document.createElement("canvas");
  colorCanvas.width = sourceCanvas.width;
  colorCanvas.height = sourceCanvas.height;
  colorCtx = colorCanvas.getContext("2d", { willReadFrequently: true })!;

  selectionCanvas = document.createElement("canvas");
  selectionCanvas.width = sourceCanvas.width;
  selectionCanvas.height = sourceCanvas.height;
  selector = new RegionSelector(sourceCanvas, selectionCanvas);
  renderer = new Renderer(canvas);
  renderer.setImage(sourceImage, colorCanvas, selectionCanvas);

  const saved = await saveManager.load();
  if (saved) {
    const restored = new Image();
    restored.src = saved;
    await restored.decode();
    colorCtx.drawImage(restored, 0, 0);
    renderer.updateColorMap(colorCanvas);
    coloredRegions = 1;
    updateProgress();
    setStatus("Progression restaurée");
  }

  canvas.addEventListener("pointerdown", (event) => {
    const point = getCanvasPoint(event);
    selector.clear();
    selectedPixels = selector.select(point.x, point.y, Number(toleranceInput.value));
    renderer.updateSelection(selectionCanvas, true);
    selectionLabel.textContent = selectedPixels > 0 ? `Zone sélectionnée · ${selectedPixels.toLocaleString("fr-FR")} pixels` : "Aucune zone détectée";
    canvasHint.textContent = selectedPixels > 0 ? "Choisissez une couleur dans la palette" : "Essayez une autre zone ou augmentez la sensibilité";
    paintButton.disabled = selectedPixels === 0;
  });

  paintButton.addEventListener("click", paintSelectedRegion);

  undoButton.addEventListener("click", () => {
    if (!undoStack.length) return;
    redoStack.push(imageDataCopy(colorCtx, colorCanvas.width, colorCanvas.height));
    restoreImageData(undoStack.pop()!);
    updateHistoryButtons();
    scheduleSave();
  });

  redoButton.addEventListener("click", () => {
    if (!redoStack.length) return;
    undoStack.push(imageDataCopy(colorCtx, colorCanvas.width, colorCanvas.height));
    restoreImageData(redoStack.pop()!);
    updateHistoryButtons();
    scheduleSave();
  });

  resetButton.addEventListener("click", async () => {
    if (!confirm("Réinitialiser toutes vos couleurs ?")) return;
    pushUndo();
    colorCtx.clearRect(0, 0, colorCanvas.width, colorCanvas.height);
    renderer.updateColorMap(colorCanvas);
    selector.clear();
    renderer.updateSelection(selectionCanvas, false);
    selectedPixels = 0;
    coloredRegions = 0;
    paintButton.disabled = true;
    selectionLabel.textContent = "Touchez une zone pour commencer";
    updateProgress();
    await saveManager.clear();
    setStatus("Toile réinitialisée");
  });

  toleranceInput.addEventListener("input", () => {
    toleranceValue.textContent = toleranceInput.value;
  });

  window.addEventListener("resize", () => renderer.draw(selectedPixels > 0));
}

start().catch(error => {
  console.error(error);
  setStatus("Erreur au démarrage");
  canvasHint.textContent = error instanceof Error ? error.message : "Une erreur est survenue.";
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/service-worker.js").catch(console.error));
}

let installPrompt: BeforeInstallPromptEvent | undefined;
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
}
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event as BeforeInstallPromptEvent;
  const install = $("installButton") as HTMLButtonElement;
  install.hidden = false;
  install.addEventListener("click", async () => {
    await installPrompt?.prompt();
    install.hidden = true;
  }, { once: true });
});
