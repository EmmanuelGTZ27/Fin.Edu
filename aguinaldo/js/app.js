// App de aguinaldo — Consultoría Fiscal y Financiera Gutiérrez.
// Todo se calcula y se guarda en el dispositivo del cliente: no hay servidor.

import { FIRM, LEGAL } from './config.js';
import { BRAND } from './brand.js';
import { computeCalc, computeEmployee, daysToDeadline, PERIODS, exemptCap, umaFor, minWageFor } from './calc.js';
import { money, days, dateShort, periodShort, initials, parseMoney, moneyField, safeFilename, plural } from './format.js';
import * as store from './store.js';
import {
  esc, el, $, $$, icon, markSVG, wordmarkSVG, haptic, countTo, initNav, push, back, popToRoot, current, screens,
  bindLargeTitle, openSheet, actionSheet, hud, toast, swipeToDelete, collapseRow, trackKeyboard, topLayer, closeTopLayer,
} from './kit.js';

const S = { data: store.load(), downloads: null, downloadsReady: Promise.resolve(null) };
let IN_FRAME = true;
try { IN_FRAME = window.top !== window; } catch { IN_FRAME = true; }
const HAS_CLAUDE = (() => { try { return !!(window.claude && typeof window.claude.use === 'function'); } catch { return false; } })();
// Publicada con Google Apps Script: la página vive en un marco de *.googleusercontent.com
const IS_GAS = /(^|\.)googleusercontent\.com$/i.test(location.hostname);
const NOW = new Date();
const YEAR = NOW.getFullYear();

const save = () => store.save(S.data);
const findCalc = (id) => S.data.calcs.find((c) => c.id === id);
const HUES = [196, 24, 168, 212, 334, 42];
const hue = (s) => HUES[[...String(s || '')].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7) % HUES.length];
const chev = () => `<span class="chev">${icon('chev', 18, 2.2)}</span>`;
// En un marco (Apps Script, visor) los enlaces externos se abren en otra pestaña
const ext = () => (IN_FRAME ? 'target="_blank" rel="noopener"' : '');

