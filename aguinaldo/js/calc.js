// Motor de cálculo del aguinaldo (Art. 87 de la Ley Federal del Trabajo).
// Funciones puras, sin acceso al DOM: se usan en la app, en el PDF y en las pruebas.

import { LEGAL } from './config.js';

const MS_DAY = 86400000;

/** Periodicidades de pago y su divisor para obtener el salario diario (Art. 89 LFT). */
export const PERIODS = {
  diario:     { label: 'Diario',     noun: 'diario',     divisor: 1 },
  semanal:    { label: 'Semanal',    noun: 'semanal',    divisor: 7 },
  catorcenal: { label: 'Catorcenal', noun: 'catorcenal', divisor: 14 },
  quincenal:  { label: 'Quincenal',  noun: 'quincenal',  divisor: 15 },
  mensual:    { label: 'Mensual',    noun: 'mensual',    divisor: 30 },
};

/** Redondeo a centavos (mitad hacia arriba). */
export function round2(x) {
  return Math.round((Number(x) + Number.EPSILON) * 100) / 100;
}

export function daysInYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 366 : 365;
}

/** 'AAAA-MM-DD' → número de día (UTC) o null si no es una fecha válida. */
export function dayNumber(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '').trim());
  if (!m) return null;
  const y = +m[1], mo = +m[2] - 1, d = +m[3];
  const t = Date.UTC(y, mo, d);
  const dt = new Date(t);
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo || dt.getUTCDate() !== d) return null;
  return Math.round(t / MS_DAY);
}

/** Número de día → 'AAAA-MM-DD'. */
export function isoFromDay(n) {
  return new Date(n * MS_DAY).toISOString().slice(0, 10);
}

/** Último valor conocido de una tabla anual {año: valor} para el año pedido. */
function byYear(table, year) {
  const years = Object.keys(table).map(Number).sort((a, b) => a - b);
  let pick = years[0];
  for (const y of years) if (y <= year) pick = y;
  return { year: pick, value: table[pick], estimated: pick !== year };
}

/** UMA diaria aplicable al ejercicio (la vigente en diciembre de ese año). */
export function umaFor(year) {
  return byYear(LEGAL.uma, year);
}

export function minWageFor(year) {
  return byYear(LEGAL.minWage, year);
}

/** Tope exento de ISR del aguinaldo: 30 UMA (Art. 93, fr. XIV LISR). */
export function exemptCap(year) {
  return round2(LEGAL.exemptUmaDays * umaFor(year).value);
}

/** Salario diario a partir del monto y la periodicidad capturados. */
export function dailySalary(amount, period) {
  const a = Number(amount);
  if (!Number.isFinite(a) || a <= 0) return 0;
  const p = PERIODS[period] || PERIODS.diario;
  return a / p.divisor;
}

