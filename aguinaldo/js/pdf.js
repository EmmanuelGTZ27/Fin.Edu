// PDF membretado del cálculo de aguinaldo (tamaño carta).
// Recibe el constructor jsPDF para funcionar igual en el navegador y en pruebas.

import { BRAND } from './brand.js';
import { FIRM, LEGAL } from './config.js';
import { computeCalc, PERIODS } from './calc.js';
import { money, days } from './format.js';
import { pdfLang } from './pdf-i18n.js';

// Idioma del documento en curso (buildPdf lo fija al empezar; todo es síncrono).
let L = pdfLang('es');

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
// Helvetica de jsPDF solo trae el alfabeto latino (WinAnsi). El texto con otros
// caracteres (chino, por ejemplo) se dibuja en un canvas con las fuentes del
// sistema y se inserta como imagen nítida. Solo funciona en el navegador.
const LATIN = /^[\u0000-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2026\u2022\u20AC]*$/;
const PT = 25.4 / 72; // mm por punto
const PX = 7;         // pixeles del canvas por punto (resolución de la imagen)
const CJK_FONTS = 'Helvetica, Arial, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Noto Sans SC", "Source Han Sans SC", "WenQuanYi Zen Hei", sans-serif';
let ctx2d = null;
const canDraw = () => typeof document !== 'undefined' && !!document.createElement;
const needsImage = (s) => !LATIN.test(s) && canDraw();
function measureCtx(size, bold) {
  if (!ctx2d) ctx2d = document.createElement('canvas').getContext('2d');
  ctx2d.font = `${bold ? 'bold ' : ''}${size * PX}px ${CJK_FONTS}`;
  return ctx2d;
}
function imageWidth(s, size, bold, cs = 0) {
  return (measureCtx(size, bold).measureText(s).width / PX) * PT + cs * Math.max([...s].length - 1, 0);
}
const images = new Map();
function imageText(doc, s, x, y, o) {
  const size = o.size || 9;
  const cs = o.cs || 0;
  const w = imageWidth(s, size, o.bold, cs);
  if (o.align === 'right') x -= w; else if (o.align === 'center') x -= w / 2;
  const key = [s, size, o.bold ? 1 : 0, o.color || C.ink, cs].join('|');
  let img = images.get(key);
  if (!img) {
    const pad = Math.ceil(size * PX * 0.1);
    const asc = Math.ceil(size * PX * 1.0);
    const h = Math.ceil(size * PX * 1.32);
    const cv = document.createElement('canvas');
    cv.width = Math.ceil((w / PT) * PX) + pad * 2;
    cv.height = h;
    const g = cv.getContext('2d');
    g.font = `${o.bold ? 'bold ' : ''}${size * PX}px ${CJK_FONTS}`;
    g.fillStyle = o.color || C.ink;
    g.textBaseline = 'alphabetic';
    if (cs) {
      let cx = pad;
      for (const ch of s) { g.fillText(ch, cx, asc); cx += g.measureText(ch).width + (cs / PT) * PX; }
    } else g.fillText(s, pad, asc);
    img = { data: cv, alias: `t${images.size}`, pad, asc, cw: cv.width, ch: h };
    images.set(key, img);
  }
  const k = PT / PX;
  doc.addImage(img.data, 'PNG', x - img.pad * k, y - img.asc * k, img.cw * k, img.ch * k, img.alias, 'FAST');
}

function text(doc, s, x, y, o = {}) {
  s = String(s);
  if (needsImage(s)) { imageText(doc, s, x, y, o); return; }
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
  if (needsImage(String(s))) return imageWidth(String(s), size, bold, cs);
  doc.setFont('helvetica', bold ? 'bold' : 'normal');
  doc.setFontSize(size);
  return doc.getTextWidth(String(s)) + cs * Math.max(String(s).length - 1, 0);
}

function fit(doc, s, maxW, size, bold) {
  s = String(s || '');
  if (width(doc, s, size, bold) <= maxW) return s;
  let ch = [...s];
  while (ch.length > 1 && width(doc, ch.join('') + '...', size, bold) > maxW) ch = ch.slice(0, -1);
  return ch.join('').trimEnd() + '...';
}

