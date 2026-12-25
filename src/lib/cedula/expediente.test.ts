import assert from 'node:assert/strict';
import { test } from 'node:test';

import { leerCaratula, mismoNombre, mismoNumero, movimientoDeCedula, tipoDeCliente, tituloDeCaso } from './expediente';
import type { LecturaCedula } from './lectura';

// Partes inventadas.
test('el número coincide con ceros, puntos o año corto, pero no sin año', () => {
  assert.ok(mismoNumero('Expte. Nº 00123/2026', '123/26'));
  assert.ok(mismoNumero('E-1.234-2026', '1234/2026'));
  assert.ok(!mismoNumero('123/2026', '123/2025'));
  assert.ok(!mismoNumero('123/2026', '124/2026'));
  assert.ok(!mismoNumero('123', '123/2026'));
  assert.ok(!mismoNumero('', null));
});

test('la carátula da las partes y el objeto', () => {
  assert.deepEqual(leerCaratula('“Parte Actora c/ Empresa Demandada S.A. s/ Despido”'), {
    partes: [
      { nombre: 'Parte Actora', rol: 'actora' },
      { nombre: 'Empresa Demandada S.A.', rol: 'demandada' },
    ],
    objeto: 'Despido',
  });
  assert.deepEqual(leerCaratula('Agente de Ejemplo s/ recurso').partes, [{ nombre: 'Agente de Ejemplo', rol: null }]);
  assert.deepEqual(leerCaratula('Actuaciones varias'), { partes: [], objeto: null });
  assert.equal(tituloDeCaso('Parte Actora c/ Otra s/ despido'), 'Despido');
});

test('reconoce al cliente aunque cambie el orden, y no por un solo apellido', () => {
  assert.ok(mismoNombre('ACTORA, Parte Ejemplo', 'Parte Actora'));
  assert.ok(!mismoNombre('Actora', 'Parte Actora'));
  assert.ok(!mismoNombre('Parte Actora', 'Parte Demandada'));
  assert.ok(!mismoNombre('', ''));
  assert.equal(tipoDeCliente('Empresa Demandada S.R.L.'), 'empresa');
  assert.equal(tipoDeCliente('Sara Ejemplo'), 'persona');
});

test('el movimiento lleva qué se notificó; si es largo, el resto va en la descripción', () => {
  const l = (queSeNotifica: string) => movimientoDeCedula({ queSeNotifica } as LecturaCedula);
  assert.deepEqual(l('Sentencia definitiva.'), { titulo: 'Sentencia definitiva', descripcion: null });
  const largo = l('palabra '.repeat(30).trim());
  assert.ok(largo.titulo.length <= 90 && largo.titulo.endsWith('…'));
  assert.ok(largo.descripcion);
  assert.equal(l('').titulo, 'Notificación');
});
