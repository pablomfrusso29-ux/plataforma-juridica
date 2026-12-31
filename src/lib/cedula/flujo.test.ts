import assert from 'node:assert/strict';
import { AVISO_ELECTRONICA_DE_OTRA } from './lectura';
import { test } from 'node:test';

import { MODELOS, NORMA_SIN_REGLA, valoresDesdeCedula } from '../escritos/modelos';
import { rellenar } from '../escritos/rellenar';
import { buscarPlazo, buscarRegla, calcularPlazo, esDiaHabil } from '../plazos';
import { datosDeProceso, movimientoDe, NOMBRE_PROCESO, procesoDe, procesoDeLaRegla, proponer, proponerPlazo, relatoDeCedula, respuestaInicial, respuestasDe, TIPOS, tiposDe, ubicarRegla, type Entrada, type Proceso, type Propuesta } from './flujo';

const HOY = '2027-04-12';
function pedir(proceso: Proceso, id: string, mas: Partial<Entrada> = {}) {
  const tipo = tiposDe(proceso).find((t) => t.id === id)!;
  return proponer({
    proceso, tipoProceso: null, caratula: '', tipo, respuesta: 0, opcion: 0, indicaRecursos: true, notificacion: HOY,
    audiencia: null, hora: '', electronica: false, dias: null, hoy: HOY, ...mas,
  });
}
function propuesta(...a: Parameters<typeof pedir>): Propuesta {
  const p = pedir(...a);
  assert.ok(!('falta' in p), JSON.stringify(p));
  return p;
}

test('todas las combinaciones proponen algo con norma, y las reglas y los modelos existen', () => {
  let vistas = 0;
  for (const proceso of Object.keys(NOMBRE_PROCESO) as Proceso[]) {
    assert.equal(new Set(tiposDe(proceso).map((t) => t.id)).size, tiposDe(proceso).length, `${proceso}: tipos repetidos`);
    for (const tipo of tiposDe(proceso)) {
      respuestasDe(tipo, proceso).forEach((r, respuesta) =>
        r.opciones.forEach((o, opcion) => {
          const nombre = `${proceso} / ${tipo.id} / ${r.texto} / ${o.titulo}`;
          if (o.reglaId) assert.ok(buscarRegla(o.reglaId), nombre);
          if (o.modelo) assert.ok(MODELOS.some((m) => m.id === o.modelo), nombre);
          const p = propuesta(proceso, tipo.id, { respuesta, opcion, audiencia: '2027-05-20', dias: o.reglaId || o.audiencia ? null : 5 });
          for (const v of p.vencimientos) {
            if (v.plazo_dias) assert.match(v.norma!, /Ley \d+ \(TDF\)/, nombre);
            assert.ok(v.fecha > HOY, nombre);
          }
          assert.ok(p.tareas.length > 0, nombre);
          for (const t of p.tareas) assert.ok(t.fecha >= HOY && t.fecha <= p.vencimientos[0].fecha, `${nombre}: ${t.titulo}`);
          assert.ok(buscarRegla(p.reglaDelEscrito) || NORMA_SIN_REGLA[p.reglaDelEscrito], nombre);
          vistas++;
        }),
      );
    }
  }
  assert.ok(vistas > 40, String(vistas));
  assert.ok(TIPOS.length > 15);
});

