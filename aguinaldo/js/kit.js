// Kit de interfaz estilo iOS: íconos, navegación, hojas modales, avisos y gestos.

import { BRAND } from './brand.js';

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

// ───────────────────────────────────────────── Íconos (trazo, estilo SF Symbols)
const P = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  back: '<path d="M15 4.5 7.5 12l7.5 7.5"/>',
  chev: '<path d="m9.5 6 6 6-6 6"/>',
  info: '<circle cx="12" cy="12" r="9.2"/><path d="M12 11v5.5M12 7.6v.1"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  doc: '<path d="M14 3.5H7.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8z"/><path d="M14 3.5V8h4.5M9 13h6M9 16.5h4"/>',
  share: '<path d="M12 15V3.5M8 7.5l4-4 4 4"/><path d="M8.5 10.5H7a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-1.5"/>',
  download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l1 12.2a1.6 1.6 0 0 0 1.6 1.5h5.8a1.6 1.6 0 0 0 1.6-1.5l1-12.2M10 11v6M14 11v6"/>',
  more: '<circle cx="12" cy="12" r="9.2"/><path d="M7.8 12h.1M12 12h.1M16.2 12h.1" stroke-width="2.6"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M7 7l10 10M17 7 7 17"/>',
  pencil: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2.2"/><path d="M15.5 8.5V6.2a1.7 1.7 0 0 0-1.7-1.7H6.2a1.7 1.7 0 0 0-1.7 1.7v7.6a1.7 1.7 0 0 0 1.7 1.7h2.3"/>',
  person: '<circle cx="12" cy="8" r="3.8"/><path d="M4.8 20a7.2 7.2 0 0 1 14.4 0"/>',
  people: '<circle cx="9" cy="8.5" r="3.4"/><path d="M2.8 19.5a6.2 6.2 0 0 1 12.4 0"/><path d="M16 5.6a3.2 3.2 0 0 1 0 6.1M18.2 14.2a6 6 0 0 1 3 5.3"/>',
  calendar: '<rect x="4" y="5.5" width="16" height="15" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  phone: '<path d="M6.6 3.8h2.6l1.6 4.2-2 1.3a10.6 10.6 0 0 0 5.9 5.9l1.3-2 4.2 1.6v2.6a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 6a2 2 0 0 1 2-2.2z"/>',
  mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="m4.5 7 7.5 6 7.5-6"/>',
  chat: '<path d="M20.5 11.6a8.4 8.4 0 0 1-12.4 7.4L3.5 20.5l1.6-4.3a8.4 8.4 0 1 1 15.4-4.6z"/>',
  sparkle: '<path d="M12 3.5v4M12 16.5v4M3.5 12h4M16.5 12h4M6 6l2.6 2.6M15.4 15.4 18 18M6 18l2.6-2.6M15.4 8.6 18 6"/>',
  sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  home: '<path d="M4 11 12 4.5l8 6.5"/><path d="M6 9.5v10h12v-10"/>',
  exit: '<path d="M13.5 4.5H7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h6.5"/><path d="M10 12h10.5M17 8.5l3.5 3.5-3.5 3.5"/>',
  building: '<path d="M4.5 20.5V6.8L12 3.5l7.5 3.3v13.7M3 20.5h18M9 20.5v-4h6v4M8.5 9.5h1M14.5 9.5h1M8.5 13h1M14.5 13h1"/>',
  warn: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.2v.1"/>',
  gift: '<rect x="4" y="9" width="16" height="11" rx="1.8"/><path d="M3 9h18M12 9v11M12 9S9.8 3.8 7.4 5.2C5.6 6.3 8 9 12 9zM12 9s2.2-5.2 4.6-3.8C18.4 6.3 16 9 12 9z"/>',
  install: '<rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M12 7.5v7M9 11.5l3 3 3-3"/>',
};

export function icon(name, size = 22, sw = 1.9) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
}

