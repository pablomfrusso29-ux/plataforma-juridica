import assert from 'node:assert/strict';
import { test } from 'node:test';

import { conReglasDelAjuste, esAjuste } from '../../../supabase/functions/_shared/ajuste';
import { avisosDeLoCompletado, ayudaDelDato, paraAjustar, pedidoALaVista, pedidoDeAjuste } from './ajustar';
import { puntuarListas } from '../citas-cortas';
import { conDato } from './datos-guardados';

// Datos inventados.
const datos = [
  ['DNI del hijo', '50000000'],
  ['nombre del primer testigo', 'Testigo Ejemplo'],
  ['domicilio del primer testigo', 'Calle Inventada 10'],
  ['monto de las litisexpensas', '$300.000'],
  ['dominio de la camioneta', 'AA111AA'],
  ['fecha de nacimiento del hijo', '1 de mayo de 2018'],
  ['nombre del empleador anterior', 'Municipalidad de Ejemplo'],
  ['si se hizo la mediación, cuándo se presentó el formulario y cómo terminó', 'no se hizo'],
  ['bienes del demandado al empezar la unión', 'ninguno'],
  ['si ese ingreso es facturación o ganancia', 'facturación'],
].reduce((d, [k, v]) => conDato(d, k, v), {});

test('a la IA va lo que cambia el escrito, y no quién es cada uno', () => {
  const pedido = pedidoDeAjuste(paraAjustar(datos, []));
  for (const x of ['Municipalidad de Ejemplo', 'no se hizo', 'ninguno', 'facturación']) assert.ok(pedido.includes(x), x);
  for (const x of ['50000000', 'Testigo Ejemplo', 'Calle Inventada', '300.000', 'AA111AA', '2018']) assert.ok(!pedido.includes(x), x);
  assert.equal(pedidoALaVista(pedido), 'Ajustá el escrito a los 4 datos que completé.');
  assert.equal(pedidoALaVista('Sacá el punto 3.'), 'Sacá el punto 3.');
});

test('lo que ya se mandó no se manda de nuevo, salvo que cambie', () => {
  const antes = pedidoDeAjuste(paraAjustar(datos, []));
  assert.deepEqual(paraAjustar(datos, [antes]), []);
  const corregido = conDato(datos, 'bienes del demandado al empezar la unión', 'un terreno');
  assert.deepEqual(paraAjustar(corregido, [antes]), ['- bienes demandado al empezar union: un terreno']);
  // Haberlo dicho en la charla no cuenta como ajuste.
  assert.equal(paraAjustar(datos, ['- bienes demandado al empezar union: ninguno']).length, 4);
});

test('un pedido largo se corta en un renglón entero y el resto queda para después', () => {
  const muchos = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`hecho ${i}`, 'x'.repeat(280)]));
  const pedido = pedidoDeAjuste(paraAjustar(muchos, []));
  assert.ok(pedido.length <= 4500);
  const quedan = paraAjustar(muchos, [pedido]);
  assert.equal(quedan.length + pedido.split('\n').length - 1, 30);
});

test('las reglas van solo con el ajuste', () => {
  const pedido = pedidoDeAjuste(['- hecho: algo']);
  assert.ok(esAjuste(pedido));
  assert.match(conReglasDelAjuste(pedido), /No cambies los montos/);
  // Lo que falló en la primera prueba con la IA real.
  for (const x of [/hacía crecer/, /no se vuelve a preguntar/, /art\. 663/, /la parte de la casa/, /con qué pagó/, /arts\. 548 y 669/]) assert.match(conReglasDelAjuste(pedido), x);
  assert.equal(conReglasDelAjuste('Sacá el punto 3.'), 'Sacá el punto 3.');
});

test('aclara de qué momento es el dato y avisa si es facturación', () => {
  assert.match(ayudaDelDato('edad del demandado al iniciar la unión')!, /no lo de hoy/);
  assert.equal(ayudaDelDato('escuela a la que asiste el hijo'), null);
  assert.equal(avisosDeLoCompletado(datos, '').length, 1);
  for (const v of ['ganancia', 'es ganancia, no facturación']) assert.deepEqual(avisosDeLoCompletado(conDato({}, 'si ese ingreso es facturación o ganancia', v)), []);
});

test('sin mediación, avisa desde cuándo se pide la cuota', () => {
  const sin = conDato({}, 'si se hizo la mediación, cuándo se presentó el formulario y cómo terminó', 'no se hizo');
  assert.match(avisosDeLoCompletado(sin, 'Pido que la cuota rija desde la demanda.')[0], /art\. 592/);
  assert.deepEqual(avisosDeLoCompletado(sin, 'Pido una compensación.'), []);
  assert.deepEqual(avisosDeLoCompletado(sin, 'La cuota rija desde la demanda o el formulario (Ley 147, art. 592).'), []);
  assert.deepEqual(avisosDeLoCompletado(conDato({}, 'si se hizo la mediación, cuándo se presentó el formulario y cómo terminó', 'se hizo el 3 de mayo, sin acuerdo'), 'La cuota desde la demanda.'), []);
});

test('la lista de incisos termina en punto', () => {
  const t = 'Pido:\na) uno;\nb) dos;\n\n4. Testigos:\na) Uno.\nb) Dos.\nc) Tres.';
  assert.equal(puntuarListas(t), t.replace('dos;', 'dos.'));
  assert.equal(puntuarListas('a) uno;\nb) dos.\nc) tres.\nFin;'), 'a) uno;\nb) dos;\nc) tres.\nFin;');
  assert.equal(puntuarListas('a) uno;\nb) dos.\na) otra lista.'), 'a) uno;\nb) dos.\na) otra lista.');
});
