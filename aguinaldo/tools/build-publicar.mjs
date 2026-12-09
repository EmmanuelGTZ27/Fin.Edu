// Genera apps-script/publicar.html: página con el botón «Copiar código» y los pasos para
// publicar la app en Google Apps Script con la cuenta del despacho.
// Se ejecuta con «npm run build:gas», justo después de generar Code.gs.

import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { BRAND } from '../js/brand.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const code = await readFile(join(ROOT, 'apps-script/Code.gs'), 'utf8');
const hash = (code.match(/^\/\/ Fuente: ([0-9a-f]{16})$/m) || [])[1];
if (!hash) throw new Error('Code.gs no tiene la huella «// Fuente:». Ejecuta antes tools/build-gas.mjs');
const kb = Math.round(Buffer.byteLength(code, 'utf8') / 1024);
const text = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const rules = BRAND.mark.rules.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="#B87333"/>`).join('');
const mark = `<svg class="mark" viewBox="0 0 200 200" aria-hidden="true"><rect width="200" height="200" rx="${BRAND.mark.rx}" fill="#0C3C4F"/><path d="${BRAND.mark.g}" fill="#F7F3EA"/>${rules}</svg>`;
const w = BRAND.wordmark;
const wordmark = `<svg class="wm" viewBox="0 0 ${w.w} ${w.h}" role="img" aria-label="Consultoría Fiscal y Financiera Gutiérrez"><path class="w" d="${w.word}"/><path class="s" d="${w.sub}"/></svg>`;

const html = `<!DOCTYPE html>
<html lang="es-MX">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Publicar app de aguinaldo</title>
<meta name="claude:search" content="Guía para publicar la app de aguinaldo del despacho como aplicación web de Google Apps Script. Se copia el código con un botón, se pega en un proyecto nuevo y se implementa para obtener el link que se comparte con los clientes. Página blanca con pasos numerados en azul petróleo y detalles en cobre. También: instructivo de despliegue, copiar código de Apps Script.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@700&family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
<style>
/* VOICE: instructivo sereno del despacho, como una hoja membretada.
   IDEA: la hoja de instrucciones que acompaña un trámite: membrete, pasos numerados, firma.
   PICTURE: el botón «Copiar código» en su tarjeta, arriba, es la pieza que se usa.
   COLOUR and TYPE: blanco, azul petróleo y cobre del logotipo; Cormorant Garamond para el título, Inter para el texto.
   LAYOUT: una columna de lectura; cada paso con su número en círculo, como las tarjetas del PDF. */
