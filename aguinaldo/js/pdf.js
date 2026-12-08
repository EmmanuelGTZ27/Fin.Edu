// PDF membretado del cálculo de aguinaldo (tamaño carta).
// Recibe el constructor jsPDF para funcionar igual en el navegador y en pruebas.

import { BRAND } from './brand.js';
import { FIRM, LEGAL } from './config.js';
import { computeCalc, amountInWords, PERIODS } from './calc.js';
import { money, days, dateNum, dateLong, periodNum, seniorityText } from './format.js';

const PW = 215.9;
const PH = 279.4;
const M = 16;
const CW = PW - 2 * M;
const TOP_FIRST = 87;     // inicio de tarjetas en la primera hoja
const TOP_NEXT = 37;      // inicio de contenido en hojas siguientes
const BOTTOM = 255;       // límite inferior del contenido
const CARDS_END = 251;    // ninguna tarjeta pasa de aquí (deja lugar al subtotal)
const CARD_H = 48;
const CARD_H_PREV = 59;   // tarjeta con aguinaldo pendiente del año anterior (lleva desglose)
const CARD_GAP = 3.5;
const cardHeight = (r) => (r.prev ? CARD_H_PREV : CARD_H);

// Fondo siempre blanco: el azul petróleo se usa en textos, bordes y el logotipo.
const C = {
  petrol: '#0C3C4F', copper: '#B87333', ivory: '#F7F3EA',
  ink: '#1D2A31', gray: '#5F6C74', gray2: '#8A959C', line: '#D6DDE1', zebra: '#F6F7F8', white: '#FFFFFF',
};

/** Recuadro blanco con borde (sin relleno de color). */
function box(doc, x, y, w, h, r, color = C.petrol, lw = 0.45) {
  doc.setDrawColor(color);
  doc.setLineWidth(lw);
  doc.setFillColor(C.white);
  doc.roundedRect(x, y, w, h, r, r, 'FD');
}

// ───────────────────────────────────────────── Trazos vectoriales del logo
function drawPath(doc, d, tx, ty, s) {
  const re = /([MLCZ])([^MLCZ]*)/g;
  let m;
  while ((m = re.exec(d))) {
    const n = m[2].trim() ? m[2].trim().split(/[\s,]+/).map(Number) : [];
    const X = (i) => tx + n[i] * s;
    const Y = (i) => ty + n[i] * s;
    if (m[1] === 'M') doc.moveTo(X(0), Y(1));
    else if (m[1] === 'L') doc.lineTo(X(0), Y(1));
    else if (m[1] === 'C') doc.curveTo(X(0), Y(1), X(2), Y(3), X(4), Y(5));
    else doc.close();
  }
  doc.fill();
}

function drawMark(doc, x, y, size, { bg = C.petrol, fg = C.ivory, rule = C.copper } = {}) {
  const s = size / BRAND.mark.size;
  if (bg) {
    doc.setFillColor(bg);
    doc.roundedRect(x, y, size, size, BRAND.mark.rx * s, BRAND.mark.rx * s, 'F');
  }
  doc.setFillColor(fg);
  drawPath(doc, BRAND.mark.g, x, y, s);
  doc.setFillColor(rule);
  for (const [rx, ry, rw, rh] of BRAND.mark.rules) {
    doc.roundedRect(x + rx * s, y + ry * s, rw * s, rh * s, (rh * s) / 2, (rh * s) / 2, 'F');
  }
}

function drawWordmark(doc, x, y, h, word = C.petrol, sub = C.copper) {
  const s = h / BRAND.wordmark.h;
  doc.setFillColor(word);
  drawPath(doc, BRAND.wordmark.word, x, y, s);
  doc.setFillColor(sub);
  drawPath(doc, BRAND.wordmark.sub, x, y, s);
  return BRAND.wordmark.w * s;
}

function drawLockup(doc, x, y, h) {
  drawMark(doc, x, y, h);
  const wh = h * 0.66;
  return h + h * 0.24 + drawWordmark(doc, x + h + h * 0.24, y + (h - wh) / 2, wh);
}

