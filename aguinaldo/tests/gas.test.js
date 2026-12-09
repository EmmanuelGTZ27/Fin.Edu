// Prueba de apps-script/Code.gs con un HtmlService simulado (como lo ejecuta Google Apps Script).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { sourceHash } from '../tools/gas-hash.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CODE = await readFile(join(ROOT, 'apps-script/Code.gs'), 'utf8');

function load() {
  const out = { meta: {} };
  const HtmlService = {
    XFrameOptionsMode: { ALLOWALL: 'ALLOWALL', DEFAULT: 'DEFAULT' },
    createHtmlOutput(html) {
      out.html = html;
      const o = {
        setTitle(t) { out.title = t; return o; },
        addMetaTag(name, content) { out.meta[name] = content; return o; },
        setXFrameOptionsMode(m) { out.xframe = m; return o; },
      };
      return o;
    },
  };
  const ctx = vm.createContext({ HtmlService });
  vm.runInContext(CODE, ctx, { filename: 'Code.gs' });
  return { ctx, out };
}

const scripts = (html) => [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);

test('Code.gs está al día con el código de la app', async () => {
  const m = CODE.match(/^\/\/ Fuente: ([0-9a-f]{16})$/m);
  assert.ok(m, 'falta la huella de las fuentes');
  assert.equal(m[1], await sourceHash(ROOT), 'Code.gs está desactualizado: ejecuta «npm run build:gas»');
});

test('doGet entrega la app completa con título, viewport y datos del despacho', () => {
  const { ctx, out } = load();
  ctx.DESPACHO.telefono = '618 123 4567';
  ctx.DESPACHO.ciudad = 'Durango, Dgo.';
  ctx.doGet();
  assert.equal(out.title, 'Aguinaldo · Consultoría Fiscal y Financiera Gutiérrez');
  assert.match(out.meta.viewport, /width=device-width/);
  assert.equal(out.xframe, 'ALLOWALL');
  assert.ok(out.html.startsWith('<!DOCTYPE html>'));
  assert.ok(out.html.includes('<div id="nav"></div>') && out.html.includes('<style>'));
  assert.ok(!out.html.includes('/*__DESPACHO__*/'));
  const [cfg, app] = scripts(out.html);
  assert.equal(scripts(out.html).length, 2);
  const win = {};
  vm.runInNewContext(cfg, { window: win });
  assert.deepEqual({ ...win.__DESPACHO__ }, { telefono: '618 123 4567', whatsapp: '', correo: '', sitio: '', ciudad: 'Durango, Dgo.' });
  assert.doesNotThrow(() => new vm.Script(app), 'el JavaScript empaquetado no compila');
  assert.ok(app.includes('Consultoría Fiscal y Financiera Gutiérrez'), 'texto con acentos intacto');
});

test('los datos del despacho no pueden romper el HTML', () => {
  const { ctx, out } = load();
  ctx.DESPACHO.correo = '</script><script>alert(1)</script>';
  ctx.doGet();
  assert.equal(scripts(out.html).length, 2);
  const win = {};
  vm.runInNewContext(scripts(out.html)[0], { window: win });
  assert.equal(win.__DESPACHO__.correo, '</script><script>alert(1)</script>');
});

test('publicar.html trae el mismo Code.gs para copiarlo', async () => {
  const page = await readFile(join(ROOT, 'apps-script/publicar.html'), 'utf8');
  const m = page.match(/<textarea id="code"[^>]*>([\s\S]*?)<\/textarea>/);
  assert.ok(m, 'falta el recuadro con el código');
  const embedded = m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  assert.equal(embedded, CODE, 'publicar.html está desactualizada: ejecuta «npm run build:gas»');
  assert.equal((page.match(/<\/textarea>/g) || []).length, 1, 'el código no debe cerrar el recuadro antes de tiempo');
});

test('dist/Aguinaldo-Gutierrez.html está al día y trae jsPDF', async () => {
  const { buildStandaloneHtml, OUT_FILE } = await import('../tools/build-html.mjs');
  const fresh = await buildStandaloneHtml(ROOT);
  const disk = await readFile(OUT_FILE, 'utf8');
  assert.equal(disk, fresh, 'el HTML está desactualizado: ejecuta «npm run build:gas»');
  assert.ok(disk.startsWith('<!DOCTYPE html>'));
  assert.match(disk, /<meta name="viewport" content="width=device-width/);
  assert.ok(disk.includes('jsPDF - PDF Document creation from JavaScript'), 'falta jsPDF');
  const parts = scripts(disk);
  assert.equal(parts.length, 4, 'aviso sin JavaScript, jsPDF, datos del despacho y la app');
  assert.ok(disk.includes('id="nojs"'), 'falta el aviso para vistas previas sin JavaScript');
  for (const js of parts) assert.doesNotThrow(() => new vm.Script(js));
});
