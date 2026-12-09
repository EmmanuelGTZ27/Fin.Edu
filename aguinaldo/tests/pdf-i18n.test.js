import { test } from 'node:test';
import assert from 'node:assert/strict';
import { integerToEnglish, integerToChinese, PDF_LANGS } from '../js/pdf-i18n.js';

test('importe con letra en inglés', () => {
  assert.equal(integerToEnglish(0), 'zero');
  assert.equal(integerToEnglish(23667), 'twenty-three thousand six hundred sixty-seven');
  assert.equal(integerToEnglish(1000005), 'one million five');
  assert.equal(PDF_LANGS.en.words(51076.98), 'FIFTY-ONE THOUSAND SEVENTY-SIX MEXICAN PESOS 98/100');
});

test('importe con letra en chino (cifras financieras)', () => {
  assert.equal(integerToChinese(23667), '贰万叁仟陆佰陆拾柒');
  assert.equal(integerToChinese(10005), '壹万零伍');
  assert.equal(integerToChinese(100000), '壹拾万');
  assert.equal(integerToChinese(1050), '壹仟零伍拾');
  assert.equal(PDF_LANGS.zh.words(4800), '墨西哥比索肆仟捌佰元整');
});

test('los tres idiomas tienen los mismos textos', () => {
  const keys = (o) => Object.keys(o).sort();
  assert.deepEqual(keys(PDF_LANGS.en), keys(PDF_LANGS.es));
  assert.deepEqual(keys(PDF_LANGS.zh), keys(PDF_LANGS.es));
  assert.deepEqual(keys(PDF_LANGS.zh.cols), keys(PDF_LANGS.es.cols));
});

test('el inglés solo usa letras que Helvetica puede dibujar', () => {
  const latin = /^[\u0000-ÿ–—‘’“”…•€]*$/;
  for (const [k, v] of Object.entries(PDF_LANGS.en)) {
    if (typeof v === 'string') assert.match(v, latin, k);
  }
});