// ───────────────────────────────────────────── Texto
function text(doc, s, x, y, o = {}) {
  s = String(s);
  doc.setFont('helvetica', o.bold ? 'bold' : 'normal');
  doc.setFontSize(o.size || 9);
  doc.setTextColor(o.color || C.ink);
  let align = o.align || 'left';
  if (o.cs && align !== 'left') {
    // jsPDF no considera el espaciado entre letras al alinear: se calcula aquí
    const w = doc.getTextWidth(s) + o.cs * Math.max(s.length - 1, 0);
    x = align === 'right' ? x - w : x - w / 2;
    align = 'left';
  }
  doc.setCharSpace(o.cs || 0);
  doc.text(s, x, y, { align, baseline: 'alphabetic' });
  doc.setCharSpace(0);
}

function width(doc, s, size, bold, cs = 0) {
  doc.setFont('helvetica', bold ? 'bold' : 'normal');
  doc.setFontSize(size);
  return doc.getTextWidth(String(s)) + cs * Math.max(String(s).length - 1, 0);
}

function fit(doc, s, maxW, size, bold) {
  s = String(s || '');
  if (width(doc, s, size, bold) <= maxW) return s;
  while (s.length > 1 && width(doc, s + '...', size, bold) > maxW) s = s.slice(0, -1);
  return s.trimEnd() + '...';
}

function hline(doc, x1, x2, y, color = C.line, w = 0.2) {
  doc.setDrawColor(color);
  doc.setLineWidth(w);
  doc.line(x1, y, x2, y);
}

/** Doble subrayado contable (motivo del logotipo). */
function doubleRule(doc, x1, x2, y, color = C.copper, w = 0.32, gap = 0.85) {
  hline(doc, x1, x2, y, color, w);
  hline(doc, x1, x2, y + gap, color, w);
}

// ───────────────────────────────────────────── Estructura de la hoja
function header(doc, calc, issued) {
  drawLockup(doc, M, 10, 13);
  text(doc, 'CÁLCULO DE AGUINALDO', PW - M, 15.2, { size: 10.5, bold: true, color: C.petrol, align: 'right', cs: 0.35 });
  text(doc, `Ejercicio ${calc.year}`, PW - M, 20.3, { size: 9, color: C.gray, align: 'right' });
  text(doc, `Emitido el ${dateLong(issued)}`, PW - M, 24.6, { size: 7.8, color: C.gray2, align: 'right' });
  hline(doc, M, PW - M, 29.6, C.petrol, 0.35);
}

function footer(doc, page, pages) {
  const y = PH - 17.5;
  hline(doc, M, PW - M, y, C.line, 0.25);
  text(doc, FIRM.name, M, y + 5, { size: 7.6, bold: true, color: C.petrol });
  const contact = [FIRM.phone && `Tel. ${FIRM.phone}`, FIRM.email, FIRM.website, FIRM.city].filter(Boolean).join('  ·  ');
  text(doc, contact || 'Documento informativo elaborado con la app de aguinaldo del despacho.', M, y + 9, { size: 7, color: C.gray });
  text(doc, `Página ${page} de ${pages}`, PW - M, y + 5, { size: 7.6, color: C.gray, align: 'right' });
}

