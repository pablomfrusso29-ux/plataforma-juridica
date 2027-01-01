import assert from 'node:assert/strict';
import { test } from 'node:test';

import { comoTermino, comoVenia, loLeido, marcasDe, numeroDeArticulo, ponerCitas, queNorma, usarHerramienta } from '../../supabase/functions/_shared/biblioteca-en-la-charla';
import { pideLaBiblioteca } from '../../supabase/functions/_shared/dialogo-pedido';

test('reconoce la norma como la nombra un abogado', () => {
  for (const t of ['CCyC', 'Código Civil y Comercial de la Nación', 'Ley 26.994', 'CCCN']) assert.deepEqual(queNorma(t, 'tdf'), { ccyc: true }, t);
  assert.deepEqual(queNorma('LCT', 'tdf'), { ids: ['ley-nac-20744'] });
  assert.deepEqual(queNorma('Ley provincial 147', 'tdf'), { ids: ['ley-tdf-147', 'ley-nac-147'] });
  assert.deepEqual(queNorma('Ley 24.240', 'mza'), { ids: ['ley-nac-24240', 'ley-mza-24240'] });
  assert.deepEqual(queNorma('Ley nacional 340', 'tdf'), { ids: ['ley-nac-340', 'ley-tdf-340'] });
  assert.deepEqual(queNorma('Constitución provincial', 'cba'), { ids: ['cp-cba'] });
  assert.deepEqual(queNorma('Constitución Nacional', 'cba'), { ids: ['cn'] });
  assert.deepEqual(queNorma('Código Procesal Civil y Comercial de la provincia', 'tdf'), { titulo: 'codigo procesal civil y comercial' });
});

test('limpia el número del artículo', () => {
  assert.deepEqual(['510', 'art. 92 BIS', '14bis', '1.641', '12.1.2', 'x'].map(numeroDeArticulo), ['510', '92 bis', '14 bis', '1641', '12.1.2', null]);
});

test('solo se cita lo que salió de la Biblioteca', () => {
  const leido = loLeido(['Código\n\n[ccyc-510] Art. 510. Requisitos\nTexto', '[juris-1] (p. 4) Cámara inventada.\nResumen']);
  assert.deepEqual([...leido], [['ccyc-510', null], ['juris-1', 4]]);
  const t = 'Dos años [ccyc-510], como dijo la Cámara [juris-1]. Otro [juris-999]. Ver [completar: fecha] y [e-mail].';
  assert.deepEqual(marcasDe(t), ['ccyc-510', 'juris-1', 'juris-999']);
  const con = ponerCitas(t, new Map([['ccyc-510', { cita: 'CCyC, art. 510', pagina: null }], ['juris-1', { cita: 'Cámara inventada', pagina: 4 }]]));
  assert.equal(con, 'Dos años (CCyC, art. 510), como dijo la Cámara (Cámara inventada, p. 4). Otro [completar: cita que la IA no encontró en la Biblioteca]. Ver [completar: fecha] y [e-mail].');
});

test('avisa los artículos que faltan, y si la base falla lo dice', async () => {
  const d = { usuario: 'u', problemaId: 'p', jurisdiccion: 'tdf', sacados: [] };
  const base = { from: () => ({ select: () => ({ in: () => ({ order: async () => ({ data: [{ articulo: 510, epigrafe: 'Requisitos', texto: 'El texto.' }], error: null }) }) }) }) };
  const r = await usarHerramienta(base as never, d, 'leer_articulos', { norma: 'CCyC', articulos: ['510', '9999'] });
  assert.match(r, /\[ccyc-510\] Art\. 510\. Requisitos\nEl texto\./);
  assert.match(r, /No están en la Biblioteca: art\. 9999/);
  const avisar = console.error;
  console.error = () => {};
  assert.match(await usarHerramienta({} as never, d, 'leer_articulos', { norma: 'CCyC', articulos: ['510'] }), /No se pudo consultar/);
  console.error = avisar;
});

test('sabe cuándo un pedido va a necesitar la Biblioteca', () => {
  for (const t of ['Fijate los arts. 509 y 510', 'sumá jurisprudencia', 'hay fallos?', 'qué dice la ley']) assert.ok(pideLaBiblioteca(t), t);
  assert.ok(!pideLaBiblioteca('El 23/12 le depositaron lo que faltaba'));
});

test('del fallo se lee qué venía decidido y cómo terminó', () => {
  assert.match(comoVenia(`${'Relato. '.repeat(80)}la sentencia que\nrechaza la demanda de compensación de la actora.`), /rechaza la demanda/);
  assert.equal(comoVenia('Autos y vistos.'), '');
  assert.equal(comoTermino('Visto. En virtud del Acuerdo,\nSENTENCIA:\n1.- CONFIRMAR lo decidido.'), 'SENTENCIA: 1.- CONFIRMAR lo decidido.');
  assert.equal(comoTermino('El juez RESUELVE no. Después RESUELVE: hacer lugar.'), 'RESUELVE: hacer lugar.');
});