// ───────────────────────────────────────────── Componentes pequeños
function stepperHTML(name, label) {
  return `<span class="stepper" data-step="${name}"><button type="button" data-d="-1" aria-label="Menos ${esc(label)}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 12h14"/></svg></button><i></i><button type="button" data-d="1" aria-label="Más ${esc(label)}">${icon('plus', 18, 2.4)}</button></span>`;
}
function bindStepper(root, name, { get, set, min, max }) {
  const st = $(`[data-step="${name}"]`, root);
  const [minus, plus] = $$('button', st);
  const sync = () => { minus.disabled = get() <= min; plus.disabled = get() >= max; };
  let timer = null;
  const bump = (d) => {
    const v = Math.min(max, Math.max(min, get() + d));
    if (v !== get()) { set(v); haptic(); }
    sync();
  };
  for (const b of [minus, plus]) {
    const d = +b.dataset.d;
    b.addEventListener('click', () => bump(d));
    b.addEventListener('pointerdown', () => {
      clearInterval(timer);
      let n = 0;
      timer = setInterval(() => { n++; if (n > 4) bump(d * (n > 14 ? 5 : 1)); }, 110);
    });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => clearInterval(timer));
  }
  sync();
  return sync;
}
/** Selector nativo con aspecto de botón de iOS (en el iPhone abre la rueda). */
function selectHTML(id, options, value, label) {
  const cur = options.find((o) => String(o.v) === String(value)) || options[0];
  return `<span class="pop"><span id="${id}-l">${esc(cur.label)}</span>${icon('chev', 14, 2.4)}<select id="${id}" aria-label="${esc(label)}">${options.map((o) =>
    `<option value="${esc(o.v)}" ${String(o.v) === String(value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select></span>`;
}
function bindSelect(root, id, options, onChange) {
  const s = $(`#${id}`, root);
  s.addEventListener('change', () => {
    const o = options.find((x) => String(x.v) === s.value);
    $(`#${id}-l`, root).textContent = o ? o.label : s.value;
    haptic();
    onChange(s.value);
  });
}
function dateField(id, value, { min, max } = {}) {
  return `<span class="datebtn ${value ? '' : 'empty-val'}" data-date="${id}"><span>${value ? esc(dateShort(value)) : 'Elegir fecha'}</span><input type="date" id="${id}" value="${esc(value || '')}" ${min ? `min="${min}"` : ''} ${max ? `max="${max}"` : ''} aria-label="Fecha"></span>`;
}
function bindDate(root, id, onChange) {
  const input = $(`#${id}`, root);
  const wrap = input.parentElement;
  const label = $('span', wrap);
  const sync = () => {
    label.textContent = input.value ? dateShort(input.value) : 'Elegir fecha';
    wrap.classList.toggle('empty-val', !input.value);
  };
  input.addEventListener('click', () => { try { input.showPicker && input.showPicker(); } catch { /* opcional */ } });
  input.addEventListener('change', () => { sync(); onChange(input.value); });
  input.addEventListener('input', () => { sync(); onChange(input.value); });
  return { input, sync };
}
function heroWatermark() {
  const r = BRAND.mark.rules.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}"/>`).join('');
  return `<svg class="hero-g" viewBox="0 0 200 200" aria-hidden="true"><path d="${BRAND.mark.g}"/>${r}</svg>`;
}

// ───────────────────────────────────────────── Pantalla de inicio
function deadlineHTML() {
  const d = daysToDeadline(YEAR, NOW);
  let title;
  let cls = '';
  if (d > 1) { title = `Faltan ${d} días`; cls = d <= 15 ? 'soon' : ''; }
  else if (d === 1) { title = 'Falta 1 día'; cls = 'soon'; }
  else if (d === 0) { title = 'Hoy vence el plazo'; cls = 'late'; }
  else { title = `Venció hace ${plural(-d, 'día', 'días')}`; cls = 'late'; }
  return `<section class="deadline" aria-label="Fecha límite de pago">
    <div class="cal" aria-hidden="true"><span class="cal-m">DIC</span><span class="cal-d">${LEGAL.deadlineDay}</span></div>
    <div><div class="dl-v ${cls}">${title}</div><div class="dl-s">El aguinaldo ${YEAR} se paga antes del ${LEGAL.deadlineDay} de diciembre.</div></div>
  </section>`;
}

function emptyArt() {
  return `<svg class="art" viewBox="0 0 120 96" aria-hidden="true">
    <rect x="22" y="10" width="76" height="78" rx="10" fill="var(--fill)"/>
    <rect x="30" y="4" width="60" height="78" rx="9" fill="var(--cell)" stroke="var(--sep)"/>
    <rect x="38" y="12" width="10" height="10" rx="2.6" fill="#0C3C4F"/>
    <rect x="51" y="15" width="24" height="4" rx="2" fill="var(--fill-2)"/>
    <rect x="39" y="31" width="30" height="5" rx="2.5" fill="var(--fill-2)"/>
    <rect x="39" y="42" width="42" height="5" rx="2.5" fill="var(--fill-2)"/>
    <rect x="39" y="53" width="36" height="5" rx="2.5" fill="var(--fill-2)"/>
    <rect x="52" y="66" width="29" height="2.2" rx="1.1" fill="#B87333"/><rect x="52" y="70" width="29" height="2.2" rx="1.1" fill="#B87333"/>
  </svg>`;
}

function homeHTML() {
  const calcs = [...S.data.calcs].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const list = calcs.length
    ? `<div class="group"><div class="group-h">Mis cálculos</div><div class="list">${calcs.map((c) => {
      const t = computeCalc(c);
      return `<div class="swipe" data-id="${esc(c.id)}">
        <button class="row with-avatar" data-act="open-calc" data-id="${esc(c.id)}">
          <span class="avatar biz">${esc(initials(c.business))}</span>
          <span class="row-main"><span class="row-title wrap">${esc(c.business)}</span>
            <span class="row-line"><span class="row-sub">${c.year} · ${plural(t.count, 'trabajador', 'trabajadores')}</span><span class="row-amt">${money(t.total)}</span></span></span>
          ${chev()}
        </button>
        <button class="swipe-del" aria-label="Eliminar ${esc(c.business)}">${icon('trash', 20)}Eliminar</button>
      </div>`;
    }).join('')}</div></div>`
    : `<div class="empty">${emptyArt()}<h3>Aún no tienes cálculos</h3><p>Registra tu negocio y a tus trabajadores: la app calcula el aguinaldo de cada uno y arma el PDF.</p><button class="link" data-act="example">Ver un ejemplo</button></div>`;

  const persistNote = store.isPersistent() ? '' : `<div class="note warn"><span class="ni">${icon('warn', 18)}</span><div><b>Este navegador no guarda datos.</b> Tus cálculos se borrarán al cerrar: descarga el PDF antes de salir.</div></div>`;

  return `
    <div class="brandbar">${markSVG('mark')}${wordmarkSVG('wm')}</div>
    <h1 class="large-title">Aguinaldo</h1>
    <p class="subtitle">Calcula el aguinaldo de tus trabajadores y descarga el PDF listo para firmar.</p>
    ${deadlineHTML()}
    <div class="cta"><button class="btn brand" data-act="new-calc">${icon('plus', 20, 2.4)}Nuevo cálculo</button></div>
    ${list}
    ${persistNote}
    <p class="privacy">${icon('lock', 14, 2.2)}<span>Tus datos se guardan solo en este dispositivo. Nadie más los ve.</span></p>`;
}

// ───────────────────────────────────────────── Tema: blanco por defecto, oscuro con el botón
const theme = () => (S.data.prefs.theme === 'dark' ? 'dark' : 'light');
function applyTheme() {
  const t = theme();
  document.documentElement.dataset.theme = t;
  document.querySelectorAll('meta[name="theme-color"][media]').forEach((x) => x.remove());
  let m = document.querySelector('meta[name="theme-color"]');
  if (!m) { m = document.createElement('meta'); m.name = 'theme-color'; document.head.appendChild(m); }
  m.content = t === 'dark' ? '#000000' : '#F2F2F7';
  document.querySelectorAll('[data-act="theme"]').forEach((b) => { b.innerHTML = icon(t === 'dark' ? 'sun' : 'moon', 23); b.setAttribute('aria-label', t === 'dark' ? 'Poner en blanco' : 'Poner en oscuro'); });
}
const themeBtn = () => `<button class="nav-btn icon-btn" data-act="theme" aria-label="${theme() === 'dark' ? 'Poner en blanco' : 'Poner en oscuro'}">${icon(theme() === 'dark' ? 'sun' : 'moon', 23)}</button>`;

function HomeScreen() {
  const node = el(`<section aria-label="Inicio">
    <header class="navbar"><div class="nav-l">${themeBtn()}</div><div class="nav-t">Aguinaldo</div>
      <div class="nav-r"><button class="nav-btn icon-btn" data-act="info" aria-label="Cómo se calcula">${icon('info', 24)}</button></div></header>
    <div class="scroll"><div class="content"></div></div>
  </section>`);
  const content = $('.content', node);
  const render = () => {
    content.innerHTML = homeHTML();
    $$('.swipe', content).forEach((w) => swipeToDelete(w, () => removeCalc(w.dataset.id, w)));
  };
  render();
  bindLargeTitle(node);
  return { el: node, kind: 'home', update: render };
}

function removeCalc(id, rowNode) {
  const i = S.data.calcs.findIndex((c) => c.id === id);
  if (i < 0) return;
  const [calc] = S.data.calcs.splice(i, 1);
  save();
  const done = () => current().update();
  if (rowNode) collapseRow(rowNode, done); else done();
  toast(`Se eliminó “${calc.business}”`, {
    action: 'Deshacer',
    onAction: () => { S.data.calcs.splice(i, 0, calc); save(); current().update(); },
  });
}

// ───────────────────────────────────────────── Pantalla del cálculo
function CalcScreen(id) {
  const node = el(`<section class="has-toolbar" aria-label="Cálculo">
    <header class="navbar">
      <div class="nav-l"><button class="nav-btn back" data-act="back">${icon('back', 24, 2.3)}Inicio</button></div>
      <div class="nav-t"></div>
      <div class="nav-r"><button class="nav-btn icon-btn" data-act="calc-menu" data-id="${esc(id)}" aria-label="Más opciones">${icon('more', 25)}</button></div>
    </header>
    <div class="scroll"><div class="content"></div></div>
    <footer class="toolbar"><button class="btn brand" data-act="pdf" data-id="${esc(id)}">${icon('download', 20)}Descargar PDF</button></footer>
  </section>`);
  const content = $('.content', node);
  let shown = null;
  const scr = { el: node, kind: 'calc', id, update: () => render(true) };

  function render(animate) {
    const c = findCalc(id);
    if (!c) { if (current() === scr) back(); return; }
    const t = computeCalc(c);
    $('.nav-t', node).textContent = c.business;
    const rows = t.rows.map(({ emp, r }) => {
      const sub = r.valid
        ? `Desde ${esc(dateShort(emp.start))}${emp.end ? ` · baja ${esc(dateShort(emp.end))}` : ''}`
        : esc(r.errors[0]);
      const note = r.valid && r.prev ? `<span class="row-note">Incluye ${money(r.prev.amount)} pendiente de ${r.prev.year}</span>` : '';
      return `<div class="swipe" data-eid="${esc(emp.id)}">
        <button class="row with-avatar" data-act="edit-emp" data-id="${esc(c.id)}" data-eid="${esc(emp.id)}">
          <span class="avatar" style="--h:${hue(emp.name)}">${esc(initials(emp.name))}</span>
          <span class="row-main"><span class="row-title wrap">${esc(emp.name || 'Sin nombre')}</span>
            <span class="row-line"><span class="row-sub ${r.valid ? '' : 'warn'}">${sub}</span><span class="row-amt ${r.valid ? '' : 'muted'}">${r.valid ? money(r.amount) : 'Incompleto'}</span></span>${note}</span>
          ${chev()}
        </button>
        <button class="swipe-del" aria-label="Eliminar ${esc(emp.name)}">${icon('trash', 20)}Eliminar</button>
      </div>`;
    }).join('');
    const people = t.count > t.validCount
      ? `${t.validCount} de ${plural(t.count, 'trabajador', 'trabajadores')}`
      : plural(t.validCount, 'trabajador', 'trabajadores');
    content.innerHTML = `
      <h1 class="large-title">${esc(c.business)}</h1>
      <section class="hero" aria-label="Total">
        ${heroWatermark()}
        <div class="hero-k">Total de aguinaldo</div>
        <div class="hero-amount" data-total>${money(t.total)}</div>
        <div class="rule2" aria-hidden="true"></div>
        <div class="hero-s">${people} · ${days(c.days)} días · ${c.year}</div>
      </section>
      <div class="group">
        <div class="group-h">Trabajadores</div>
        <div class="list">${rows}
          <button class="row add" data-act="add-emp" data-id="${esc(c.id)}"><span class="plus">${icon('plus', 18, 2.6)}</span>Agregar trabajador</button>
        </div>
        ${t.count ? '' : '<div class="group-f">Agrega a cada trabajador con su fecha de ingreso y su salario.</div>'}
      </div>
      <div class="group"><div class="list">
        <button class="row" data-act="edit-calc" data-id="${esc(c.id)}"><span class="row-label">Datos del negocio</span><span class="row-value muted">${esc(c.rfc || '')}</span>${chev()}</button>
      </div></div>
      <div class="group"><div class="list">
        <button class="row go" data-act="exit-new">${icon('exit', 20, 2)}Salir y abrir nueva solicitud</button>
      </div><div class="group-f">Este cálculo queda guardado en Inicio.</div></div>`;
    $$('.swipe', content).forEach((w) => swipeToDelete(w, () => removeEmp(c, w.dataset.eid, w)));
    const totalNode = $('[data-total]', content);
    if (animate && shown !== null && shown !== t.total) countTo(totalNode, t.total, money, shown);
    else if (!animate && shown === null) countTo(totalNode, t.total, money, 0, 800);
    shown = t.total;
    const pdfBtn = $('[data-act="pdf"]', node);
    if (!pdfBtn.classList.contains('busy')) pdfBtn.disabled = t.validCount === 0;
    if (t.validCount) preloadPdf();
  }
  render(false);
  bindLargeTitle(node);
  return scr;
}

function removeEmp(calc, eid, rowNode) {
  const i = calc.employees.findIndex((e) => e.id === eid);
  if (i < 0) return;
  const [emp] = calc.employees.splice(i, 1);
  calc.updatedAt = Date.now();
  save();
  collapseRow(rowNode, () => current().update());
  toast(`Se eliminó a ${emp.name || 'trabajador'}`, {
    action: 'Deshacer',
    onAction: () => { calc.employees.splice(i, 0, emp); save(); current().update(); },
  });
}

// ───────────────────────────────────────────── Hoja: nuevo / editar cálculo
function openCalcSheet(calc) {
  const isNew = !calc;
  const st = {
    business: calc?.business || '',
    rfc: calc?.rfc || '',
    year: calc?.year || YEAR,
    days: calc?.days || LEGAL.minAguinaldoDays,
  };
  const initial = JSON.stringify(st);
  const years = [YEAR - 1, YEAR, YEAR + 1];
  if (!years.includes(st.year)) years.unshift(st.year);
  const yearOpts = years.map((y) => ({ v: y, label: String(y) }));
  const body = `
    <div class="group"><div class="list">
      <div class="field" data-f="business"><input class="input" id="f-business" placeholder="Nombre del negocio" autocapitalize="words" autocomplete="organization" enterkeyhint="next" maxlength="90" value="${esc(st.business)}"></div>
      <div class="field"><input class="input" id="f-rfc" placeholder="RFC (opcional)" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="13" enterkeyhint="done" value="${esc(st.rfc)}"></div>
    </div></div>
    <div class="group"><div class="list">
      <div class="field"><span class="lbl">Días de aguinaldo<small id="days-hint"></small></span><span class="stepval" id="days-val">${st.days}</span>${stepperHTML('days', 'días')}</div>
      <div class="field"><span class="lbl">Año</span>${selectHTML('f-year', yearOpts, st.year, 'Año del aguinaldo')}</div>
    </div><div class="group-f">La ley pide como mínimo 15 días de salario. Si tu negocio da más, súbelos aquí.</div></div>`;

  openSheet({
    title: isNew ? 'Nuevo cálculo' : 'Datos del negocio',
    right: { label: isNew ? 'Crear' : 'Guardar' },
    body,
    isDirty: () => JSON.stringify(st) !== initial,
    onMount(sh) {
      const b = sh.body;
      const name = $('#f-business', b);
      const rfc = $('#f-rfc', b);
      const hint = $('#days-hint', b);
      const syncHint = () => { hint.textContent = st.days === LEGAL.minAguinaldoDays ? 'Mínimo de ley' : `${st.days - LEGAL.minAguinaldoDays} más que el mínimo`; };
      name.addEventListener('input', () => { st.business = name.value; });
      rfc.addEventListener('input', () => { rfc.value = rfc.value.toUpperCase().replace(/[^A-ZÑ&0-9]/g, ''); st.rfc = rfc.value; });
      name.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); rfc.focus(); } });
      rfc.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); rfc.blur(); } });
      bindSelect(b, 'f-year', yearOpts, (v) => { st.year = +v; });
      bindStepper(b, 'days', {
        get: () => st.days, set: (v) => { st.days = v; $('#days-val', b).textContent = v; syncHint(); }, min: LEGAL.minAguinaldoDays, max: 365,
      });
      syncHint();
      if (isNew && window.matchMedia('(pointer: fine)').matches) setTimeout(() => name.focus(), 450);
    },
    onRight(sh) {
      st.business = st.business.trim().replace(/\s+/g, ' ');
      if (!st.business) {
        const f = $('[data-f="business"]', sh.body);
        f.classList.remove('invalid'); void f.offsetWidth; f.classList.add('invalid');
        haptic('warn');
        $('#f-business', sh.body).focus();
        return;
      }
      if (isNew) {
        const c = { id: store.uid('c'), ...st, employees: [], createdAt: Date.now(), updatedAt: Date.now() };
        S.data.calcs.push(c);
        save();
        sh.close();
        haptic('success');
        current().update();
        setTimeout(() => push(CalcScreen(c.id)), 260);
      } else {
        Object.assign(calc, st, { updatedAt: Date.now() });
        save();
        sh.close();
        haptic('success');
        screens().forEach((s) => s.update && s.update());
      }
    },
  });
}