function clientBlock(doc, calc, t, validCount) {
  const boxW = 68;
  const maxName = CW - boxW - 8;
  text(doc, 'PATRÓN / NEGOCIO', M, 39.5, { size: 7, color: C.gray, cs: 0.45 });
  // Razón social: hasta 2 renglones; si no cabe, se reduce la letra antes de recortar.
  const business = String(calc.business || 'Sin nombre').replace(/\s+/g, ' ').trim();
  doc.setFont('helvetica', 'bold');
  let size = 15;
  let lines;
  for (;;) {
    doc.setFontSize(size);
    lines = doc.splitTextToSize(business, maxName);
    if (lines.length <= 2 || size <= 11) break;
    size -= 1;
  }
  if (lines.length > 2) lines = [lines[0], fit(doc, lines.slice(1).join(' '), maxName, size, true)];
  const lead = size * 0.4;
  lines.forEach((ln, i) => text(doc, ln, M, 46.5 + i * lead, { size, bold: true }));
  const after = 46.5 + (lines.length - 1) * lead;
  if (calc.rfc) text(doc, `RFC: ${String(calc.rfc).toUpperCase()}`, M, after + 5.5, { size: 8.6, color: C.gray });

  const bx = PW - M - boxW;
  box(doc, bx, 34.5, boxW, 25, 2.4, C.petrol, 0.5);
  text(doc, 'TOTAL A PAGAR', bx + 5.5, 41, { size: 7, color: C.gray, cs: 0.45 });
  const amt = money(t.total);
  const amtSize = width(doc, amt, 17, true) <= boxW - 11 ? 17 : 14.5;
  text(doc, amt, bx + 5.5, 49.2, { size: amtSize, bold: true, color: C.petrol });
  const aw = width(doc, amt, amtSize, true);
  doubleRule(doc, bx + 5.5, bx + 5.5 + Math.min(aw, boxW - 11), 51.2, C.copper, 0.35, 0.9);
  text(doc, `${validCount} ${validCount === 1 ? 'trabajador' : 'trabajadores'}  ·  ${days(calc.days)} días de aguinaldo`, bx + 5.5, 56.6, { size: 7.4, color: C.gray });

  // Parámetros
  const y = 64;
  box(doc, M, y, CW, 14, 2, C.line, 0.25);
  const cells = [
    ['Días de aguinaldo', `${days(calc.days)} días de salario`],
    ['Periodo del cálculo', `01/01/${calc.year} al 31/12/${calc.year}`],
    ['Fecha límite de pago', `${LEGAL.deadlineDay}/12/${calc.year}`],
    [`Exento de ISR (30 UMA ${t.uma.year})`, money(t.cap)],
  ];
  const cw = CW / cells.length;
  cells.forEach(([k, v], i) => {
    const x = M + 5 + i * cw;
    text(doc, k, x, y + 5.4, { size: 6.9, color: C.gray });
    text(doc, v, x, y + 10.6, { size: 9, bold: true, color: C.ink });
  });
  text(doc, 'Detalle por trabajador', M, 84, { size: 10, bold: true, color: C.petrol });
}