// ───────────────────────────────────────────── Logotipo
export function markSVG(cls = 'mark', label = 'Gutiérrez') {
  const r = BRAND.mark.rules.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="#B87333"/>`).join('');
  return `<svg class="${cls}" viewBox="0 0 200 200" role="img" aria-label="${esc(label)}"><rect width="200" height="200" rx="${BRAND.mark.rx}" fill="#0C3C4F"/><path d="${BRAND.mark.g}" fill="#F7F3EA"/>${r}</svg>`;
}
export function wordmarkSVG(cls = 'wm') {
  const w = BRAND.wordmark;
  return `<svg class="${cls}" viewBox="0 0 ${w.w} ${w.h}" role="img" aria-label="Consultoría Fiscal y Financiera Gutiérrez"><path class="w" d="${w.word}"/><path class="s" d="${w.sub}"/></svg>`;
}

// ───────────────────────────────────────────── Háptica
let hapticEl = null;
export function haptic(kind = 'light') {
  try { if (navigator.vibrate) navigator.vibrate(kind === 'success' ? [12, 60, 12] : kind === 'warn' ? [20, 40, 20] : 8); } catch { /* opcional */ }
  try {
    hapticEl = hapticEl || document.querySelector('#haptic');
    if (hapticEl) hapticEl.click(); // iOS 18+: alternar un switch produce una vibración ligera
  } catch { /* opcional */ }
}

// ───────────────────────────────────────────── Animación de cifras
export function countTo(node, to, fmt, from = 0, ms = 650) {
  if (!node) return;
  if (reduceMotion() || from === to) { node.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = (t) => {
    const p = Math.min((t - t0) / ms, 1);
    const e = 1 - (1 - p) ** 3;
    node.textContent = fmt(from + (to - from) * e);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function afterTransition(node, fn, ms = 560) {
  let done = false;
  const end = () => { if (!done) { done = true; fn(); } };
  node.addEventListener('transitionend', (e) => { if (e.target === node) end(); }, { once: true });
  setTimeout(end, ms);
}

// ───────────────────────────────────────────── Navegación (pila de pantallas)
const stack = [];
let navRoot = null;
let useHistory = false;

export function initNav(root) {
  navRoot = root;
  try { useHistory = window.top === window && !!history.pushState; } catch { useHistory = false; }
  if (useHistory) {
    history.replaceState({ depth: 0 }, '');
    window.addEventListener('popstate', (e) => {
      const depth = e.state && typeof e.state.depth === 'number' ? e.state.depth : 0;
      if (topLayer()) { closeTopLayer(); if (stack.length - 1 > depth) history.pushState({ depth: stack.length - 1 }, ''); return; }
      while (stack.length - 1 > depth) pop({ fromHistory: true });
    });
  }
}

export const current = () => stack[stack.length - 1];
export const screens = () => stack.slice();

/** screen = { el, update?, onShow? } */
export function push(screen, { animate = true } = {}) {
  const prev = current();
  const node = screen.el;
  node.classList.add('screen');
  if (!node.querySelector(':scope > .shade')) node.insertAdjacentHTML('beforeend', '<div class="shade"></div>');
  if (prev && animate && !reduceMotion()) {
    node.style.transform = 'translateX(100%)';
    navRoot.appendChild(node);
    node.getBoundingClientRect();
    node.classList.add('anim', 'entering');
    prev.el.classList.add('anim');
    requestAnimationFrame(() => {
      node.style.transform = 'translateX(0)';
      prev.el.style.transform = 'translateX(-28%)';
      prev.el.classList.add('covered');
    });
    afterTransition(node, () => node.classList.remove('entering'));
  } else {
    navRoot.appendChild(node);
    if (prev) { prev.el.style.transform = 'translateX(-28%)'; prev.el.classList.add('covered'); }
  }
  if (prev) prev.el.inert = true;
  stack.push(screen);
  if (useHistory && prev) history.pushState({ depth: stack.length - 1 }, '');
  if (stack.length > 1) enableEdgeSwipe(screen);
  screen.onShow && screen.onShow();
}

export function pop({ fromHistory = false, animate = true } = {}) {
  if (stack.length < 2) return;
  const top = stack.pop();
  const prev = current();
  prev.el.inert = false;
  prev.update && prev.update();
  const finish = () => top.el.remove();
  if (animate && !reduceMotion()) {
    top.el.classList.add('anim');
    prev.el.classList.add('anim');
    requestAnimationFrame(() => {
      top.el.style.transform = 'translateX(100%)';
      prev.el.style.transform = '';
      prev.el.classList.remove('covered');
    });
    afterTransition(top.el, finish);
  } else {
    prev.el.style.transform = '';
    prev.el.classList.remove('covered');
    finish();
  }
  if (useHistory && !fromHistory) {
    try { history.back(); } catch { /* sin historial */ }
  }
}

/** Regresa una pantalla (por historial si está disponible, para que el gesto del navegador coincida). */
export function back() {
  if (stack.length < 2) return;
  if (useHistory) history.back(); else pop();
}

/** Regresa al inicio de un solo paso. */
export function popToRoot() {
  const n = stack.length - 1;
  if (n <= 0) return;
  while (stack.length > 2) stack.splice(stack.length - 2, 1)[0].el.remove();
  pop({ fromHistory: true });
  if (useHistory) { try { history.go(-n); } catch { /* sin historial */ } }
}

// Gesto de borde izquierdo para regresar (como en iOS)
function enableEdgeSwipe(screen) {
  const node = screen.el;
  let start = null;
  node.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || e.clientX > 24 || current() !== screen || topLayer()) return;
    start = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, active: false };
  });
  node.addEventListener('pointermove', (e) => {
    if (!start || e.pointerId !== start.id) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (!start.active) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { start = null; return; }
      if (dx < 10) return;
      start.active = true;
      node.setPointerCapture(e.pointerId);
      node.classList.remove('anim');
      stack[stack.length - 2].el.classList.remove('anim');
    }
    const w = node.clientWidth;
    const x = Math.max(0, Math.min(dx, w));
    node.style.transform = `translateX(${x}px)`;
    const prev = stack[stack.length - 2];
    prev.el.style.transform = `translateX(${-28 + (x / w) * 28}%)`;
  });
  const end = (e) => {
    if (!start || e.pointerId !== start.id) return;
    const s = start;
    start = null;
    if (!s.active) return;
    const dx = e.clientX - s.x;
    const v = dx / Math.max(performance.now() - s.t, 1);
    const prev = stack[stack.length - 2];
    node.classList.add('anim');
    prev.el.classList.add('anim');
    if (dx > node.clientWidth * 0.35 || v > 0.6) {
      haptic();
      back();
    } else {
      requestAnimationFrame(() => {
        node.style.transform = 'translateX(0)';
        prev.el.style.transform = 'translateX(-28%)';
      });
    }
  };
  node.addEventListener('pointerup', end);
  node.addEventListener('pointercancel', end);
}

/** Barra de navegación que se vuelve translúcida al desplazar (título grande de iOS). */
export function bindLargeTitle(screenEl) {
  const scroller = screenEl.querySelector('.scroll');
  const bar = screenEl.querySelector('.navbar');
  const title = screenEl.querySelector('.large-title');
  if (!scroller || !bar) return;
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = scroller.scrollTop;
      const limit = title ? title.offsetTop + title.offsetHeight - bar.offsetHeight : 4;
      bar.classList.toggle('scrolled', y > Math.max(limit, 4));
      if (title && !reduceMotion()) title.style.transform = y < 0 ? `scale(${1 + Math.min(-y / 700, 0.08)})` : '';
    });
  };
  scroller.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

// ───────────────────────────────────────────── Capas: hojas y hojas de acciones
const layers = [];
export const topLayer = () => layers[layers.length - 1];

function layersRoot() { return document.getElementById('layers'); }

function setBehind() {
  const sheetOpen = layers.some((l) => l.kind === 'sheet');
  document.body.classList.toggle('sheet-open', sheetOpen);
  const app = document.getElementById('app');
  if (app) app.inert = layers.length > 0;
  layers.forEach((l, i) => { l.node.inert = i !== layers.length - 1; });
}

export function closeTopLayer(result) {
  const l = topLayer();
  if (l) l.close(result);
}

/**
 * Hoja modal tipo iOS.
 * opts: { title, left: {label, act}, right: {label, strong, disabled}, body (html), foot (html),
 *         onRight(sheet), onMount(sheet), isDirty(), onClose() }
 */
export function openSheet(opts) {
  const node = el(`<div class="layer" role="dialog" aria-modal="true" aria-label="${esc(opts.title || '')}">
    <div class="backdrop"></div>
    <div class="sheet">
      <div class="sheet-head">
        <div class="grabber" aria-hidden="true"></div>
        <div class="nav-l">${opts.left === false ? '' : `<button class="nav-btn" data-sheet="cancel">${esc(opts.left?.label || 'Cancelar')}</button>`}</div>
        <div class="nav-t">${esc(opts.title || '')}</div>
        <div class="nav-r">${opts.right ? `<button class="nav-btn ${opts.right.strong === false ? '' : 'strong'}" data-sheet="ok">${esc(opts.right.label)}</button>` : ''}</div>
      </div>
      <div class="sheet-body">${opts.body || ''}</div>
      ${opts.foot ? `<div class="sheet-foot">${opts.foot}</div>` : ''}
    </div>
  </div>`);
  const sheetEl = node.querySelector('.sheet');
  const api = {
    kind: 'sheet', node, el: sheetEl, body: node.querySelector('.sheet-body'),
    okBtn: node.querySelector('[data-sheet="ok"]'),
    closed: false,
    close(result) {
      if (api.closed) return;
      api.closed = true;
      node.classList.remove('open');
      const i = layers.indexOf(api);
      if (i > -1) layers.splice(i, 1);
      setBehind();
      sheetEl.style.transform = '';
      afterTransition(sheetEl, () => node.remove(), 520);
      opts.onClose && opts.onClose(result);
    },
    async tryClose() {
      if (opts.isDirty && opts.isDirty()) {
        const r = await actionSheet({
          actions: [{ label: 'Descartar cambios', style: 'destructive', value: 'discard' }],
          cancel: 'Seguir editando',
        });
        if (r !== 'discard') { sheetEl.style.transform = ''; return; }
      }
      api.close();
    },
  };
  layersRoot().appendChild(node);
  layers.push(api);
  setBehind();
  node.getBoundingClientRect();
  requestAnimationFrame(() => node.classList.add('open'));

  node.querySelector('.backdrop').addEventListener('click', () => api.tryClose());
  node.querySelector('[data-sheet="cancel"]')?.addEventListener('click', () => api.tryClose());
  api.okBtn?.addEventListener('click', () => opts.onRight && opts.onRight(api));
  node.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.tryClose(); });
  dragToDismiss(api);
  opts.onMount && opts.onMount(api);
  return api;
}

function dragToDismiss(api) {
  const sheetEl = api.el;
  const head = sheetEl.querySelector('.sheet-head');
  const body = api.body;
  let s = null;
  const startDrag = (e, fromBody) => {
    if (e.button > 0) return;
    if (fromBody && body.scrollTop > 0) return;
    s = { y: e.clientY, t: performance.now(), id: e.pointerId, active: false, fromBody };
  };
  head.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) startDrag(e, false); });
  body.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || e.target.closest('input, select, textarea, button, .seg, .stepper, .swipe')) return;
    startDrag(e, true);
  });
  const move = (e) => {
    if (!s || e.pointerId !== s.id) return;
    const dy = e.clientY - s.y;
    if (!s.active) {
      if (dy < 8) { if (s.fromBody && dy < -4) s = null; return; }
      if (s.fromBody && body.scrollTop > 0) { s = null; return; }
      s.active = true;
      sheetEl.classList.add('dragging');
      try { sheetEl.setPointerCapture(e.pointerId); } catch { /* opcional */ }
    }
    const y = dy > 0 ? dy : dy / 4;
    sheetEl.style.transform = `translateY(${y}px)`;
  };
  const end = (e) => {
    if (!s || e.pointerId !== s.id) return;
    const st = s;
    s = null;
    sheetEl.classList.remove('dragging');
    if (!st.active) return;
    const dy = e.clientY - st.y;
    const v = dy / Math.max(performance.now() - st.t, 1);
    if (dy > 140 || v > 0.7) {
      api.tryClose();
    } else {
      sheetEl.style.transform = '';
    }
  };
  sheetEl.addEventListener('pointermove', move);
  sheetEl.addEventListener('pointerup', end);
  sheetEl.addEventListener('pointercancel', end);
}

/** Hoja de acciones (UIAlertController .actionSheet). Devuelve el value elegido o null. */
export function actionSheet({ title = '', message = '', actions = [], cancel = 'Cancelar' }) {
  return new Promise((resolve) => {
    const head = title || message ? `<div class="as-head">${title ? `<b>${esc(title)}</b>` : ''}${esc(message)}</div>` : '';
    const node = el(`<div class="layer" role="alertdialog" aria-modal="true">
      <div class="backdrop"></div>
      <div class="action">
        <div class="as-group">${head}${actions.map((a, i) => `<button class="as-btn ${a.style || ''}" data-i="${i}">${esc(a.label)}</button>`).join('')}</div>
        <button class="as-btn cancel" data-i="-1">${esc(cancel)}</button>
      </div>
    </div>`);
    const api = {
      kind: 'action', node,
      close(v = null) {
        node.classList.remove('open');
        const i = layers.indexOf(api);
        if (i > -1) layers.splice(i, 1);
        setBehind();
        setTimeout(() => node.remove(), 480);
        resolve(v);
      },
    };
    layersRoot().appendChild(node);
    layers.push(api);
    setBehind();
    node.getBoundingClientRect();
    requestAnimationFrame(() => node.classList.add('open'));
    node.querySelector('.backdrop').addEventListener('click', () => api.close(null));
    node.addEventListener('click', (e) => {
      const b = e.target.closest('[data-i]');
      if (!b) return;
      const i = +b.dataset.i;
      haptic();
      api.close(i < 0 ? null : (actions[i].value ?? i));
    });
    node.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.close(null); });
    setTimeout(() => node.querySelector('.as-btn')?.focus({ preventScroll: true }), 60);
  });
}

// ───────────────────────────────────────────── Avisos
export function hud(text) {
  const node = el(`<div class="hud" role="status"><svg class="ck" width="54" height="54" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>${esc(text)}</div>`);
  document.body.appendChild(node);
  requestAnimationFrame(() => node.classList.add('show'));
  setTimeout(() => { node.classList.remove('show'); setTimeout(() => node.remove(), 400); }, 1100);
}

let toastNode = null;
let toastTimer = null;
export function toast(text, { action, onAction, ms = 4500 } = {}) {
  if (toastNode) toastNode.remove();
  clearTimeout(toastTimer);
  const node = el(`<div class="toast" role="status"><span>${esc(text)}</span>${action ? `<button>${esc(action)}</button>` : ''}</div>`);
  toastNode = node;
  document.body.appendChild(node);
  requestAnimationFrame(() => node.classList.add('show'));
  const hide = () => { node.classList.remove('show'); setTimeout(() => node.remove(), 350); if (toastNode === node) toastNode = null; };
  node.querySelector('button')?.addEventListener('click', () => { haptic(); hide(); onAction && onAction(); });
  toastTimer = setTimeout(hide, ms);
}

// ───────────────────────────────────────────── Deslizar para eliminar
export function swipeToDelete(wrap, onDelete) {
  const row = wrap.querySelector(':scope > .row');
  const btn = wrap.querySelector(':scope > .swipe-del');
  const W = 96;
  let s = null;
  let openX = 0;
  let idle = 0;
  // El fondo rojo solo aparece mientras la fila está desplazada (evita un filo rojo en las esquinas)
  const setX = (x) => {
    row.style.transform = x ? `translateX(${x}px)` : '';
    clearTimeout(idle);
    if (x) wrap.classList.add('swiping');
    else idle = setTimeout(() => wrap.classList.remove('swiping'), 380);
  };
  const close = () => { openX = 0; setX(0); };
  wrap.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || e.target.closest('.swipe-del')) return;
    s = { x: e.clientX, y: e.clientY, id: e.pointerId, active: false, base: openX, t: performance.now() };
  });
  wrap.addEventListener('pointermove', (e) => {
    if (!s || e.pointerId !== s.id) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (!s.active) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { s = null; return; }
      if (Math.abs(dx) < 10) return;
      s.active = true;
      wrap.classList.add('dragging');
      try { wrap.setPointerCapture(e.pointerId); } catch { /* opcional */ }
    }
    let x = s.base + dx;
    if (x > 0) x = x / 5;
    if (x < -W) x = -W + (x + W) / 3;
    setX(x);
  });
  const end = (e) => {
    if (!s || e.pointerId !== s.id) return;
    const st = s;
    s = null;
    wrap.classList.remove('dragging');
    if (!st.active) return;
    wrap.dataset.swiped = '1';
    setTimeout(() => { delete wrap.dataset.swiped; }, 60);
    const dx = e.clientX - st.x;
    const v = dx / Math.max(performance.now() - st.t, 1);
    const x = st.base + dx;
    if (x < -W * 1.9 || (x < -W && v < -1.2)) { haptic('warn'); onDelete(); return; }
    if (x < -W / 2 || v < -0.5) { openX = -W; setX(-W); haptic(); } else close();
  };
  wrap.addEventListener('pointerup', end);
  wrap.addEventListener('pointercancel', end);
  btn.addEventListener('click', () => { haptic('warn'); onDelete(); });
  // Un toque en la fila abierta la cierra en lugar de abrirla
  row.addEventListener('click', (e) => {
    if (openX !== 0 || wrap.dataset.swiped) { e.stopPropagation(); e.preventDefault(); close(); }
  }, true);
  return { close };
}

/** Animación de salida de una fila (colapsa su altura). */
export function collapseRow(node, done) {
  if (reduceMotion()) { done(); return; }
  node.style.height = `${node.offsetHeight}px`;
  node.getBoundingClientRect();
  node.classList.add('removing');
  node.style.height = '0px';
  setTimeout(done, 330);
}

// ───────────────────────────────────────────── Teclado en iOS
export function trackKeyboard() {
  const vv = window.visualViewport;
  if (!vv) return;
  const update = () => {
    const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    document.documentElement.style.setProperty('--kb', `${kb > 80 ? kb : 0}px`);
  };
  vv.addEventListener('resize', update);
  vv.addEventListener('scroll', update);
  update();
}
