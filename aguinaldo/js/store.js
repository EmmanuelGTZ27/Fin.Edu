// Almacenamiento local: los datos viven solo en este dispositivo (localStorage).
// Nada se envía a internet. Si el navegador no permite guardar (modo privado
// o vista incrustada), la app sigue funcionando en memoria y lo avisa.

const KEY = 'cffg-aguinaldo-v1';
let persistent = true;

function empty() {
  return { version: 1, calcs: [], prefs: {} };
}

function migrate(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.calcs)) return empty();
  d.prefs = d.prefs && typeof d.prefs === 'object' ? d.prefs : {};
  for (const c of d.calcs) {
    c.employees = Array.isArray(c.employees) ? c.employees : [];
    c.days = Number(c.days) || 15;
    c.year = Number(c.year) || new Date().getFullYear();
  }
  return d;
}

export function load() {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? migrate(JSON.parse(raw)) : empty();
  } catch {
    persistent = false;
    return empty();
  }
}

export function save(data) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(data));
    persistent = true;
  } catch {
    persistent = false;
  }
  return persistent;
}

export const isPersistent = () => persistent;

/** Pide al navegador que no borre los datos por falta de espacio. */
export async function requestPersistence() {
  try {
    if (navigator.storage && navigator.storage.persist) await navigator.storage.persist();
  } catch { /* opcional */ }
}

/** Avisa cuando otra pestaña modifica los datos. */
export function onExternalChange(fn) {
  try {
    window.addEventListener('storage', (e) => { if (e.key === KEY) fn(); });
  } catch { /* opcional */ }
}

export function uid(prefix = 'id') {
  const r = (window.crypto && crypto.randomUUID) ? crypto.randomUUID().slice(0, 8)
    : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}${r}`;
}