function card(doc, y, idx, emp, r, calc, opt) {
  const x = M;
  const H = cardHeight(r);
  doc.setDrawColor(C.line);
  doc.setLineWidth(0.25);
  doc.setFillColor(C.white);
  doc.roundedRect(x, y, CW, H, 2.4, 2.4, 'FD');

  // Encabezado: número, nombre, puesto, importe
  doc.setDrawColor(C.petrol);
  doc.setLineWidth(0.4);
  doc.setFillColor(C.white);
  doc.circle(x + 7.6, y + 8.4, 3.6, 'FD');
  text(doc, String(idx), x + 7.6, y + 9.65, { size: 7.6, bold: true, color: C.petrol, align: 'center' });
  const amt = money(r.amount);
  const aw = width(doc, amt, 15, true);
  const label = r.prev ? `AGUINALDO ${calc.year} + PENDIENTE ${r.prev.year}` : 'AGUINALDO';
  const nameMax = CW - 14 - Math.max(aw, width(doc, label, 6.8, false, 0.4)) - 16;
  text(doc, fit(doc, emp.name, nameMax, 11.5, true), x + 14, y + 9.6, { size: 11.5, bold: true });
  if (emp.position) text(doc, fit(doc, emp.position, nameMax, 8.4), x + 14, y + 14.4, { size: 8.4, color: C.gray });
  text(doc, label, x + CW - 6, y + 7.2, { size: 6.8, color: C.gray, align: 'right', cs: 0.4 });
  text(doc, amt, x + CW - 6, y + 14.2, { size: 15, bold: true, color: C.petrol, align: 'right' });
  doubleRule(doc, x + CW - 6 - aw, x + CW - 6, y + 16.1);

  hline(doc, x + 6, x + CW - 6, y + 20.4);

  // Datos
  const period = PERIODS[emp.period] || PERIODS.diario;
  const salary = emp.period === 'diario' ? `${money(emp.salary)} diario` : `${money(emp.salary)} ${period.noun}`;
  const cols = [
    ['FECHA DE INGRESO', dateNum(emp.start), emp.end ? `Baja: ${dateNum(emp.end)}` : `Antigüedad: ${seniorityText(r.seniority)}`],
    ['SALARIO', salary, emp.period === 'diario' ? 'Cuota diaria' : `Diario: ${money(r.sd)}`],
    ['PERIODO QUE SE PAGA', periodNum(r.from, r.to), `${r.worked} de ${r.daysInYear} días${r.absences ? ` · ${r.absences} ${r.absences === 1 ? 'falta' : 'faltas'}` : ''}`],
    ['DÍAS DE AGUINALDO', `${days(r.propDays)} de ${days(calc.days)}`, r.fullYear ? 'Completo' : `${days(calc.days)} × ${r.worked} / ${r.daysInYear}`],
  ];
  const cw = (CW - 12) / 4;
  cols.forEach(([k, v, s], i) => {
    const cx = x + 6 + i * cw;
    text(doc, k, cx, y + 25.2, { size: 6.5, color: C.gray, cs: 0.25 });
    text(doc, fit(doc, v, cw - 3, 9.4, true), cx, y + 30.4, { size: 9.4, bold: true });
    text(doc, fit(doc, s, cw - 3, 7.3), cx, y + 34.4, { size: 7.3, color: C.gray });
  });

  // Desglose: aguinaldo del ejercicio + pendiente del año anterior
  if (r.prev) {
    const p = r.prev;
    doc.setLineDashPattern([0.8, 0.8], 0);
    hline(doc, x + 6, x + CW - 6, y + 38, C.line, 0.25);
    doc.setLineDashPattern([], 0);
    const lines = [
      [`AGUINALDO ${calc.year}`, `${periodNum(r.from, r.to)} · ${days(r.propDays)} días de salario · salario diario ${money(r.sd)}`, r.ordinary],
      [`PENDIENTE ${p.year}`, `${periodNum(p.from, p.to)} · ${p.worked} días · ${days(p.propDays)} días de salario · salario diario ${money(p.sd)}`, p.amount],
    ];
    lines.forEach(([k, v, a], i) => {
      const ly = y + 42.6 + i * 4.8;
      const am = money(a);
      text(doc, k, x + 6, ly, { size: 6.5, color: C.gray, cs: 0.25 });
      text(doc, fit(doc, v, CW - 6 - width(doc, am, 8.6, true) - 6 - 40, 7.6), x + 40, ly, { size: 7.6 });
      text(doc, am, x + CW - 6, ly, { size: 8.6, bold: true, align: 'right' });
    });
  }

  // Pie de tarjeta: ISR a la izquierda y firma de recibido a la derecha
  const off = H - CARD_H;
  if (opt.tax) {
    text(doc, `ISR:  exento ${money(r.exempt)}   ·   gravado ${money(r.taxable)}`, x + 6, y + 42.6 + off, { size: 7.5, color: C.gray });
  }
  if (opt.signature) {
    hline(doc, x + CW - 74, x + CW - 6, y + 41 + off, C.gray2, 0.25);
    text(doc, 'Recibí de conformidad  ·  Firma del trabajador', x + CW - 40, y + 44.6 + off, { size: 6.8, color: C.gray, align: 'center' });
  }
}

function subtotal(doc, y, from, to, total, count, amount) {
  text(doc, `Trabajadores ${from} a ${to} de ${count}`, M + 1, y, { size: 7.8, color: C.gray });
  text(doc, 'Subtotal de esta hoja', PW - M - 1 - width(doc, money(amount), 10.5, true) - 4, y, { size: 7.8, color: C.gray, align: 'right' });
  text(doc, money(amount), PW - M - 1, y, { size: 10.5, bold: true, align: 'right' });
}

