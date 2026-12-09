// Textos del PDF en español, inglés y chino (simplificado).
// El cálculo es el mismo; solo cambia el idioma del documento.

import { amountInWords } from './calc.js';
import { MONTHS, money, days, dateNum, periodNum, seniorityText } from './format.js';

const p2 = (n) => String(n).padStart(2, '0');
const parts = (iso) => String(iso).split('-').map(Number);

// ───────────────────────────────────────────── Números con letra
const EN_ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
function enBelow1000(n) {
  const out = [];
  if (n >= 100) { out.push(`${EN_ONES[Math.floor(n / 100)]} hundred`); n %= 100; }
  if (n >= 20) { out.push(EN_TENS[Math.floor(n / 10)] + (n % 10 ? `-${EN_ONES[n % 10]}` : '')); } else if (n > 0) out.push(EN_ONES[n]);
  return out.join(' ');
}
export function integerToEnglish(n) {
  n = Math.floor(Math.abs(n));
  if (n === 0) return 'zero';
  const scales = [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']];
  const out = [];
  for (const [v, name] of scales) {
    if (n >= v) { out.push(`${enBelow1000(Math.floor(n / v))} ${name}`); n %= v; }
  }
  if (n) out.push(enBelow1000(n));
  return out.join(' ');
}

const ZH_D = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖'];
const ZH_U = ['', '拾', '佰', '仟'];
function zhBelow10000(n) {
  let s = '';
  let zero = false;
  for (let i = 3; i >= 0; i--) {
    const d = Math.floor(n / 10 ** i) % 10;
    if (d === 0) { if (s) zero = true; continue; }
    if (zero) { s += '零'; zero = false; }
    s += ZH_D[d] + ZH_U[i];
  }
  return s;
}
/** Número en cifras financieras chinas (大写), como en cheques y recibos. */
export function integerToChinese(n) {
  n = Math.floor(Math.abs(n));
  if (n === 0) return '零';
  const groups = [];
  while (n > 0) { groups.push(n % 10000); n = Math.floor(n / 10000); }
  const units = ['', '万', '亿'];
  let s = '';
  let needZero = false;
  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i];
    if (g === 0) { needZero = s !== ''; continue; }
    if (s && (needZero || g < 1000)) s += '零';
    s += zhBelow10000(g) + units[i];
    needZero = false;
  }
  return s;
}

const cents = (x) => p2(Math.round((Math.abs(x) - Math.floor(Math.abs(x))) * 100) % 100);
const whole = (x) => Math.floor(Math.round(Math.abs(x) * 100) / 100);

