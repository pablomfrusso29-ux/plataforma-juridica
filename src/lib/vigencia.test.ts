import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { notaDeVigencia } from '../../supabase/functions/_shared/vigencia';

const INICIO = 'Texto de InfoLEG en argentina.gob.ar, consultado el 27/12/2026.';
const nota = (n: string, texto_vigente = '') => notaDeVigencia({ vigente_segun: `${INICIO} ${n}`, texto_vigente });

test('dice por qué ley y desde cuándo rige el texto', () => {
  assert.equal(nota('Artículo sustituido por art. 25 de la Ley Nº 27.802 B.O. 6/3/2026. Vigencia: a partir de su publicación en el Boletín Oficial.'), 'Vigencia: Este texto es el de la Ley 27.802 (B.O. 6/3/2026). Antes regía otro, que no está en la Biblioteca.');
  assert.match(nota('Artículo sustituido por art. 1° del Decreto N° 1991/2011 B.O. 01/12/2011.'), /es el del Decreto 1991\/2011 \(B\.O\. 1\/12\/2011\)/);
  assert.match(nota('Artículo incorporado por art. 5° de la Ley N° 27.426 B.O. 28/12/2017.'), /existe desde la Ley 27\.426/);
  assert.match(nota('Artículo incorporado por el art. 1 de la Ley 24.029 (B.O. 18/12/1991).'), /Ley 24\.029 \(B\.O\. 18\/12\/1991\)/);
});

test('avisa si el cambio no rige desde que se publicó', () => {
  assert.match(nota('Artículo sustituido por art. 26 de la Ley N° 27.831 B.O. 14/12/2026. Vigencia: a partir de los 180 días de su publicación en el Boletín Oficial.'), /a partir de los 180 días de su publicación[\s\S]*Fijate si ya regía/);
  assert.doesNotMatch(nota('Artículo sustituido por art. 70 de la Ley N° 27.742 B.O. 8/7/2024. Vigencia: a partir del día siguiente al de su publicación.'), /Fijate/);
});

test('el cambio de un capítulo vecino no es del artículo', () => {
  assert.equal(nota('Capítulo VIII derogado por art. 26 de la Ley Nº 27.802 B.O. 6/3/2026. Vigencia: a partir de su publicación.'), '');
  assert.match(nota('Capítulo sustituido por art. 200 del Decreto N° 70/2023 B.O. 21/12/2023. Artículo sustituido por art. 201 del Decreto N° 70/2023 B.O. 21/12/2023.'), /Decreto 70\/2023/);
  assert.equal(nota(''), '');
});

test('un cambio parcial posterior se cuenta aparte, y vale el último', () => {
  const t = nota('Artículo sustituido por art. 3° de la Ley N° 25.877 B.O. 19/3/2004.', 'No se requerirá preaviso. (Inciso b) sustituido por art. 48 de la Ley Nº 27.802 B.O. 6/3/2026. Vigencia: ya.)');
  assert.match(t, /Ley 25\.877 \(B\.O\. 19\/3\/2004\)[\s\S]*Cambió en parte \(inciso b\) por la Ley 27\.802 \(B\.O\. 6\/3\/2026\)/);
});

test('si la fuente solo marca que cambió, dice que falta la fecha', () => {
  assert.match(notaDeVigencia({ vigente_segun: 'SAIJ en argentina.gob.ar, consultado el 24/12/2026 (artículo marcado como modificado)' }), /no tiene desde cuándo rige/);
});

test('el análisis y el escrito reciben la nota y la regla', () => {
  for (const f of ['analizar-consulta', 'redactar-escrito']) {
    const fn = readFileSync(`supabase/functions/${f}/index.ts`, 'utf8');
    assert.match(fn, /\$\{REGLA_DE_VIGENCIA\}/);
    assert.match(fn, /notaDeVigencia\(a\)/);
  }
});