// ───────────────────────────────────────────── Resumen general
function summary(doc, state, calc, t, rows, opt) {
  const cols = opt.tax
    ? [['#', 7, 'l'], ['Trabajador', 47, 'l'], ['Ingreso', 19, 'l'], ['Salario diario', 21, 'r'], ['Días lab.', 16, 'r'],
      ['Días aguin.', 17, 'r'], ['Exento ISR', 19, 'r'], ['Gravado', 18, 'r'], ['Aguinaldo', CW - 164, 'r']]
    : [['#', 7, 'l'], ['Trabajador', 72, 'l'], ['Ingreso', 22, 'l'], ['Salario diario', 24, 'r'], ['Días lab.', 18, 'r'],
      ['Días aguin.', 18, 'r'], ['Aguinaldo', CW - 161, 'r']];
  const rowH = 6.8;
  const headH = 7.4;

  const title = () => {
    text(doc, 'Resumen general', M, state.y + 5, { size: 12, bold: true, color: C.petrol });
    const tw = width(doc, 'Resumen general', 12, true);
    text(doc, fit(doc, `${calc.business}  ·  Aguinaldo ${calc.year}`, CW - tw - 10, 8.2), PW - M, state.y + 5, { size: 8.2, color: C.gray, align: 'right' });
    state.y += 9.5;
  };
  const head = () => {
    hline(doc, M, PW - M, state.y, C.petrol, 0.35);
    let cx = M;
    for (const [label, w, a] of cols) {
      text(doc, label, a === 'r' ? cx + w - 2 : cx + 2, state.y + 4.9, { size: 7.2, bold: true, color: C.petrol, align: a === 'r' ? 'right' : 'left' });
      cx += w;
    }
    hline(doc, M, PW - M, state.y + headH, C.petrol, 0.35);
    state.y += headH;
  };

  state.ensure(9.5 + headH + rowH * Math.min(rows.length, 3) + 2);
  title();
  head();
  rows.forEach(({ emp, r }, i) => {
    if (state.y + rowH > BOTTOM) {
      state.newPage();
      text(doc, 'Resumen general (continuación)', M, state.y + 5, { size: 10, bold: true, color: C.petrol });
      state.y += 8.5;
      head();
    }
    if (i % 2 === 1) {
      doc.setFillColor(C.zebra);
      doc.rect(M, state.y, CW, rowH, 'F');
    }
    const vals = opt.tax
      ? [String(i + 1), emp.name, dateNum(emp.start), money(r.sd), String(r.worked), days(r.propDays), money(r.exempt), money(r.taxable), money(r.amount)]
      : [String(i + 1), emp.name, dateNum(emp.start), money(r.sd), String(r.worked), days(r.propDays), money(r.amount)];
    let cx = M;
    cols.forEach(([, w, a], j) => {
      const last = j === cols.length - 1;
      const star = r.prev ? ' *' : '';
      const v = j === 1 ? fit(doc, vals[j], w - 4 - width(doc, star, 8.2), 8.2) + star : vals[j];
      text(doc, v, a === 'r' ? cx + w - 2 : cx + 2, state.y + 4.6, { size: 8.2, bold: last, color: j === 0 ? C.gray : C.ink, align: a === 'r' ? 'right' : 'left' });
      cx += w;
    });
    state.y += rowH;
  });

  // Fila de totales
  state.ensure(rowH + (t.prevTotal > 0 ? 10 : 4));
  hline(doc, M, PW - M, state.y, C.petrol, 0.45);
  const totals = opt.tax ? { 6: money(t.exempt), 7: money(t.taxable), 8: money(t.total) } : { 6: money(t.total) };
  text(doc, 'TOTAL GENERAL', M + cols[0][1] + 2, state.y + 5, { size: 8.4, bold: true, cs: 0.3 });
  let cx = M;
  cols.forEach(([, w], j) => {
    if (totals[j]) text(doc, totals[j], cx + w - 2, state.y + 5, { size: 8.4, bold: true, align: 'right' });
    cx += w;
  });
  const tw = width(doc, money(t.total), 8.4, true);
  doubleRule(doc, PW - M - 2 - tw, PW - M - 2, state.y + 6.6, C.ink, 0.3, 0.8);
  if (t.prevTotal > 0) {
    text(doc, `* Incluye aguinaldo pendiente de ${t.prevYear}: ${money(t.prevTotal)} en total.`, M + cols[0][1] + 2, state.y + 11, { size: 7.2, color: C.gray });
    state.y += 5;
  }
  state.y += rowH + 6;
}

