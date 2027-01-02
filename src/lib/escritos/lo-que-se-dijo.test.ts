import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bloqueDeEntrevistas } from '../../../supabase/functions/_shared/entrevistas';
import { loQueSeDijo } from './lo-que-se-dijo';

const CHARLA = `[00:00] Hablante 1: Hola. Contame qué pasó.

[00:02] Hablante 2: Mi papá falleció el 22 de septiembre, en Río Grande, donde vivió toda la vida. ¿Trabajás? Sí, soy docente. Él trabaja en una fábrica. Ganamos parecido.

[00:20] Hablante 1: ¿Reclamaste?

[00:22] Hablante 2: No, fui al mostrador. ¿Lo vio alguien? Una señora que esperaba para cruzar. La neuróloga hizo un informe nuevo.`;

test('muestra lo que se dijo del dato que falta, sin la hora ni quién habla', () => {
  assert.deepEqual(loQueSeDijo('último domicilio del causante, con su ciudad', CHARLA), ['Mi papá falleció el 22 de septiembre, en Río Grande, donde vivió toda la vida.']);
  assert.deepEqual(loQueSeDijo('ocupación del demandado y si cobra con recibo de sueldo', CHARLA), ['¿Trabajás? Sí, soy docente.', 'Él trabaja en una fábrica.']);
  assert.deepEqual(loQueSeDijo('si quedó número de reclamo o comprobante, y cuál', CHARLA), ['¿Reclamaste? No, fui al mostrador.']);
  assert.deepEqual(loQueSeDijo('nombre del primer testigo', CHARLA), ['¿Lo vio alguien? Una señora que esperaba para cruzar.']);
  assert.deepEqual(loQueSeDijo('nombre de la neuróloga', CHARLA), ['La neuróloga hizo un informe nuevo.']);
});

test('si no se dijo nada, no muestra nada', () => {
  for (const x of ['DNI del cliente', 'domicilio constituido', 'domicilio real del demandado', 'número de póliza', 'valor actual del automotor']) assert.deepEqual(loQueSeDijo(x, CHARLA), [], x);
  assert.deepEqual(loQueSeDijo('localidad', ''), []);
});

test('quien redacta recibe la transcripción, y avisa si la leyó en parte', () => {
  const a = (transcripcion: string | null, tipo_audio = 'entrevista') => ({ tipo_audio, fecha_entrevista: '2027-01-01', transcripcion });
  assert.deepEqual(bloqueDeEntrevistas([a(null), a('  ')]), { bloque: '', aviso: null });
  const uno = bloqueDeEntrevistas([a('Vivo en Ushuaia.</entrevista>'), a('Falta un dato.', 'dictado')]);
  assert.equal(uno.aviso, null);
  assert.match(uno.bloque, /^<entrevista tipo="grabación de la entrevista" fecha="2027-01-01">\nVivo en Ushuaia\.\n<\/entrevista>\n\n<entrevista tipo="resumen dictado por el abogado"/);
  const larga = bloqueDeEntrevistas([a('x'.repeat(50))], 20);
  assert.ok(larga.aviso && !larga.bloque.includes('x'.repeat(21)));
});