// ───────────────────────────────────────────── Diccionarios
const ES = {
  code: 'es',
  title: 'CÁLCULO DE AGUINALDO',
  year: (y) => `Ejercicio ${y}`,
  issued: (d) => `Emitido el ${d.getDate()} de ${MONTHS[d.getMonth()]} de ${d.getFullYear()}`,
  date: (iso) => dateNum(iso),
  period: (a, b) => periodNum(a, b),
  range: (y) => `01/01/${y} al 31/12/${y}`,
  deadline: (d, y) => `${d}/12/${y}`,
  footerNote: 'Documento informativo elaborado con la app de aguinaldo del despacho.',
  tel: 'Tel.',
  page: (p, n) => `Página ${p} de ${n}`,
  employer: 'PATRÓN / NEGOCIO',
  noName: 'Sin nombre',
  totalToPay: 'TOTAL A PAGAR',
  workers: (n) => `${n} ${n === 1 ? 'trabajador' : 'trabajadores'}`,
  bonusDaysShort: (d) => `${d} días de aguinaldo`,
  cBonusDays: 'Días de aguinaldo',
  cBonusDaysV: (d) => `${d} días de salario`,
  cPeriod: 'Periodo del cálculo',
  cDeadline: 'Fecha límite de pago',
  cExempt: (y) => `Exento de ISR (30 UMA ${y})`,
  detail: 'Detalle por trabajador',
  label: 'AGUINALDO',
  labelPrev: (y, py) => `AGUINALDO ${y} + PENDIENTE ${py}`,
  kStart: 'FECHA DE INGRESO',
  end: (d) => `Baja: ${d}`,
  seniority: (sn) => `Antigüedad: ${seniorityText(sn)}`,
  kSalary: 'SALARIO',
  salary: (amt, per) => `${amt} ${{ diario: 'diario', semanal: 'semanal', catorcenal: 'catorcenal', quincenal: 'quincenal', mensual: 'mensual' }[per]}`,
  dailyRate: 'Cuota diaria',
  daily: (amt) => `Diario: ${amt}`,
  kPeriod: 'PERIODO QUE SE PAGA',
  worked: (w, d) => `${w} de ${d} días`,
  absences: (n) => `${n} ${n === 1 ? 'falta' : 'faltas'}`,
  kDays: 'DÍAS DE AGUINALDO',
  daysOf: (a, b) => `${a} de ${b}`,
  full: 'Completo',
  ordinaryK: (y) => `AGUINALDO ${y}`,
  pendingK: (y) => `PENDIENTE ${y}`,
  ordinaryV: (per, d, sd) => `${per} · ${d} días de salario · salario diario ${sd}`,
  pendingV: (per, w, d, sd) => `${per} · ${w} días · ${d} días de salario · salario diario ${sd}`,
  isr: (e, g) => `ISR:  exento ${e}   ·   gravado ${g}`,
  receipt: 'Recibí de conformidad  ·  Firma del trabajador',
  subRange: (a, b, n) => `Trabajadores ${a} a ${b} de ${n}`,
  subPage: 'Subtotal de esta hoja',
  summary: 'Resumen general',
  summaryMore: 'Resumen general (continuación)',
  summaryRight: (b, y) => `${b}  ·  Aguinaldo ${y}`,
  cols: { worker: 'Trabajador', start: 'Ingreso', sd: 'Salario diario', worked: 'Días lab.', bdays: 'Días aguin.', exempt: 'Exento ISR', taxable: 'Gravado', amount: 'Aguinaldo' },
  grandTotal: 'TOTAL GENERAL',
  starNote: (py, amt) => `* Incluye aguinaldo pendiente de ${py}: ${amt} en total.`,
  closingK: 'TOTAL GENERAL DE AGUINALDO A PAGAR',
  closingR: (n, y) => `${ES.workers(n)}  ·  Ejercicio ${y}`,
  words: (x) => amountInWords(x),
  prevLine: (amt, py, n) => `Incluye ${amt} de aguinaldo pendiente de ${py} (${ES.workers(n)}).`,
  notesTitle: 'Notas y fundamento',
  notes: ({ calc, t, tax, deadline }) => [
    `Cálculo conforme al artículo 87 de la Ley Federal del Trabajo: ${days(calc.days)} días de salario por año completo (la ley fija un mínimo de 15) y parte proporcional para quien laboró menos del año. Solo cuentan los días laborados del 01/01/${calc.year} al 31/12/${calc.year}: desde la fecha de ingreso si fue posterior y hasta la fecha de baja, en su caso.`,
    t.prevTotal > 0 ? `Aguinaldo pendiente de ${t.prevYear}: parte proporcional de lo laborado en ${t.prevYear} (de la fecha de ingreso o el 01/01/${t.prevYear} al 31/12/${t.prevYear}) que no se pagó en su momento. Se calcula con el salario de ese año cuando se indicó y, si no, con el salario actual.` : null,
    'Salario diario: el mensual se divide entre 30, el quincenal entre 15, el catorcenal entre 14 y el semanal entre 7 (art. 89 LFT).',
    tax ? `Parte exenta de ISR: hasta 30 veces la UMA (art. 93, fracción XIV LISR) = ${money(t.cap)} con UMA ${t.uma.year} de ${money(t.uma.value)} diarios${t.uma.estimated ? ' (última publicada)' : ''}. El excedente es ingreso gravado sujeto a retención de ISR.${t.prevTotal > 0 ? ` El límite aplica a lo que cada trabajador recibe en el año, incluido lo pendiente de ${t.prevYear}.` : ''}` : null,
    `Fecha límite de pago: antes del ${deadline} de diciembre de ${calc.year}. Conserve este documento firmado como comprobante de pago.`,
  ],
  signer: 'Nombre y firma del patrón o representante legal',
  empty: 'No hay trabajadores con datos completos.',
  docTitle: (y, b) => `Cálculo de aguinaldo ${y} - ${b}`,
  subject: (y) => `Aguinaldo ${y}`,
};

