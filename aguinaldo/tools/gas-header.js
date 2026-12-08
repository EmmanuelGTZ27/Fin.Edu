/**
 * APP DE AGUINALDO · Consultoría Fiscal y Financiera Gutiérrez
 * Versión para Google Apps Script: tus clientes la abren con un link, desde
 * cualquier celular o computadora, sin instalar nada.
 *
 * Privacidad: los datos que capture cada cliente se guardan solo en su propio
 * dispositivo (en su navegador). No llegan a esta cuenta de Google ni a nadie más.
 *
 * ─────────────── CÓMO PUBLICARLA (una sola vez, unos 5 minutos) ───────────────
 *  1. Entra a https://script.google.com con la cuenta de Google del despacho
 *     y da clic en «Nuevo proyecto».
 *  2. Borra todo lo que aparece en el archivo Código.gs y pega ESTE archivo completo.
 *  3. (Opcional) Escribe abajo, en DESPACHO, el teléfono, WhatsApp, correo y ciudad
 *     del despacho. Salen en la app y al pie del PDF.
 *  4. Guarda (ícono de disco o Ctrl+S). Si te pide nombre, ponle «Aguinaldo».
 *  5. Arriba a la derecha: «Implementar» → «Nueva implementación».
 *     En el engrane de «Seleccionar tipo» elige «Aplicación web».
 *       · Ejecutar como: Yo
 *       · Quién tiene acceso: Cualquier usuario
 *     y da clic en «Implementar». Si Google pide autorizar, acepta: este script
 *     no lee tu correo, tu Drive ni ningún dato de tu cuenta.
 *  6. Copia la «URL de la aplicación web» (termina en /exec).
 *     ESE es el link que les mandas a tus clientes.
 *
 * Para cambiar los datos de abajo o pegar una versión nueva de la app:
 *   guarda y luego «Implementar» → «Gestionar implementaciones» → lápiz (editar)
 *   → Versión: «Nueva versión» → «Implementar». El link sigue siendo el mismo.
 *
 * Nota: Google puede mostrar arriba un aviso gris («Esta aplicación la creó un
 * usuario de Google Apps Script»). Es normal y no afecta a la app.
 */

// ───────────── Datos del despacho (puedes editarlos) ─────────────
var DESPACHO = {
  telefono: '',   // Ej. '618 123 4567'
  whatsapp: '',   // Ej. '526181234567'  (52 + los 10 dígitos)
  correo: '',     // Ej. 'contacto@despacho.mx'
  sitio: '',      // Ej. 'www.despacho.mx'
  ciudad: '',     // Ej. 'Durango, Dgo.'
};

// Nombre que aparece en la pestaña del navegador
var TITULO = 'Aguinaldo · Consultoría Fiscal y Financiera Gutiérrez';
