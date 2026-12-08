import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeEmployee, computeCalc, dailySalary, amountInWords, exemptCap, umaFor,
  daysToDeadline, dayNumber, daysInYear,
} from '../js/calc.js';

const C26 = { year: 2026, days: 15 };
const emp = (o) => ({ name: 'Ana López', start: '2020-01-01', salary: 300, period: 'diario', absences: 0, ...o });

test('salario diario por periodicidad', () => {
  assert.equal(dailySalary(300, 'diario'), 300);
  assert.equal(dailySalary(2100, 'semanal'), 300);
  assert.equal(dailySalary(4200, 'catorcenal'), 300);
  assert.equal(dailySalary(4500, 'quincenal'), 300);
  assert.equal(dailySalary(9000, 'mensual'), 300);
  assert.equal(dailySalary(0, 'mensual'), 0);
  assert.equal(dailySalary('abc', 'mensual'), 0);
});

test('año completo: 15 días de salario y exento/gravado con UMA 2026', () => {
  const r = computeEmployee(emp(), C26);
  assert.equal(r.valid, true);
  assert.equal(r.worked, 365);
  assert.equal(r.fullYear, true);
  assert.equal(r.propDays, 15);
  assert.equal(r.amount, 4500);
  assert.equal(r.exempt, 3519.3);
  assert.equal(r.taxable, 980.7);
});

test('salario mensual de $10,000 da exactamente medio mes', () => {
  const r = computeEmployee(emp({ salary: 10000, period: 'mensual' }), C26);
  assert.equal(r.amount, 5000);
  assert.equal(r.dailySalaryRounded, 333.33);
});

test('ingreso a mitad de año: proporcional por días naturales', () => {
  const r = computeEmployee(emp({ start: '2026-03-15', salary: 350 }), C26);
  assert.equal(r.calendarDays, 292);
  assert.equal(r.propDays, 12);
  assert.equal(r.amount, 4200);
  assert.equal(r.exempt, 3519.3);
  assert.equal(r.taxable, 680.7);
});

test('más días de aguinaldo (20) y proporcional', () => {
  const r = computeEmployee(emp({ start: '2026-07-01', salary: 500 }), { year: 2026, days: 20 });
  assert.equal(r.worked, 184);
  assert.equal(r.amount, 5041.1);
});

test('baja durante el año: cuenta hasta la fecha de baja', () => {
  const r = computeEmployee(emp({ start: '2025-01-10', end: '2026-06-30', salary: 400 }), C26);
  assert.equal(r.worked, 181);
  assert.equal(r.amount, 2975.34);
  assert.equal(r.from, '2026-01-01');
  assert.equal(r.to, '2026-06-30');
});

test('faltas injustificadas se descuentan', () => {
  const r = computeEmployee(emp({ absences: 10 }), C26);
  assert.equal(r.worked, 355);
  assert.equal(r.amount, 4376.71);
});

test('faltas no pueden exceder los días del periodo', () => {
  const r = computeEmployee(emp({ start: '2026-12-01', absences: 99 }), C26);
  assert.equal(r.calendarDays, 31);
  assert.equal(r.absences, 31);
  assert.equal(r.amount, 0);
});

test('ingreso posterior al ejercicio: $0 con aviso', () => {
  const r = computeEmployee(emp({ start: '2027-01-05' }), C26);
  assert.equal(r.amount, 0);
  assert.match(r.notes.join(' '), /después de 2026/);
});

test('año bisiesto completo sigue siendo 15 días', () => {
  const r = computeEmployee(emp(), { year: 2028, days: 15 });
  assert.equal(daysInYear(2028), 366);
  assert.equal(r.worked, 366);
  assert.equal(r.propDays, 15);
});

test('validaciones de datos incompletos', () => {
  assert.deepEqual(computeEmployee(emp({ salary: '' }), C26).errors, ['Falta el salario']);
  assert.deepEqual(computeEmployee(emp({ name: '  ' }), C26).errors, ['Falta el nombre']);
  assert.deepEqual(computeEmployee(emp({ start: '' }), C26).errors, ['Falta la fecha de ingreso']);
  const r = computeEmployee(emp({ start: '2026-05-01', end: '2026-04-01' }), C26);
  assert.equal(r.valid, false);
  assert.equal(r.amount, 0);
  assert.equal(dayNumber('2026-02-30'), null);
});

test('aviso de salario menor al mínimo general 2026', () => {
  const r = computeEmployee(emp({ salary: 250 }), C26);
  assert.match(r.notes.join(' '), /mínimo general 2026/);
  assert.equal(computeEmployee(emp({ salary: 315.04 }), C26).notes.length, 0);
});

test('totales del cálculo', () => {
  const t = computeCalc({ ...C26, employees: [emp(), emp({ salary: 10000, period: 'mensual' }), emp({ salary: '' })] });
  assert.equal(t.count, 3);
  assert.equal(t.validCount, 2);
  assert.equal(t.total, 9500);
  assert.equal(t.exempt, 7038.6);
  assert.equal(t.taxable, 2461.4);
});

test('el aguinaldo del ejercicio solo cuenta días de ese año aunque haya entrado antes', () => {
  const r = computeEmployee(emp({ start: '2025-10-01', salary: 9000, period: 'mensual' }), C26);
  assert.equal(r.from, '2026-01-01');
  assert.equal(r.to, '2026-12-31');
  assert.equal(r.amount, 4500);
  assert.equal(r.prev, null, 'apagado por defecto');
});

