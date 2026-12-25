/// <reference types="node" />
// Pruebas del motor de plazos. Correr con: npm run test:plazos
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { calendarioAnual, domingoDePascua, esDiaHabil, calcularPlazo } from './index';
import { buscarRegla, REGLAS, verboPlazo } from './reglas';

const DATOS = new URL('../../../supabase/datos/', import.meta.url);
const leer = (ruta: string) => readFileSync(new URL(ruta, DATOS), 'utf8');

describe('calendario', () => {
  it('calcula el domingo de Pascua', () => {
    assert.equal(domingoDePascua(2025), '2025-04-20');
    assert.equal(domingoDePascua(2026), '2026-04-05');
    assert.equal(domingoDePascua(2027), '2027-03-28');
  });

  it('traslada los feriados según el art. 6 de la Ley 27.399', () => {
    const fechas = calendarioAnual(2026).dias.map((d) => d.fecha);
    assert.ok(fechas.includes('2026-06-15'), 'Güemes 17/6 (miércoles) pasa al lunes 15/6');
    assert.ok(!fechas.includes('2026-06-17'));
    assert.ok(fechas.includes('2026-11-23'), 'Soberanía 20/11 (viernes) pasa al lunes 23/11');
    assert.ok(fechas.includes('2026-08-17'), 'San Martín 17/8 cae lunes y queda');
  });

  it('deja pendiente el traslado de un trasladable en fin de semana (Decreto 614/2025)', () => {
    const pend = calendarioAnual(2027).trasladosPendientes;
    assert.equal(pend.length, 1);
    assert.equal(pend[0].original, '2027-11-20');
    assert.deepEqual(pend[0].candidatos, ['2027-11-19', '2027-11-22']);
  });

  it('incluye el feriado provincial del 1 de junio (Ley 7)', () => {
    assert.equal(esDiaHabil('2026-06-01', 'habiles_administrativos'), false);
  });

  it('la feria judicial es inhábil solo para plazos judiciales', () => {
    assert.equal(esDiaHabil('2026-12-21', 'habiles_judiciales'), false);
    assert.equal(esDiaHabil('2026-12-21', 'habiles_administrativos'), true);
  });
});

describe('calcularPlazo', () => {
  it('reconsideración: 10 días hábiles administrativos', () => {
    const r = calcularPlazo({ notificacion: '2026-03-02', dias: 10, fuero: 'administrativo' });
    assert.equal(r.vencimiento, '2026-03-16');
    assert.equal(r.gracia?.fecha, '2026-03-17');
    assert.equal(r.recorrido.filter((d) => d.numero !== null).length, 10);
  });

  it('saltea Malvinas, Jueves Santo y Viernes Santo', () => {
    const r = calcularPlazo({ notificacion: '2026-03-30', dias: 5, fuero: 'administrativo' });
    assert.equal(r.vencimiento, '2026-04-08');
  });

  it('cuenta el día turístico como hábil y avisa', () => {
    const r = calcularPlazo({ notificacion: '2026-03-20', dias: 3, fuero: 'administrativo' });
    assert.equal(r.vencimiento, '2026-03-26');
    const dia = r.recorrido.find((d) => d.fecha === '2026-03-23');
    assert.equal(dia?.numero, 1);
    assert.equal(dia?.dudoso, true);
    assert.ok(r.avisos.some((a) => a.includes('no laborable')));
  });

  it('feriado provincial', () => {
    const r = calcularPlazo({ notificacion: '2026-05-29', dias: 1, fuero: 'administrativo' });
    assert.equal(r.vencimiento, '2026-06-02');
  });

  it('apelación civil que atraviesa la feria de verano y Carnaval 2027', () => {
    const r = calcularPlazo({ notificacion: '2026-12-14', dias: 15, fuero: 'civil' });
    assert.equal(r.vencimiento, '2027-02-19');
    assert.equal(r.gracia?.fecha, '2027-02-22');
    assert.ok(r.avisos.some((a) => a.includes('turísticos de 2027')));
  });

  it('notificación durante la feria: corre desde el primer día hábil', () => {
    const r = calcularPlazo({ notificacion: '2027-01-15', dias: 3, fuero: 'civil' });
    assert.equal(r.vencimiento, '2027-02-03');
  });

  it('avisa si falta la feria de invierno', () => {
    const r = calcularPlazo({ notificacion: '2027-06-29', dias: 10, fuero: 'contencioso' });
    assert.ok(r.avisos.some((a) => a.includes('feria judicial de invierno de 2027')));
  });

  it('avisa el traslado pendiente si cae dentro del plazo', () => {
    const r = calcularPlazo({ notificacion: '2027-11-15', dias: 10, fuero: 'administrativo' });
    assert.ok(r.avisos.some((a) => a.includes('Decreto 614/2025')));
  });

  it('rechaza datos inválidos', () => {
    assert.throws(() => calcularPlazo({ notificacion: '2026-02-30', dias: 5, fuero: 'civil' }));
    assert.throws(() => calcularPlazo({ notificacion: '2026-03-02', dias: 0, fuero: 'civil' }));
  });
});

