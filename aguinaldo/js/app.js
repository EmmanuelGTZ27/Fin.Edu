// App de aguinaldo — Consultoría Fiscal y Financiera Gutiérrez.
// Todo se calcula y se guarda en el dispositivo del cliente: no hay servidor.

import { FIRM, LEGAL } from './config.js';
import { BRAND } from './brand.js';
import { computeCalc, computeEmployee, daysToDeadline, PERIODS, exemptCap, umaFor, minWageFor } from './calc.js';
import { money, days, dateShort, initials, parseMoney, moneyField, seniorityText, safeFilename, plural } from './format.js';
import * as store from './store.js';
import {
  esc, el, $, $$, icon, markSVG, wordmarkSVG, haptic, countTo, initNav, push, back, popToRoot, current, screens,
  bindLargeTitle, openSheet, actionSheet, hud, toast, swipeToDelete, collapseRow, trackKeyboard,
} from './kit.js';

const S = { data: store.load(), downloads: null, downloadsReady: Promise.resolve(null), installEvt: null };
let IN_FRAME = true;
try { IN_FRAME = window.top !== window; } catch { IN_FRAME = true; }
const HAS_CLAUDE = (() => { try { return !!(window.claude && typeof window.claude.use === 'function'); } catch { return false; } })();
const NOW = new Date();
const YEAR = NOW.getFullYear();

const save = () => store.save(S.data);
const findCalc = (id) => S.data.calcs.find((c) => c.id === id);
const HUES = [196, 24, 168, 212, 334, 42];
const hue = (s) => HUES[[...String(s || '')].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7) % HUES.length];
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

// ───────────────────────────────────────────── Componentes pequeños
function segHTML(name, options, value) {
  return `<div class="seg" data-seg="${name}" role="group">${options.map((o) =>
    `<button type="button" data-v="${esc(o.v)}" aria-pressed="${String(o.v) === String(value)}">${esc(o.label)}</button>`).join('')}<span class="thumb"></span></div>`;
}
function bindSeg(root, name, onChange) {
  const seg = $(`[data-seg="${name}"]`, root);
  const btns = $$('button', seg);
  const thumb = $('.thumb', seg);
  const place = () => {
    const i = Math.max(0, btns.findIndex((b) => b.getAttribute('aria-pressed') === 'true'));
    thumb.style.width = `calc((100% - 4px) / ${btns.length})`;
    thumb.style.transform = `translateX(${i * 100}%)`;
  };
  btns.forEach((b) => b.addEventListener('click', () => {
    if (b.getAttribute('aria-pressed') === 'true') return;
    btns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    place();
    haptic();
    onChange(b.dataset.v);
  }));
  place();
}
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
  let sub = `El aguinaldo ${YEAR} se paga antes del ${LEGAL.deadlineDay} de diciembre (art. 87 LFT).`;
  if (d > 1) { title = `Faltan ${d} días`; cls = d <= 15 ? 'soon' : ''; }
  else if (d === 1) { title = 'Falta 1 día'; cls = 'soon'; }
  else if (d === 0) { title = 'Hoy es el último día'; cls = 'late'; }
  else { title = `Venció hace ${-d} ${-d === 1 ? 'día' : 'días'}`; cls = 'late'; sub = 'Si aún tienes pagos pendientes, liquídalos cuanto antes para evitar multas.'; }
  const bar = d >= 0 && d <= 30 ? `<div class="dl-bar" aria-hidden="true"><i style="width:${Math.round((1 - d / 30) * 100)}%"></i></div>` : '';
  return `<section class="deadline" aria-label="Fecha límite de pago">
    <div class="cal" aria-hidden="true"><span class="cal-m">DIC</span><span class="cal-d">${LEGAL.deadlineDay}</span></div>
    <div><div class="dl-k">Fecha límite de pago</div><div class="dl-v ${cls}">${title}</div><div class="dl-s">${sub}</div></div>
    ${bar}
  </section>`;
}

function emptyArt() {
  return `<svg class="art" viewBox="0 0 120 96" aria-hidden="true">
    <rect x="22" y="10" width="76" height="78" rx="10" fill="var(--fill)"/>
    <rect x="30" y="4" width="60" height="78" rx="9" fill="var(--cell)" stroke="var(--sep)"/>
    <rect x="30" y="4" width="60" height="9" rx="4" fill="#0C3C4F"/>
    <rect x="39" y="24" width="30" height="5" rx="2.5" fill="var(--fill-2)"/>
    <rect x="39" y="35" width="42" height="5" rx="2.5" fill="var(--fill-2)"/>
    <rect x="39" y="46" width="36" height="5" rx="2.5" fill="var(--fill-2)"/>
    <rect x="52" y="62" width="29" height="2.2" rx="1.1" fill="#B87333"/><rect x="52" y="66" width="29" height="2.2" rx="1.1" fill="#B87333"/>
  </svg>`;
}

