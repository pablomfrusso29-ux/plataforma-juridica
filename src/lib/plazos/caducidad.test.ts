import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  alertaDeCaducidad,
  calcularCaducidad,
  NOMBRE_INSTANCIA,
  NOMBRE_TIPO_PROCESO,
  reglaDeCaducidad,
  siFueraEjecucion,
  sumarMeses,
  valoresParaEscrito,
  type Corre,
  type DatosCaducidad,
  type Instancia,
  type TipoProceso,
} from './caducidad';

const base: DatosCaducidad = {
  tipo_proceso: 'ordinario',
  instancia: 'primera',
  promovio: null,
  rol_cliente: 'actora',
  fecha_inicio: '2027-02-10',
  movimientos: [],
  pausas: [],
};
const mov = (fecha: string, impulsa: boolean | null, id = fecha) => ({ id, fecha, titulo: `Movimiento ${id}`, impulsa });

function corre(d: Partial<DatosCaducidad>, hoy = '2027-03-01'): Corre {
  const e = calcularCaducidad({ ...base, ...d }, hoy);
  assert.equal(e.clase, 'corre');
  return e as Corre;
}

describe('plazo según el proceso', () => {
  it('sigue los arts. 326 y 329 de la Ley 147', () => {
    const plazo = (...a: Parameters<typeof reglaDeCaducidad>) => {
      const r = reglaDeCaducidad(...a);
      return [r.corre === true ? r.plazo : 'no corre', r.fuente!.norma];
    };
    assert.deepEqual(plazo('ordinario', 'primera'), ['seis meses', 'Ley 147 (TDF), art. 326.1']);
    assert.deepEqual(plazo('ejecutivo', 'primera'), ['tres meses', 'Ley 147 (TDF), art. 326.2']);
    assert.deepEqual(plazo('ordinario', 'recurso'), ['tres meses', 'Ley 147 (TDF), art. 326.2']);
    assert.deepEqual(plazo('ordinario', 'incidente_caducidad'), ['un mes', 'Ley 147 (TDF), art. 326.4']);
    assert.deepEqual(plazo('laboral', 'incidente'), ['no corre', 'Ley 147 (TDF), art. 329.5']);
    assert.deepEqual(plazo('ejecucion_sentencia', 'primera'), ['no corre', 'Ley 147 (TDF), art. 329.1']);
    assert.deepEqual(plazo('voluntario', 'incidente'), ['tres meses', 'Ley 147 (TDF), art. 326.2']);
    assert.deepEqual(plazo('ejecucion_fiscal', 'primera'), ['no corre', 'Ley 1075 (TDF), art. 134']);
    assert.deepEqual(plazo('amparo', 'primera'), ['30 días', 'Ley 1496 (TDF), art. 19']);
    assert.match(plazo('contencioso', 'primera')[1], /326\.1, aplicable por art\. 66 Ley 133/);
  });
});