describe('reglas', () => {
  it('toda regla cita el texto oficial de su norma', () => {
    for (const r of REGLAS) {
      assert.equal(r.fuente.oficial, true, `${r.id} no apunta al texto oficial`);
      assert.match(r.fuente.norma, /\S/);
    }
  });

  it('la sentencia laboral se apela en 6 días y la civil en 15 (Ley 147, arts. 646 y 275.1)', () => {
    const vence = (id: string) => {
      const r = buscarRegla(id)!;
      return calcularPlazo({ notificacion: '2026-11-02', dias: r.dias, fuero: r.fuero }).vencimiento;
    };
    assert.equal(buscarRegla('lab-apelacion-definitiva')!.dias, 6);
    assert.match(buscarRegla('lab-apelacion-definitiva')!.fuente.norma, /art\. 646/);
    assert.equal(vence('lab-apelacion-definitiva'), '2026-11-10');
    assert.equal(vence('civ-apelacion-definitiva'), '2026-11-24');
    assert.match(buscarRegla('civ-apelacion-definitiva')!.nota!, /laboral.*art\. 646/);
    assert.match(buscarRegla('civ-apelacion-definitiva')!.nota!, /alimentos.*art\. 433\.2/);
    assert.match(buscarRegla('civ-apelacion-sumarisimo')!.nota!, /alimentos.*2734\/20/);
  });

  it('los plazos de la Ley 147 leídos el 25/12/2026 tienen los días, el artículo y la página cotejados', () => {
    const cotejados: [string, number, string, number][] = [
      ['civ-contestacion-ordinario', 20, '352.1', 51], ['civ-contestacion-estado', 30, '352.2', 51],
      ['civ-contestacion-sumario', 10, '431.1', 61], ['civ-contestacion-sumarisimo', 5, '433.2', 61],
      ['civ-sumarisimo', 3, '433.2', 61], ['civ-apelacion-sumarisimo', 5, '433.2', 61],
      ['civ-traslado-excepciones', 10, '362', 52], ['civ-contestacion-reconvencion', 20, '367', 52],
      ['civ-traslado-liquidacion', 5, '438.2', 62], ['civ-pericia', 5, '419', 59], ['civ-casacion', 15, '288', 42],
      ['eje-excepciones', 5, '478.2', 67], ['eje-traslado-excepciones', 5, '483.2', 68], ['lab-ofrecer-prueba', 3, '642.3', 85],
      ['civ-pago-alimentos', 5, '596', 80],
    ];
    for (const [id, dias, articulo, pagina] of cotejados) {
      const r = buscarRegla(id)!;
      assert.equal(r.dias, dias, id);
      assert.equal(r.fuente.norma, `Ley 147 (TDF), art. ${articulo}`);
      assert.ok(r.fuente.url.endsWith(`#page=${pagina}`), id);
    }
  });

  it('cada regla de las Leyes 141 y 133 abre la página de su artículo, y el artículo dice esos días', () => {
    const enLetras: Record<number, string> = {
      5: 'cinco (5)', 10: 'diez (10)', 15: 'quince (15)', 30: 'treinta (30)', 45: 'cuarenta y cinco (45)', 90: 'noventa (90)',
    };
    let controladas = 0;
    for (const r of REGLAS) {
      const m = /^Ley (141|133) \(TDF\), arts?\. (\d+)/.exec(r.fuente.norma);
      if (!m) continue;
      const articulos = JSON.parse(leer(`ley_${m[1]}_articulos.json`)) as { articulo: number; pagina: number; texto: string }[];
      const a = articulos.find((x) => x.articulo === Number(m[2]))!;
      assert.ok(r.fuente.url.endsWith(`#page=${a.pagina}`), `${r.id}: la página del art. ${m[2]} es ${a.pagina}`);
      const texto = a.texto.replace(/\s+/g, ' ');
      assert.ok(texto.includes(enLetras[r.dias]), `${r.id}: el art. ${m[2]} no dice ${enLetras[r.dias]}`);
      controladas++;
    }
    assert.equal(controladas, REGLAS.filter((r) => r.fuero !== 'civil' && r.id !== 'adm-apelacion-consumo').length);
  });

  it('la multa de Defensa del Consumidor se apela en 5 días hábiles, no en 10', () => {
    const r = buscarRegla('adm-apelacion-consumo')!;
    const { vencimiento } = calcularPlazo({ notificacion: '2026-12-10', dias: r.dias, fuero: r.fuero, tipoDias: r.tipoDias });
    assert.equal(vencimiento, '2026-12-17');
  });

  it('al mediador se lo recusa en 3 días hábiles (Ley 804, Anexo III, art. 2)', () => {
    const r = buscarRegla('civ-recusar-mediador')!;
    const { vencimiento } = calcularPlazo({ notificacion: '2026-11-02', dias: r.dias, fuero: r.fuero, tipoDias: r.tipoDias });
    assert.equal(vencimiento, '2026-11-05');
  });

  it('los plazos de la Administración para resolver se distinguen de los del abogado', () => {
    const silencio = buscarRegla('adm-silencio')!;
    assert.equal(verboPlazo(silencio), 'Se cumple');
    assert.equal(verboPlazo(buscarRegla('adm-reclamo')!), 'Vence');
    for (const r of REGLAS) assert.equal(!!r.obligado, !!r.alCumplirse, r.id);
  });

  it('art. 54: 90 días administrativos si la notificación no indicó los recursos', () => {
    const r = buscarRegla('adm-recurso-sin-indicacion')!;
    const c = calcularPlazo({ notificacion: '2026-03-02', dias: r.dias, fuero: r.fuero });
    assert.equal(c.recorrido.filter((d) => d.numero !== null).length, 90);
    assert.equal(c.vencimiento, '2026-07-16');
  });
});

