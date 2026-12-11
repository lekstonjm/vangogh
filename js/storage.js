// Sauvegarde locale (IndexedDB) : un travail en cours par œuvre.
const DB_NAME = 'vangogh-atelier';
const STORE = 'works';

let dbPromise;
function db() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function run(mode, fn) {
  return db().then((d) => new Promise((resolve, reject) => {
    const tx = d.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
  }));
}

export const saveWork = (id, blob) => run('readwrite', (s) => s.put({ id, blob, updatedAt: Date.now() }));
export const loadWork = (id) => run('readonly', (s) => s.get(id));
export const deleteWork = (id) => run('readwrite', (s) => s.delete(id));
export const listWorks = () => run('readonly', (s) => s.getAll());

// Préférences de l'atelier (outil, couleur, taille…).
const PREFS = 'vangogh-prefs';
export function loadPrefs() {
  try { return JSON.parse(localStorage.getItem(PREFS)) || {}; } catch { return {}; }
}
export function savePrefs(p) {
  try { localStorage.setItem(PREFS, JSON.stringify(p)); } catch { /* stockage indisponible */ }
}

// Demande au navigateur de ne pas effacer les données en cas de manque de place.
export function requestPersistence() {
  navigator.storage?.persist?.().catch(() => {});
}
