import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { claveDelDato, conDato, loGuardado, ponerLoGuardado, sePoneSolo } from './datos-guardados';

// Datos inventados.
const guardados = [
  ['nombre y apellido del hijo', 'Roque Ejemplo Prueba'],
  ['DNI del hijo', '50000000'],
  ['DNI del demandado', '20000000'],
  ['domicilio real del demandado', 'Calle Inventada 10 de Ushuaia'],
  ['monto de las litisexpensas', '$300.000'],
  ['nombre del primer testigo', 'Testigo Ejemplo'],
].reduce((d, [k, v]) => conDato(d, k, v), {});

test('reconoce el mismo dato dicho de otra forma', () => {
  assert.equal(claveDelDato('Nombre completo del niño'), claveDelDato('nombre y apellido del hijo'));
  assert.equal(claveDelDato('DNI del hijo menor de edad'), claveDelDato('DNI de la niña'));
  assert.equal(claveDelDato('domicilio de la contraparte'), claveDelDato('domicilio real del demandado'));
  assert.notEqual(claveDelDato('DNI del hijo'), claveDelDato('DNI del demandado'));
  assert.notEqual(claveDelDato('DNI de Roque'), claveDelDato('DNI de Ema'));
});

test('pone solo lo que no cambia, y del nombre entero saca el apellido', () => {
  const t = 'Mi hijo Roque [completar: apellido del hijo], DNI [completar: DNI del niño], contra el padre, DNI [completar: DNI del demandado], con domicilio real en [completar: domicilio real del demandado]. Pido [completar: monto de las litisexpensas]. Testigo: [completar: nombre del primer testigo]. [completar: fecha de nacimiento del hijo]';
  const r = ponerLoGuardado(t, guardados);
  assert.equal(r.puestos, 5);
  assert.match(r.texto, /Roque Ejemplo Prueba, DNI 50000000, contra el padre, DNI 20000000, con domicilio real en Calle Inventada 10 de Ushuaia\./);
  // Un monto se ofrece, y lo confirma el abogado. El testigo ya lo nombró: no se le vuelve a pedir.
  assert.match(r.texto, /\[completar: monto de las litisexpensas\].*Testigo: Testigo Ejemplo\./);
  assert.equal(loGuardado('monto de las litisexpensas', guardados), '$300.000');
  assert.equal(loGuardado('monto del embargo', guardados), '');
});

test('un acento no separa a la misma persona', () => {
  const datos = conDato(conDato({}, 'nombre y apellido del hijo', 'Martin Ejemplo Ruiz'), 'fecha de inicio de la convivencia', '1 de marzo de 2015');
  const r = ponerLoGuardado('MARTÍN. Mi hijo Martín [completar: apellido del hijo] vive con la señora Ruíz desde el [completar: fecha de inicio de la unión convivencial].', datos);
  assert.equal(r.texto, 'MARTIN. Mi hijo Martin Ejemplo Ruiz vive con la señora Ruíz desde el 1 de marzo de 2015.');
  assert.equal(r.puestos, 2);
});

test('lo que no parece una fecha o un DNI se vuelve a pedir', () => {
  const con = (k: string, v: string) => loGuardado(k, conDato({}, k, v));
  assert.equal(con('fecha de nacimiento del hijo', '11.111.111'), '');
  assert.equal(con('DNI del hijo', 'Roque'), '');
  for (const v of ['3 de mayo de 2019', '03/05/2019', '3/5/19']) assert.equal(con('fecha de nacimiento del hijo', v), v);
  assert.equal(con('DNI del hijo', '11.111.111'), '11.111.111');
});

test('ante la duda no lo pone', () => {
  for (const x of ['domicilio', 'nombre', 'nombre del testigo', 'monto del reembolso', 'fecha del pedido']) assert.equal(sePoneSolo(x), false, x);
  // Sin el nombre de pila adelante no se sabe qué parte es el apellido.
  assert.equal(loGuardado('apellido del hijo', guardados, 'el menor '), '');
  assert.deepEqual(ponerLoGuardado('[completar: DNI del hijo]', {}), { texto: '[completar: DNI del hijo]', puestos: 0 });
});

test('las funciones no leen lo completado: lo que se usa va en el pedido de ajuste', () => {
  for (const f of ['redactar-escrito', 'analizar-consulta', 'dialogar', 'lectura-critica']) assert.ok(!readFileSync(`supabase/functions/${f}/index.ts`, 'utf8').includes('datos_escritos'), f);
});