function homeHTML() {
  const calcs = [...S.data.calcs].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const list = calcs.length ? `<div class="group"><div class="group-h">Mis cálculos</div><div class="list">${calcs.map((c) => {
    const t = computeCalc(c);
    return `<div class="swipe" data-id="${esc(c.id)}">
      <button class="row with-avatar" data-act="open-calc" data-id="${esc(c.id)}">
        <span class="avatar biz">${esc(initials(c.business))}</span>
        <span class="row-main"><span class="row-title wrap">${esc(c.business)}</span>
          <span class="row-line"><span class="row-sub">${c.year} · ${plural(t.count, 'trabajador', 'trabajadores')}</span><span class="row-amt">${money(t.total)}</span></span></span>
        <span class="chev">${icon('chev', 18, 2.2)}</span>
      </button>
      <button class="swipe-del" aria-label="Eliminar ${esc(c.business)}">${icon('trash', 20)}Eliminar</button>
    </div>`;
  }).join('')}</div><div class="group-f">Desliza a la izquierda para eliminar un cálculo.</div></div>`
    : `<div class="empty">${emptyArt()}<h3>Aún no tienes cálculos</h3><p>Da de alta tu negocio y a tus trabajadores. La app calcula el aguinaldo de cada uno y arma el PDF listo para firmar.</p><button class="link" data-act="example">Ver un ejemplo</button></div>`;

  const persistNote = store.isPersistent() ? '' : `<div class="note warn"><span class="ni">${icon('warn', 18)}</span><div><b>No se pueden guardar datos aquí.</b> Este navegador no permite guardar; tus cálculos se perderán al cerrar. Ábrela en Safari o Chrome.</div></div>`;
  const showIOSInstall = isIOS && !IN_FRAME && !standalone() && !S.data.prefs.installDismissed;
  const install = showIOSInstall
    ? `<div class="note"><span class="ni">${icon('install', 18)}</span><div><b>Instálala en tu iPhone.</b> Toca <b>Compartir</b> y luego <b>Agregar a inicio</b>: se abre como app y funciona sin internet.</div><button class="x" data-act="dismiss-install" aria-label="Ocultar">${icon('x', 14, 2.4)}</button></div>`
    : (S.installEvt && !IN_FRAME ? `<div class="note"><span class="ni">${icon('install', 18)}</span><div><b>Instálala en tu teléfono</b> para abrirla como app y usarla sin internet.<br><button class="link" data-act="install" style="padding-left:0">Instalar app</button></div></div>` : '');

  return `
    <div class="brandbar">${markSVG('mark')}${wordmarkSVG('wm')}</div>
    <h1 class="large-title">Aguinaldo</h1>
    <p class="subtitle">Calcula lo que le toca a cada trabajador y obtén el PDF membretado en minutos.</p>
    ${deadlineHTML()}
    <div class="cta"><button class="btn brand" data-act="new-calc">${icon('plus', 20, 2.4)}Nuevo cálculo</button></div>
    ${list}
    ${persistNote}
    <div class="note"><span class="ni">${icon('lock', 18)}</span><div><b>Tu información es privada.</b> Se guarda solo en este teléfono: no se envía a internet y nadie más la ve, ni siquiera el despacho.</div></div>
    ${install}
    <p class="foot">${esc(FIRM.name)}<br>Valores ${YEAR}: UMA ${money(umaFor(YEAR).value)} · salario mínimo ${money(minWageFor(YEAR).value.general)}</p>`;
}