test('cada caso propone los días de su norma', () => {
  const casos: [Proceso, string, number, number, number, string][] = [
    ['civil', 'demanda', 0, 0, 20, 'art. 352.1'],
    ['civil', 'demanda', 1, 0, 30, 'art. 352.2'],
    ['civil', 'demanda', 2, 0, 10, 'art. 431.1'],
    ['civil', 'demanda', 3, 0, 5, 'art. 433.2'],
    ['civil', 'traslado', 0, 0, 5, 'art. 172.1'],
    ['civil', 'traslado', 1, 0, 3, 'art. 433.2'],
    ['civil', 'traslado', 2, 0, 10, 'art. 362'],
    ['civil', 'traslado', 3, 0, 20, 'art. 367'],
    ['civil', 'traslado', 4, 0, 5, 'art. 438.2'],
    ['civil', 'resolucion', 0, 0, 3, 'art. 269.1'],
    ['civil', 'resolucion', 0, 1, 6, 'art. 276.1'],
    ['civil', 'sentencia', 0, 0, 15, 'art. 275.1'],
    ['civil', 'sentencia', 1, 0, 5, 'art. 433.2'],
    ['civil', 'sentencia', 2, 0, 5, 'art. 433.2'],
    ['civil', 'sentencia', 3, 0, 15, 'art. 288'],
    ['civil', 'pericia', 0, 0, 5, 'art. 419'],
    ['ejecutivo', 'pago', 0, 0, 5, 'art. 478.2'],
    ['ejecutivo', 'traslado', 1, 0, 5, 'art. 483.2'],
    ['laboral', 'sentencia', 0, 0, 6, 'art. 646'],
    ['contencioso', 'demanda', 0, 0, 30, 'art. 33'],
    ['contencioso', 'demanda', 1, 0, 15, 'art. 63'],
    ['contencioso', 'traslado', 0, 0, 5, 'art. 15'],
    ['administrativo', 'acto', 0, 0, 10, 'art. 127'],
    ['administrativo', 'acto', 0, 1, 15, 'art. 134'],
    ['administrativo', 'acto', 0, 2, 5, 'art. 147'],
    ['administrativo', 'acto', 1, 1, 15, 'arts. 134 y 140'],
    ['administrativo', 'acto', 2, 0, 90, 'art. 24'],
    ['administrativo', 'alegar', 0, 0, 10, 'art. 85'],
    ['administrativo', 'elevado', 0, 0, 5, 'art. 132'],
    ['administrativo', 'vista', 0, 0, 5, 'art. 62'],
  ];
  for (const [proceso, id, respuesta, opcion, dias, norma] of casos) {
    const [v] = propuesta(proceso, id, { respuesta, opcion }).vencimientos;
    assert.equal(v.plazo_dias, dias, `${proceso} ${id} ${respuesta} ${opcion}`);
    assert.ok(v.norma!.includes(`${norma}.`), `${v.norma} no es ${norma}`);
  }
});

test('ante una sanción: reconsideración primero, y pedir vista es la primera tarea y no mueve la fecha', () => {
  const p = propuesta('administrativo', 'acto');
  assert.equal(p.opcion.titulo, 'Recurso de reconsideración');
  assert.match(p.tareas[0].titulo, /Pedir vista.*art\. 50/);
  assert.equal(p.vencimientos.length, 1);
  // 10 días hábiles administrativos desde el lunes 12/04/2027.
  assert.equal(p.vencimientos[0].fecha, '2027-04-26');
});

test('si no indicó los recursos: se agendan los 10 días y los 90 van como tope', () => {
  const p = propuesta('administrativo', 'acto', { indicaRecursos: false });
  assert.deepEqual(p.vencimientos.map((v) => v.plazo_dias), [10, 90]);
  assert.match(p.vencimientos[1].norma!, /art\. 54/);
  // Si cerraba la vía y no lo dijo, no hay tope para agendar: se avisa que empieza después.
  const q = propuesta('administrativo', 'acto', { indicaRecursos: false, respuesta: 2 });
  assert.equal(q.vencimientos.length, 1);
  assert.ok(q.avisos.some((a) => a.includes('art. 54')));
});

test('el borrador va 3 días hábiles antes, o 1 si el plazo es de menos de 10', () => {
  const borrador = (p: Propuesta) => p.tareas.find((t) => t.titulo === 'Tener listo el borrador')!.fecha;
  const habilesEntre = (a: string, b: string) => {
    let n = 0;
    for (const d = new Date(`${a}T00:00:00Z`); d.toISOString().slice(0, 10) < b; d.setUTCDate(d.getUTCDate() + 1)) {
      if (esDiaHabil(d.toISOString().slice(0, 10), 'habiles_judiciales')) n++;
    }
    return n;
  };
  const largo = propuesta('civil', 'demanda', { respuesta: 2 }); // 10 días
  assert.equal(habilesEntre(borrador(largo), largo.vencimientos[0].fecha), 3);
  const corto = propuesta('civil', 'traslado');
  assert.equal(habilesEntre(borrador(corto), corto.vencimientos[0].fecha), 1);
});