:root{color-scheme:light dark;--bg:light-dark(#fff,#0b1418);--ink:light-dark(#14232b,#e8eef0);--mute:light-dark(#56666e,#9aa9b0);--acc:light-dark(#0c3c4f,#74cbe0);--tint:light-dark(#0f5d76,#5fc1d7);--cu:light-dark(#b87333,#e2a160);--soft:light-dark(#f3f7f8,#13232b);--line:light-dark(#d9e2e6,#26383f);--ok:light-dark(#1d6b45,#63d49e);--warn:light-dark(#8a4f00,#ffb547);--word:light-dark(#0c3c4f,#f7f3ea)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow-x:clip}
.wrap{max-width:760px;margin:0 auto;padding:clamp(20px,4vw,44px) max(5vw,16px) 56px}
.lh{display:flex;align-items:center;gap:14px;padding-bottom:16px;border-bottom:1.5px solid var(--acc)}
.mark{width:46px;height:46px;border-radius:11px;flex:none}
.wm{height:31px;width:auto;max-width:calc(100% - 60px)}
.wm .w{fill:var(--word)}.wm .s{fill:var(--cu)}
h1{font:700 clamp(32px,6.4vw,46px)/1.05 "Cormorant Garamond",Georgia,serif;color:var(--acc);margin:30px 0 12px;text-wrap:balance}
.lead{font-size:17px;color:var(--mute);margin:0 0 26px;max-width:60ch}
.lead b{color:var(--ink)}
.step{display:grid;grid-template-columns:36px minmax(0,1fr);gap:16px;padding:22px 0;border-top:1px solid var(--line)}
.step:first-of-type{border-top:0}
.n{width:36px;height:36px;border-radius:50%;border:2px solid var(--acc);color:var(--acc);display:grid;place-items:center;font-weight:700;font-size:16px}
h2{font-size:20px;line-height:1.3;margin:4px 0 8px}
p,ul{margin:8px 0}
ul{padding-left:20px}
li{margin:6px 0}
li::marker{color:var(--cu)}
.card{border:2px solid var(--acc);border-radius:18px;padding:20px clamp(16px,3vw,26px) 22px;margin:0 0 8px;box-shadow:0 10px 28px light-dark(rgba(12,60,79,.10),rgba(0,0,0,.35))}
.card .step{padding:0}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:52px;padding:0 26px;border-radius:14px;font-weight:600;font-size:17px;line-height:1.2;font-family:inherit;text-decoration:none;cursor:pointer;background:var(--bg);color:var(--acc);border:2px solid var(--acc);margin:10px 0 4px;transition:background-color .2s,transform .15s}
.btn:hover{background:var(--soft)}.btn:active{transform:scale(.98)}
.btn:focus-visible,summary:focus-visible,textarea:focus-visible{outline:3px solid var(--tint);outline-offset:2px}
.btn.soft{border-width:1.5px;border-color:var(--line);color:var(--tint)}
.btn svg{flex:none}
.st{min-height:24px;margin:6px 0 0;font-weight:600;display:flex;gap:8px;align-items:flex-start}
.st:empty{display:none}.st.ok{color:var(--ok)}.st.warn{color:var(--warn)}
.k{font-weight:600;color:var(--acc);background:var(--soft);border:1px solid var(--line);border-radius:7px;padding:0 7px;white-space:nowrap}
code{font:14px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;background:var(--soft);border-radius:5px;padding:1px 5px;overflow-wrap:anywhere}
details{margin-top:10px}
summary{cursor:pointer;color:var(--tint);font-weight:600;min-height:44px;display:flex;align-items:center;width:fit-content}
textarea{display:block;width:100%;height:190px;margin-top:6px;font:13px/1.45 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;background:var(--soft);color:var(--ink);border:1px solid var(--line);border-radius:10px;padding:10px;resize:vertical}
.note{color:var(--mute)}
.more{border-top:1.5px solid var(--acc);margin-top:14px;padding-top:6px}
.more h2{font-size:18px;margin-top:18px}
footer{margin-top:28px;padding-top:14px;border-top:1px solid var(--line);font-size:13px;color:var(--mute)}
@media(max-width:600px){.btn{width:100%}.step{grid-template-columns:30px minmax(0,1fr);gap:12px}.n{width:30px;height:30px;font-size:15px}.wm{height:26px}}
@media(prefers-reduced-motion:reduce){.btn{transition:none}}
</style>
</head>
<body>
<div class="wrap">
<header class="lh">${mark}${wordmark}</header>
<h1>Publica la app de aguinaldo con un link</h1>
<p class="lead">Se hace <b>una sola vez</b>, con la cuenta de Google del despacho y <b>desde una computadora</b>. Son unos 5 minutos. Al final tendrás el link para tus clientes.</p>

<div class="card"><section class="step" aria-labelledby="h1p">
  <span class="n">1</span>
  <div>
    <h2 id="h1p">Copia el código</h2>
    <p class="note">Es la app completa en un solo archivo (${kb} KB).</p>
    <button class="btn" id="copy" type="button"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="2.2"/><path d="M15.5 8.5V6.2a1.7 1.7 0 0 0-1.7-1.7H6.2a1.7 1.7 0 0 0-1.7 1.7v7.6a1.7 1.7 0 0 0 1.7 1.7h2.3"/></svg><span>Copiar código</span></button>
    <p class="st" id="st" role="status"></p>
    <details id="manual"><summary>¿No se copió? Cópialo a mano</summary>
      <p class="note">Haz clic dentro del recuadro, selecciona todo (Ctrl+A; en Mac ⌘A) y copia (Ctrl+C; en Mac ⌘C).</p>
      <textarea id="code" readonly spellcheck="false" aria-label="Código para Google Apps Script">${text(code)}</textarea>
    </details>
  </div>
</section></div>

<section class="step" aria-labelledby="h2p">
  <span class="n">2</span>
  <div>
    <h2 id="h2p">Pégalo en un proyecto nuevo de Google Apps Script</h2>
    <a class="btn soft" href="https://script.new" target="_blank" rel="noopener">Abrir proyecto nuevo<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4.5h5.5V10M19.5 4.5 11 13M17 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 4 18.5v-10A1.5 1.5 0 0 1 5.5 7H10"/></svg></a>
    <ul>
      <li>Revisa arriba a la derecha que sea la <b>cuenta de Google del despacho</b>. Si no se abre, entra a <code>script.google.com</code> y da clic en <span class="k">Nuevo proyecto</span>.</li>
      <li>En el archivo <b>Código.gs</b>, borra lo que trae y pega el código (Ctrl+V; en Mac ⌘V).</li>
      <li>Opcional: arriba del código, en <code>DESPACHO</code>, escribe teléfono, WhatsApp, correo y ciudad. Salen en la app y al pie del PDF.</li>
      <li>Guarda con Ctrl+S (en Mac ⌘S). Si te pide nombre, ponle <b>Aguinaldo</b>.</li>
    </ul>
  </div>
</section>

<section class="step" aria-labelledby="h3p">
  <span class="n">3</span>
  <div>
    <h2 id="h3p">Publícala como aplicación web</h2>
    <ul>
      <li>Arriba a la derecha: <span class="k">Implementar</span> → <span class="k">Nueva implementación</span>.</li>
      <li>En el engrane junto a «Seleccionar tipo», elige <span class="k">Aplicación web</span>.</li>
      <li>Ejecutar como: <span class="k">Yo</span>.</li>
      <li>Quién tiene acceso: <span class="k">Cualquier usuario</span>. No elijas la opción «con una Cuenta de Google»: así tus clientes no tienen que iniciar sesión.</li>
      <li>Da clic en <span class="k">Implementar</span>. Si Google pide autorizar, elige la cuenta del despacho y acepta.</li>
    </ul>
  </div>
</section>

<section class="step" aria-labelledby="h4p">
  <span class="n">4</span>
  <div>
    <h2 id="h4p">Copia el link y compártelo</h2>
    <p>Google te muestra la <b>URL de la aplicación web</b>, que termina en <code>/exec</code>. Ese es el link para tus clientes: mándalo por WhatsApp o por correo.</p>
    <p class="note">Ábrelo antes en tu celular para probarlo. Arriba sale un aviso gris de Google («Esta aplicación la creó un usuario de Google Apps Script»): es normal.</p>
  </div>
</section>

<div class="more">
  <h2>Cuando te mande una versión nueva</h2>
  <p>Abre el proyecto en <code>script.google.com</code>, reemplaza todo el código por el nuevo y guarda. Luego <span class="k">Implementar</span> → <span class="k">Gestionar implementaciones</span> → lápiz → Versión: <span class="k">Nueva versión</span> → <span class="k">Implementar</span>. El link no cambia.</p>
  <h2>Bueno saber</h2>
  <ul>
    <li>Lo que captura cada cliente se guarda solo en su celular o computadora. No llega a tu cuenta de Google ni al despacho.</li>
    <li>El código no usa tu correo, tu Drive ni otros datos de tu cuenta.</li>
  </ul>
</div>

<footer>Código incluido: Code.gs, ${kb} KB, huella ${hash.slice(0, 8)}. Es la misma que aparece en el renglón «Fuente:» del código.</footer>
</div>
<script>
{
  const ta = document.getElementById('code');
  const btn = document.getElementById('copy');
  const label = btn.querySelector('span');
  const st = document.getElementById('st');
  const manual = document.getElementById('manual');
  const say = (msg, kind) => { st.textContent = msg; st.className = 'st ' + kind; };
  const done = () => {
    say('Copiado. Ahora sigue con el paso 2.', 'ok');
    label.textContent = 'Copiado';
    setTimeout(() => { label.textContent = 'Copiar código'; }, 2500);
  };
  const selectAll = () => { manual.open = true; ta.focus(); ta.select(); ta.setSelectionRange(0, ta.value.length); };
  btn.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(ta.value); done(); return; } catch (e) { /* sigue */ }
    try { selectAll(); if (document.execCommand('copy')) { done(); return; } } catch (e) { /* sigue */ }
    selectAll();
    say('No se pudo copiar solo. El código ya quedó seleccionado abajo: cópialo con Ctrl+C (en Mac ⌘C).', 'warn');
  });
  ta.addEventListener('focus', () => ta.select());
}
</script>
</body>
</html>
`;

await writeFile(join(ROOT, 'apps-script/publicar.html'), html);
console.log(`apps-script/publicar.html  ${Math.round(Buffer.byteLength(html, 'utf8') / 1024)} KB`);
