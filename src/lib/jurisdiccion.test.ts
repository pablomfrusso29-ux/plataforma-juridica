// La provincia de cada caso: lo que la app y las funciones del servidor tienen que decir igual.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

import { avisoDeGuias, bloqueDeJurisdiccion, busquedasDe, codigoDeJurisdiccion, COSTAS, guiaPara, guiasDeLaJurisdiccion, LUGARES } from '../../supabase/functions/_shared/jurisdiccion';
import { REGIMENES_DE, REGLAS_POR_REGIMEN } from '../../supabase/functions/_shared/plazos';
import { plazoCortoPorConfirmar, plazoDelProblema } from './plazo-problema';
import { REGIMENES, regimenesDe, type JurisdiccionConPlazos } from './plazos';
import { NOMBRE_JURISDICCION } from './portales/portales';
import { fechasLimite } from './que-hacer';

const leer = (ruta: string) => readFileSync(new URL(`../../${ruta}`, import.meta.url), 'utf8');
const GUIAS = 'supabase/datos/guias';

test('el servidor conoce las mismas jurisdicciones que la app', () => {
  assert.deepEqual([...Object.keys(LUGARES), 'otra'].sort(), Object.keys(NOMBRE_JURISDICCION).sort());
  const migracion = leer('supabase/migrations/20270228000000_provincia_de_cada_caso.sql');
  for (const lista of migracion.matchAll(/ in \(('tdf'[^)]*)\)/g)) {
    assert.deepEqual([...lista[1].matchAll(/'([a-z]+)'/g)].map((m) => m[1]).sort(), Object.keys(NOMBRE_JURISDICCION).sort());
  }
  assert.equal(codigoDeJurisdiccion(null), 'tdf');
  assert.equal(codigoDeJurisdiccion('mendoza'), 'mendoza');
  assert.equal(codigoDeJurisdiccion('salta'), 'otra');
});

test('las instrucciones de la IA no dan por hecha una provincia', () => {
  for (const f of ['analizar-consulta', 'redactar-escrito', 'leer-cedula', 'transcribir-entrevista']) {
    const fn = leer(`supabase/functions/${f}/index.ts`);
    const textos = [...fn.matchAll(/const INSTRUCCIONES\w* = `([\s\S]*?)`;/g)].map((m) => m[1]);
    assert.ok(textos.length > 0, f);
    // La de las cédulas nombra todas las justicias para reconocer cuál notifica, y aclara de dónde son los plazos que llegan sin nombrarla.
    const permitido = ['tdf (Tierra del Fuego), nacion (', 'Los que no nombran ninguna son de Tierra del Fuego.'];
    for (const t of textos) assert.doesNotMatch(permitido.reduce((x, y) => x.replace(y, ''), t), /Tierra del Fuego|Superior Tribunal/, f);
    assert.doesNotMatch(fn, /Jurisdicción: Tierra del Fuego/);
  }
});

test('a cada jurisdicción se le dice qué derecho rige', () => {
  assert.match(bloqueDeJurisdiccion('mendoza'), /^Jurisdicción: Mendoza, Argentina\..*no apliques normas, plazos, tribunales ni trámites de otra provincia/);
  assert.match(bloqueDeJurisdiccion('caba'), /justicia nacional/);
  assert.match(bloqueDeJurisdiccion('otra'), /todavía no están cargadas/);
  assert.deepEqual(busquedasDe('caba'), ['caba', 'nacion']);
  assert.deepEqual(busquedasDe('pba'), ['pba']);
  // Costas: el artículo es de un código de esa jurisdicción.
  assert.deepEqual(Object.keys(COSTAS).sort(), Object.keys(LUGARES).sort());
});

test('el servidor ofrece los mismos plazos que calcula la app', () => {
  const deLaApp = Object.fromEntries(
    REGIMENES.filter((r) => r.jurisdiccion !== 'tdf').map((r) => [r.id, { nombre: r.nombre, reglas: Object.fromEntries(r.reglas.map((x) => [x.id, `${x.titulo} (desde ${x.desde})`])) }]),
  );
  assert.deepEqual(REGLAS_POR_REGIMEN, deLaApp);
  for (const [j, ids] of Object.entries(REGIMENES_DE)) assert.deepEqual(ids, regimenesDe(j as JurisdiccionConPlazos).map((r) => r.id));
});