describe('confirmar que es ejecución de sentencia', () => {
  const pregunta = (d: Partial<DatosCaducidad>, hoy = '2027-09-01') => {
    const datos = { ...base, ...d };
    return siFueraEjecucion(datos, calcularCaducidad(datos, hoy))?.fuente.norma ?? null;
  };

  it('mientras no se confirma la alerta sigue; al confirmar se apaga y al deshacer vuelve', () => {
    const d: DatosCaducidad = { ...base, tipo_proceso: 'ejecutivo' };
    const alerta = (x: DatosCaducidad) => alertaDeCaducidad(calcularCaducidad(x, '2027-09-01'), '2027-09-01')?.titulo ?? null;
    assert.equal(alerta(d), 'Mové el expediente');
    const e = calcularCaducidad({ ...d, ejecucion_sentencia: true }, '2027-09-01');
    assert.equal(e.clase === 'no_corre' && e.fuente.norma, 'Ley 147 (TDF), art. 329.1');
    assert.equal(alerta({ ...d, ejecucion_sentencia: true }), null);
    assert.equal(alerta({ ...d, ejecucion_sentencia: false }), 'Mové el expediente');
  });

  it('pregunta en todos los procesos, con la norma de cada jurisdicción', () => {
    for (const tipo_proceso of ['ordinario', 'sumario', 'sumarisimo', 'ejecutivo', 'ejecucion_especial', 'contencioso', 'amparo'] as const) {
      assert.equal(pregunta({ tipo_proceso }), 'Ley 147 (TDF), art. 329.1', tipo_proceso);
    }
    const norma = (jurisdiccion: DatosCaducidad['jurisdiccion']) => pregunta({ tipo_proceso: 'ejecutivo', jurisdiccion });
    assert.equal(norma('nacion'), 'CPCCN, art. 313, inc. 1');
    assert.equal(norma('pba'), 'CPCC (PBA), Decreto-Ley 7425/68, art. 313, inc. 1');
    assert.equal(norma('caba'), 'Ley 189 (CABA), art. 265, inc. 1');
    assert.equal(norma('cordoba'), 'Ley 8465 (Córdoba), art. 342, inc. 1');
    assert.equal(norma('mendoza'), 'Ley 9001 (Mendoza), art. 78.II');
  });

  it('no pregunta donde la norma ya excluye la caducidad, ni si ya se sabe o falta el tipo', () => {
    for (const tipo_proceso of ['laboral', 'ejecucion_fiscal', 'voluntario', 'ejecucion_sentencia', null] as const) assert.equal(pregunta({ tipo_proceso }), null);
    assert.equal(pregunta({ tipo_proceso: 'ejecutivo', ejecucion_sentencia: true }), null);
    // Donde la exclusión está sin confirmar, sí.
    assert.ok(pregunta({ tipo_proceso: 'laboral', jurisdiccion: 'pba' }));
  });

  it('en un incidente la ejecución no apaga la caducidad: no pregunta y el plazo sigue', () => {
    const d = { tipo_proceso: 'ejecutivo', instancia: 'incidente', promovio: 'cliente', movimientos: [mov('2027-02-10', true)] } as const;
    assert.equal(pregunta({ ...d, movimientos: [...d.movimientos] }), null);
    assert.equal(corre({ ...d, movimientos: [...d.movimientos], ejecucion_sentencia: true }).plazo, 'tres meses');
  });
});

describe('cómputo', () => {
  it('cuenta los meses de fecha a fecha', () => {
    assert.equal(sumarMeses('2026-08-31', 6), '2027-02-28');
    assert.equal(sumarMeses('2026-11-30', 3), '2027-02-28');
    assert.equal(sumarMeses('2026-10-15', 3), '2027-01-15');
  });

  it('corre en los días inhábiles y desde la demanda si no hubo otro impulso', () => {
    const e = corre({ tipo_proceso: 'ejecutivo' });
    assert.equal(e.vencimiento, '2027-05-10');
    assert.equal(e.desde.titulo, null);
    assert.deepEqual(e.descontados, { ferias: 0, pausas: 0 });
  });

  it('en alimentos, que va por el sumarísimo, son tres meses', () => {
    const e = corre({ tipo_proceso: 'sumarisimo' });
    assert.equal(e.vencimiento, '2027-05-10');
    assert.equal(e.fuente.norma, 'Ley 147 (TDF), art. 326.2');
  });

  it('no cuenta la feria judicial', () => {
    // 15/10 + 3 meses = 15/1; la feria va del 17/12 al 31/1 (46 días).
    const e = corre({ tipo_proceso: 'ejecutivo', fecha_inicio: '2026-10-15' }, '2026-11-01');
    assert.equal(e.descontados.ferias, 46);
    assert.equal(e.vencimiento, '2027-03-02');
  });

  it('un vencimiento que cae en la feria pasa a después', () => {
    const e = corre({ tipo_proceso: 'ejecutivo', fecha_inicio: '2026-09-17' }, '2026-11-01');
    assert.equal(e.vencimiento, '2027-02-01');
  });

  it('descuenta las dos ferias si el corrimiento entra en la segunda', () => {
    // 1/7 + 6 meses = 1/1; 12 días de invierno y 46 de verano.
    const e = corre({ fecha_inicio: '2026-07-01' }, '2026-11-01');
    assert.equal(e.descontados.ferias, 58);
    assert.equal(e.vencimiento, '2027-02-28');
    assert.equal(e.ultimoHabil, '2027-02-26');
    assert.equal(e.pedirDesde, '2027-03-01');
  });

  it('descuenta el tiempo suspendido, sin contar dos veces la feria', () => {
    const pausas = [{ id: 'p', motivo: 'suspension' as const, desde: '2027-03-01', hasta: '2027-03-11' }];
    assert.equal(corre({ tipo_proceso: 'ejecutivo', pausas }).vencimiento, '2027-05-20');
    const enFeria = [{ id: 'p', motivo: 'suspension' as const, desde: '2027-01-10', hasta: '2027-02-05' }];
    const e = corre({ tipo_proceso: 'ejecutivo', fecha_inicio: '2026-10-15', pausas: enFeria });
    assert.deepEqual(e.descontados, { ferias: 46, pausas: 4 });
  });

  it('en pausa no corre, salvo que el plazo ya estuviera cumplido', () => {
    const p = (desde: string) => [{ id: 'p', motivo: 'sentencia' as const, desde, hasta: null }];
    assert.equal(calcularCaducidad({ ...base, tipo_proceso: 'ejecutivo', pausas: p('2027-04-01') }, '2027-06-01').clase, 'en_pausa');
    assert.equal(calcularCaducidad({ ...base, tipo_proceso: 'ejecutivo', pausas: p('2027-05-20') }, '2027-06-01').clase, 'corre');
  });

  it('avisa si falta cargar una feria', () => {
    assert.ok(corre({}).avisos.some((a) => a.includes('invierno de 2027')));
    assert.deepEqual(corre({ tipo_proceso: 'ejecutivo' }).avisos, []);
  });
});