/** Parte un texto en renglones que caben en maxW (también texto chino, que no lleva espacios). */
function wrap(doc, s, maxW, size, bold) {
  s = String(s);
  if (!needsImage(s)) {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    return doc.splitTextToSize(s, maxW);
  }
  // Palabras latinas completas (con su espacio) o un carácter chino a la vez.
  // La puntuación china de cierre nunca empieza renglón.
  const tokens = s.match(/[⺀-鿿　-〿＀-￯]|[^\s⺀-鿿　-〿＀-￯]+\s*|\s+/gu) || [];
  const lines = [];
  let cur = '';
  for (const tk of tokens) {
    const closing = /^[，。、；：）！？」』]/.test(tk);
    if (cur && !closing && width(doc, (cur + tk).trimEnd(), size, bold) > maxW) { lines.push(cur.trimEnd()); cur = tk.trimStart(); } else cur += tk;
  }
  if (cur.trim()) lines.push(cur.trimEnd());
  return lines;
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
  text(doc, L.title, PW - M, 15.2, { size: 10.5, bold: true, color: C.petrol, align: 'right', cs: 0.35 });
  text(doc, L.year(calc.year), PW - M, 20.3, { size: 9, color: C.gray, align: 'right' });
  text(doc, L.issued(issued), PW - M, 24.6, { size: 7.8, color: C.gray2, align: 'right' });
  hline(doc, M, PW - M, 29.6, C.petrol, 0.35);
}

function footer(doc, page, pages) {
  const y = PH - 17.5;
  hline(doc, M, PW - M, y, C.line, 0.25);
  text(doc, FIRM.name, M, y + 5, { size: 7.6, bold: true, color: C.petrol });
  const contact = [FIRM.phone && `${L.tel} ${FIRM.phone}`, FIRM.email, FIRM.website, FIRM.city].filter(Boolean).join('  ·  ');
  text(doc, contact || L.footerNote, M, y + 9, { size: 7, color: C.gray });
  text(doc, L.page(page, pages), PW - M, y + 5, { size: 7.6, color: C.gray, align: 'right' });
}