// ───────────────────────────────────────────── Hoja: trabajador
function openEmpSheet(calc, emp) {
  const isNew = !emp;
  const st = {
    name: emp?.name || '',
    position: emp?.position || '',
    start: emp?.start || '',
    salary: emp ? Number(emp.salary) || '' : '',
    period: emp?.period || S.data.prefs.period || 'quincenal',
    absences: emp?.absences || 0,
    hasEnd: !!emp?.end,
    end: emp?.end || '',
    prevPending: !!emp?.prevPending,
    prevSalary: emp?.prevSalary ? Number(emp.prevSalary) || '' : '',
  };
  const initial = JSON.stringify(st);
  const y = calc.year;
  const py = y - 1;
  // El aguinaldo pendiente solo aplica si entró antes del año que se calcula
  const prevApplies = () => !!st.start && st.start < `${y}-01-01`;
  const periodOpts = Object.entries(PERIODS).map(([k, p]) => ({ v: k, label: p.label }));
  const optional = !!(st.position || st.absences || st.hasEnd);
  const body = `
    <div class="live" id="live" aria-live="polite"><div class="live-k" id="live-k">Aguinaldo ${y}</div><div class="live-v num" id="live-v">$0.00</div><div class="live-s" id="live-s">Completa los datos</div></div>
    <div class="group"><div class="list">
      <div class="field" data-f="name"><input class="input" id="e-name" placeholder="Nombre del trabajador" autocapitalize="words" autocomplete="off" enterkeyhint="next" maxlength="80" value="${esc(st.name)}"></div>
      <div class="field" data-f="start"><span class="lbl">Fecha de ingreso</span>${dateField('e-start', st.start, { min: '1950-01-01', max: `${y}-12-31` })}</div>
      <div class="field" data-f="salary"><span class="money"><span class="cur">$</span><input class="input" id="e-salary" inputmode="decimal" placeholder="Salario" autocomplete="off" enterkeyhint="done" value="${esc(moneyField(st.salary))}" aria-label="Salario"></span>${selectHTML('e-period', periodOpts, st.period, 'Cada cuánto se le paga')}</div>
    </div><div class="group-f" id="e-hint">Salario base, sin horas extra ni bonos.</div></div>
    <div class="group" id="prev-group" ${prevApplies() ? '' : 'hidden'}><div class="list">
      <div class="field"><label class="lbl wrap" for="e-prev">Aguinaldo pendiente de ${py}<small>Actívalo solo si no se le pagó en diciembre de ${py}. Se suma la parte proporcional.</small></label><input type="checkbox" class="switch" id="e-prev" role="switch" ${st.prevPending ? 'checked' : ''}></div>
      <div class="field" id="prev-sal-row" ${st.prevPending ? '' : 'hidden'}><span class="lbl wrap">Salario en ${py}<small id="prev-sal-sub"></small></span><span class="pm"><span class="cur">$</span><input class="input" id="e-prev-salary" inputmode="decimal" autocomplete="off" enterkeyhint="done" placeholder="${esc(moneyField(st.salary) || '0.00')}" value="${esc(moneyField(st.prevSalary))}" aria-label="Salario en ${py}"></span></div>
    </div><div class="group-f" id="prev-hint" ${st.prevPending ? '' : 'hidden'}></div></div>
    <button class="disclose" id="adv-btn" aria-expanded="${optional}" aria-controls="adv"><span>Más datos (opcional)</span>${icon('chev', 16, 2.4)}</button>
    <div class="collapse ${optional ? 'open' : ''}" id="adv"><div>
      <div class="group"><div class="list">
        <div class="field"><input class="input" id="e-pos" placeholder="Puesto" autocapitalize="sentences" autocomplete="off" enterkeyhint="done" maxlength="60" value="${esc(st.position)}"></div>
        <div class="field"><span class="lbl">Faltas<small>Días sin justificar que se descuentan</small></span><span class="stepval" id="abs-val">${st.absences}</span>${stepperHTML('abs', 'faltas')}</div>
        <div class="field"><label class="lbl" for="e-hasend">Dejó de trabajar en ${y}</label><input type="checkbox" class="switch" id="e-hasend" role="switch" ${st.hasEnd ? 'checked' : ''}></div>
        <div class="field" id="end-row" data-f="end" ${st.hasEnd ? '' : 'hidden'}><span class="lbl">Fecha de baja</span>${dateField('e-end', st.end, { min: `${y}-01-01`, max: `${y}-12-31` })}</div>
      </div><div class="group-f">Vacaciones, descansos e incapacidades por maternidad o riesgo de trabajo cuentan como días trabajados.</div></div>
    </div></div>
    ${isNew ? '' : `<div class="group"><div class="list"><button class="row danger" id="e-del">Eliminar trabajador</button></div></div>`}`;

  const toEmp = () => {
    const prev = st.prevPending && prevApplies();
    return {
      name: st.name.trim().replace(/\s+/g, ' '), position: st.position.trim(), start: st.start,
      salary: Number(st.salary) || 0, period: st.period, absences: st.absences, end: st.hasEnd ? st.end : null,
      prevPending: prev, prevSalary: prev && Number(st.prevSalary) > 0 ? Number(st.prevSalary) : null,
    };
  };

  openSheet({
    title: isNew ? 'Nuevo trabajador' : 'Editar trabajador',
    right: { label: 'Guardar' },
    body,
    foot: isNew ? '<button class="btn soft" id="save-next">Guardar y agregar otro</button>' : '',
    isDirty: () => JSON.stringify(st) !== initial,
    onMount(sh) {
      const b = sh.body;
      const root = sh.node;
      const name = $('#e-name', b);
      const pos = $('#e-pos', b);
      const sal = $('#e-salary', b);
      const liveV = $('#live-v', b);
      const liveS = $('#live-s', b);
      const liveK = $('#live-k', b);
      const live = $('#live', b);
      const prevGroup = $('#prev-group', b);
      const prevSw = $('#e-prev', b);
      const prevSal = $('#e-prev-salary', b);
      const prevHint = $('#prev-hint', b);
      const showPrev = (on) => { $('#prev-sal-row', b).hidden = !on; prevHint.hidden = !on; };
      const adv = $('#adv-btn', b);
      const setAdv = (open) => {
        adv.setAttribute('aria-expanded', String(open));
        $('#adv', b).classList.toggle('open', open);
      };
      let lastAmount = 0;
      const update = () => {
        const r = computeEmployee({ ...toEmp(), name: st.name.trim() || 'Vista previa' }, calc);
        const hintEl = $('#e-hint', b);
        const low = r.notes.some((n) => n.includes('mínimo'));
        const mw = minWageFor(y);
        if (low) hintEl.textContent = `Ojo: es menos que el salario mínimo ${mw.year} (${money(mw.value.general)} diarios).`;
        else if (r.sd > 0) hintEl.textContent = st.period === 'diario' ? `Salario diario: ${money(r.sd)}` : `Salario diario: ${money(r.sd)} (${PERIODS[st.period].noun} ÷ ${PERIODS[st.period].divisor})`;
        else hintEl.textContent = 'Salario base, sin horas extra ni bonos.';
        hintEl.classList.toggle('warn', low);
        live.classList.toggle('dim', !r.valid);
        liveK.textContent = r.prev ? `Aguinaldo ${y} + pendiente ${py}` : `Aguinaldo ${y}`;
        if (r.valid) {
          if (r.amount !== lastAmount) countTo(liveV, r.amount, money, lastAmount, 350);
          lastAmount = r.amount;
          // Periodo que se paga: del ingreso (o 1 de enero) al 31 de diciembre (o la baja)
          const absent = r.absences ? ` · ${plural(r.absences, 'falta', 'faltas')}` : '';
          liveS.innerHTML = r.prev
            ? `${esc(periodShort(r.from, r.to))}${absent} · <b>${money(r.ordinary)}</b><br>${esc(periodShort(r.prev.from, r.prev.to))} · <b>${money(r.prev.amount)}</b>`
            : `${esc(periodShort(r.from, r.to))}${absent} · ${days(r.propDays)} días de salario`;
        } else {
          liveV.textContent = money(0);
          lastAmount = 0;
          liveS.textContent = r.errors[0] || 'Completa los datos';
        }
        // Aguinaldo pendiente del año anterior
        prevGroup.hidden = !prevApplies();
        prevSal.placeholder = moneyField(st.salary) || '0.00';
        $('#prev-sal-sub', b).textContent = `${PERIODS[st.period].label}. Si era el mismo, déjalo vacío.`;
        if (st.prevPending && prevApplies()) {
          const p = r.prev;
          const pmw = minWageFor(py);
          const lowPrev = !!(p && p.ownSalary && p.belowMin);
          prevHint.textContent = !p
            ? 'Completa el salario para calcularlo.'
            : lowPrev
              ? `Ojo: es menos que el salario mínimo ${py} (${money(pmw.value.general)} diarios).`
              : `${periodShort(p.from, p.to)}: ${plural(p.worked, 'día', 'días')} trabajados = ${days(p.propDays)} días de salario → ${money(p.amount)}${p.ownSalary ? '' : ', con el salario actual'}.`;
          prevHint.classList.toggle('warn', lowPrev);
        }
      };
      name.addEventListener('input', () => { st.name = name.value; update(); });
      pos.addEventListener('input', () => { st.position = pos.value; });
      sal.addEventListener('input', () => { const n = parseMoney(sal.value); st.salary = Number.isFinite(n) ? n : ''; update(); });
      sal.addEventListener('blur', () => { if (st.salary) sal.value = moneyField(st.salary); });
      bindSelect(b, 'e-period', periodOpts, (v) => { st.period = v; update(); });
      name.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); name.blur(); } });
      pos.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); pos.blur(); } });
      sal.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); sal.blur(); } });
      const startD = bindDate(b, 'e-start', (v) => { st.start = v; const endIn = $('#e-end', b); endIn.min = v && v > `${y}-01-01` ? v : `${y}-01-01`; update(); });
      const endD = bindDate(b, 'e-end', (v) => { st.end = v; update(); });
      bindStepper(b, 'abs', { get: () => st.absences, set: (v) => { st.absences = v; $('#abs-val', b).textContent = v; update(); }, min: 0, max: 366 });
      prevSw.addEventListener('change', () => {
        st.prevPending = prevSw.checked;
        showPrev(st.prevPending);
        haptic();
        update();
      });
      prevSal.addEventListener('input', () => { const n = parseMoney(prevSal.value); st.prevSalary = Number.isFinite(n) && n > 0 ? n : ''; update(); });
      prevSal.addEventListener('blur', () => { if (st.prevSalary) prevSal.value = moneyField(st.prevSalary); });
      prevSal.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); prevSal.blur(); } });
      const hasEnd = $('#e-hasend', b);
      hasEnd.addEventListener('change', () => {
        st.hasEnd = hasEnd.checked;
        $('#end-row', b).hidden = !st.hasEnd;
        haptic();
        update();
      });
      adv.addEventListener('click', () => {
        const open = adv.getAttribute('aria-expanded') !== 'true';
        setAdv(open);
        haptic();
        if (open) setTimeout(() => $('#adv', b).scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 220);
      });
      $('#e-del', b)?.addEventListener('click', async () => {
        const r = await actionSheet({ message: `Se eliminará a ${emp.name || 'este trabajador'} de este cálculo.`, actions: [{ label: 'Eliminar trabajador', style: 'destructive', value: 'del' }] });
        if (r !== 'del') return;
        const i = calc.employees.indexOf(emp);
        if (i > -1) calc.employees.splice(i, 1);
        calc.updatedAt = Date.now();
        save();
        sh.close();
        current().update();
        toast(`Se eliminó a ${emp.name || 'trabajador'}`, { action: 'Deshacer', onAction: () => { calc.employees.splice(i, 0, emp); save(); current().update(); } });
      });

      const commit = () => {
        const e = toEmp();
        const r = computeEmployee(e, calc);
        if (st.hasEnd && !st.end) { r.valid = false; r.errors.push('Falta la fecha de baja'); }
        if (!r.valid) {
          const map = { 'Falta el nombre': 'name', 'Falta la fecha de ingreso': 'start', 'Falta el salario': 'salary' };
          const keys = r.errors.map((x) => map[x] || 'end');
          if (keys.includes('end')) setAdv(true);
          for (const k of keys) {
            const f = $(`[data-f="${k}"]`, b);
            if (f) { f.classList.remove('invalid'); void f.offsetWidth; f.classList.add('invalid'); }
          }
          haptic('warn');
          toast(r.errors.join(' · '));
          return false;
        }
        if (isNew) calc.employees.push({ id: store.uid('e'), ...e });
        else Object.assign(emp, e);
        S.data.prefs.period = st.period;
        calc.updatedAt = Date.now();
        save();
        current().update();
        return true;
      };
      sh.commit = commit;
      $('#save-next', root)?.addEventListener('click', () => {
        if (!commit()) return;
        haptic('success');
        hud('Guardado');
        Object.assign(st, { name: '', position: '', start: '', salary: '', absences: 0, hasEnd: false, end: '', prevPending: false, prevSalary: '' });
        name.value = ''; pos.value = ''; sal.value = '';
        prevSw.checked = false; prevSal.value = ''; showPrev(false);
        $('#e-start', b).value = ''; startD.sync();
        $('#e-end', b).value = ''; endD.sync();
        hasEnd.checked = false; $('#end-row', b).hidden = true;
        $('#abs-val', b).textContent = '0';
        setAdv(false);
        sh.body.scrollTo({ top: 0, behavior: 'smooth' });
        update();
        setTimeout(() => name.focus(), 250);
      });
      update();
      if (isNew && window.matchMedia('(pointer: fine)').matches) setTimeout(() => name.focus(), 450);
    },
    onRight(sh) {
      if (!sh.commit()) return;
      haptic('success');
      sh.close();
    },
  });
}

