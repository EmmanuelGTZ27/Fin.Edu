// Genera apps-script/Code.gs: la app completa en un solo archivo para Google Apps Script.
// Uso: npm install && npm run build:gas
//
// El HTML (estilos + JavaScript empaquetado) queda dentro de Code.gs como texto.
// jsPDF se carga desde jsDelivr/unpkg con su huella SRI (ver js/app.js).

import { build, transform } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { sourceHash } from './gas-hash.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'apps-script');
const PLACEHOLDER = '/*__DESPACHO__*/';

const js = await build({
  entryPoints: [join(ROOT, 'js/app.js')],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['es2020', 'safari15'],
  minify: true,
  legalComments: 'none',
  charset: 'utf8',
  write: false,
});
let script = js.outputFiles[0].text.trim();

const css = await transform(await readFile(join(ROOT, 'css/app.css'), 'utf8'), {
  loader: 'css', minify: true, target: ['safari15'], legalComments: 'none',
});
const style = css.code.trim();

// Nada dentro de <script> o <style> debe poder cerrar la etiqueta antes de tiempo.
script = script.replace(/<\/script/gi, '<\\/script');
for (const [name, text, bad] of [['script', script, /<\/script|<!--/i], ['style', style, /<\/style/i]]) {
  if (bad.test(text)) throw new Error(`El ${name} empaquetado contiene una secuencia que rompería el HTML`);
}

const html = `<!DOCTYPE html>
<html lang="es-MX">
<head>
<meta charset="utf-8">
<title>Aguinaldo · Consultoría Fiscal y Financiera Gutiérrez</title>
<style>${style}</style>
</head>
<body>
<div id="app"><div id="nav"></div></div>
<div id="layers"></div>
<label id="haptic" aria-hidden="true"><input type="checkbox" switch tabindex="-1"></label>
<noscript><p style="padding:24px;font-family:sans-serif">Esta app necesita JavaScript activado.</p></noscript>
<script>${PLACEHOLDER}</script>
<script>${script}</script>
</body>
</html>
`;

// Texto JS en ASCII puro y en renglones cortos: se pega sin problemas en el editor de Apps Script.
const ascii = (s) => JSON.stringify(s).replace(/[\u007f-￿]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
const chunks = [];
for (let i = 0; i < html.length;) {
  let end = Math.min(i + 1500, html.length);
  const code = html.charCodeAt(end - 1);
  if (end < html.length && code >= 0xd800 && code <= 0xdbff) end -= 1; // no partir pares sustitutos
  chunks.push(ascii(html.slice(i, end)));
  i = end;
}

const header = await readFile(join(ROOT, 'tools/gas-header.js'), 'utf8');
const code = `${header.trim()}

// ───────────── No modifiques nada debajo de esta línea ─────────────
// (Para actualizar la app, se vuelve a generar este archivo completo.)
// Fuente: ${await sourceHash(ROOT)}

function doGet() {
  var datos = JSON.stringify(DESPACHO || {}).replace(/</g, '\\\\u003c');
  var html = APP_HTML.join('').replace('${PLACEHOLDER}', function () { return 'window.__DESPACHO__=' + datos + ';'; });
  return HtmlService.createHtmlOutput(html)
    .setTitle(TITULO)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

var APP_HTML = [
${chunks.join(',\n')}
];
`;

await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, 'Code.gs'), code, 'utf8');
await writeFile(join(OUT, 'appsscript.json'), `${JSON.stringify({
  timeZone: 'America/Mexico_City',
  exceptionLogging: 'STACKDRIVER',
  runtimeVersion: 'V8',
  webapp: { executeAs: 'USER_DEPLOYING', access: 'ANYONE_ANONYMOUS' },
}, null, 2)}\n`, 'utf8');

const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
console.log(`apps-script/Code.gs  ${kb(Buffer.byteLength(code))}  (HTML ${kb(Buffer.byteLength(html))}, ${chunks.length} renglones)`);