test('fuera de Tierra del Fuego, de las guías queda solo lo nacional', () => {
  const guias = readdirSync(new URL(`../../${GUIAS}`, import.meta.url)).filter((f) => /^[a-z].*\.md$/.test(f));
  assert.ok(guias.length >= 3);
  for (const archivo of guias) {
    const materia = archivo.replace('.md', '');
    const guia = { materia, titulo: 'Guía de Tierra del Fuego', articulos: ['ley-tdf-141-001', 'ley-nac-20744-245', 'cp-tdf-016', 'ley-nac-22140-032'], contenido: leer(`${GUIAS}/${archivo}`).split('\n---\n').slice(1).join('\n---\n').trim() };
    assert.equal(guiaPara(guia, 'tdf'), guia);
    const otra = guiaPara(guia, 'mendoza');
    assert.deepEqual(otra.articulos, ['ley-nac-20744-245']);
    assert.match(otra.contenido, /## Qué preguntar primero\n+1\. /, materia);
    assert.doesNotMatch(otra.contenido, /Tierra del Fuego|Superior Tribunal|Cámara Norte|\bLey (147|141|133|804|1015|962)\b|(?<!in)justierra|legistdf|Provincia\b/, materia);
    if (materia === 'laboral') assert.match(otra.contenido, /LCT, art\. 245/);
    else assert.doesNotMatch(otra.contenido, /## Qué normas/, materia);
  }
});

/** Las guías tal como quedan en la base. */
const cargadas = () =>
  (['tdf', 'mendoza', 'caba', 'pba', 'cordoba', 'nacion'] as const).flatMap((jurisdiccion) => {
    const dir = jurisdiccion === 'tdf' ? GUIAS : `${GUIAS}/${jurisdiccion}`;
    return readdirSync(new URL(`../../${dir}`, import.meta.url))
      .filter((f) => /^[a-z].*\.md$/.test(f))
      .map((f) => {
        const [encabezado, ...resto] = leer(`${dir}/${f}`).split('\n---\n');
        return { jurisdiccion: jurisdiccion as string, materia: f.replace('.md', ''), titulo: /titulo: (.+)/.exec(encabezado)![1], articulos: [`ley-${{ tdf: 'tdf', mendoza: 'mza', caba: 'nac', pba: 'pba', cordoba: 'cba', nacion: 'nac' }[jurisdiccion]}-1`], contenido: resto.join('\n---\n').trim() };
      });
  });

test('en Mendoza se lee la guía de Mendoza, y lo laboral suma lo nacional', () => {
  const todas = cargadas();
  const enMendoza = guiasDeLaJurisdiccion(todas, 'mendoza');
  const de = (m: string) => enMendoza.find((g) => g.materia === m)!;
  for (const m of ['danos', 'cobro', 'sucesion', 'amparo', 'familia', 'laboral']) {
    assert.equal(de(m).local, true, m);
    assert.match(de(m).titulo, /Mendoza/);
    assert.deepEqual(de(m).articulos, ['ley-mza-1']);
    assert.match(de(m).contenido, /## Trampas propias de la Provincia\n/, m);
    assert.doesNotMatch(de(m).contenido, /Tierra del Fuego|fueguin|Superior Tribunal|justierradelfuego\.gov|\bLey (147|804|162|1496|1071)\b/, m);
  }
  const laboral = de('laboral').contenido;
  assert.match(laboral, /LCT, art\. 245|art\. 245/);
  assert.match(laboral, /### Si el cliente es el empleador/);
  assert.match(laboral, /8 días \| Código Procesal Laboral Mendoza/);
  for (const p of ['Qué preguntar primero', 'Qué plazos corren', 'Trampas propias de la Provincia', 'Fuentes']) assert.equal(laboral.split(`\n## ${p}\n`).length, 2, p);
  // Lo que no tiene guía propia avisa; lo que la tiene, no.
  assert.equal(avisoDeGuias([de('danos')], 'mendoza'), '');
  assert.match(avisoDeGuias([de('administrativo')], 'mendoza'), /^La guía trae solo la parte nacional/);
  assert.match(avisoDeGuias([de('danos'), de('administrativo')], 'mendoza'), /\(administrativo\) solo la parte nacional/);
});

test('en la provincia de Buenos Aires se lee su guía, sin normas de otra provincia', () => {
  const enPba = guiasDeLaJurisdiccion(cargadas(), 'pba');
  const de = (m: string) => enPba.find((g) => g.materia === m)!;
  for (const m of ['danos', 'cobro', 'sucesion', 'amparo', 'familia', 'laboral']) {
    assert.equal(de(m).local, true, m);
    assert.match(de(m).titulo, /provincia de Buenos Aires/);
    assert.doesNotMatch(de(m).contenido, /Tierra del Fuego|fueguin|Poder Judicial de Mendoza|Superior Tribunal|justierradelfuego\.gov|\bLey (147|804|162|1496|1071|9001|9388|9120|2144|2145|2148|17\.454|26\.589|18\.345)\b/, m);
  }
  const laboral = de('laboral').contenido;
  assert.match(laboral, /### Si el cliente es el empleador/);
  assert.match(laboral, /No hay apelación/);
});

test('en Córdoba se lee la guía de Córdoba, sin normas de otra provincia', () => {
  const enCordoba = guiasDeLaJurisdiccion(cargadas(), 'cordoba');
  const de = (m: string) => enCordoba.find((g) => g.materia === m)!;
  for (const m of ['danos', 'cobro', 'sucesion', 'amparo', 'familia', 'laboral']) {
    assert.equal(de(m).local, true, m);
    assert.match(de(m).titulo, /Córdoba/);
    assert.doesNotMatch(de(m).contenido, /Tierra del Fuego|fueguin|Poder Judicial de Mendoza|justierradelfuego\.gov|JUBA|\bLey (147|804|162|1496|1071|9001|9388|9120|2144|2145|2148|17\.454|26\.589|18\.345|13\.951|13\.928|15\.057)\b/, m);
  }
  const laboral = de('laboral').contenido;
  assert.match(laboral, /### Si el cliente es el empleador/);
  assert.match(laboral, /La audiencia de conciliación es el día clave/);
});

test('en la Ciudad se lee la guía de la Ciudad, sin normas de otra provincia', () => {
  const enCaba = guiasDeLaJurisdiccion(cargadas(), 'caba');
  const de = (m: string) => enCaba.find((g) => g.materia === m)!;
  for (const m of ['danos', 'cobro', 'sucesion', 'amparo', 'familia', 'laboral']) {
    assert.equal(de(m).local, true, m);
    assert.match(de(m).titulo, /Ciudad de Buenos Aires/);
    assert.doesNotMatch(de(m).contenido, /Tierra del Fuego|fueguin|Poder Judicial de Mendoza|Superior Tribunal|justierradelfuego\.gov|\bLey (147|804|162|1496|1071|9001|9388|9120|2144)\b/, m);
  }
  const laboral = de('laboral').contenido;
  assert.match(laboral, /### Si el cliente es el empleador/);
  assert.match(laboral, /10 días \| Ley 18\.345, art\. 68/);
  assert.match(laboral, /Confirmar el día de la presentación qué tribunal/);
});

test('en la justicia federal se lee la guía de Nación, sin normas de una provincia', () => {
  const enNacion = guiasDeLaJurisdiccion(cargadas(), 'nacion');
  const de = (m: string) => enNacion.find((g) => g.materia === m)!;
  for (const m of ['administrativo', 'danos', 'cobro', 'sucesion', 'amparo', 'familia', 'laboral']) {
    assert.equal(de(m).local, true, m);
    assert.match(de(m).titulo, /justicia (federal|nacional)|Administración nacional/);
    assert.doesNotMatch(de(m).contenido, /Tierra del Fuego|fueguin|Poder Judicial de Mendoza|justierradelfuego\.gov|JUBA|\bLey (141|147|804|162|1496|1071|9001|9388|9120|2144|2145|2148|13\.951|13\.928|15\.057)\b/, m);
  }
  // Lo que no va a la justicia federal lo dice al empezar.
  for (const m of ['sucesion', 'familia', 'laboral']) assert.match(de(m).contenido.split('\n## ')[0], /no va[n]? a la justicia federal/, m);
  assert.equal(avisoDeGuias([de('administrativo')], 'nacion'), '');
});

test('donde no hay guía local no se lee la de otra provincia', () => {
  const todas = cargadas();
  assert.deepEqual(guiasDeLaJurisdiccion(todas, 'tdf'), todas.filter((g) => g.jurisdiccion === 'tdf'));
  for (const g of guiasDeLaJurisdiccion(todas, 'otra')) {
    assert.ok(!g.local && !/Ley 9001|Ley 2144/.test(g.contenido), g.materia);
  }
});

test('el plazo de un problema de otra provincia se calcula con su código y su calendario', () => {
  const p = { plazo_sugerido: { regla_id: 'mza-contestacion', notificacion: '2026-11-02', motivo: null } };
  const pl = plazoDelProblema(p)!;
  assert.equal(pl.regimen.jurisdiccion, 'mendoza');
  assert.equal(pl.regla.dias, 20);
  // Los feriados del 9 y el 23 de noviembre no se cuentan.
  assert.equal(pl.resultado!.vencimiento, '2026-12-02');
  assert.match(fechasLimite(p, '2026-11-03')[0].origen, /CPCCT Mendoza \(Ley 9001\), art\. 160/);
  assert.equal(plazoCortoPorConfirmar(p), null);
  // Los de Tierra del Fuego siguen igual.
  assert.equal(plazoDelProblema({ plazo_sugerido: { regla_id: 'adm-reconsideracion', notificacion: null, motivo: null } })!.regimen.jurisdiccion, 'tdf');
});

test('en Tierra del Fuego la demanda de familia va al Juzgado de Familia y Minoridad', async () => {
  const { bloqueDeJuzgado } = await import('../../supabase/functions/_shared/jurisdiccion');
  assert.match(bloqueDeJuzgado('tdf', 'demanda', 'Derecho de familia'), /Señor\/a Juez\/a de Familia y Minoridad:/);
  for (const x of [bloqueDeJuzgado('mendoza', 'demanda', 'Familia'), bloqueDeJuzgado('tdf', 'demanda', 'Laboral'), bloqueDeJuzgado('tdf', 'nota', 'Familia')]) assert.equal(x, '');
});
