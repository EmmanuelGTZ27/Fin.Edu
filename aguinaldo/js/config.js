// ─────────────────────────────────────────────────────────────────────────────
//  Configuración del despacho y valores oficiales.
//  Edita este archivo para cambiar los datos de contacto que aparecen en la app
//  y en el membrete del PDF. Los campos vacíos simplemente no se muestran.
// ─────────────────────────────────────────────────────────────────────────────

export const FIRM = {
  name: 'Consultoría Fiscal y Financiera Gutiérrez',
  shortName: 'Gutiérrez',
  descriptor: 'Consultoría Fiscal y Financiera',
  // Datos de contacto (opcionales). Ejemplos de formato:
  phone: '',        // '618 123 4567'
  whatsapp: '',     // solo dígitos con lada de país: '526181234567'
  email: '',        // 'contacto@despacho.mx'
  website: '',      // 'www.despacho.mx'
  city: '',         // 'Durango, Dgo.'
};

// En la versión de Google Apps Script estos datos se escriben al inicio de
// Code.gs (objeto DESPACHO) y llegan aquí como window.__DESPACHO__.
const OVERRIDE = (typeof window !== 'undefined' && window.__DESPACHO__) || null;
if (OVERRIDE && typeof OVERRIDE === 'object') {
  const map = { telefono: 'phone', whatsapp: 'whatsapp', correo: 'email', sitio: 'website', ciudad: 'city' };
  for (const [k, field] of Object.entries(map)) {
    const v = OVERRIDE[k];
    if (typeof v === 'string' && v.trim()) FIRM[field] = v.trim().slice(0, 120);
  }
}

// Valores oficiales. Actualízalos cada año (UMA: INEGI en enero, vigente desde
// el 1 de febrero; salario mínimo: CONASAMI, vigente desde el 1 de enero).
export const LEGAL = {
  // UMA diaria por año
  uma: { 2024: 108.57, 2025: 113.14, 2026: 117.31 },
  // Salario mínimo diario por año: zona general y Zona Libre de la Frontera Norte
  minWage: {
    2024: { general: 248.93, frontera: 374.89 },
    2025: { general: 278.80, frontera: 419.88 },
    2026: { general: 315.04, frontera: 440.87 },
  },
  minAguinaldoDays: 15,   // Art. 87 LFT: mínimo 15 días de salario
  exemptUmaDays: 30,      // Art. 93, fr. XIV LISR: exento hasta 30 UMA
  deadlineDay: 20,        // Art. 87 LFT: pagar antes del 20 de diciembre
};
