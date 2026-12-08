// Huella de los archivos con los que se genera apps-script/Code.gs.
// La prueba tests/gas.test.js la compara para avisar si Code.gs quedó desactualizado.
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

export async function sourceHash(root) {
  const js = (await readdir(join(root, 'js'))).filter((f) => f.endsWith('.js')).sort().map((f) => `js/${f}`);
  const files = [...js, 'css/app.css', 'tools/gas-header.js', 'tools/build-gas.mjs'];
  const h = createHash('sha256');
  for (const f of files) {
    h.update(`${f}\n`);
    h.update((await readFile(join(root, f), 'utf8')).replace(/\r\n/g, '\n'));
  }
  return h.digest('hex').slice(0, 16);
}