const EN_PER = { diario: 'daily', semanal: 'weekly', catorcenal: 'every 14 days', quincenal: 'semi-monthly', mensual: 'monthly' };
const enDate = (iso) => { const [y, m, d] = parts(iso); return `${p2(m)}/${p2(d)}/${y}`; };
const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const enPeriod = (a, b) => {
  const [ya, ma, da] = parts(a);
  const [yb, mb, db] = parts(b);
  return ya === yb ? `${p2(ma)}/${p2(da)} – ${p2(mb)}/${p2(db)}/${yb}` : `${enDate(a)} – ${enDate(b)}`;
};
const enN = (n, one, many) => `${n} ${n === 1 ? one : many}`;

const EN = {
  code: 'en',
  title: 'AGUINALDO (CHRISTMAS BONUS)',
  year: (y) => `Fiscal year ${y}`,
  issued: (d) => `Issued on ${EN_MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`,
  date: enDate,
  period: enPeriod,
  range: (y) => `01/01/${y} to 12/31/${y}`,
  deadline: (d, y) => `12/${d}/${y}`,
  footerNote: 'Informational document prepared with the firm’s aguinaldo app.',
  tel: 'Phone',
  page: (p, n) => `Page ${p} of ${n}`,
  employer: 'EMPLOYER / BUSINESS',
  noName: 'No name',
  totalToPay: 'TOTAL TO PAY',
  workers: (n) => enN(n, 'employee', 'employees'),
  bonusDaysShort: (d) => `${d} bonus days`,
  cBonusDays: 'Bonus days',
  cBonusDaysV: (d) => `${d} days of salary`,
  cPeriod: 'Calculation period',
  cDeadline: 'Payment deadline',
  cExempt: (y) => `Income-tax exempt (30 UMA ${y})`,
  detail: 'Detail by employee',
  label: 'AGUINALDO',
  labelPrev: (y, py) => `AGUINALDO ${y} + PENDING ${py}`,
  kStart: 'START DATE',
  end: (d) => `Termination: ${d}`,
  seniority: (sn) => `Seniority: ${!sn || (!sn.years && !sn.months) ? 'less than a month' : [sn.years && enN(sn.years, 'year', 'years'), sn.months && enN(sn.months, 'month', 'months')].filter(Boolean).join(' ')}`,
  kSalary: 'SALARY',
  salary: (amt, per) => `${amt} ${EN_PER[per]}`,
  dailyRate: 'Daily rate',
  daily: (amt) => `Daily: ${amt}`,
  kPeriod: 'PERIOD PAID',
  worked: (w, d) => `${w} of ${d} days`,
  absences: (n) => enN(n, 'absence', 'absences'),
  kDays: 'AGUINALDO DAYS',
  daysOf: (a, b) => `${a} of ${b}`,
  full: 'Full year',
  ordinaryK: (y) => `AGUINALDO ${y}`,
  pendingK: (y) => `PENDING ${y}`,
  ordinaryV: (per, d, sd) => `${per} · ${d} days of salary · daily salary ${sd}`,
  pendingV: (per, w, d, sd) => `${per} · ${w} days · ${d} days of salary · daily salary ${sd}`,
  isr: (e, g) => `Income tax (ISR):  exempt ${e}   ·   taxable ${g}`,
  receipt: 'Received in full  ·  Employee signature',
  subRange: (a, b, n) => `Employees ${a} to ${b} of ${n}`,
  subPage: 'Subtotal this page',
  summary: 'Summary',
  summaryMore: 'Summary (continued)',
  summaryRight: (b, y) => `${b}  ·  Aguinaldo ${y}`,
  cols: { worker: 'Employee', start: 'Start', sd: 'Daily salary', worked: 'Worked', bdays: 'Bonus', exempt: 'Tax exempt', taxable: 'Taxable', amount: 'Aguinaldo' },
  grandTotal: 'GRAND TOTAL',
  starNote: (py, amt) => `* Includes pending aguinaldo for ${py}: ${amt} in total.`,
  closingK: 'TOTAL AGUINALDO TO PAY',
  closingR: (n, y) => `${EN.workers(n)}  ·  Fiscal year ${y}`,
  words: (x) => `${integerToEnglish(whole(x)).toUpperCase()} MEXICAN PESOS ${cents(x)}/100`,
  prevLine: (amt, py, n) => `Includes ${amt} of pending aguinaldo for ${py} (${EN.workers(n)}).`,
  notesTitle: 'Notes and legal basis',
  notes: ({ calc, t, tax, deadline }) => [
    'The aguinaldo is the year-end bonus required by Mexican labor law. This English version is a courtesy translation; the Spanish version prevails.',
    `Calculated under article 87 of the Federal Labor Law (LFT): ${days(calc.days)} days of salary for a full year (the law sets a minimum of 15), prorated for employees who worked less than the full year. Only days worked from 01/01/${calc.year} to 12/31/${calc.year} count: from the start date if later, and up to the termination date, if any.`,
    t.prevTotal > 0 ? `Pending aguinaldo for ${t.prevYear}: prorated share of the time worked in ${t.prevYear} (from the start date or 01/01/${t.prevYear} to 12/31/${t.prevYear}) that was not paid at the time. It uses that year’s salary when given; otherwise, the current salary.` : null,
    'Daily salary: monthly salary is divided by 30, semi-monthly by 15, every-14-days by 14 and weekly by 7 (art. 89 LFT).',
    tax ? `Income-tax (ISR) exempt portion: up to 30 times the UMA (art. 93, section XIV of the Income Tax Law) = ${money(t.cap)}, using the ${t.uma.year} UMA of ${money(t.uma.value)} per day${t.uma.estimated ? ' (latest published)' : ''}. The excess is taxable income subject to ISR withholding.${t.prevTotal > 0 ? ` The limit applies to everything each employee receives in the year, including the pending amount for ${t.prevYear}.` : ''}` : null,
    `Payment deadline: before December ${deadline}, ${calc.year}. Keep this signed document as proof of payment.`,
  ],
  signer: 'Name and signature of the employer or legal representative',
  empty: 'No employees with complete data.',
  docTitle: (y, b) => `Aguinaldo (Christmas bonus) ${y} - ${b}`,
  subject: (y) => `Aguinaldo ${y}`,
};

