import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { fondoParaGuardar, fondoParaLaIA, REGLAS_DE_FONDO, sumarMesesDeFechaAFecha, type PlazoDeFondoGuardado } from '../../supabase/functions/_shared/plazos-de-fondo';
import { lineaDeFondo, plazosDeFondoDe, sinReglasInternas, textoDeFondo } from './plazo-de-fondo';
import { fechasLimite, fondoParaAgendar, ordenarQueHacer, paraAgendar, plazoParaAgendar } from './que-hacer';
import { proximoVencimiento, semaforo } from './tablero';
import type { PlazoSugerido, Problema } from './tipos';

// Ejemplos inventados.
const conv = (fechas: PlazoDeFondoGuardado['fechas'], corre_para: PlazoDeFondoGuardado['corre_para'] = 'cliente'): PlazoDeFondoGuardado => ({ regla_id: 'fondo-compensacion-convivencia', corre_para, fechas });
const p = (de_fondo: PlazoDeFondoGuardado[], extra: Partial<PlazoSugerido> = {}) =>
  ({ id: 'p', titulo: 'Separación', estado: 'aceptado', urgencia: 'baja', estrategia: [], decisiones: {}, plazo_sugerido: { regla_id: null, notificacion: null, motivo: null, de_fondo, ...extra } }) as unknown as Problema;
const una = [{ fecha: '2026-02-10', segun: 'lo dice la clienta', dudosa: false }];
const dos = [{ fecha: '2026-04-20', segun: 'lo dice la otra parte', dudosa: true }, { fecha: '2026-02-10', segun: 'lo dice la clienta', dudosa: true }];

test('los meses van de fecha a fecha y, si falta el día, vencen el último del mes', () => {
  assert.equal(sumarMesesDeFechaAFecha('2026-02-10', 6), '2026-08-10');
  assert.equal(sumarMesesDeFechaAFecha('2026-08-31', 6), '2027-02-28');
  assert.equal(sumarMesesDeFechaAFecha('2027-08-31', 6), '2028-02-29');
  assert.equal(sumarMesesDeFechaAFecha('2026-06-15', 6), '2026-12-15');
  assert.equal(sumarMesesDeFechaAFecha('2026-07-01', 6), '2027-01-01');
});

test('cada regla lleva su norma', () => {
  assert.deepEqual(REGLAS_DE_FONDO.map((r) => [r.meses, r.fuente.norma.split(', ').at(-1)]), [[6, 'art. 525'], [6, 'art. 442']]);
});

test('con una fecha cierta: un vencimiento, con su reclamo y su norma', () => {
  const t = textoDeFondo(plazosDeFondoDe(p([conv(una)]))[0], '2026-05-01');
  assert.equal(t.titulo, 'Plazo para reclamar la compensación económica');
  assert.deepEqual(t.alerta, { fecha: '2026-08-10', vencida: false });
  assert.equal(t.detalle, 'Contado desde el cese de la convivencia: 10/02/2026 (lo dice la clienta).');
  assert.deepEqual(t.versiones, []);
  assert.match(t.norma, /art\. 525.*\(art\. 6\)/);
});

test('con dos versiones muestra las dos y alerta con la más prudente, aunque ya haya vencido', () => {
  const [f] = plazosDeFondoDe(p([conv(dos)]));
  const t = textoDeFondo(f, '2026-09-01');
  assert.deepEqual(t.alerta, { fecha: '2026-08-10', vencida: true });
  assert.deepEqual(t.versiones, [
    'Si corre desde el 10/02/2026 (lo dice la clienta), venció el 10/08/2026.',
    'Si corre desde el 20/04/2026 (lo dice la otra parte), vence el 20/10/2026.',
  ]);
  assert.match(lineaDeFondo(f, '2026-09-01'), /^Plazo para reclamar la compensación económica: venció el 10\/08\/2026\./);
  assert.equal(semaforo([p([conv(dos)])], '2026-09-01'), 'rojo');
});

test('sin fecha dice qué falta, y si vence en día inhábil avisa', () => {
  const sin = textoDeFondo(plazosDeFondoDe(p([conv([])]))[0], '2026-05-01');
  assert.equal(sin.alerta, null);
  assert.match(sin.detalle, /Falta saber la fecha del cese de la convivencia/);
  const divorcio = plazosDeFondoDe(p([{ regla_id: 'fondo-compensacion-divorcio', corre_para: 'cliente', fechas: [] }]))[0];
  assert.match(textoDeFondo(divorcio, '2026-05-01').detalle, /Falta saber la fecha de la sentencia de divorcio/);
  // 15/2/2026 más seis meses es sábado.
  assert.match(textoDeFondo(plazosDeFondoDe(p([conv([{ ...una[0], fecha: '2026-02-15' }])]))[0], '2026-05-01').avisos[0], /es inhábil: presentá antes/);
});