describe('guías por materia', () => {
  const guias = readdirSync(new URL('guias/', DATOS)).filter((f) => /^[a-z].*\.md$/.test(f));

  it('cada regla que nombra una guía existe en el motor, con los mismos días y la misma norma', () => {
    assert.ok(guias.length > 0);
    for (const g of guias) {
      const filas = [...leer(`guias/${g}`).matchAll(/^\| (.+?) \| (.+?) \| (.+?) \| `([a-z0-9-]+)` \|$/gm)];
      assert.ok(filas.length > 0, g);
      for (const [, , plazo, norma, id] of filas) {
        const r = buscarRegla(id);
        assert.ok(r, `${g}: no existe la regla ${id}`);
        assert.ok(plazo.startsWith(`${r.dias} días`), `${g}: ${id} dice «${plazo}»`);
        assert.equal(r.fuente.norma.replace(' (TDF)', ''), norma, id);
      }
    }
  });

  it('la carga SQL está al día con las guías', () => {
    const sql = leer('guias.sql');
    for (const g of guias) {
      const cuerpo = leer(`guias/${g}`).split('\n---\n').slice(1).join('\n---\n').trim();
      assert.ok(sql.includes(cuerpo.replace(/'/g, "''")), `${g}: corré python3 scripts/guias-a-sql.py`);
    }
  });
});