test('la demanda laboral con plazo en la cédula se contesta por escrito, sin esperar la audiencia', () => {
  const p = propuesta('laboral', 'demanda', { notificacion: '2026-12-14', hoy: '2026-12-30' });
  assert.deepEqual([p.vencimientos.length, p.vencimientos[0].plazo_dias, p.vencimientos[0].fecha], [1, 10, '2027-02-12']); // feria del 17/12 al 31/1
  assert.match(p.vencimientos[0].norma!, /art\. 431\.1/);
  assert.equal(p.reglaDelEscrito, 'civ-contestacion-sumario');
  assert.ok(p.avisos.some((a) => a.includes('Vale lo que ordena la cédula')));
  assert.match(p.despues!, /Marcar como presentado/);
});

test('la demanda laboral que cita a audiencia se contesta ahí y la prueba vence 3 días después', () => {
  assert.deepEqual(pedir('laboral', 'demanda', { respuesta: 1 }), { falta: 'Escribí el día de la audiencia como dd/mm/aaaa.' });
  const p = propuesta('laboral', 'demanda', { respuesta: 1, audiencia: '2027-05-20', hora: '10:00' });
  assert.equal(p.vencimientos[0].titulo, 'Contestar la demanda en la audiencia, 10:00');
  assert.deepEqual([p.vencimientos[0].fecha, p.vencimientos[0].plazo_dias], ['2027-05-20', null]);
  assert.deepEqual([p.vencimientos[1].fecha, p.vencimientos[1].plazo_dias], ['2027-05-26', 3]); // 25/5 feriado
});

test('sin plazo cargado no supone los días, y si la cédula fija otro lo usa y lo dice', () => {
  assert.ok('falta' in pedir('ejecutivo', 'sentencia'));
  assert.match(propuesta('ejecutivo', 'sentencia', { dias: 5 }).vencimientos[0].norma!, /a mano.*art\. 490/);
  assert.ok('falta' in pedir('civil', 'otro'));
  const p = propuesta('civil', 'traslado', { dias: 3 });
  assert.equal(p.vencimientos[0].plazo_dias, 3);
  assert.match(p.vencimientos[0].norma!, /^Plazo que fija la cédula/);
  assert.equal(p.reglaDelEscrito, 'cedula');
  assert.ok(p.avisos.some((a) => a.includes('La norma da 5')));
  // Escribir los mismos días que la norma no cambia nada.
  assert.equal(propuesta('civil', 'traslado', { dias: 5 }).reglaDelEscrito, 'civ-traslado');
  for (const dias of [0.5, -1, 400, NaN]) assert.ok('falta' in pedir('civil', 'traslado', { dias }), String(dias));
});

test('rechaza fechas que no pueden ser, y si ya venció las tareas quedan para hoy', () => {
  assert.ok('falta' in pedir('civil', 'traslado', { notificacion: null }));
  assert.ok('falta' in pedir('civil', 'traslado', { notificacion: '2027-04-13' }));
  assert.ok('falta' in pedir('civil', 'audiencia', { audiencia: '2027-04-01' }));
  const p = propuesta('civil', 'traslado', { notificacion: '2027-03-01' });
  assert.ok(p.vencimientos[0].fecha < HOY);
  assert.ok(p.tareas.every((t) => t.fecha === HOY));
});

test('en feria judicial, avisarle al cliente no espera a febrero', () => {
  const p = propuesta('laboral', 'demanda', { respuesta: 1, notificacion: '2026-12-25', hoy: '2026-12-25', audiencia: '2027-02-18' });
  assert.equal(p.tareas[0].fecha, '2026-12-28');
});