function toInt(v) {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/**
 * Aguinaldo pendiente del año anterior (regularización): la parte proporcional
 * de lo laborado en ese año que no se pagó en su momento. Va de la fecha de
 * ingreso (o el 1 de enero) al 31 de diciembre de ese año. Usa el salario de ese
 * año si se capturó (prevSalary, misma periodicidad); si no, el salario actual.
 */
function previousYear(emp, year, start, end, sdNow, aguinaldoDays) {
  const py = year - 1;
  const pStart = dayNumber(`${py}-01-01`);
  const pEnd = dayNumber(`${py}-12-31`);
  if (start === null || start > pEnd) return null;
  const from = Math.max(start, pStart);
  const to = end !== null ? Math.min(end, pEnd) : pEnd;
  if (to < from) return null;
  const worked = to - from + 1;
  const diy = daysInYear(py);
  const own = dailySalary(emp.prevSalary, emp.period);
  const sd = own > 0 ? own : sdNow;
  const propDays = aguinaldoDays * Math.min(worked / diy, 1);
  const mw = minWageFor(py);
  return {
    year: py, from: isoFromDay(from), to: isoFromDay(to), worked, daysInYear: diy, fullYear: worked >= diy,
    propDays, sd, ownSalary: own > 0, belowMin: mw.year === py && sd + 0.004 < mw.value.general,
    amount: round2(sd * propDays),
  };
}

/**
 * Calcula el aguinaldo de un trabajador.
 * El aguinaldo del ejercicio solo cuenta días de ese año. Si prevPending está
 * activo, se suma además lo pendiente del año anterior (ver previousYear).
 * @param {object} emp  {name, start, end, salary, period, absences, prevPending, prevSalary}
 * @param {object} calc {year, days}
 */
export function computeEmployee(emp, calc) {
  const year = Number(calc.year);
  const aguinaldoDays = Math.max(Number(calc.days) || 0, 0);
  const diy = daysInYear(year);
  const yStart = dayNumber(`${year}-01-01`);
  const yEnd = dayNumber(`${year}-12-31`);
  const errors = [];
  const notes = [];

  const start = dayNumber(emp.start);
  const end = emp.end ? dayNumber(emp.end) : null;
  const sd = dailySalary(emp.salary, emp.period);

  if (!String(emp.name || '').trim()) errors.push('Falta el nombre');
  if (start === null) errors.push('Falta la fecha de ingreso');
  if (!(sd > 0)) errors.push('Falta el salario');
  if (emp.end && end === null) errors.push('La fecha de baja no es válida');
  if (start !== null && end !== null && end < start) errors.push('La fecha de baja es anterior al ingreso');

  let from = yStart, to = yEnd, calendarDays = 0, absences = 0, worked = 0;
  if (start !== null && !(end !== null && end < start)) {
    from = Math.max(start, yStart);
    to = Math.min(end !== null ? end : yEnd, yEnd);
    calendarDays = to >= from ? to - from + 1 : 0;
    absences = Math.min(toInt(emp.absences), calendarDays);
    worked = calendarDays - absences;
    if (start > yEnd) notes.push(`Ingresó después de ${year}`);
    if (end !== null && end < yStart) notes.push(`Causó baja antes de ${year}`);
  }

  const ratio = Math.min(worked / diy, 1);
  const fullYear = worked >= diy;
  const propDays = aguinaldoDays * ratio;
  const valid = errors.length === 0;
  const ordinary = valid ? round2(sd * propDays) : 0;
  const prev = valid && emp.prevPending ? previousYear(emp, year, start, end, sd, aguinaldoDays) : null;
  const amount = round2(ordinary + (prev ? prev.amount : 0));
  // La exención de 30 UMA es por lo que se recibe en el año de calendario:
  // incluye lo pendiente del año anterior que se paga en este.
  const cap = exemptCap(year);
  const exempt = round2(Math.min(amount, cap));
  const taxable = round2(amount - exempt);

  const mw = minWageFor(year).value;
  if (valid && sd > 0 && sd + 0.004 < mw.general) {
    notes.push(`Salario diario menor al mínimo general ${minWageFor(year).year}`);
  }

  const cut = isoFromDay(end !== null ? Math.min(end, yEnd) : yEnd);
  return {
    valid, errors, notes,
    seniority: start !== null ? seniority(emp.start, cut) : { years: 0, months: 0 },
    sd, dailySalaryRounded: round2(sd),
    from: isoFromDay(from), to: isoFromDay(to),
    calendarDays, absences, worked, daysInYear: diy,
    fullYear, ratio, propDays, aguinaldoDays,
    ordinary, prev, amount, exempt, taxable,
  };
}

/** Antigüedad completa (años y meses) entre el ingreso y una fecha de corte, ambas inclusive. */
export function seniority(startISO, endISO) {
  const a = dayNumber(startISO);
  const b = dayNumber(endISO);
  if (a === null || b === null || b < a) return { years: 0, months: 0 };
  const s = new Date(a * MS_DAY);
  const e = new Date((b + 1) * MS_DAY);
  let months = (e.getUTCFullYear() - s.getUTCFullYear()) * 12 + (e.getUTCMonth() - s.getUTCMonth());
  if (e.getUTCDate() < s.getUTCDate()) months -= 1;
  return { years: Math.floor(months / 12), months: months % 12 };
}

/** Calcula todos los trabajadores y los totales de un cálculo. */
export function computeCalc(calc) {
  const rows = (calc.employees || []).map((emp) => ({ emp, r: computeEmployee(emp, calc) }));
  const sum = (k) => round2(rows.reduce((a, x) => a + x.r[k], 0));
  const validRows = rows.filter((x) => x.r.valid);
  const prevRows = rows.filter((x) => x.r.prev);
  return {
    rows,
    count: rows.length,
    validCount: validRows.length,
    total: sum('amount'),
    ordinary: sum('ordinary'),
    prevYear: Number(calc.year) - 1,
    prevCount: prevRows.length,
    prevTotal: round2(prevRows.reduce((a, x) => a + x.r.prev.amount, 0)),
    exempt: sum('exempt'),
    taxable: sum('taxable'),
    cap: exemptCap(calc.year),
    uma: umaFor(calc.year),
  };
}

/** Días que faltan (desde hoy, fecha local) para el límite de pago del año. */
export function daysToDeadline(year, today = new Date()) {
  const t = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / MS_DAY;
  const d = Date.UTC(year, 11, LEGAL.deadlineDay) / MS_DAY;
  return Math.round(d - t);
}

// ───────────────────────────────────────────── Importe con letra (es-MX)
const UNI = ['', 'UNO', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE'];
const DIEZ_VEINTINUEVE = ['DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISÉIS', 'DIECISIETE',
  'DIECIOCHO', 'DIECINUEVE', 'VEINTE', 'VEINTIUNO', 'VEINTIDÓS', 'VEINTITRÉS', 'VEINTICUATRO',
  'VEINTICINCO', 'VEINTISÉIS', 'VEINTISIETE', 'VEINTIOCHO', 'VEINTINUEVE'];
const DEC = ['', '', '', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
const CEN = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS',
  'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];

function upTo99(n) {
  if (n < 10) return UNI[n];
  if (n < 30) return DIEZ_VEINTINUEVE[n - 10];
  const d = Math.floor(n / 10), u = n % 10;
  return DEC[d] + (u ? ' Y ' + UNI[u] : '');
}
function upTo999(n) {
  if (n === 100) return 'CIEN';
  const c = Math.floor(n / 100), r = n % 100;
  return [CEN[c], r ? upTo99(r) : ''].filter(Boolean).join(' ');
}
const apocope = (s) => s.replace(/VEINTIUNO$/, 'VEINTIÚN').replace(/UNO$/, 'UN');

export function integerToWords(n) {
  n = Math.floor(Math.abs(n));
  if (n === 0) return 'CERO';
  const parts = [];
  const millions = Math.floor(n / 1e6);
  const thousands = Math.floor((n % 1e6) / 1000);
  const rest = n % 1000;
  if (millions) parts.push(millions === 1 ? 'UN MILLÓN' : apocope(integerToWords(millions)) + ' MILLONES');
  if (thousands) parts.push(thousands === 1 ? 'MIL' : apocope(upTo999(thousands)) + ' MIL');
  if (rest) parts.push(upTo999(rest));
  return parts.join(' ');
}

/** 23450.5 → 'VEINTITRÉS MIL CUATROCIENTOS CINCUENTA PESOS 50/100 M.N.' */
export function amountInWords(x) {
  const cents = Math.round(round2(x) * 100);
  const int = Math.floor(cents / 100);
  const c = cents % 100;
  const words = apocope(integerToWords(int));
  const de = int >= 1e6 && int % 1e6 === 0 ? ' DE' : '';
  return `${words}${de} ${int === 1 ? 'PESO' : 'PESOS'} ${String(c).padStart(2, '0')}/100 M.N.`;
}
