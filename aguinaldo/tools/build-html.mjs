// Genera dist/Aguinaldo-Gutierrez.html: la app completa en un solo archivo que se abre con
// doble clic en el navegador. Trae jsPDF adentro, así que funciona sin internet.
// Se arma con el mismo HTML que entrega Code.gs. Ejecuta antes tools/build-gas.mjs
// («npm run build:gas» hace los tres pasos).

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const OUT_FILE = join(ROOT, 'dist/Aguinaldo-Gutierrez.html');

/** HTML que entrega doGet() de Code.gs, con los datos del despacho que trae el archivo. */
async function gasHtml(root) {
  const code = await readFile(join(root, 'apps-script/Code.gs'), 'utf8');
  const out = { meta: {} };
  const HtmlService = {
    XFrameOptionsMode: { ALLOWALL: 'ALLOWALL', DEFAULT: 'DEFAULT' },
    createHtmlOutput(html) {
      out.html = html;
      const o = {
        setTitle: (t) => { out.title = t; return o; },
        addMetaTag: (name, content) => { out.meta[name] = content; return o; },
        setXFrameOptionsMode: () => o,
      };
      return o;
    },
  };
  const ctx = vm.createContext({ HtmlService });
  vm.runInContext(code, ctx, { filename: 'Code.gs' });
  ctx.doGet();
  return out;
}

export async function buildStandaloneHtml(root = ROOT) {
  const { html, meta } = await gasHtml(root);
  let jspdf = await readFile(join(root, 'vendor/jspdf.umd.min.js'), 'utf8');
  if (/<\/script|<!--/i.test(jspdf)) throw new Error('jsPDF trae una secuencia que rompería el HTML');
  jspdf = jspdf.trim();
  const icon = (await readFile(join(root, 'favicon.svg'))).toString('base64');
  const head = [
    `<meta name="viewport" content="${meta.viewport}">`,
    '<meta name="description" content="Calcula el aguinaldo de tus trabajadores y genera el PDF membretado. Consultoría Fiscal y Financiera Gutiérrez.">',
    '<meta name="theme-color" content="#F2F2F7" media="(prefers-color-scheme: light)">',
    '<meta name="theme-color" content="#000000" media="(prefers-color-scheme: dark)">',
    '<meta name="format-detection" content="telephone=no">',
    `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,${icon}">`,
  ].join('\n');
  const charset = '<meta charset="utf-8">';
  const firstScript = html.indexOf('<script>');
  if (!html.includes(charset) || firstScript < 0) throw new Error('El HTML de Code.gs no tiene la forma esperada');
  // Las funciones de reemplazo evitan que «$&» y similares dentro de jsPDF se interpreten.
  const withHead = html.replace(charset, () => `${charset}\n${head}`);
  const at = withHead.indexOf('<script>');
  // Las vistas previas que no ejecutan JavaScript (por ejemplo, la de WhatsApp o
  // Archivos en iPhone) muestran este aviso; en un navegador se quita al instante.
  const fallback = `<div id="nojs" style="position:fixed;inset:0;z-index:2147483647;overflow:auto;background:#F2F2F7;padding:48px max(24px,calc(50% - 210px));font:16px/1.5 -apple-system,Helvetica,Arial,sans-serif;color:#1D2A31;text-align:center">
<img src="data:image/svg+xml;base64,${icon}" width="72" height="72" alt="" style="border-radius:16px">
<h1 style="font-size:22px;margin:16px 0 8px;color:#0C3C4F">Aguinaldo · Gutiérrez</h1>
<p style="margin:0 0 12px">Esta vista previa no puede abrir la app. Ábrela desde el link que te compartió el despacho, o abre este archivo en un navegador (Safari, Chrome o Edge).</p>
<p style="margin:0;color:#5F6C74" lang="zh-CN">此预览无法打开应用。请使用事务所提供的链接，或用浏览器（Safari、Chrome 或 Edge）打开此文件。</p>
</div><script>document.getElementById('nojs').remove()</script>\n`;
  return `${withHead.slice(0, at)}${fallback}<script>${jspdf}</script>\n${withHead.slice(at)}`;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const html = await buildStandaloneHtml();
  await mkdir(dirname(OUT_FILE), { recursive: true });
  await writeFile(OUT_FILE, html);
  console.log(`dist/Aguinaldo-Gutierrez.html  ${Math.round(Buffer.byteLength(html, 'utf8') / 1024)} KB`);
}