// ───────────────────────────────────────────── Cierre: total con letra, notas y firma
function closing(doc, state, calc, t, rows, opt) {
  const big = money(t.total);
  const words = `(${amountInWords(t.total)})`;
  const textX = M + 27;
  const maxWords = PW - M - 6 - textX;
  let wordSize = 7.6;
  if (width(doc, words, wordSize) > maxWords) wordSize = 6.8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(wordSize);
  const wordLines = doc.splitTextToSize(words, maxWords).slice(0, 2);
  const prevLine = t.prevTotal > 0
    ? `Incluye ${money(t.prevTotal)} de aguinaldo pendiente de ${t.prevYear} (${t.prevCount} ${t.prevCount === 1 ? 'trabajador' : 'trabajadores'}).`
    : null;
  const boxH = 29 + (wordLines.length - 1) * 3.3 + (prevLine ? 3.6 : 0);

  const uma = t.uma;
  const notes = [
    `Cálculo conforme al artículo 87 de la Ley Federal del Trabajo: ${days(calc.days)} días de salario por año completo (la ley fija un mínimo de 15) y parte proporcional para quien laboró menos del año. Solo cuentan los días laborados del 01/01/${calc.year} al 31/12/${calc.year}: desde la fecha de ingreso si fue posterior y hasta la fecha de baja, en su caso.`,
    t.prevTotal > 0 ? `Aguinaldo pendiente de ${t.prevYear}: parte proporcional de lo laborado en ${t.prevYear} (de la fecha de ingreso o el 01/01/${t.prevYear} al 31/12/${t.prevYear}) que no se pagó en su momento. Se calcula con el salario de ese año cuando se indicó y, si no, con el salario actual.` : null,
    'Salario diario: el mensual se divide entre 30, el quincenal entre 15, el catorcenal entre 14 y el semanal entre 7 (art. 89 LFT).',
    opt.tax ? `Parte exenta de ISR: hasta 30 veces la UMA (art. 93, fracción XIV LISR) = ${money(t.cap)} con UMA ${uma.year} de ${money(uma.value)} diarios${uma.estimated ? ' (última publicada)' : ''}. El excedente es ingreso gravado sujeto a retención de ISR.${t.prevTotal > 0 ? ` El límite aplica a lo que cada trabajador recibe en el año, incluido lo pendiente de ${t.prevYear}.` : ''}` : null,
    `Fecha límite de pago: antes del ${LEGAL.deadlineDay} de diciembre de ${calc.year}. Conserve este documento firmado como comprobante de pago.`,
  ].filter(Boolean);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  const wrapped = notes.map((n) => doc.splitTextToSize(n, CW - 6));
  const notesH = 7 + wrapped.reduce((a, l) => a + l.length * 3.3 + 1.2, 0);
  const signH = 30;

  // Total, notas y firma van juntos en la misma hoja
  state.ensure(boxH + 7 + notesH + signH);

  const by = state.y;
  box(doc, M, by, CW, boxH, 2.4, C.petrol, 0.6);
  drawMark(doc, M + 5, by + 6, 17, { bg: null, fg: '#DCE7EB', rule: '#EBD2B9' });
  text(doc, 'TOTAL GENERAL DE AGUINALDO A PAGAR', textX, by + 8.4, { size: 7.4, color: C.gray, cs: 0.45 });
  text(doc, `${rows.length} ${rows.length === 1 ? 'trabajador' : 'trabajadores'}  ·  Ejercicio ${calc.year}`, PW - M - 6, by + 8.4, { size: 7.6, color: C.gray, align: 'right' });
  text(doc, big, textX, by + 18.4, { size: 20, bold: true, color: C.petrol });
  doubleRule(doc, textX, textX + width(doc, big, 20, true), by + 20.6, C.copper, 0.38, 1);
  wordLines.forEach((l, i) => text(doc, l, textX, by + 25.6 + i * 3.3, { size: wordSize, color: C.ink }));
  if (prevLine) text(doc, prevLine, textX, by + 25.9 + wordLines.length * 3.3, { size: 7, color: C.gray });
  state.y = by + boxH + 7;

  text(doc, 'Notas y fundamento', M, state.y + 3, { size: 8.4, bold: true, color: C.petrol });
  state.y += 7.5;
  wrapped.forEach((ls) => {
    doc.setFillColor(C.copper);
    doc.circle(M + 1.2, state.y - 1, 0.6, 'F');
    ls.forEach((l, i) => text(doc, l, M + 4, state.y + i * 3.3, { size: 7.4, color: C.gray }));
    state.y += ls.length * 3.3 + 1.2;
  });

  const sy = state.y + 17;
  hline(doc, PW / 2 - 42, PW / 2 + 42, sy, C.gray2, 0.25);
  text(doc, 'Nombre y firma del patrón o representante legal', PW / 2, sy + 4, { size: 7.4, color: C.gray, align: 'center' });
  text(doc, fit(doc, calc.business, 140, 8, true), PW / 2, sy + 8.2, { size: 8, bold: true, align: 'center' });
  state.y = sy + 11;
}

