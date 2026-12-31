import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buscarPlazo, REGIMENES } from '../plazos';
import { MODELOS } from '../escritos/modelos';
import { proponer, type Propuesta } from './flujo';
import { interpretarLectura, type LecturaIA } from './lectura';
import { reglasParaLeer, respuestaSegura, tiposDelRegimen, ubicarEnRegimen } from './provincias';

const CIVILES = ['nac-civil', 'pba-civil', 'cba-civil', 'mza-civil'];
const TODOS = [...CIVILES, 'nac-laboral', 'pba-laboral', 'cba-laboral', 'mza-laboral'];
const tipoDe = (regimen: string, id: string) => tiposDelRegimen(regimen)!.find((t) => t.id === id)!;

/** Martes 8/9/2026, en papel, sin nada más cargado. */
function proponerEn(regimenId: string, tipoId: string, respuesta: number, opcion = 0, mas = {}) {
  const regimen = REGIMENES.find((r) => r.id === regimenId)!;
  return proponer({
    proceso: 'civil', tipoProceso: null, caratula: 'Parte Actora c/ Parte Demandada s/ daños', tipo: tipoDe(regimenId, tipoId), regimen, respuesta, opcion,
    indicaRecursos: true, notificacion: '2026-09-08', audiencia: null, dictado: '2026-09-07', hora: '', electronica: false, dias: null, hoy: '2026-09-09', ...mas,
  });
}
const bien = (p: { falta: string } | Propuesta): Propuesta => {
  if ('falta' in p) assert.fail(p.falta);
  return p;
};

test('cada notificación apunta a un plazo cargado de su propio código y a un modelo que existe', () => {
  for (const id of TODOS) {
    for (const t of tiposDelRegimen(id)!) {
      assert.ok(t.respuestas.length === 1 || t.pregunta, `${id}/${t.id} no tiene pregunta`);
      t.respuestas.forEach((r, i) => {
        for (const x of r.extras ?? []) assert.equal(buscarPlazo(x.reglaId)?.regimen.id, id, x.reglaId);
        r.opciones.forEach((o, j) => {
          if (o.audiencia) return;
          assert.equal(buscarPlazo(o.reglaId!)?.regimen.id, id, `${id}/${t.id}: ${o.reglaId}`);
          if (o.modelo) assert.ok(MODELOS.some((m) => m.id === o.modelo), o.modelo);
          const p = bien(proponerEn(id, t.id, i, j));
          for (const v of p.vencimientos) assert.ok(v.norma, `${o.reglaId}: sin norma`);
          assert.ok(p.vencimientos[0].fecha > '2026-09-08');
        });
      });
    }
  }
});

test('los días y el artículo de cada provincia', () => {
  const casos: [string, string, number, number, number, string][] = [
    // régimen, notificación, respuesta, opción, días, artículo
    ['nac-civil', 'demanda', 0, 0, 15, '338'],
    ['nac-civil', 'demanda', 2, 0, 5, '498'],
    ['nac-civil', 'resolucion', 0, 0, 3, '239'],
    ['nac-civil', 'sentencia', 0, 0, 5, '244'],
    ['pba-civil', 'demanda', 0, 0, 15, '337'],
    ['pba-civil', 'demanda', 1, 0, 10, '484'],
    ['pba-civil', 'demanda', 2, 0, 5, '496'],
    ['cba-civil', 'demanda', 0, 0, 3, '163'],
    ['cba-civil', 'demanda', 1, 0, 10, '493'],
    ['cba-civil', 'demanda', 2, 0, 6, '508'],
    ['mza-civil', 'demanda', 0, 0, 20, '160'],
    ['nac-laboral', 'demanda', 0, 0, 10, '68'],
    ['nac-laboral', 'traslado', 0, 0, 3, '71'],
    ['nac-laboral', 'resolucion', 0, 0, 3, '239'],
    ['nac-laboral', 'resolucion', 0, 1, 3, '117'],
    ['nac-laboral', 'resolucion', 1, 0, 6, '116'],
    ['nac-laboral', 'sentencia', 0, 0, 6, '116'],
    ['nac-laboral', 'sentencia', 1, 0, 10, '257'],
    ['pba-laboral', 'demanda', 0, 0, 10, '33'],
    ['pba-laboral', 'traslado', 1, 0, 10, '34'],
    ['pba-laboral', 'sentencia', 0, 0, 10, '279'],
    ['pba-laboral', 'pericia', 0, 0, 5, '44'],
    ['cba-laboral', 'demanda', 1, 0, 6, '83 quater'],
    ['cba-laboral', 'sentencia', 0, 0, 10, '100'],
    ['cba-laboral', 'sentencia', 1, 0, 5, '83 septies'],
    ['mza-laboral', 'demanda', 0, 0, 8, '45'],
    ['mza-laboral', 'pago', 0, 0, 5, '235'],
    ['mza-laboral', 'sentencia', 0, 0, 15, '146'],
  ];
  for (const [regimen, tipo, respuesta, opcion, dias, articulo] of casos) {
    const v = bien(proponerEn(regimen, tipo, respuesta, opcion)).vencimientos[0];
    assert.equal(v.plazo_dias, dias, `${regimen}/${tipo}/${respuesta}`);
    assert.match(v.norma!, new RegExp(`\\b${articulo}\\b`), `${regimen}/${tipo}/${respuesta}: ${v.norma}`);
  }
});