// ───────────────────────────────────────────── PDF
let jspdfPromise = null;
// jsPDF: copia local (funciona sin internet). Respaldo: la misma versión desde
// jsDelivr o unpkg, verificada con su huella SRI. Si actualizas vendor/, actualiza las tres.
const SRI = 'sha384-qovJwSBbRDPP5cEjCp8S0UP66wrvnjaa60XMOGzTNanrThcrGfXfnZkvgY8N1KT3';
const JSPDF_LOCAL = { src: 'vendor/jspdf.umd.min.js' };
const JSPDF_CDN = { src: 'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js', integrity: SRI };
const JSPDF_CDN2 = { src: 'https://unpkg.com/jspdf@4.2.1/dist/jspdf.umd.min.js', integrity: SRI };

function loadScript({ src, integrity }) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    if (integrity) { s.integrity = integrity; s.crossOrigin = 'anonymous'; }
    s.onload = () => resolve();
    s.onerror = () => { s.remove(); reject(new Error(src)); };
    document.head.appendChild(s);
  });
}

function loadJsPDF() {
  if (window.jspdf?.jsPDF) return Promise.resolve(window.jspdf.jsPDF);
  if (!jspdfPromise) {
    // En el visor de Claude y en Apps Script solo se publica la app, sin la copia local.
    const sources = IS_GAS || (HAS_CLAUDE && IN_FRAME) ? [JSPDF_CDN, JSPDF_CDN2] : [JSPDF_LOCAL, JSPDF_CDN, JSPDF_CDN2];
    jspdfPromise = (async () => {
      for (const src of sources) {
        try {
          await loadScript(src);
          if (window.jspdf?.jsPDF) return window.jspdf.jsPDF;
        } catch { /* siguiente fuente */ }
      }
      jspdfPromise = null;
      throw new Error('No se pudo cargar el generador de PDF');
    })();
  }
  return jspdfPromise;
}

