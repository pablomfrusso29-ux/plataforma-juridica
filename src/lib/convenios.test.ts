import assert from 'node:assert/strict';
import { test } from 'node:test';

import { conveniosNombrados, elegirArticulos } from '../../supabase/functions/_shared/convenios';
import { bloqueDeVencimientos } from '../../supabase/functions/_shared/vencimientos';

test('saca los convenios que nombra el caso', () => {
  assert.deepEqual(conveniosNombrados('Rige el convenio 260/75.'), [{ id: 'cct-nac-260-75', numero: '260/75' }]);
  assert.deepEqual(conveniosNombrados('CCT 130/1975 y C.C.T. 130/75').map((c) => c.numero), ['130/75']);
  assert.deepEqual(conveniosNombrados('El convenio se firmó el 12/03/2024.'), []);
  assert.deepEqual(conveniosNombrados('Expediente 260/75, sin acuerdo colectivo.'), []);
});

test('elige los artículos que tratan lo que el caso repite', () => {
  const articulos = [
    { id: 'a', epigrafe: 'Escalafón por antigüedad', texto_vigente: 'El personal cobrará un adicional por cada año de antigüedad.' },
    { id: 'b', epigrafe: 'Ropa de trabajo', texto_vigente: 'La empresa entregará al personal dos equipos por año.' },
    { id: 'c', epigrafe: 'Cómputo de servicio', texto_vigente: 'La antigüedad incluye el tiempo anterior si el trabajador reingresa.' },
    { id: 'd', epigrafe: null, texto_vigente: null },
  ];
  const elegidos = elegirArticulos(articulos, 'Reclama la antigüedad desde el primer contrato y el adicional por antigüedad.', 2);
  assert.deepEqual(elegidos.map((a) => a.id), ['a', 'c']);
  assert.deepEqual(elegirArticulos([], 'antigüedad', 3), []);
});

test('la IA lee los vencimientos que calculó la app', () => {
  assert.equal(bloqueDeVencimientos([]), '');
  const bloque = bloqueDeVencimientos([{ titulo: 'Contestar la demanda', fecha: '2027-02-12', norma: 'Ley 147, art. 431.1', origen: 'calculado', plazo_dias: 10 }]);
  assert.match(bloque, /Contestar la demanda: vence el 12\/2\/2027 \(calculado por la app, 10 días, con los feriados/);
  assert.match(bloque, /no vuelvas a contar los días/);
});
