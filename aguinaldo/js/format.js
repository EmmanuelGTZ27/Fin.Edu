// Formatos para México (moneda, fechas, nombres).

const MXN = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const N2 = new Intl.NumberFormat('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const N0 = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 0 });

export const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
  'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** 1234.5 → '$1,234.50' */
export function money(n) {
  return MXN.format(Number(n) || 0).replace(/^MX\$|^MXN\s?/, '$');
}

/** 12.0821 → '12.08' */
export function num2(n) {
  return N2.format(Number(n) || 0);
}

/** Días con decimales solo si hacen falta: 15 → '15', 12.08 → '12.08' */
export function days(n) {
  const r = Math.round((Number(n) || 0) * 100) / 100;
  return Number.isInteger(r) ? N0.format(r) : N2.format(r);
}

function parts(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  return m ? { y: +m[1], m: +m[2], d: +m[3] } : null;
}

/** '2024-03-15' → '15 mar 2024' */
export function dateShort(iso) {
  const p = parts(iso);
  return p ? `${p.d} ${MONTHS_SHORT[p.m - 1]} ${p.y}` : '';
}

/** '2024-03-15' → '15/03/2024' */
export function dateNum(iso) {
  const p = parts(iso);
  return p ? `${String(p.d).padStart(2, '0')}/${String(p.m).padStart(2, '0')}/${p.y}` : '';
}

/** Periodo corto: ('2026-04-01', '2026-12-31') → '1 abr – 31 dic 2026'. */
export function periodShort(from, to) {
  const a = parts(from);
  const b = parts(to);
  if (!a || !b) return '';
  if (a.y !== b.y) return `${dateShort(from)} – ${dateShort(to)}`;
  return `${a.d} ${MONTHS_SHORT[a.m - 1]} – ${b.d} ${MONTHS_SHORT[b.m - 1]} ${b.y}`;
}

/** Periodo con números: ('2026-04-01', '2026-12-31') → '01/04 – 31/12/2026'. */
export function periodNum(from, to) {
  const a = parts(from);
  const b = parts(to);
  if (!a || !b) return '';
  if (a.y !== b.y) return `${dateNum(from)} – ${dateNum(to)}`;
  const dm = (p) => `${String(p.d).padStart(2, '0')}/${String(p.m).padStart(2, '0')}`;
  return `${dm(a)} – ${dm(b)}/${b.y}`;
}

/** Date → '8 de diciembre de 2026' */
export function dateLong(date = new Date()) {
  return `${date.getDate()} de ${MONTHS[date.getMonth()]} de ${date.getFullYear()}`;
}

/** Fecha local de hoy en 'AAAA-MM-DD' (no usa UTC). */
export function todayISO(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

/** 'María Fernanda Ríos' → 'MR' */
export function initials(name) {
  const w = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!w.length) return '?';
  const first = w[0][0];
  const last = w.length > 2 ? w[w.length - 2][0] : (w[1] ? w[1][0] : '');
  return (first + last).toUpperCase();
}

/** Acepta '12,500.50', '12500,5', '$ 9 000' … → número o NaN */
export function parseMoney(input) {
  let s = String(input ?? '').replace(/[^\d.,]/g, '');
  if (!s) return NaN;
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  const commaIsDecimal = lastComma > lastDot &&
    (lastDot > -1 || /^\d{1,2}$/.test(s.slice(lastComma + 1)));
  if (commaIsDecimal) {
    s = s.slice(0, lastComma).replace(/[.,]/g, '') + '.' + s.slice(lastComma + 1);
  } else {
    s = s.replace(/,/g, '');
    const i = s.indexOf('.');
    if (i > -1) s = s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, '');
  }
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : NaN;
}

/** Número para mostrar en un campo de captura (sin símbolo): 9000 → '9,000.00' */
export function moneyField(n) {
  return Number.isFinite(Number(n)) && Number(n) > 0 ? N2.format(Number(n)) : '';
}

/** {years: 3, months: 10} → '3 años 10 meses' */
export function seniorityText(sn) {
  if (!sn || (!sn.years && !sn.months)) return 'Menos de un mes';
  const y = sn.years ? `${sn.years} ${sn.years === 1 ? 'año' : 'años'}` : '';
  const m = sn.months ? `${sn.months} ${sn.months === 1 ? 'mes' : 'meses'}` : '';
  return [y, m].filter(Boolean).join(' ');
}

export function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}

/** Nombre de archivo seguro y sin acentos (algunos sistemas los cambian o los rechazan). */
export function safeFilename(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]+/g, '').replace(/[\\/:*?"<>|#%]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) || 'Aguinaldo';
}