/**
 * Construye el documento.
 * @param {Function} JsPDF constructor jsPDF
 * @param {object} calc  cálculo {business, rfc, year, days, employees}
 * @param {object} opt   {signature: bool, tax: bool, issued: Date}
 */
export function buildPdf(JsPDF, calc, opt = {}) {
  const o = { signature: opt.signature !== false, tax: opt.tax !== false, issued: opt.issued || new Date() };
  const t = computeCalc(calc);
  const rows = t.rows.filter((x) => x.r.valid);
  const doc = new JsPDF({ unit: 'mm', format: 'letter', orientation: 'portrait', compress: true });
  doc.setProperties({
    title: `Cálculo de aguinaldo ${calc.year} - ${calc.business}`,
    subject: `Aguinaldo ${calc.year}`,
    author: FIRM.name,
    creator: `App de aguinaldo - ${FIRM.name}`,
  });

  const state = {
    y: TOP_FIRST,
    newPage() {
      doc.addPage('letter', 'portrait');
      header(doc, calc, o.issued);
      this.y = TOP_NEXT;
    },
    ensure(h) {
      if (this.y + h > BOTTOM) this.newPage();
    },
  };

  header(doc, calc, o.issued);
  clientBlock(doc, calc, t, rows.length);

  // Tarjetas: hasta 3 en la primera hoja y 4 en las siguientes
  // (una tarjeta con aguinaldo pendiente es más alta y puede pasar a la hoja siguiente)
  let i = 0;
  let first = true;
  while (i < rows.length) {
    if (!first) state.newPage();
    const max = first ? 3 : 4;
    const from = i;
    let y = first ? TOP_FIRST : TOP_NEXT;
    while (i < rows.length && i - from < max && (i === from || y + cardHeight(rows[i].r) <= CARDS_END)) {
      card(doc, y, i + 1, rows[i].emp, rows[i].r, calc, o);
      y += cardHeight(rows[i].r) + CARD_GAP;
      i += 1;
    }
    const sum = rows.slice(from, i).reduce((a, x) => a + x.r.amount, 0);
    if (!(first && i >= rows.length)) subtotal(doc, y + 3.5, from + 1, i, t.total, rows.length, sum);
    state.y = y + 9;
    first = false;
  }
  if (!rows.length) {
    text(doc, 'No hay trabajadores con datos completos.', M, TOP_FIRST + 6, { size: 10, color: C.gray });
    state.y = TOP_FIRST + 14;
  }

  // Resumen general (cuando las tarjetas ocupan más de una hoja) y cierre
  state.y += 1;
  if (rows.length > 3) summary(doc, state, calc, t, rows, o);
  closing(doc, state, calc, t, rows, o);

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    footer(doc, p, pages);
  }
  return { doc, pages, total: t.total, count: rows.length, skipped: t.rows.length - rows.length };
}