test('reconoce el fuero del expediente y el trámite ya cargado', () => {
  const e = { tipo: 'judicial' as const, tipo_proceso: null, fuero: null, organismo: null };
  assert.equal(procesoDe(e), 'civil');
  assert.equal(procesoDe({ ...e, organismo: 'Juzgado del Trabajo N.º 1' }), 'laboral');
  assert.equal(procesoDe({ ...e, organismo: 'Cámara de Apelaciones Civil, Comercial y del Trabajo' }), 'civil');
  assert.equal(procesoDe({ ...e, tipo_proceso: 'ejecutivo' }), 'ejecutivo');
  assert.equal(procesoDe({ ...e, tipo: 'administrativo', organismo: 'Ministerio de Trabajo' }), 'administrativo');
  // El fuero elegido queda en el expediente y la próxima vez se reconoce solo.
  for (const p of ['civil', 'ejecutivo', 'laboral', 'contencioso'] as const) {
    assert.equal(procesoDe({ ...e, organismo: 'Juzgado Civil y del Trabajo', ...datosDeProceso(p) }), p);
  }
  const demanda = tiposDe('civil').find((t) => t.id === 'demanda')!;
  assert.equal(respuestasDe(demanda, 'civil')[respuestaInicial(demanda, 'civil', 'sumarisimo')].texto, 'Sumarísimo');
  assert.equal(respuestaInicial(demanda, 'civil', null), 0);
  const contenciosa = tiposDe('contencioso').find((t) => t.id === 'demanda')!;
  assert.equal(procesoDe({ ...e, tipo_proceso: 'contencioso_sumario' }), 'contencioso');
  assert.equal(respuestaInicial(contenciosa, 'contencioso', 'contencioso_sumario'), 1);
});

test('la sentencia de alimentos se apela en 5 días, y la carátula la deja elegida', () => {
  const sentencia = tiposDe('civil').find((t) => t.id === 'sentencia')!;
  const inicial = (caratula: string) => respuestasDe(sentencia, 'civil')[respuestaInicial(sentencia, 'civil', 'ordinario', caratula)].texto;
  assert.equal(inicial('Actora c/ Demandado s/ Alimentos'), 'Primera instancia, alimentos');
  assert.equal(inicial('Actora c/ Demandado s/ cuota alimentaria'), 'Primera instancia, alimentos');
  assert.equal(inicial('Fábrica de Alimentación S.A. c/ Demandada s/ cobro'), 'Primera instancia');
  const p = propuesta('civil', 'sentencia', { respuesta: 2 });
  assert.equal(p.vencimientos[0].plazo_dias, 5);
  assert.ok(p.avisos.some((a) => a.includes('2734/20') && a.includes('art. 543')));
  // En la de 15 días se avisa, por si la carátula no lo dice.
  assert.ok(propuesta('civil', 'sentencia').avisos.some((a) => a.includes('alimentos')));
  // El incidente (aumento, disminución, cese) sigue en 6, con el aviso de contar 5.
  const incidente = propuesta('civil', 'resolucion', { opcion: 1, caratula: 'Actora c/ Demandado s/ incidente de aumento de cuota alimentaria' });
  assert.equal(incidente.vencimientos[0].plazo_dias, 6);
  assert.ok(incidente.avisos.some((a) => a.includes('contá 5')));
  assert.ok(!propuesta('civil', 'resolucion', { opcion: 1 }).avisos.some((a) => a.includes('contá 5')));
});

test('el escrito cita la norma del plazo elegido, no la del modelo', () => {
  const m = MODELOS.find((x) => x.id === 'apelacion-definitiva')!;
  const texto = (regla: string) => rellenar(m, valoresDesdeCedula(m, '12/04/2027', regla)).cuerpo;
  assert.match(texto('lab-apelacion-definitiva'), /\(Ley 147 \(TDF\), art\. 646\)/);
  assert.match(texto('cedula'), /\(plazo fijado en la cédula\)/);
  assert.match(texto('a-mano'), /\[completar: norma del plazo\]/);
  assert.match(texto('lab-apelacion-definitiva'), /contra la sentencia \[completar: fecha y contenido\], notificada el 12\/04\/2027/);
});

test('la notificación queda en el historial con lo que se eligió', () => {
  const t = tiposDe('civil').find((x) => x.id === 'traslado')!;
  assert.deepEqual(movimientoDe(t, respuestasDe(t, 'civil')[2], true, 'civil'), {
    titulo: 'Traslado de un escrito o de documentos: excepciones previas', descripcion: 'Notificación electrónica.',
  });
});