function clientBlock(doc, calc, t, validCount) {
  const boxW = 68;
  const maxName = CW - boxW - 8;
  text(doc, L.employer, M, 39.5, { size: 7, color: C.gray, cs: 0.45 });
  // Razón social: hasta 2 renglones; si no cabe, se reduce la letra antes de recortar.
  const business = String(calc.business || L.noName).replace(/\s+/g, ' ').trim();
  let size = 15;
  let lines;
  for (;;) {
    lines = wrap(doc, business, maxName, size, true);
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
  text(doc, L.totalToPay, bx + 5.5, 41, { size: 7, color: C.gray, cs: 0.45 });
  const amt = money(t.total);
  const amtSize = width(doc, amt, 17, true) <= boxW - 11 ? 17 : 14.5;
  text(doc, amt, bx + 5.5, 49.2, { size: amtSize, bold: true, color: C.petrol });
  const aw = width(doc, amt, amtSize, true);
  doubleRule(doc, bx + 5.5, bx + 5.5 + Math.min(aw, boxW - 11), 51.2, C.copper, 0.35, 0.9);
  text(doc, fit(doc, `${L.workers(validCount)}  ·  ${L.bonusDaysShort(days(calc.days))}`, boxW - 11, 7.4), bx + 5.5, 56.6, { size: 7.4, color: C.gray });

  // Parámetros
  const y = 64;
  box(doc, M, y, CW, 14, 2, C.line, 0.25);
  const cells = [
    [L.cBonusDays, L.cBonusDaysV(days(calc.days))],
    [L.cPeriod, L.range(calc.year)],
    [L.cDeadline, L.deadline(LEGAL.deadlineDay, calc.year)],
    [L.cExempt(t.uma.year), money(t.cap)],
  ];
  const cw = CW / cells.length;
  cells.forEach(([k, v], i) => {
    const x = M + 5 + i * cw;
    text(doc, fit(doc, k, cw - 7, 6.9), x, y + 5.4, { size: 6.9, color: C.gray });
    text(doc, fit(doc, v, cw - 7, 9, true), x, y + 10.6, { size: 9, bold: true, color: C.ink });
  });
  text(doc, L.detail, M, 84, { size: 10, bold: true, color: C.petrol });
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
  const label = r.prev ? L.labelPrev(calc.year, r.prev.year) : L.label;
  const nameMax = CW - 14 - Math.max(aw, width(doc, label, 6.8, false, 0.4)) - 16;
  text(doc, fit(doc, emp.name, nameMax, 11.5, true), x + 14, y + 9.6, { size: 11.5, bold: true });
  if (emp.position) text(doc, fit(doc, emp.position, nameMax, 8.4), x + 14, y + 14.4, { size: 8.4, color: C.gray });
  text(doc, label, x + CW - 6, y + 7.2, { size: 6.8, color: C.gray, align: 'right', cs: 0.4 });
  text(doc, amt, x + CW - 6, y + 14.2, { size: 15, bold: true, color: C.petrol, align: 'right' });
  doubleRule(doc, x + CW - 6 - aw, x + CW - 6, y + 16.1);

  hline(doc, x + 6, x + CW - 6, y + 20.4);

  // Datos
  const per = PERIODS[emp.period] ? emp.period : 'diario';
  const cols = [
    [L.kStart, L.date(emp.start), emp.end ? L.end(L.date(emp.end)) : L.seniority(r.seniority)],
    [L.kSalary, L.salary(money(emp.salary), per), per === 'diario' ? L.dailyRate : L.daily(money(r.sd))],
    [L.kPeriod, L.period(r.from, r.to), `${L.worked(r.worked, r.daysInYear)}${r.absences ? ` · ${L.absences(r.absences)}` : ''}`],
    [L.kDays, L.daysOf(days(r.propDays), days(calc.days)), r.fullYear ? L.full : `${days(calc.days)} × ${r.worked} / ${r.daysInYear}`],
  ];
  const cw = (CW - 12) / 4;
  cols.forEach(([k, v, s], i) => {
    const cx = x + 6 + i * cw;
    text(doc, fit(doc, k, cw - 3, 6.5), cx, y + 25.2, { size: 6.5, color: C.gray, cs: 0.25 });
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
      [L.ordinaryK(calc.year), L.ordinaryV(L.period(r.from, r.to), days(r.propDays), money(r.sd)), r.ordinary],
      [L.pendingK(p.year), L.pendingV(L.period(p.from, p.to), p.worked, days(p.propDays), money(p.sd)), p.amount],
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
    text(doc, L.isr(money(r.exempt), money(r.taxable)), x + 6, y + 42.6 + off, { size: 7.5, color: C.gray });
  }
  if (opt.signature) {
    hline(doc, x + CW - 74, x + CW - 6, y + 41 + off, C.gray2, 0.25);
    text(doc, L.receipt, x + CW - 40, y + 44.6 + off, { size: 6.8, color: C.gray, align: 'center' });
  }
}

function subtotal(doc, y, from, to, total, count, amount) {
  text(doc, L.subRange(from, to, count), M + 1, y, { size: 7.8, color: C.gray });
  text(doc, L.subPage, PW - M - 1 - width(doc, money(amount), 10.5, true) - 4, y, { size: 7.8, color: C.gray, align: 'right' });
  text(doc, money(amount), PW - M - 1, y, { size: 10.5, bold: true, align: 'right' });
}

// ───────────────────────────────────────────── Resumen general
function summary(doc, state, calc, t, rows, opt) {
  const h = L.cols;
  const cols = opt.tax
    ? [['#', 7, 'l'], [h.worker, 47, 'l'], [h.start, 19, 'l'], [h.sd, 21, 'r'], [h.worked, 16, 'r'],
      [h.bdays, 17, 'r'], [h.exempt, 19, 'r'], [h.taxable, 18, 'r'], [h.amount, CW - 164, 'r']]
    : [['#', 7, 'l'], [h.worker, 72, 'l'], [h.start, 22, 'l'], [h.sd, 24, 'r'], [h.worked, 18, 'r'],
      [h.bdays, 18, 'r'], [h.amount, CW - 161, 'r']];
  const rowH = 6.8;
  const headH = 7.4;

  const title = () => {
    text(doc, L.summary, M, state.y + 5, { size: 12, bold: true, color: C.petrol });
    const tw = width(doc, L.summary, 12, true);
    text(doc, fit(doc, L.summaryRight(calc.business, calc.year), CW - tw - 10, 8.2), PW - M, state.y + 5, { size: 8.2, color: C.gray, align: 'right' });
    state.y += 9.5;
  };
  const head = () => {
    hline(doc, M, PW - M, state.y, C.petrol, 0.35);
    let cx = M;
    for (const [label, w, a] of cols) {
      text(doc, fit(doc, label, w - 3, 7.2, true), a === 'r' ? cx + w - 2 : cx + 2, state.y + 4.9, { size: 7.2, bold: true, color: C.petrol, align: a === 'r' ? 'right' : 'left' });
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
      text(doc, L.summaryMore, M, state.y + 5, { size: 10, bold: true, color: C.petrol });
      state.y += 8.5;
      head();
    }
    if (i % 2 === 1) {
      doc.setFillColor(C.zebra);
      doc.rect(M, state.y, CW, rowH, 'F');
    }
    const vals = opt.tax
      ? [String(i + 1), emp.name, L.date(emp.start), money(r.sd), String(r.worked), days(r.propDays), money(r.exempt), money(r.taxable), money(r.amount)]
      : [String(i + 1), emp.name, L.date(emp.start), money(r.sd), String(r.worked), days(r.propDays), money(r.amount)];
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
  text(doc, L.grandTotal, M + cols[0][1] + 2, state.y + 5, { size: 8.4, bold: true, cs: 0.3 });
  let cx = M;
  cols.forEach(([, w], j) => {
    if (totals[j]) text(doc, totals[j], cx + w - 2, state.y + 5, { size: 8.4, bold: true, align: 'right' });
    cx += w;
  });
  const tw = width(doc, money(t.total), 8.4, true);
  doubleRule(doc, PW - M - 2 - tw, PW - M - 2, state.y + 6.6, C.ink, 0.3, 0.8);
  if (t.prevTotal > 0) {
    text(doc, L.starNote(t.prevYear, money(t.prevTotal)), M + cols[0][1] + 2, state.y + 11, { size: 7.2, color: C.gray });
    state.y += 5;
  }
  state.y += rowH + 6;
}

// ───────────────────────────────────────────── Cierre: total con letra, notas y firma
function closing(doc, state, calc, t, rows, opt) {
  const big = money(t.total);
  const words = `(${L.words(t.total)})`;
  const textX = M + 27;
  const maxWords = PW - M - 6 - textX;
  let wordSize = 7.6;
  if (width(doc, words, wordSize) > maxWords) wordSize = 6.8;
  const wordLines = wrap(doc, words, maxWords, wordSize).slice(0, 2);
  const prevLine = t.prevTotal > 0 ? L.prevLine(money(t.prevTotal), t.prevYear, t.prevCount) : null;
  const boxH = 29 + (wordLines.length - 1) * 3.3 + (prevLine ? 3.6 : 0);

  const notes = L.notes({ calc, t, tax: opt.tax, deadline: LEGAL.deadlineDay }).filter(Boolean);
  const wrapped = notes.map((n) => wrap(doc, n, CW - 6, 7.4));
  const notesH = 7 + wrapped.reduce((a, l) => a + l.length * 3.3 + 1.2, 0);
  const signH = 30;

  // Total, notas y firma van juntos en la misma hoja
  state.ensure(boxH + 7 + notesH + signH);

  const by = state.y;
  box(doc, M, by, CW, boxH, 2.4, C.petrol, 0.6);
  drawMark(doc, M + 5, by + 6, 17, { bg: null, fg: '#DCE7EB', rule: '#EBD2B9' });
  text(doc, L.closingK, textX, by + 8.4, { size: 7.4, color: C.gray, cs: 0.45 });
  text(doc, L.closingR(rows.length, calc.year), PW - M - 6, by + 8.4, { size: 7.6, color: C.gray, align: 'right' });
  text(doc, big, textX, by + 18.4, { size: 20, bold: true, color: C.petrol });
  doubleRule(doc, textX, textX + width(doc, big, 20, true), by + 20.6, C.copper, 0.38, 1);
  wordLines.forEach((l, i) => text(doc, l, textX, by + 25.6 + i * 3.3, { size: wordSize, color: C.ink }));
  if (prevLine) text(doc, prevLine, textX, by + 25.9 + wordLines.length * 3.3, { size: 7, color: C.gray });
  state.y = by + boxH + 7;

  text(doc, L.notesTitle, M, state.y + 3, { size: 8.4, bold: true, color: C.petrol });
  state.y += 7.5;
  wrapped.forEach((ls) => {
    doc.setFillColor(C.copper);
    doc.circle(M + 1.2, state.y - 1, 0.6, 'F');
    ls.forEach((l, i) => text(doc, l, M + 4, state.y + i * 3.3, { size: 7.4, color: C.gray }));
    state.y += ls.length * 3.3 + 1.2;
  });

  const sy = state.y + 17;
  hline(doc, PW / 2 - 42, PW / 2 + 42, sy, C.gray2, 0.25);
  text(doc, L.signer, PW / 2, sy + 4, { size: 7.4, color: C.gray, align: 'center' });
  text(doc, fit(doc, calc.business, 140, 8, true), PW / 2, sy + 8.2, { size: 8, bold: true, align: 'center' });
  state.y = sy + 11;
}

/**
 * Construye el documento.
 * @param {Function} JsPDF constructor jsPDF
 * @param {object} calc  cálculo {business, rfc, year, days, employees}
 * @param {object} opt   {signature: bool, tax: bool, issued: Date, lang: 'es'|'en'|'zh'}
 */
export function buildPdf(JsPDF, calc, opt = {}) {
  L = pdfLang(opt.lang);
  images.clear();
  const o = { signature: opt.signature !== false, tax: opt.tax !== false, issued: opt.issued || new Date() };
  const t = computeCalc(calc);
  const rows = t.rows.filter((x) => x.r.valid);
  const doc = new JsPDF({ unit: 'mm', format: 'letter', orientation: 'portrait', compress: true });
  doc.setProperties({
    title: L.docTitle(calc.year, calc.business),
    subject: L.subject(calc.year),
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
    text(doc, L.empty, M, TOP_FIRST + 6, { size: 10, color: C.gray });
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
  doc.setLanguage(L.code === 'zh' ? 'zh-CN' : L.code === 'en' ? 'en-US' : 'es-MX');
  return { doc, lang: L.code, pages, total: t.total, count: rows.length, skipped: t.rows.length - rows.length };
}
