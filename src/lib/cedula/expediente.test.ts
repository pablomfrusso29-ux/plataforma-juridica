import assert from 'node:assert/strict';
import { test } from 'node:test';

import { acompanaDemanda, leerCaratula, mismoExpediente, mismoNombre, mismoNumero, movimientoDeCedula, partesDeLaCaratula, procesoDeLectura, tipoDeCliente, tituloDeCaso, yaAgendado } from './expediente';
import { buscarRegla } from '../plazos/reglas';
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
  assert.equal(tipoDeCliente('Tribunal de Ejemplo'), 'empresa');
  assert.equal(tipoDeCliente('Dirección General de Ejemplo'), 'empresa');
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

test('avisa si el expediente ya tiene ese vencimiento, aunque sea con otra fecha', () => {
  const nuevo = { titulo: 'Contestar la demanda', fecha: '2027-02-16', plazo_dias: 10, norma: 'Ley 147 (TDF), art. 431.1. Cómputo: Ley 147 (TDF), art. 168' };
  const v = (mas: object) => ({ ...nuevo, fecha: '2027-02-12', expediente_id: 'e1' as string | null, cumplido: false, ...mas });
  const delAnalisis = v({ titulo: 'Presentar la contestación', norma: 'Ley 147 (TDF), art. 431.1', expediente_id: null });
  assert.equal(yaAgendado(nuevo, [delAnalisis], 'e1'), delAnalisis);
  const propio = v({});
  assert.equal(yaAgendado(nuevo, [delAnalisis, propio], 'e1'), propio);
  assert.equal(yaAgendado(nuevo, [v({ cumplido: true }), v({ expediente_id: 'e2' }), v({ titulo: 'Otro', plazo_dias: 5 })], 'e1'), null);
});

test('sin año, el expediente es el mismo solo si coinciden el número y las partes', () => {
  const leido = { numero: '100', caratula: 'TRABAJADOR , UNO C/ EMPRESA SA S/ DESPIDO' };
  assert.ok(mismoExpediente(leido, { numero: '100', caratula: 'Trabajador Uno c/ Empresa SA s/ despido' }));
  assert.ok(mismoExpediente(leido, { numero: '100/2026', caratula: 'Trabajador Uno c/ Empresa SA s/ despido' }));
  assert.ok(!mismoExpediente(leido, { numero: '100', caratula: 'Otra Persona c/ Empresa SA s/ despido' }));
  assert.ok(!mismoExpediente(leido, { numero: '101', caratula: leido.caratula }));
  assert.ok(!mismoExpediente({ ...leido, numero: '100/2025' }, { numero: '100/2026', caratula: leido.caratula }));
});

test('el fuero sale de la carátula, del juzgado o del plazo, y si nada lo dice no se supone', () => {
  const de = (caratula: string, organismo: string, regla: string | null = null) =>
    procesoDeLectura({ expediente: { caratula, numero: '', organismo }, regla: regla ? buscarRegla(regla)! : null });
  assert.equal(de('Actora c/ Organismo s/ Contencioso Administrativo', 'Superior Tribunal, Secretaría de Demandas'), 'contencioso');
  // El plazo del sumario civil rige en lo laboral cuando el juzgado manda contestar por escrito.
  assert.equal(de('Trabajador c/ Empresa s/ despido', 'Juzgado del Trabajo N.º 0', 'civ-contestacion-sumario'), 'laboral');
  assert.equal(de('Actora c/ Demandada s/ daños', 'Juzgado Civil', 'civ-contestacion-sumario'), 'civil');
  assert.equal(de('Actora c/ Demandada s/ daños', 'Juzgado N.º 0'), null);
});

test('reconoce que la cédula acompaña una demanda', () => {
  const l = (queSeNotifica: string) => ({ queSeNotifica, fragmentos: [] });
  assert.ok(acompanaDemanda(l('Se notifica el primer despacho. Acompaña copia del escrito que promueve demanda contencioso administrativa.')));
  assert.ok(acompanaDemanda(l('Traslado de la demanda y documental.')));
  assert.ok(!acompanaDemanda(l('Se notifica la sentencia que rechaza la demanda.')));
});

test('las partes salen de la carátula, sin repetir las agregadas a mano', () => {
  const e = { caratula: 'Organismo Alfa c/ Demandado Beta s/ cobro', rol_cliente: 'actora' as const };
  const partes = partesDeLaCaratula(e, 'Organismo Alfa', []);
  assert.deepEqual(partes, [
    { nombre: 'Organismo Alfa', rol: 'actora', es_cliente: true },
    { nombre: 'Demandado Beta', rol: 'demandada', es_cliente: false },
  ]);
  assert.deepEqual(partesDeLaCaratula({ ...e, rol_cliente: null }, 'BETA, Demandado', []).map((p) => p.es_cliente), [false, true]);
  assert.deepEqual(partesDeLaCaratula(e, null, [{ nombre: 'Beta Demandado' }]).map((p) => p.nombre), ['Organismo Alfa']);
  assert.deepEqual(partesDeLaCaratula({ caratula: 'Persona Gamma s/ sumario', rol_cliente: null }, null, []), []);
});