test('el análisis empieza con lo que ya dice la cédula', () => {
  const p = propuesta('laboral', 'demanda', { notificacion: '2026-12-14', hoy: '2026-12-30' });
  const datos = { titulo: 'Traslado de una demanda: por escrito, en un plazo', notificacion: '2026-12-14', electronica: false, caratula: 'Actora c/ Empresa s/ despido', numero: '100', organismo: 'Juzgado del Trabajo', vencimientos: p.vencimientos };
  assert.equal(
    relatoDeCedula({ ...datos, rol: 'demandada' }),
    [
      'Llegó una cédula. Traslado de una demanda: por escrito, en un plazo.',
      'Se notificó el 14/12/2026, en papel.',
      'Es en «Actora c/ Empresa s/ despido», expediente 100, Juzgado del Trabajo.',
      'El cliente es la parte demandada.',
      'Ya está agendado: Contestar la demanda, el 12/02/2027 (Ley 147 (TDF), art. 431.1).',
    ].join('\n'),
  );
  assert.doesNotMatch(relatoDeCedula({ ...datos, rol: null, numero: null, organismo: null }), /null|El cliente/);
});

test('la regla que se leyó en la cédula queda elegida en la pantalla', () => {
  const u = ubicarRegla('laboral', 'lab-apelacion-definitiva')!;
  const tipo = tiposDe('laboral').find((t) => t.id === u.tipoId)!;
  assert.equal(respuestasDe(tipo, 'laboral')[u.respuesta].opciones[u.opcion].reglaId, 'lab-apelacion-definitiva');
  assert.equal(ubicarRegla('administrativo', 'civ-traslado'), null);
  assert.equal(procesoDeLaRegla(buscarRegla('eje-excepciones')!), 'ejecutivo');
});

test('en otra provincia el plazo elegido va con sus tareas y su calendario', () => {
  const { regla, regimen } = buscarPlazo('cba-contestacion-ordinario')!;
  const resultado = calcularPlazo({ notificacion: '2027-02-02', dias: regla.dias, regimen });
  const p = proponerPlazo({
    regimen,
    regla,
    titulo: regla.titulo,
    calculado: { fecha: resultado.vencimiento, plazo_dias: regla.dias, tipo_dias: regla.tipoDias, norma: regla.fuente.norma },
    resultado,
    hoy: '2027-02-03',
  });
  assert.equal(p.vencimientos[0].fecha, resultado.vencimiento);
  assert.equal(p.tareas[1].fecha, resultado.recorrido.find((d) => d.numero === regla.dias - 3)!.fecha);
});

test('electrónica en otra provincia: la regla de la provincia o, si no está cargada, que falta', () => {
  const { regla, regimen } = buscarPlazo('cba-contestacion-ordinario')!;
  const resultado = calcularPlazo({ notificacion: '2027-02-02', dias: regla.dias, regimen });
  const calculado = { fecha: resultado.vencimiento, plazo_dias: regla.dias, tipo_dias: regla.tipoDias, norma: regla.fuente.norma };
  const con = (avisos: string[]) => proponerPlazo({ regimen, regla, titulo: regla.titulo, calculado, resultado: { ...resultado, avisos }, electronica: true, hoy: '2027-02-03' }).avisos;
  assert.ok(con(resultado.avisos).some((a) => a.includes('1103')));
  assert.ok(!con(resultado.avisos).includes(AVISO_ELECTRONICA_DE_OTRA));
  assert.ok(con([]).includes(AVISO_ELECTRONICA_DE_OTRA));
});

test('Tierra del Fuego: el aviso de la electrónica sin regla queda solo para la vía administrativa', () => {
  const avisos = (proceso: Proceso, tipo: string) => propuesta(proceso, tipo, { electronica: true, dias: 5 }).avisos;
  assert.ok(!avisos('civil', 'resolucion').includes(AVISO_ELECTRONICA_DE_OTRA));
  assert.ok(avisos('administrativo', 'acto').includes(AVISO_ELECTRONICA_DE_OTRA));
});