// Se adelanta la carga del generador para que el PDF salga al instante.
let pdfPreloaded = false;
function preloadPdf() {
  if (pdfPreloaded) return;
  pdfPreloaded = true;
  setTimeout(() => {
    loadJsPDF().catch(() => { pdfPreloaded = false; });
    import('./pdf.js').catch(() => {});
  }, 900);
}

async function makePdf(calc, btn) {
  if (!calc || btn.classList.contains('busy')) return;
  const t = computeCalc(calc);
  if (!t.validCount) return;
  const label = btn.innerHTML;
  btn.classList.add('busy');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span>Creando PDF…';
  try {
    const JsPDF = await loadJsPDF();
    const { buildPdf } = await import('./pdf.js');
    // El mismo cálculo en el idioma elegido (español, inglés o chino)
    const build = (lang) => {
      const res = buildPdf(JsPDF, calc, { signature: true, tax: true, lang });
      const tag = lang === 'en' ? ' (EN)' : lang === 'zh' ? ' (ZH)' : '';
      return { res, blob: res.doc.output('blob'), filename: `${safeFilename(`Aguinaldo ${calc.year} - ${calc.business}`)}${tag}.pdf` };
    };
    haptic('success');
    openPdfResult(t, build('es'), 'es', build);
  } catch {
    toast('No se pudo crear el PDF. Revisa tu conexión a internet e inténtalo otra vez.');
  } finally {
    btn.classList.remove('busy');
    btn.innerHTML = label;
    btn.disabled = computeCalc(calc).validCount === 0;
  }
}

