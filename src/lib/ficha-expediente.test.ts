import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { controlDeContestacion, copiasDe, esContraparte, juntarRepetidos, modeloDelVencimiento, unirVencimientos } from './ficha-expediente';
import type { Vencimiento } from './tipos';

const v = (mas: Partial<Vencimiento>): Vencimiento => ({
  id: 'a', caso_id: 'c', expediente_id: 'e1', movimiento_id: null, titulo: 'Contestar la demanda', fecha: '2027-02-12', origen: 'calculado',
  plazo_dias: 10, tipo_dias: 'habiles_judiciales', norma: 'Ley 147 (TDF), art. 431.1. Cómputo: Ley 147 (TDF), art. 168', cumplido: false, ...mas,
});
const delAnalisis = v({ id: 'b', expediente_id: null, titulo: 'Presentar la contestación', norma: 'Ley 147 (TDF), art. 431.1' });

describe('vencimientos repetidos', () => {
  it('el del análisis y el de la cédula se ven como uno, sin perder ninguno', () => {
    const [uno, ...otros] = unirVencimientos([v({})], [v({}), delAnalisis]);
    assert.equal(otros.length, 0);
    assert.deepEqual(uno.copias.map((c) => c.id), ['b']);
  });
  it('sigue pendiente hasta que estén cumplidos los dos', () => {
    const a = v({ cumplido: true });
    assert.equal(unirVencimientos([a], [a, delAnalisis])[0].cumplido, false);
    assert.equal(unirVencimientos([a], [a, { ...delAnalisis, cumplido: true }])[0].cumplido, true);
  });
  it('no junta otro día, otra norma, otros días ni los cargados a mano', () => {
    for (const mas of [{ fecha: '2027-02-15' }, { norma: 'Ley 147 (TDF), art. 175.1' }, { plazo_dias: 5 }, { plazo_dias: null }, { norma: null }]) {
      assert.deepEqual(copiasDe(v({}), [v({}), { ...delAnalisis, ...mas }]), []);
    }
    const aMano = v({ plazo_dias: null, norma: null });
    assert.deepEqual(copiasDe(aMano, [aMano, { ...delAnalisis, plazo_dias: null, norma: null }]), []);
  });
  it('en Hoy y en el caso saca solo la copia, sin mezclar casos', () => {
    const ajeno = { ...delAnalisis, id: 'x', caso_id: 'otro' };
    const suelto = v({ id: 's', expediente_id: null, titulo: 'Audiencia', plazo_dias: null, norma: null });
    const lista = juntarRepetidos([delAnalisis, v({}), ajeno, suelto]);
    assert.deepEqual(lista.map((x) => [x.id, x.copias.map((c) => c.id)]), [['a', ['b']], ['x', []], ['s', []]]);
  });
  it('con dos expedientes o dos cédulas iguales no adivina de cuál es', () => {
    assert.deepEqual(copiasDe(v({}), [v({}), v({ id: 'z' }), delAnalisis]), []);
    assert.deepEqual(copiasDe(v({}), [v({}), v({ id: 'z', expediente_id: 'e2' }), delAnalisis]), []);
    assert.equal(unirVencimientos([v({}), v({ id: 'z' })], [v({}), v({ id: 'z' })]).length, 2);
  });
});

it('cada vencimiento lleva a su escrito, y sin modelo no se ofrece ninguno', () => {
  const casos: [string, 'judicial' | 'administrativo', string | null][] = [
    ['Contestar la demanda', 'judicial', 'contesta-demanda'],
    ['Presentar la contestación, verificando ya mismo si el plazo sigue abierto', 'judicial', 'contesta-demanda'],
    ['Contestar el traslado', 'judicial', 'contesta-traslado'],
    ['Contestar las excepciones', 'judicial', 'contesta-traslado'],
    ['Pedir aclaración', 'judicial', 'aclaratoria'],
    ['Pedir aclaraciones o impugnar la pericia', 'judicial', 'impugna-pericia'],
    ['Recurso de reposición', 'judicial', 'reposicion'],
    ['Apelar la sentencia', 'judicial', 'apelacion-definitiva'],
    ['Apelación', 'judicial', 'apelacion-interlocutoria'],
    ['Recurso de reconsideración', 'administrativo', 'reconsideracion'],
    ['Presentar el alegato', 'administrativo', 'alegato-administrativo'],
    ['Presentar el alegato', 'judicial', null],
    ['Expresar agravios', 'judicial', null],
    ['Último día para ofrecer toda la prueba', 'judicial', null],
    ['Pagar la tasa', 'judicial', null],
  ];
  for (const [titulo, tipo, modelo] of casos) assert.equal(modeloDelVencimiento(titulo, tipo), modelo, titulo);
});

it('en lo laboral de Tierra del Fuego avisa que se contesta en la audiencia', () => {
  const e = { tipo: 'judicial', tipo_proceso: null, fuero: 'Laboral', organismo: null, jurisdiccion: 'tdf' } as const;
  assert.match(controlDeContestacion(e, v({}))!, /642\.2/);
  assert.equal(controlDeContestacion({ ...e, fuero: 'Civil' }, v({})), null);
  assert.equal(controlDeContestacion({ ...e, jurisdiccion: 'mendoza' }, v({})), null);
  assert.equal(controlDeContestacion(e, v({ norma: 'Ley 147 (TDF), art. 175.1' })), null);
});

it('un codemandado no es la contraparte', () => {
  assert.equal(esContraparte({ rol: 'actora', es_cliente: false }, 'demandada'), true);
  assert.equal(esContraparte({ rol: 'demandada', es_cliente: false }, 'demandada'), false);
  assert.equal(esContraparte({ rol: 'actora', es_cliente: false }, null), false);
});