test('si no se sabe el trámite, pregunta en vez de proponer', () => {
  for (const id of ['nac-civil', 'pba-civil', 'mza-civil']) {
    const t = tipoDe(id, 'demanda');
    assert.equal(respuestaSegura(t, null, 'Parte Actora c/ Parte Demandada s/ daños'), -1);
    const p = proponerEn(id, 'demanda', -1);
    assert.ok('falta' in p && p.falta.includes('Falta un dato'));
  }
});

test('si el expediente dice el trámite, o la carátula lo delata, queda elegido', () => {
  assert.equal(respuestaSegura(tipoDe('nac-civil', 'demanda'), 'sumarisimo', ''), 2);
  assert.equal(respuestaSegura(tipoDe('nac-civil', 'sentencia'), 'ordinario', ''), 0);
  assert.equal(respuestaSegura(tipoDe('pba-civil', 'demanda'), null, 'Parte Actora c/ Parte Demandada s/ desalojo'), 1);
  assert.equal(respuestaSegura(tipoDe('cba-civil', 'demanda'), null, 'Parte Actora c/ Parte Demandada - Desalojo'), 2);
});

test('«Otro plazo» reemplaza los días y lo dice', () => {
  const p = bien(proponerEn('mza-civil', 'demanda', 0, 0, { dias: 7 }));
  assert.equal(p.vencimientos[0].plazo_dias, 7);
  assert.ok(p.avisos.some((a) => a.includes('La norma da 20')));
});

test('ninguna propuesta fuera de Tierra del Fuego cita sus leyes', () => {
  for (const id of TODOS) {
    for (const t of tiposDelRegimen(id)!) {
      t.respuestas.forEach((r, i) => r.opciones.forEach((o, j) => {
        const p = bien(proponerEn(id, t.id, i, j, { audiencia: '2026-09-21', electronica: true, caratula: 'Parte Actora c/ Parte Demandada s/ alimentos' }));
        assert.doesNotMatch(JSON.stringify([p.avisos, p.vencimientos, p.cuenta]), /Ley (147|141|1550)\b|Tierra del Fuego/);
      }));
    }
  }
});

const ia: LecturaIA = {
  es_notificacion: true, medio: 'electronica', fecha_notificacion: '', fecha_emision: '', fecha_disponible: '2026-09-08', jurisdiccion: 'pba',
  tribunal: 'Juzgado Civil y Comercial N.º 0', caratula: 'Parte Actora c/ Parte Demandada s/ daños', numero_expediente: '0000/2026', destinatario: 'Parte Demandada',
  que_se_notifica: 'Traslado de la demanda.', plazo_en_documento: '', regla_id: 'pba-contestacion-sumario', por_que_regla: '', fragmentos: [], observaciones: '',
};

test('la lectura reconoce la provincia y deja elegida la notificación', () => {
  const l = interpretarLectura(ia, '2026-09-10');
  assert.equal(l.jurisdiccion, 'pba');
  assert.equal(l.fechaDisponible, '2026-09-08');
  assert.equal(l.regla, null);
  assert.equal(l.reglaDeOtra?.regimenId, 'pba-civil');
  assert.deepEqual(ubicarEnRegimen('pba-civil', l.reglaDeOtra!.id), { tipoId: 'demanda', respuesta: 1, opcion: 0 });
});

test('una regla que sirve para varias notificaciones no elige ninguna', () => {
  assert.equal(ubicarEnRegimen('pba-civil', 'pba-plazo-sumarisimo'), null);
});

test('las reglas que se mandan a leer no se repiten y entran en el tope de la función', () => {
  const ids = reglasParaLeer().map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.length <= 250, String(ids.length));
});

test('Córdoba, juicio laboral común: la demanda se contesta en la audiencia y la app pide el día', () => {
  assert.equal(respuestaSegura(tipoDe('cba-laboral', 'demanda'), 'laboral', ''), -1);
  const p = proponerEn('cba-laboral', 'demanda', 0);
  assert.ok('falta' in p && p.falta.includes('audiencia'));
  assert.equal(bien(proponerEn('cba-laboral', 'demanda', 0, 0, { audiencia: '2026-09-21' })).vencimientos[0].fecha, '2026-09-21');
});

test('Mendoza laboral: la reposición corre desde que se dictó, no desde la notificación', () => {
  const p = proponerEn('mza-laboral', 'resolucion', 0, 0, { dictado: null });
  assert.ok('falta' in p && p.falta.includes('se dictó'));
  // Dictada el jueves 3/9: vence el lunes 7, antes de la notificación del martes 8.
  assert.equal(bien(proponerEn('mza-laboral', 'resolucion', 0, 0, { dictado: '2026-09-03' })).vencimientos[0].fecha, '2026-09-07');
  assert.ok('falta' in proponerEn('mza-laboral', 'resolucion', 0, 0, { dictado: '2026-09-09' }));
});

test('Buenos Aires laboral: con la sentencia también corre el plazo para observar la liquidación', () => {
  const v = bien(proponerEn('pba-laboral', 'sentencia', 0)).vencimientos;
  assert.deepEqual(v.map((x) => x.plazo_dias), [10, 5]);
});

test('una cédula laboral de otra provincia queda elegida', () => {
  const l = interpretarLectura({ ...ia, jurisdiccion: 'mendoza', regla_id: 'mza-lab-contestacion' }, '2026-09-10');
  assert.equal(l.reglaDeOtra?.regimenId, 'mza-laboral');
  assert.deepEqual(ubicarEnRegimen('mza-laboral', l.reglaDeOtra!.id), { tipoId: 'demanda', respuesta: 0, opcion: 0 });
  assert.ok(reglasParaLeer().some((r) => r.id === 'mza-lab-contestacion' && r.fuero.startsWith('laboral, Mendoza')));
});