const PDF_LANGS = [['es', 'Español'], ['en', 'English'], ['zh', '中文']];

function openPdfResult(t, first, firstLang, build) {
  // cur: el PDF que se muestra ahora; cambia al elegir otro idioma
  const pack = (o, lang) => ({
    ...o, lang,
    url: URL.createObjectURL(o.blob),
    file: typeof File === 'function' ? new File([o.blob], o.filename, { type: 'application/pdf' }) : null,
  });
  let cur = pack(first, firstLang);
  const urls = [cur.url];
  const canShare = !IN_FRAME && !!(cur.file && navigator.canShare && (() => { try { return navigator.canShare({ files: [cur.file] }); } catch { return false; } })());
  const viaClaude = !!S.downloads || (HAS_CLAUDE && IN_FRAME);
  const bad = t.rows.filter((x) => !x.r.valid);
  const meta = () => `${plural(cur.res.pages, 'hoja', 'hojas')} · ${plural(cur.res.count, 'trabajador', 'trabajadores')} · ${Math.max(1, Math.round(cur.blob.size / 1024))} KB`;
  const lines = [24, 36, 48, 60, 72, 84].map((top, i) => `<i class="l" style="top:${top}px;right:${i % 3 === 2 ? 34 : 12}px"></i>`).join('');
  const seg = PDF_LANGS.map(([c, n]) => `<button type="button" role="radio" data-lang="${c}" aria-checked="${c === cur.lang}" lang="${c === 'zh' ? 'zh-CN' : c}">${n}</button>`).join('');
  const body = `<div class="doc-ok">
      <div class="doc" aria-hidden="true">${lines}<span class="badge">${icon('check', 22, 3)}</span></div>
      <h3>PDF listo</h3>
      <p data-name>${esc(cur.filename)}</p>
      <p data-meta>${meta()}</p>
    </div>
    <div class="group">
      <div class="group-h" id="pdf-lang-h">Idioma del PDF</div>
      <div class="seg" role="radiogroup" aria-labelledby="pdf-lang-h">${seg}</div>
      <div class="group-f">El cálculo es el mismo; solo cambia el idioma. Descarga uno y luego el otro si quieres los dos.</div>
    </div>
    <div class="group"><div class="list">
      <div class="field"><span class="lbl">Total</span><span class="row-value strong">${money(cur.res.total)}</span></div>
    </div><div class="group-f">Imprímelo para que cada trabajador firme de recibido y guárdalo como comprobante de pago.</div></div>
    ${bad.length ? `<div class="note warn"><span class="ni">${icon('warn', 18)}</span><div><b>No se incluyó ${plural(bad.length, 'trabajador incompleto', 'trabajadores incompletos')}:</b> ${bad.map((x) => esc(x.emp.name || 'sin nombre')).join(', ')}.</div></div>` : ''}`;
  const primary = viaClaude
    ? `<button class="btn brand" data-pdf="save">${icon('download', 20)}Guardar PDF</button>`
    : `<button class="btn brand" data-pdf="download">${icon('download', 20)}Descargar PDF</button>`;
  const secondary = viaClaude || IN_FRAME ? ''
    : canShare ? `<button class="btn soft" data-pdf="share">${icon('share', 20)}Compartir</button>`
      : `<button class="btn soft" data-pdf="open">${icon('eye', 20)}Abrir PDF</button>`;
  const LANG_WORD = { es: 'en español', en: 'en inglés', zh: 'en chino' };

  openSheet({
    title: 'PDF',
    left: false,
    right: { label: 'Listo' },
    body,
    foot: `${primary}${secondary}<button class="btn plain" data-act="exit-new">${icon('exit', 20, 2)}Salir y abrir nueva solicitud</button>`,
    onRight: (sh) => sh.close(),
    onClose: () => setTimeout(() => urls.forEach((u) => URL.revokeObjectURL(u)), 60000),
    onMount(sh) {
      const segEl = $('.seg', sh.node);
      const setLang = (lang) => {
        if (lang === cur.lang) return;
        let o;
        try { o = build(lang); } catch { toast('No se pudo crear el PDF en ese idioma.'); return; }
        cur = pack(o, lang);
        urls.push(cur.url);
        segEl.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.lang === lang)));
        $('[data-name]', sh.node).textContent = cur.filename;
        $('[data-meta]', sh.node).textContent = meta();
        const btn = $('[data-pdf="save"], [data-pdf="download"]', sh.node);
        if (btn) btn.lastChild.textContent = `${viaClaude ? 'Guardar' : 'Descargar'} PDF ${LANG_WORD[lang]}`;
        haptic();
      };
      segEl.addEventListener('click', (e) => {
        const b = e.target.closest('[data-lang]');
        if (b) setLang(b.dataset.lang);
      });
      segEl.addEventListener('keydown', (e) => {
        if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
        const i = PDF_LANGS.findIndex(([c]) => c === cur.lang);
        const n = PDF_LANGS[(i + (e.key === 'ArrowRight' ? 1 : PDF_LANGS.length - 1)) % PDF_LANGS.length][0];
        setLang(n);
        segEl.querySelector(`[data-lang="${n}"]`).focus();
        e.preventDefault();
      });
      $('.sheet-foot', sh.node).addEventListener('click', async (e) => {
        const { blob, filename, url, file } = cur;
        const b = e.target.closest('[data-pdf]');
        if (!b) return;
        const act = b.dataset.pdf;
        haptic();
        if (act === 'save') {
          const dl = S.downloads || await S.downloadsReady;
          if (!dl) { toast('Guardar archivos no está disponible en esta vista.'); return; }
          try {
            const r = await dl.save({ filename, data: blob });
            if (r && r.status === 'saved') hud('Guardado');
          } catch (err) {
            const code = err && err.code;
            if (code === 'declined') return;
            toast({
              host_unavailable: 'Esta app no puede guardar archivos; ábrela en un navegador.',
              rate_limited: 'Espera un momento e inténtalo otra vez.',
            }[code] || 'No se pudo guardar el PDF.');
          }
        } else if (act === 'share') {
          try { await navigator.share({ files: [file], title: filename }); } catch (err) { if (err && err.name !== 'AbortError') toast('No se pudo compartir. Usa Descargar PDF.'); }
        } else if (act === 'open') {
          const w = window.open(url, '_blank');
          if (!w) location.href = url;
        } else if (act === 'download') {
          const a = document.createElement('a');
          a.href = url;
          a.download = filename;
          a.rel = 'noopener';
          document.body.appendChild(a);
          a.click();
          a.remove();
        }
      });
    },
  });
}