test('convive con el plazo procesal y no le presta su fecha a los pasos', () => {
  const con = p([conv(una)], { regla_id: 'civ-traslado', notificacion: '2026-03-02' });
  const fechas = fechasLimite(con, '2026-03-03');
  assert.equal(fechas.length, 2);
  assert.match(fechas[0].para, /traslado/i);
  assert.equal(fechas[1].para, 'Plazo para reclamar la compensación económica');
  const solo = p([conv(una)]);
  assert.equal(plazoParaAgendar(solo, [], '2026-05-01'), null);
  const paso = { paso: 'Mandar la carta', escrito: null, vence: false, cuando: 'ya', opciones: [], elegida: null } as unknown as Parameters<typeof paraAgendar>[0];
  assert.equal(paraAgendar(paso, solo, '2026-05-01').fecha, null);
  assert.equal(ordenarQueHacer(solo, '2026-05-01').primero, null);
  assert.equal(proximoVencimiento([solo], '2026-05-01')?.fecha, '2026-08-10');
});

test('se agenda con su norma una sola vez, y no si le corre a la otra parte', () => {
  const [v] = fondoParaAgendar(p([conv(una)]), [], '2026-05-01');
  assert.equal(v.titulo, 'Vence el plazo para reclamar la compensación económica');
  assert.equal(v.fecha, '2026-08-10');
  assert.equal(v.cuenta_desde, '2026-02-10');
  assert.match(v.calculado!.norma, /^6 meses desde el cese de la convivencia: .*art\. 525$/);
  const [dudoso] = fondoParaAgendar(p([conv(dos)]), [], '2026-09-01');
  assert.equal(dudoso.fecha, '2026-10-20');
  assert.match(dudoso.titulo, /\(plazo por confirmar\)$/);
  assert.deepEqual(fondoParaAgendar(p([conv(dos)]), [{ titulo: dudoso.titulo, fecha: dudoso.fecha, plazo_dias: null }], '2026-09-01'), []);
  const ajeno = p([conv(una, 'contraria')]);
  assert.deepEqual(fondoParaAgendar(ajeno, [], '2026-05-01'), []);
  assert.deepEqual(fechasLimite(ajeno, '2026-05-01'), []);
  assert.match(textoDeFondo(plazosDeFondoDe(ajeno)[0], '2026-05-01').titulo, /le corre a la otra parte/);
});

test('solo se guardan reglas que existen y fechas reales', () => {
  assert.deepEqual(
    fondoParaGuardar([conv([...una, ...una, { fecha: '2026-02-31', segun: 'x', dudosa: false }, { fecha: '', segun: 'x', dudosa: true }]), conv([]), { regla_id: 'inventada', corre_para: 'cliente', fechas: [] }]),
    [conv(una)],
  );
  assert.deepEqual(fondoParaGuardar(undefined), []);
  assert.deepEqual(plazosDeFondoDe({ plazo_sugerido: { regla_id: null, notificacion: null, motivo: null } }), []);
  assert.match(fondoParaLaIA([conv(una)]), /contado desde el 10\/02\/2026 \(lo dice la clienta\) vence el 10\/08\/2026/);
});

test('al abogado no se le habla de las reglas de la app', () => {
  assert.equal(sinReglasInternas('Ninguna regla de la lista aplica a este caso: la prescripción del reembolso está por verificar.'), 'La prescripción del reembolso está por verificar.');
  assert.equal(sinReglasInternas('Ninguna de las reglas de la lista aplica.'), null);
  assert.equal(sinReglasInternas('No hay un plazo procesal corriendo. Verificá el art. 669.'), 'No hay un plazo procesal corriendo. Verificá el art. 669.');
  const fn = readFileSync('supabase/functions/analizar-consulta/index.ts', 'utf8');
  assert.match(fn, /motivo: sinReglasInternas\(/);
  assert.equal(fn.match(/^\s*BLOQUE_DE_FONDO,$/gm)?.length, 2, 'el análisis y la actualización por respuestas');
});