describe('qué movimiento cuenta', () => {
  it('solo reinicia el confirmado; los demás se preguntan', () => {
    const e = corre({ movimientos: [mov('2027-02-15', true), mov('2027-02-20', null), mov('2027-02-22', false), mov('2027-06-01', true)] });
    assert.equal(e.desde.fecha, '2027-02-15');
    assert.deepEqual(e.sinConfirmar.map((m) => m.fecha), ['2027-02-20']);
  });

  it('en un recurso no cuenta desde la demanda ni supone quién apeló', () => {
    const d = { ...base, instancia: 'recurso' as const };
    assert.deepEqual(calcularCaducidad(d, '2027-03-01'), { clase: 'falta', que: 'promotor', sinConfirmar: [] });
    assert.equal((calcularCaducidad({ ...d, promovio: 'cliente' }, '2027-03-01') as { que: string }).que, 'inicio');
  });

  it('pide los datos que faltan', () => {
    assert.equal((calcularCaducidad({ ...base, tipo_proceso: null }, '2027-03-01') as { que: string }).que, 'tipo');
    assert.equal((calcularCaducidad({ ...base, rol_cliente: 'tercero' }, '2027-03-01') as { que: string }).que, 'promotor');
  });
});

describe('alertas', () => {
  const ejecutivo = { ...base, tipo_proceso: 'ejecutivo' as const }; // vence el lunes 10/5/2027
  const alerta = (d: DatosCaducidad, hoy: string) => alertaDeCaducidad(calcularCaducidad(d, hoy), hoy);

  it('a quien impulsa le avisa desde 60 días antes, y con urgencia desde 10', () => {
    assert.equal(alerta(ejecutivo, '2027-03-10'), null);
    assert.equal(alerta(ejecutivo, '2027-03-11')?.cuando, 'Quedan 60 días');
    assert.equal(alerta(ejecutivo, '2027-04-29')?.urgente, false);
    assert.equal(alerta(ejecutivo, '2027-04-30')?.urgente, true);
    assert.equal(alerta(ejecutivo, '2027-05-10')?.cuando, 'Último día');
    assert.equal(alerta(ejecutivo, '2027-05-11')?.cuando, 'Plazo cumplido');
  });

  it('a la otra parte le avisa recién cuando puede pedirla', () => {
    const d = { ...ejecutivo, rol_cliente: 'demandada' };
    assert.equal(alerta(d, '2027-05-10'), null);
    assert.equal(alerta(d, '2027-05-11')?.titulo, 'Ya podés pedir la caducidad');
    const conDudas = { ...d, movimientos: [mov('2027-04-01', null)] };
    assert.equal(alerta(conDudas, '2027-05-11')?.titulo, 'Revisá si ya podés pedir la caducidad');
  });

  it('avisa si la otra parte se movió con el plazo ya cumplido', () => {
    const d = { ...ejecutivo, rol_cliente: 'demandada', movimientos: [mov('2027-05-20', true)] };
    assert.equal(alerta(d, '2027-05-24')?.titulo, 'Se movió con el plazo ya cumplido');
    assert.equal(alerta(d, '2027-06-24'), null);
  });
});