test('aguinaldo pendiente del año anterior: entró en octubre de 2025 y se regulariza en 2026', () => {
  const r = computeEmployee(emp({ start: '2025-10-01', salary: 9000, period: 'mensual', prevPending: true }), C26);
  assert.equal(r.ordinary, 4500);
  assert.equal(r.prev.year, 2025);
  assert.equal(r.prev.from, '2025-10-01');
  assert.equal(r.prev.to, '2025-12-31');
  assert.equal(r.prev.worked, 92);
  assert.equal(r.prev.amount, 1134.25); // 300 × 15 × 92 ÷ 365
  assert.equal(r.amount, 5634.25);
  // La exención de 30 UMA aplica a lo que recibe en 2026, incluido el pendiente
  assert.equal(r.exempt, 3519.3);
  assert.equal(r.taxable, 2114.95);
});

test('pendiente del año anterior con el salario de ese año', () => {
  const r = computeEmployee(emp({ start: '2025-10-01', salary: 9000, period: 'mensual', prevPending: true, prevSalary: 8364 }), C26);
  assert.equal(r.prev.ownSalary, true);
  assert.equal(r.prev.sd, 278.8);
  assert.equal(r.prev.amount, 1054.09);
  assert.equal(r.amount, 5554.09);
});

test('pendiente del año anterior: año completo, bisiesto y casos sin periodo', () => {
  const full = computeEmployee(emp({ start: '2020-05-10', prevPending: true }), { year: 2025, days: 15 });
  assert.equal(full.prev.worked, 366);
  assert.equal(full.prev.amount, 4500);
  assert.equal(computeEmployee(emp({ start: '2026-02-01', prevPending: true }), C26).prev, null);
  assert.equal(computeEmployee(emp({ start: '', prevPending: true }), C26).prev, null);
  const t = computeCalc({ ...C26, employees: [emp({ start: '2025-10-01', prevPending: true }), emp()] });
  assert.equal(t.prevCount, 1);
  assert.equal(t.prevTotal, 1134.25);
  assert.equal(t.ordinary, 9000);
  assert.equal(t.total, 10134.25);
});

test('tope exento y UMA por año', () => {
  assert.equal(exemptCap(2026), 3519.3);
  assert.equal(exemptCap(2025), 3394.2);
  assert.deepEqual(umaFor(2027), { year: 2026, value: 117.31, estimated: true });
});

test('días para la fecha límite del 20 de diciembre', () => {
  assert.equal(daysToDeadline(2026, new Date(2026, 11, 8)), 12);
  assert.equal(daysToDeadline(2026, new Date(2026, 11, 20)), 0);
  assert.equal(daysToDeadline(2026, new Date(2026, 11, 22)), -2);
});

test('importe con letra', () => {
  assert.equal(amountInWords(0), 'CERO PESOS 00/100 M.N.');
  assert.equal(amountInWords(1), 'UN PESO 00/100 M.N.');
  assert.equal(amountInWords(21), 'VEINTIÚN PESOS 00/100 M.N.');
  assert.equal(amountInWords(100), 'CIEN PESOS 00/100 M.N.');
  assert.equal(amountInWords(101), 'CIENTO UN PESOS 00/100 M.N.');
  assert.equal(amountInWords(116), 'CIENTO DIECISÉIS PESOS 00/100 M.N.');
  assert.equal(amountInWords(1000), 'MIL PESOS 00/100 M.N.');
  assert.equal(amountInWords(1500.5), 'MIL QUINIENTOS PESOS 50/100 M.N.');
  assert.equal(amountInWords(21000), 'VEINTIÚN MIL PESOS 00/100 M.N.');
  assert.equal(amountInWords(23450), 'VEINTITRÉS MIL CUATROCIENTOS CINCUENTA PESOS 00/100 M.N.');
  assert.equal(amountInWords(131331.99), 'CIENTO TREINTA Y UN MIL TRESCIENTOS TREINTA Y UN PESOS 99/100 M.N.');
  assert.equal(amountInWords(1000000), 'UN MILLÓN DE PESOS 00/100 M.N.');
  assert.equal(amountInWords(2500000), 'DOS MILLONES QUINIENTOS MIL PESOS 00/100 M.N.');
  assert.equal(amountInWords(4500.005), 'CUATRO MIL QUINIENTOS PESOS 01/100 M.N.');
});

test('antigüedad al corte del ejercicio', async () => {
  const { seniority } = await import('../js/calc.js');
  assert.deepEqual(seniority('2026-01-01', '2026-12-31'), { years: 1, months: 0 });
  assert.deepEqual(seniority('2023-02-01', '2026-12-31'), { years: 3, months: 11 });
  assert.deepEqual(seniority('2026-06-01', '2026-12-31'), { years: 0, months: 7 });
  assert.deepEqual(seniority('2026-12-15', '2026-12-31'), { years: 0, months: 0 });
  assert.deepEqual(computeEmployee(emp({ start: '2019-08-12' }), C26).seniority, { years: 7, months: 4 });
  assert.deepEqual(computeEmployee(emp({ start: '2025-11-03', end: '2026-09-30' }), C26).seniority, { years: 0, months: 10 });
});