// ───────────────────────────────────────────── Hoja: cómo se calcula
function openInfoSheet() {
  const cap = exemptCap(YEAR);
  const uma = umaFor(YEAR);
  const wa = String(FIRM.whatsapp || '').replace(/\D/g, '');
  const contact = [
    wa && `<a class="row" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener"><span class="ic" style="background:#25D366">${icon('chat', 18, 2)}</span><span class="row-label">WhatsApp</span><span class="row-value muted">${esc(FIRM.phone || wa)}</span></a>`,
    FIRM.phone && `<a class="row" href="tel:${esc(String(FIRM.phone).replace(/[^\d+]/g, ''))}" ${ext()}><span class="ic" style="background:#34C759">${icon('phone', 18, 2)}</span><span class="row-label">Llamar</span><span class="row-value muted">${esc(FIRM.phone)}</span></a>`,
    FIRM.email && `<a class="row" href="mailto:${esc(FIRM.email)}" ${ext()}><span class="ic" style="background:#0F5D76">${icon('mail', 18, 2)}</span><span class="row-label">Correo</span><span class="row-value muted">${esc(FIRM.email)}</span></a>`,
  ].filter(Boolean).join('');
  const body = `
    <div class="brandbar stacked">${markSVG('mark')}${wordmarkSVG('wm')}</div>
    <div class="prose">
      <h4>¿Cómo se calcula?</h4>
      <p>Por cada año completo se pagan al menos 15 días de salario. Si trabajó menos tiempo, le toca la parte proporcional.</p>
      <span class="formula">Salario diario × días de aguinaldo × días trabajados ÷ 365</span>
      <p><b>Ejemplo:</b> gana $10,500 al mes, o sea $350 diarios. Año completo: $350 × 15 = <b>$5,250</b>. Si entró el 1 de julio (184 días): <b>$2,646.58</b>.</p>
      <p>Salario diario: mensual ÷ 30, quincenal ÷ 15, catorcenal ÷ 14 y semanal ÷ 7.</p>
      <p>Solo cuentan los días del año que se paga: si entró antes, se cuenta desde el 1 de enero.</p>
    </div>
    <div class="prose">
      <h4>¿Quedó pendiente el del año pasado?</h4>
      <p>Si un trabajador entró, por ejemplo, en octubre de ${YEAR - 1} y no se le pagó aguinaldo ese diciembre, activa «Aguinaldo pendiente de ${YEAR - 1}» en sus datos. Se suma la parte proporcional de lo que trabajó en ${YEAR - 1} a su aguinaldo de ${YEAR}.</p>
    </div>
    <div class="prose">
      <h4>Impuesto (ISR)</h4>
      <p>El aguinaldo no paga ISR hasta 30 UMA: <b>${money(cap)}</b> en ${uma.year}. Lo que pase de esa cantidad sí paga; tu asesor te ayuda con ese cálculo.</p>
    </div>
    <div class="prose">
      <h4>Privacidad</h4>
      <p>Tus datos se guardan solo en este dispositivo: no hay cuentas ni servidores. Si borras los datos del navegador se borran tus cálculos, así que guarda siempre el PDF.</p>
    </div>
    ${contact ? `<div class="group"><div class="group-h">Contacta a tu asesor</div><div class="list">${contact}</div></div>` : ''}
    <div class="group"><div class="list"><button class="row center" data-act="example">Ver un cálculo de ejemplo</button></div></div>
    <p class="foot">${esc(FIRM.name)}${FIRM.city ? ` · ${esc(FIRM.city)}` : ''}</p>`;
  openSheet({ title: 'Cómo se calcula', left: false, right: { label: 'Listo' }, body, onRight: (sh) => sh.close() });
}