const ZH_PER = { diario: '日薪', semanal: '周薪', catorcenal: '双周薪', quincenal: '半月薪', mensual: '月薪' };
const zhDate = (iso) => { const [y, m, d] = parts(iso); return `${y}/${p2(m)}/${p2(d)}`; };
const zhPeriod = (a, b) => `${zhDate(a)} – ${zhDate(b)}`;

const ZH = {
  code: 'zh',
  title: '年终奖（Aguinaldo）计算',
  year: (y) => `${y} 年度`,
  issued: (d) => `出具日期：${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`,
  date: zhDate,
  period: zhPeriod,
  range: (y) => `${y}/01/01 至 ${y}/12/31`,
  deadline: (d, y) => `${y}/12/${d}`,
  footerNote: '本文件由事务所的年终奖计算应用生成，仅供参考。',
  tel: '电话',
  page: (p, n) => `第 ${p} 页，共 ${n} 页`,
  employer: '雇主 / 企业',
  noName: '未命名',
  totalToPay: '应付总额',
  workers: (n) => `${n} 名员工`,
  bonusDaysShort: (d) => `年终奖 ${d} 天`,
  cBonusDays: '年终奖天数',
  cBonusDaysV: (d) => `${d} 天工资`,
  cPeriod: '计算期间',
  cDeadline: '付款截止日期',
  cExempt: (y) => `所得税免税额（30 UMA ${y}）`,
  detail: '员工明细',
  label: '年终奖',
  labelPrev: (y, py) => `${y} 年终奖 + ${py} 待付`,
  kStart: '入职日期',
  end: (d) => `离职：${d}`,
  seniority: (sn) => `工龄：${!sn || (!sn.years && !sn.months) ? '不足一个月' : `${sn.years ? `${sn.years}年` : ''}${sn.months ? `${sn.months}个月` : ''}`}`,
  kSalary: '工资',
  salary: (amt, per) => `${amt}（${ZH_PER[per]}）`,
  dailyRate: '按日计薪',
  daily: (amt) => `日工资：${amt}`,
  kPeriod: '支付期间',
  worked: (w, d) => `${w} / ${d} 天`,
  absences: (n) => `缺勤 ${n} 天`,
  kDays: '年终奖天数',
  daysOf: (a, b) => `${a} / ${b}`,
  full: '全年',
  ordinaryK: (y) => `${y} 年终奖`,
  pendingK: (y) => `${y} 待付`,
  ordinaryV: (per, d, sd) => `${per} · ${d} 天工资 · 日工资 ${sd}`,
  pendingV: (per, w, d, sd) => `${per} · ${w} 天 · ${d} 天工资 · 日工资 ${sd}`,
  isr: (e, g) => `所得税（ISR）：免税 ${e}   ·   应税 ${g}`,
  receipt: '确认收到  ·  员工签名',
  subRange: (a, b, n) => `第 ${a}–${b} 名员工（共 ${n} 名）`,
  subPage: '本页小计',
  summary: '汇总',
  summaryMore: '汇总（续）',
  summaryRight: (b, y) => `${b}  ·  ${y} 年终奖`,
  cols: { worker: '员工', start: '入职', sd: '日工资', worked: '工作天数', bdays: '年终奖天数', exempt: '免税', taxable: '应税', amount: '年终奖' },
  grandTotal: '总计',
  starNote: (py, amt) => `* 含 ${py} 年待付年终奖，共 ${amt}。`,
  closingK: '应付年终奖总额',
  closingR: (n, y) => `${ZH.workers(n)}  ·  ${y} 年度`,
  words: (x) => `墨西哥比索${integerToChinese(whole(x))}元${cents(x) === '00' ? '整' : `，${cents(x)}/100`}`,
  prevLine: (amt, py, n) => `其中含 ${py} 年待付年终奖 ${amt}（${ZH.workers(n)}）。`,
  notesTitle: '说明与法律依据',
  notes: ({ calc, t, tax, deadline }) => [
    'Aguinaldo 是墨西哥劳动法规定的年终奖。本中文版为参考译文，以西班牙文版本为准。',
    `依据《联邦劳动法》（LFT）第 87 条计算：工作满一年按 ${days(calc.days)} 天工资计（法定最低 15 天），不满一年按比例计算。仅计算 ${calc.year}/01/01 至 ${calc.year}/12/31 期间的工作天数：入职晚于年初的自入职日起算，已离职的计至离职日。`,
    t.prevTotal > 0 ? `${t.prevYear} 年待付年终奖：按 ${t.prevYear} 年实际工作时间（自入职日或 ${t.prevYear}/01/01 至 ${t.prevYear}/12/31）比例计算、当时未支付的部分。如填写了当年工资则按当年工资计算，否则按现工资计算。` : null,
    '日工资：月薪除以 30，半月薪除以 15，双周薪除以 14，周薪除以 7（LFT 第 89 条）。',
    tax ? `所得税（ISR）免税部分：最高为 30 倍 UMA（《所得税法》第 93 条第 XIV 款）= ${money(t.cap)}，按 ${t.uma.year} 年 UMA 每日 ${money(t.uma.value)} 计算${t.uma.estimated ? '（最新公布值）' : ''}。超出部分为应税收入，需代扣所得税。${t.prevTotal > 0 ? `该限额适用于每名员工当年收到的全部款项，包括 ${t.prevYear} 年待付部分。` : ''}` : null,
    `付款截止日期：${calc.year} 年 12 月 ${deadline} 日之前。请保存本签字文件作为付款凭证。`,
  ],
  signer: '雇主或法定代表人姓名及签名',
  empty: '没有资料完整的员工。',
  docTitle: (y, b) => `${y} 年终奖（Aguinaldo）计算 - ${b}`,
  subject: (y) => `Aguinaldo ${y}`,
};

export const PDF_LANGS = { es: ES, en: EN, zh: ZH };
export const pdfLang = (code) => PDF_LANGS[code] || ES;