describe('caducidad en las demás jurisdicciones', () => {
  const en = (jurisdiccion: DatosCaducidad['jurisdiccion'], mas: Partial<DatosCaducidad> = {}) =>
    calcularCaducidad({ ...base, jurisdiccion, fecha_inicio: '2026-08-03', ...mas }, '2026-10-01');
  const fecha = (e: ReturnType<typeof en>) => (e.clase === 'corre' ? [e.plazo, e.vencimiento, e.descontados.ferias, e.fuente.norma] : e.clase);

  it('cada código da su plazo, su feria y su artículo', () => {
    // 3/8/2026 + 6 meses = 3/2/2027, más los 31 días de la feria de enero.
    assert.deepEqual(fecha(en('nacion')), ['seis meses', '2027-03-06', 31, 'CPCCN, art. 310, inc. 1']);
    assert.deepEqual(fecha(en('pba')), ['seis meses', '2027-03-06', 31, 'CPCC (PBA), Decreto-Ley 7425/68, art. 310, inc. 1']);
    assert.deepEqual(fecha(en('caba')), ['seis meses', '2027-03-06', 31, 'Ley 189 (CABA), art. 262, inc. 1']);
    // El año de Córdoba no descuenta la feria; los seis meses del recurso, sí.
    assert.deepEqual(fecha(en('cordoba')), ['un año', '2027-08-03', 0, 'Ley 8465 (Córdoba), art. 339, inc. 1']);
    const recurso = { instancia: 'recurso' as const, promovio: 'cliente' as const, movimientos: [mov('2026-08-03', true)] };
    assert.deepEqual(fecha(en('cordoba', recurso)), ['seis meses', '2027-03-06', 31, 'Ley 8465 (Córdoba), art. 339, inc. 2']);
    // Mendoza cuenta días corridos, también los de feria.
    assert.deepEqual(fecha(en('mendoza')), ['seis meses', '2027-02-03', 0, 'Ley 9001 (Mendoza), art. 78.I']);
    assert.equal(fecha(en('mendoza', recurso)), 'no_corre');
  });

  it('en Mendoza la primera instancia deja de caducar al admitirse la prueba', () => {
    assert.equal(fecha(en('mendoza', { prueba_admitida_el: '2026-09-20' })), 'no_corre');
    assert.equal(en('mendoza', { prueba_admitida_el: '2026-10-20' }).clase, 'corre');
    assert.equal(en('nacion', { prueba_admitida_el: '2026-09-20' }).clase, 'corre');
    assert.equal(en('mendoza', { tipo_proceso: 'contencioso', prueba_admitida_el: '2026-09-20' }).clase, 'corre');
  });

  it('lo que no surge de la norma leída no se calcula', () => {
    for (const j of ['nacion', 'pba', 'caba', 'cordoba'] as const) assert.equal(fecha(en(j, { tipo_proceso: 'laboral' })), 'confirmar', j);
    assert.equal(fecha(en('pba', { instancia: 'incidente', promovio: 'cliente' })), 'confirmar');
    assert.equal(alertaDeCaducidad(en('nacion', { tipo_proceso: 'laboral' }), '2030-01-01'), null);
  });

  it('todas las combinaciones devuelven una regla con norma o un motivo', () => {
    for (const j of ['tdf', 'nacion', 'pba', 'caba', 'cordoba', 'mendoza'] as const)
      for (const t of Object.keys(NOMBRE_TIPO_PROCESO) as TipoProceso[])
        for (const i of Object.keys(NOMBRE_INSTANCIA) as Instancia[]) {
          const r = reglaDeCaducidad(t, i, j);
          assert.ok(r.corre === true ? r.cantidad > 0 && /art\. \d/.test(r.fuente.norma) : r.motivo, `${j} ${t} ${i}`);
        }
  });

  it('los avisos y el escrito siguen a cada código', () => {
    const cumplido = (j: DatosCaducidad['jurisdiccion'], rol_cliente: string) =>
      calcularCaducidad({ ...base, jurisdiccion: j, rol_cliente, fecha_inicio: '2026-01-05' }, '2027-06-01');
    assert.match(alertaDeCaducidad(cumplido('nacion', 'actora'), '2027-06-01')!.detalle, /de oficio/);
    assert.doesNotMatch(alertaDeCaducidad(cumplido('mendoza', 'actora'), '2027-06-01')!.detalle, /de oficio/);
    assert.match(alertaDeCaducidad(cumplido('mendoza', 'demandada'), '2027-06-01')!.detalle, /cinco días.*79\.V/);
    const e = cumplido('nacion', 'demandada');
    assert.ok(e.clase === 'corre');
    assert.equal(valoresParaEscrito(e).norma_caducidad, 'CPCCN, art. 310, inc. 1, y arts. 311 y 315');
  });
});