function HomeScreen() {
  const node = el(`<section aria-label="Inicio">
    <header class="navbar"><div class="nav-l"></div><div class="nav-t">Aguinaldo</div>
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
    <footer class="toolbar"><button class="btn brand" data-act="pdf" data-id="${esc(id)}">${icon('doc', 20)}Generar PDF</button></footer>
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
        ? `${emp.position ? `${esc(emp.position)} · ` : ''}${days(r.propDays)} días${emp.end ? ' · baja' : ''}`
        : `${esc(r.errors[0])}`;
      return `<div class="swipe" data-eid="${esc(emp.id)}">
        <button class="row with-avatar" data-act="edit-emp" data-id="${esc(c.id)}" data-eid="${esc(emp.id)}">
          <span class="avatar" style="--h:${hue(emp.name)}">${esc(initials(emp.name))}</span>
          <span class="row-main"><span class="row-title wrap">${esc(emp.name || 'Sin nombre')}</span>
            <span class="row-line"><span class="row-sub ${r.valid ? '' : 'warn'}">${sub}</span><span class="row-amt ${r.valid ? '' : 'muted'}">${r.valid ? money(r.amount) : 'Incompleto'}</span></span></span>
          <span class="chev">${icon('chev', 18, 2.2)}</span>
        </button>
        <button class="swipe-del" aria-label="Eliminar ${esc(emp.name)}">${icon('trash', 20)}Eliminar</button>
      </div>`;
    }).join('');
    const hint = t.count
      ? 'Toca un trabajador para editarlo o deslízalo a la izquierda para eliminarlo.'
      : 'Agrega a cada trabajador con su fecha de ingreso y su salario.';
    content.innerHTML = `
      <h1 class="large-title">${esc(c.business)}</h1>
      <div class="meta">
        <span class="chip">Ejercicio <b>${c.year}</b></span>
        <span class="chip"><b>${days(c.days)}</b> días de aguinaldo</span>
        ${c.rfc ? `<span class="chip">RFC <b>${esc(c.rfc)}</b></span>` : ''}
      </div>
      <section class="hero" aria-label="Total">
        ${heroWatermark()}
        <div class="hero-k">Total de aguinaldo a pagar</div>
        <div class="hero-amount" data-total>${money(t.total)}</div>
        <div class="rule2" aria-hidden="true"></div>
        <div class="hero-grid">
          <div><span>Trabajadores</span><b>${t.validCount}${t.count > t.validCount ? ` de ${t.count}` : ''}</b></div>
          <div><span>Exento ISR</span><b>${money(t.exempt)}</b></div>
          <div><span>Gravado ISR</span><b>${money(t.taxable)}</b></div>
        </div>
      </section>
      <div class="group">
        <div class="group-h">Trabajadores</div>
        <div class="list">${rows}
          <button class="row add" data-act="add-emp" data-id="${esc(c.id)}"><span class="plus">${icon('plus', 18, 2.6)}</span>Agregar trabajador</button>
        </div>
        <div class="group-f">${hint}</div>
      </div>
      <div class="group"><div class="list">
        <button class="row" data-act="edit-calc" data-id="${esc(c.id)}"><span class="row-label">Datos del cálculo</span><span class="row-value muted">${days(c.days)} días · ${c.year}</span><span class="chev">${icon('chev', 18, 2.2)}</span></button>
        <button class="row" data-act="info"><span class="row-label">Cómo se calcula</span><span class="chev">${icon('chev', 18, 2.2)}</span></button>
      </div></div>`;
    $$('.swipe', content).forEach((w) => swipeToDelete(w, () => removeEmp(c, w.dataset.eid, w)));
    const totalNode = $('[data-total]', content);
    if (animate && shown !== null && shown !== t.total) countTo(totalNode, t.total, money, shown);
    else if (!animate && shown === null) countTo(totalNode, t.total, money, 0, 800);
    shown = t.total;
    $('[data-act="pdf"]', node).disabled = t.validCount === 0;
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
  const years = [YEAR - 1, YEAR, YEAR + 1].map((y) => ({ v: y, label: String(y) }));
  if (!years.some((y) => y.v === st.year)) years.unshift({ v: st.year, label: String(st.year) });
  const body = `
    <div class="group"><div class="group-h">Negocio</div><div class="list">
      <div class="field" data-f="business"><input class="input" id="f-business" placeholder="Nombre del negocio o del patrón" autocapitalize="words" autocomplete="organization" enterkeyhint="next" maxlength="90" value="${esc(st.business)}"></div>
      <div class="field"><input class="input" id="f-rfc" placeholder="RFC (opcional)" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="13" enterkeyhint="done" value="${esc(st.rfc)}"></div>
    </div><div class="group-f">El nombre y el RFC aparecen en el encabezado del PDF.</div></div>
    <div class="group"><div class="group-h">Aguinaldo</div><div class="list">
      <div class="field"><span class="lbl">Ejercicio</span>${segHTML('year', years, st.year)}</div>
      <div class="field"><span class="lbl">Días de aguinaldo<small id="days-hint"></small></span><span class="stepval" id="days-val">${st.days}</span>${stepperHTML('days', 'días')}</div>
    </div><div class="group-f">La Ley Federal del Trabajo (art. 87) obliga a pagar al menos 15 días de salario. Si tu negocio da más, súbelos aquí.</div></div>`;

  openSheet({
    title: isNew ? 'Nuevo cálculo' : 'Datos del cálculo',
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
      bindSeg(b, 'year', (v) => { st.year = +v; });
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
  };
  const initial = JSON.stringify(st);
  const y = calc.year;
  const periods = Object.entries(PERIODS).map(([k, p]) => `<option value="${k}" ${k === st.period ? 'selected' : ''}>${p.label}</option>`).join('');
  const body = `
    <div class="live" id="live" aria-live="polite"><div class="live-k">Aguinaldo</div><div class="live-v num" id="live-v">$0.00</div><div class="live-s" id="live-s">Completa los datos</div></div>
    <div class="group"><div class="group-h">Trabajador</div><div class="list">
      <div class="field" data-f="name"><input class="input" id="e-name" placeholder="Nombre completo" autocapitalize="words" autocomplete="off" enterkeyhint="next" maxlength="80" value="${esc(st.name)}"></div>
      <div class="field"><input class="input" id="e-pos" placeholder="Puesto (opcional)" autocapitalize="sentences" autocomplete="off" enterkeyhint="next" maxlength="60" value="${esc(st.position)}"></div>
    </div></div>
    <div class="group"><div class="group-h">Antigüedad</div><div class="list">
      <div class="field" data-f="start"><span class="lbl">Fecha de ingreso</span>${dateField('e-start', st.start, { min: '1950-01-01', max: `${y}-12-31` })}</div>
    </div><div class="group-f" id="e-start-hint">Si entró antes de ${y}, le corresponde el año completo.</div></div>
    <div class="group"><div class="group-h">Salario</div><div class="list">
      <div class="field" data-f="salary"><span class="money"><span class="cur">$</span><input class="input" id="e-salary" inputmode="decimal" placeholder="0.00" autocomplete="off" enterkeyhint="done" value="${esc(moneyField(st.salary))}" aria-label="Salario"></span>
        <span class="pop"><span id="e-period-l">${PERIODS[st.period].label}</span>${icon('chev', 14, 2.4)}<select id="e-period" aria-label="Periodicidad del salario">${periods}</select></span></div>
      <div class="field"><span class="lbl">Salario diario</span><span class="row-value muted num" id="e-sd">—</span></div>
    </div><div class="group-f" id="e-sal-hint">Usa el salario base que recibe normalmente, sin horas extra ni bonos.</div></div>
    <button class="disclose" id="adv-btn" aria-expanded="${st.absences || st.hasEnd ? 'true' : 'false'}" aria-controls="adv"><span>Faltas y fecha de baja</span>${icon('chev', 16, 2.4)}</button>
    <div class="collapse ${st.absences || st.hasEnd ? 'open' : ''}" id="adv"><div>
      <div class="group"><div class="list">
        <div class="field"><span class="lbl">Faltas injustificadas<small>Días que se descuentan</small></span><span class="stepval" id="abs-val">${st.absences}</span>${stepperHTML('abs', 'faltas')}</div>
        <div class="field"><label class="lbl" for="e-hasend">Causó baja en ${y}</label><input type="checkbox" class="switch" id="e-hasend" role="switch" ${st.hasEnd ? 'checked' : ''}></div>
        <div class="field" id="end-row" data-f="end" ${st.hasEnd ? '' : 'hidden'}><span class="lbl">Fecha de baja</span>${dateField('e-end', st.end, { min: `${y}-01-01`, max: `${y}-12-31` })}</div>
      </div><div class="group-f">Las vacaciones, los descansos y las incapacidades por maternidad o riesgo de trabajo cuentan como días laborados. Quien causó baja también recibe su parte proporcional.</div></div>
    </div></div>
    ${isNew ? '' : `<div class="group"><div class="list"><button class="row danger" id="e-del">Eliminar trabajador</button></div></div>`}`;

  const toEmp = () => ({
    name: st.name.trim().replace(/\s+/g, ' '), position: st.position.trim(), start: st.start,
    salary: Number(st.salary) || 0, period: st.period, absences: st.absences, end: st.hasEnd ? st.end : null,
  });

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
      const per = $('#e-period', b);
      const liveV = $('#live-v', b);
      const liveS = $('#live-s', b);
      const live = $('#live', b);
      let lastAmount = 0;
      const update = () => {
        const r = computeEmployee({ ...toEmp(), name: st.name.trim() || 'Vista previa' }, calc);
        const sd = r.sd;
        $('#e-sd', b).textContent = sd > 0 ? money(sd) : '—';
        const salHint = $('#e-sal-hint', b);
        const mw = minWageFor(y);
        salHint.textContent = r.notes.some((n) => n.includes('mínimo'))
          ? `Ojo: es menor al salario mínimo general ${mw.year} (${money(mw.value.general)} diarios).`
          : (st.period === 'diario' ? 'Usa el salario base que recibe normalmente, sin horas extra ni bonos.'
            : `El salario ${PERIODS[st.period].noun} se divide entre ${PERIODS[st.period].divisor} para obtener el diario.`);
        salHint.style.color = r.notes.some((n) => n.includes('mínimo')) ? 'var(--orange)' : '';
        const sh2 = $('#e-start-hint', b);
        if (st.start && r.valid) sh2.textContent = r.fullYear ? `Año completo · antigüedad: ${seniorityText(r.seniority)}.` : `Laboró ${r.worked} de ${r.daysInYear} días en ${y}: le toca la parte proporcional.`;
        else sh2.textContent = `Si entró antes de ${y}, le corresponde el año completo.`;
        live.classList.toggle('dim', !r.valid);
        if (r.valid) {
          if (r.amount !== lastAmount) countTo(liveV, r.amount, money, lastAmount, 350);
          lastAmount = r.amount;
          liveS.textContent = `${days(r.propDays)} de ${days(calc.days)} días · ${r.worked} días laborados`;
        } else {
          liveV.textContent = money(0);
          lastAmount = 0;
          liveS.textContent = r.errors[0] || 'Completa los datos';
        }
      };
      name.addEventListener('input', () => { st.name = name.value; update(); });
      pos.addEventListener('input', () => { st.position = pos.value; });
      sal.addEventListener('input', () => { const n = parseMoney(sal.value); st.salary = Number.isFinite(n) ? n : ''; update(); });
      sal.addEventListener('blur', () => { if (st.salary) sal.value = moneyField(st.salary); });
      per.addEventListener('change', () => { st.period = per.value; $('#e-period-l', b).textContent = PERIODS[st.period].label; haptic(); update(); });
      name.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); pos.focus(); } });
      pos.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); pos.blur(); } });
      sal.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); sal.blur(); } });
      const startD = bindDate(b, 'e-start', (v) => { st.start = v; const endIn = $('#e-end', b); endIn.min = v && v > `${y}-01-01` ? v : `${y}-01-01`; update(); });
      const endD = bindDate(b, 'e-end', (v) => { st.end = v; update(); });
      bindStepper(b, 'abs', { get: () => st.absences, set: (v) => { st.absences = v; $('#abs-val', b).textContent = v; update(); }, min: 0, max: 366 });
      const hasEnd = $('#e-hasend', b);
      hasEnd.addEventListener('change', () => {
        st.hasEnd = hasEnd.checked;
        $('#end-row', b).hidden = !st.hasEnd;
        haptic();
        update();
      });
      const adv = $('#adv-btn', b);
      adv.addEventListener('click', () => {
        const open = adv.getAttribute('aria-expanded') !== 'true';
        adv.setAttribute('aria-expanded', String(open));
        $('#adv', b).classList.toggle('open', open);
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
        Object.assign(st, { name: '', position: '', start: '', salary: '', absences: 0, hasEnd: false, end: '' });
        name.value = ''; pos.value = ''; sal.value = '';
        $('#e-start', b).value = ''; startD.sync();
        $('#e-end', b).value = ''; endD.sync();
        hasEnd.checked = false; $('#end-row', b).hidden = true;
        $('#abs-val', b).textContent = '0';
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

// ───────────────────────────────────────────── Hoja: PDF
let jspdfPromise = null;
// jsPDF: copia local (funciona sin internet). Respaldo: la misma versión desde
// jsDelivr, verificada con su huella SRI. Si actualizas vendor/, actualiza ambas.
const JSPDF_LOCAL = { src: 'vendor/jspdf.umd.min.js' };
const JSPDF_CDN = {
  src: 'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js',
  integrity: 'sha384-qovJwSBbRDPP5cEjCp8S0UP66wrvnjaa60XMOGzTNanrThcrGfXfnZkvgY8N1KT3',
};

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
    // En el visor de Claude solo se publica la app, sin la copia local.
    const sources = HAS_CLAUDE && IN_FRAME ? [JSPDF_CDN, JSPDF_LOCAL] : [JSPDF_LOCAL, JSPDF_CDN];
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

function openPdfSheet(calc) {
  const t = computeCalc(calc);
  const bad = t.rows.filter((x) => !x.r.valid);
  const opts = { signature: S.data.prefs.pdfSignature !== false, tax: S.data.prefs.pdfTax !== false };
  const body = `
    <div class="group"><div class="group-h">Resumen</div><div class="list">
      <div class="field"><span class="lbl">Negocio</span><span class="row-value muted" style="max-width:60%;overflow:hidden;text-overflow:ellipsis">${esc(calc.business)}</span></div>
      <div class="field"><span class="lbl">Trabajadores incluidos</span><span class="row-value">${t.validCount}</span></div>
      <div class="field"><span class="lbl">Total general</span><span class="row-value" style="font-weight:600">${money(t.total)}</span></div>
    </div><div class="group-f">Hasta 4 trabajadores por hoja, con subtotal en cada hoja, resumen y total general con importe con letra.</div></div>
    ${bad.length ? `<div class="note warn"><span class="ni">${icon('warn', 18)}</span><div><b>${plural(bad.length, 'trabajador incompleto', 'trabajadores incompletos')}</b> no se incluirá${bad.length > 1 ? 'n' : ''} en el PDF: ${bad.map((x) => esc(x.emp.name || 'sin nombre')).join(', ')}.</div></div>` : ''}
    <div class="group"><div class="group-h">Contenido</div><div class="list">
      <div class="field"><label class="lbl" for="o-sign">Firma de recibido<small>Una línea de firma por trabajador</small></label><input type="checkbox" class="switch" id="o-sign" role="switch" ${opts.signature ? 'checked' : ''}></div>
      <div class="field"><label class="lbl" for="o-tax">Exento y gravado de ISR<small>Tope exento: 30 UMA = ${money(exemptCap(calc.year))}</small></label><input type="checkbox" class="switch" id="o-tax" role="switch" ${opts.tax ? 'checked' : ''}></div>
    </div></div>`;
  openSheet({
    title: 'Exportar PDF',
    left: { label: 'Cerrar' },
    body,
    foot: `<button class="btn brand" id="make" ${t.validCount ? '' : 'disabled'}>${icon('doc', 20)}Crear PDF</button>`,
    onMount(sh) {
      const b = sh.body;
      const foot = $('.sheet-foot', sh.node);
      $('#o-sign', b).addEventListener('change', (e) => { opts.signature = e.target.checked; S.data.prefs.pdfSignature = opts.signature; save(); haptic(); });
      $('#o-tax', b).addEventListener('change', (e) => { opts.tax = e.target.checked; S.data.prefs.pdfTax = opts.tax; save(); haptic(); });
      $('#make', foot).addEventListener('click', async (ev) => {
        const btn = ev.currentTarget;
        btn.disabled = true;
        btn.innerHTML = '<span class="spinner"></span>Generando…';
        try {
          const JsPDF = await loadJsPDF();
          const { buildPdf } = await import('./pdf.js');
          const res = buildPdf(JsPDF, calc, opts);
          const blob = res.doc.output('blob');
          const filename = `${safeFilename(`Aguinaldo ${calc.year} - ${calc.business}`)}.pdf`;
          showPdfResult(sh, blob, filename, res);
          haptic('success');
        } catch (err) {
          btn.disabled = false;
          btn.innerHTML = `${icon('doc', 20)}Crear PDF`;
          toast(`No se pudo crear el PDF. ${err.message || ''}`.trim());
        }
      });
    },
  });
}

function showPdfResult(sh, blob, filename, res) {
  const url = URL.createObjectURL(blob);
  const file = typeof File === 'function' ? new File([blob], filename, { type: 'application/pdf' }) : null;
  const canShare = !!(file && navigator.canShare && (() => { try { return navigator.canShare({ files: [file] }); } catch { return false; } })());
  const kb = Math.max(1, Math.round(blob.size / 1024));
  const lines = [22, 34, 46, 58, 70, 82].map((top, i) => `<i class="l" style="top:${top}px;right:${i % 3 === 2 ? 34 : 12}px"></i>`).join('');
  sh.body.innerHTML = `<div class="doc-ok">
      <div class="doc" aria-hidden="true">${lines}<span class="badge">${icon('check', 22, 3)}</span></div>
      <h3>PDF listo</h3>
      <p>${esc(filename)}</p>
      <p>${plural(res.pages, 'hoja', 'hojas')} · ${plural(res.count, 'trabajador', 'trabajadores')} · ${kb} KB</p>
    </div>
    <div class="group"><div class="list">
      <div class="field"><span class="lbl">Total general</span><span class="row-value" style="font-weight:600">${money(res.total)}</span></div>
    </div><div class="group-f">Imprime una copia para que cada trabajador firme de recibido y consérvala como comprobante de pago.</div></div>`;
  const foot = $('.sheet-foot', sh.node);
  const viaClaude = !!S.downloads || (HAS_CLAUDE && IN_FRAME);
  const primary = viaClaude
    ? `<button class="btn brand" data-pdf="save">${icon('download', 20)}Guardar PDF</button>`
    : canShare
      ? `<button class="btn brand" data-pdf="share">${icon('share', 20)}Compartir o guardar</button>`
      : `<button class="btn brand" data-pdf="download">${icon('download', 20)}Descargar PDF</button>`;
  const secondary = viaClaude ? '' : `<button class="btn soft" data-pdf="open">${icon('eye', 20)}Ver PDF</button>${canShare ? `<button class="btn plain" data-pdf="download">Descargar</button>` : ''}`;
  foot.innerHTML = primary + secondary;
  foot.addEventListener('click', async (e) => {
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
      try { await navigator.share({ files: [file], title: filename }); } catch (err) { if (err && err.name !== 'AbortError') toast('No se pudo compartir. Prueba con Descargar.'); }
    } else if (act === 'open') {
      const w = window.open(url, '_blank');
      if (!w) location.href = url;
    } else if (act === 'download') {
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  });
}

// ───────────────────────────────────────────── Hoja: cómo se calcula
function openInfoSheet() {
  const cap = exemptCap(YEAR);
  const uma = umaFor(YEAR);
  const mw = minWageFor(YEAR);
  const contact = [
    FIRM.whatsapp && `<a class="row" href="https://wa.me/${esc(FIRM.whatsapp)}" target="_blank" rel="noopener"><span class="ic" style="background:#25D366">${icon('chat', 18, 2)}</span><span class="row-label">WhatsApp</span><span class="row-value muted">${esc(FIRM.phone || FIRM.whatsapp)}</span></a>`,
    FIRM.phone && `<a class="row" href="tel:${esc(FIRM.phone.replace(/\s+/g, ''))}"><span class="ic" style="background:#34C759">${icon('phone', 18, 2)}</span><span class="row-label">Llamar</span><span class="row-value muted">${esc(FIRM.phone)}</span></a>`,
    FIRM.email && `<a class="row" href="mailto:${esc(FIRM.email)}"><span class="ic" style="background:#0F5D76">${icon('mail', 18, 2)}</span><span class="row-label">Correo</span><span class="row-value muted">${esc(FIRM.email)}</span></a>`,
  ].filter(Boolean).join('');
  const body = `
    <div class="brandbar stacked">${markSVG('mark')}${wordmarkSVG('wm')}</div>
    <div class="prose">
      <h4>¿Cómo se calcula?</h4>
      <p>Cada trabajador recibe, como mínimo, 15 días de salario por año completo. Si laboró menos tiempo, recibe la parte proporcional.</p>
      <span class="formula">Aguinaldo = salario diario × días de aguinaldo × días laborados ÷ 365</span>
      <p><b>Ejemplo:</b> gana $9,000 al mes, es decir $300 diarios. Si trabajó todo el año: $300 × 15 = <b>$4,500</b>. Si entró el 1 de julio (184 días): $300 × 15 × 184 ÷ 365 = <b>$2,268.49</b>.</p>
    </div>
    <div class="prose">
      <h4>Salario diario</h4>
      <p>Mensual ÷ 30, quincenal ÷ 15, catorcenal ÷ 14 y semanal ÷ 7 (art. 89 LFT). Usa el salario base, sin horas extra ni bonos.</p>
    </div>
    <div class="prose">
      <h4>Impuesto (ISR)</h4>
      <p>El aguinaldo está exento hasta 30 UMA: <b>${money(cap)}</b> en ${uma.year} (UMA de ${money(uma.value)} diarios, art. 93 fr. XIV LISR). Lo que exceda es ingreso gravado y causa retención de ISR. Tu asesor te ayuda con ese cálculo.</p>
    </div>
    <div class="prose">
      <h4>Fecha límite</h4>
      <p>Se paga antes del ${LEGAL.deadlineDay} de diciembre. También le corresponde la parte proporcional a quien dejó de trabajar durante el año.</p>
    </div>
    <div class="prose">
      <h4>Privacidad</h4>
      <p>Todo se guarda solo en este dispositivo. La app no tiene cuentas ni servidores, así que nadie más puede ver tu información. Si borras los datos del navegador, también se borran tus cálculos.</p>
    </div>
    ${contact ? `<div class="group"><div class="group-h">Contacta a tu asesor</div><div class="list">${contact}</div></div>` : ''}
    <div class="group"><div class="list"><button class="row center" data-act="example">Crear un cálculo de ejemplo</button></div></div>
    <p class="foot">${esc(FIRM.name)}${FIRM.city ? ` · ${esc(FIRM.city)}` : ''}<br>Salario mínimo ${mw.year}: ${money(mw.value.general)} diarios (zona general) y ${money(mw.value.frontera)} (frontera norte).</p>`;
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
      { name: 'Ana Karen Soto Medina', position: 'Cajera', start: `${y}-03-16`, salary: 4800, period: 'quincenal', absences: 0, end: null },
      { name: 'Luis Ángel Ortiz Reyes', position: 'Mesero', start: `${y}-06-01`, salary: 330, period: 'diario', absences: 0, end: null },
      { name: 'Diana Paola Núñez Gil', position: 'Ayudante de cocina', start: `${y - 1}-11-03`, salary: 2205, period: 'semanal', absences: 0, end: `${y}-09-30` },
    ].map((e) => ({ id: store.uid('e'), ...e })),
  };
  S.data.calcs.push(c);
  save();
  return c;
}

// ───────────────────────────────────────────── Acciones globales
const ACTIONS = {
  back: () => back(),
  info: () => openInfoSheet(),
  'new-calc': () => openCalcSheet(),
  'open-calc': (b) => push(CalcScreen(b.dataset.id)),
  'add-emp': (b) => { const c = findCalc(b.dataset.id); if (c) openEmpSheet(c); },
  'edit-emp': (b) => { const c = findCalc(b.dataset.id); const e = c?.employees.find((x) => x.id === b.dataset.eid); if (e) openEmpSheet(c, e); },
  'edit-calc': (b) => { const c = findCalc(b.dataset.id); if (c) openCalcSheet(c); },
  pdf: (b) => { const c = findCalc(b.dataset.id); if (c) openPdfSheet(c); },
  example: () => {
    const c = createExample();
    const layer = document.querySelector('#layers .layer');
    if (layer) layer.querySelector('[data-sheet="ok"]')?.click();
    popToRoot();
    current().update();
    setTimeout(() => push(CalcScreen(c.id)), layer ? 380 : 120);
  },
  'dismiss-install': () => { S.data.prefs.installDismissed = true; save(); current().update(); },
  install: async () => {
    if (!S.installEvt) return;
    S.installEvt.prompt();
    try { await S.installEvt.userChoice; } catch { /* opcional */ }
    S.installEvt = null;
    current().update();
  },
  'calc-menu': async (b) => {
    const c = findCalc(b.dataset.id);
    if (!c) return;
    const r = await actionSheet({
      title: c.business,
      actions: [
        { label: 'Editar datos del cálculo', value: 'edit' },
        { label: `Duplicar para ${c.year + 1}`, value: 'dup' },
        { label: 'Eliminar cálculo', style: 'destructive', value: 'del' },
      ],
    });
    if (r === 'edit') openCalcSheet(c);
    if (r === 'dup') {
      const copy = {
        ...JSON.parse(JSON.stringify(c)), id: store.uid('c'), year: c.year + 1, createdAt: Date.now(), updatedAt: Date.now(),
        employees: c.employees.filter((e) => !e.end).map((e) => ({ ...e, id: store.uid('e'), absences: 0 })),
      };
      S.data.calcs.push(copy);
      save();
      hud('Duplicado');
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
  initNav(document.getElementById('nav'));
  trackKeyboard();
  push(HomeScreen(), { animate: false });
  store.requestPersistence();
  store.onExternalChange(() => { S.data = store.load(); screens().forEach((s) => s.update && s.update()); });

  // En el visor de Claude: guardar archivos mediante la capacidad "downloads"
  if (HAS_CLAUDE) {
    S.downloadsReady = window.claude.use('downloads').then((d) => { S.downloads = d || null; return S.downloads; }).catch(() => null);
  }

  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); S.installEvt = e; screens()[0]?.update(); });

  if ('serviceWorker' in navigator && !IN_FRAME && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

start();