// ───────────────────────────────────────────── Ejemplo
function createExample() {
  const y = YEAR;
  const c = {
    id: store.uid('c'), business: 'Taquería Los Arcos (ejemplo)', rfc: '', year: y, days: 15, createdAt: Date.now(), updatedAt: Date.now(),
    employees: [
      { name: 'María Fernanda Ríos Salas', position: 'Encargada', start: `${y - 7}-08-12`, salary: 12000, period: 'mensual', absences: 0, end: null },
      { name: 'José Luis Herrera Campos', position: 'Cocinero', start: `${y - 3}-02-01`, salary: 2450, period: 'semanal', absences: 2, end: null },
      { name: 'Ana Karen Soto Medina', position: 'Cajera', start: `${y - 1}-10-01`, salary: 4800, period: 'quincenal', absences: 0, end: null, prevPending: true },
      { name: 'Luis Ángel Ortiz Reyes', position: 'Mesero', start: `${y}-06-01`, salary: 330, period: 'diario', absences: 0, end: null },
      { name: 'Diana Paola Núñez Gil', position: 'Ayudante de cocina', start: `${y - 1}-11-03`, salary: 2205, period: 'semanal', absences: 0, end: `${y}-09-30` },
    ].map((e) => ({ id: store.uid('e'), ...e })),
  };
  S.data.calcs.push(c);
  save();
  return c;
}

// Salir del cálculo y abrir uno nuevo. El anterior no se borra: queda en Inicio.
function exitAndNew() {
  let moved = false;
  while (topLayer()) { closeTopLayer(); moved = true; }
  if (screens().length > 1) { popToRoot(); moved = true; }
  current().update();
  setTimeout(() => openCalcSheet(), moved ? 460 : 0);
}

// ───────────────────────────────────────────── Acciones globales
const ACTIONS = {
  back: () => back(),
  info: () => openInfoSheet(),
  'new-calc': () => openCalcSheet(),
  theme: () => { S.data.prefs.theme = theme() === 'dark' ? 'light' : 'dark'; save(); applyTheme(); },
  'exit-new': () => exitAndNew(),
  'open-calc': (b) => push(CalcScreen(b.dataset.id)),
  'add-emp': (b) => { const c = findCalc(b.dataset.id); if (c) openEmpSheet(c); },
  'edit-emp': (b) => { const c = findCalc(b.dataset.id); const e = c?.employees.find((x) => x.id === b.dataset.eid); if (e) openEmpSheet(c, e); },
  'edit-calc': (b) => { const c = findCalc(b.dataset.id); if (c) openCalcSheet(c); },
  pdf: (b) => makePdf(findCalc(b.dataset.id), b),
  example: () => {
    const c = createExample();
    const layer = document.querySelector('#layers .layer');
    if (layer) layer.querySelector('[data-sheet="ok"]')?.click();
    popToRoot();
    current().update();
    setTimeout(() => push(CalcScreen(c.id)), layer ? 380 : 120);
  },
  'calc-menu': async (b) => {
    const c = findCalc(b.dataset.id);
    if (!c) return;
    const r = await actionSheet({
      title: c.business,
      actions: [
        { label: 'Editar datos del negocio', value: 'edit' },
        { label: `Copiar para ${c.year + 1}`, value: 'dup' },
        { label: 'Eliminar cálculo', style: 'destructive', value: 'del' },
      ],
    });
    if (r === 'edit') openCalcSheet(c);
    if (r === 'dup') {
      const copy = {
        ...JSON.parse(JSON.stringify(c)), id: store.uid('c'), year: c.year + 1, createdAt: Date.now(), updatedAt: Date.now(),
        employees: c.employees.filter((e) => !e.end).map((e) => ({ ...e, id: store.uid('e'), absences: 0, prevPending: false, prevSalary: null })),
      };
      S.data.calcs.push(copy);
      save();
      hud('Copiado');
      back();
      setTimeout(() => push(CalcScreen(copy.id)), 520);
    }
    if (r === 'del') {
      const ok = await actionSheet({ message: `Se eliminará “${c.business}” y sus ${plural(c.employees.length, 'trabajador', 'trabajadores')} de este dispositivo.`, actions: [{ label: 'Eliminar cálculo', style: 'destructive', value: 'yes' }] });
      if (ok !== 'yes') return;
      S.data.calcs = S.data.calcs.filter((x) => x.id !== c.id);
      save();
      back();
      toast(`Se eliminó “${c.business}”`, { action: 'Deshacer', onAction: () => { S.data.calcs.push(c); save(); current().update(); } });
    }
  },
};

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const fn = ACTIONS[b.dataset.act];
  if (!fn) return;
  if (b.dataset.act !== 'back') haptic();
  fn(b, e);
});

// ───────────────────────────────────────────── Arranque
function start() {
  applyTheme();
  initNav(document.getElementById('nav'));
  trackKeyboard();
  push(HomeScreen(), { animate: false });
  store.requestPersistence();
  store.onExternalChange(() => { S.data = store.load(); applyTheme(); screens().forEach((s) => s.update && s.update()); });

  // En el visor de Claude: guardar archivos mediante la capacidad "downloads"
  if (HAS_CLAUDE) {
    S.downloadsReady = window.claude.use('downloads').then((d) => { S.downloads = d || null; return S.downloads; }).catch(() => null);
  }

  // Versión web propia (no en marcos): funciona sin internet una vez abierta
  if ('serviceWorker' in navigator && !IN_FRAME && !IS_GAS && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

start();
