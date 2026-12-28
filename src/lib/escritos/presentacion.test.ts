import assert from 'node:assert/strict';
import { test } from 'node:test';

import { APODERADO, CON_PATROCINIO, encabezado, lector, PODER_PRESENTADO, testigosDe, componer, pruebaOfrecida, type Valores } from './bloques';
import { armarDemanda, CAMPOS, DEMANDA_ALIMENTOS, seleccionPropuesta } from './demanda-alimentos';
import { MODELOS } from './modelos';
import { ESCRITOS_POR_BLOQUES, PLANTILLAS_REEMPLAZADAS, porBloquesDe } from './por-bloques';
import { ESCRITOS } from './catalogo';

const HOY = '2026-12-28';
/** Datos inventados. */
const PARTES: Valores = {
  cliente: 'Progenitora A', documento: '10.000.001', domicilio_real: 'Calle Uno 100', otra_parte: 'Progenitor B', domicilio_otra: 'Calle Dos 200',
  letrado: 'Letrada C', matricula: 'Matrícula N.º 100 (Colegio)', domicilio: 'Calle Tres 300', domicilio_electronico: 'letrada.c',
};
const dato = (v: Valores) => lector(v, { campos: new Map(CAMPOS.map((c) => [c.clave, c])), montos: new Set(), derivados: {} });
const escribir = (texto: string, v: Valores) => componer(texto, dato(v)).map((p) => p.texto).join('');
const alimentos = (v: Valores) => armarDemanda({ ...PARTES, hijo: 'Niña Uno', hijo_como: 'la niña', ...v }, seleccionPropuesta(v, HOY), HOY).cuerpo;

test('con patrocinio va el domicilio electrónico solo si está, y la matrícula no se repite', () => {
  assert.equal(
    escribir(encabezado(PARTES), PARTES),
    'Progenitora A, DNI 10.000.001, con domicilio real en Calle Uno 100, con el patrocinio de Letrada C (matrícula N.º 100, Colegio) y domicilio constituido en Calle Tres 300 y domicilio electrónico en letrada.c, se presenta y dice:',
  );
  const sin = { ...PARTES, domicilio_electronico: '', matricula: '000' };
  assert.match(escribir(encabezado(sin), sin), /\(matrícula 000\) y domicilio constituido en Calle Tres 300, se presenta/);
});

test('como apoderado se presenta el abogado, con el poder', () => {
  const v = { ...PARTES, presentacion: APODERADO };
  assert.match(
    escribir(encabezado(v), v),
    /^Letrada C \(matrícula N\.º 100, Colegio\), con domicilio constituido en .* se presenta en representación de Progenitora A, DNI .*, según el poder que se acompaña \(art\. 65 de la Ley 147\), y dice:$/,
  );
  assert.match(alimentos({ presentacion: APODERADO }), /En nombre de Progenitora A, promueve demanda[^]*Documental: poder; partida de nacimiento/);
  assert.doesNotMatch(alimentos({ presentacion: CON_PATROCINIO }), /poder;|En nombre de/);
  const ya = { ...PARTES, presentacion: PODER_PRESENTADO };
  assert.match(escribir(encabezado(ya), ya), /según el poder ya presentado/);
  assert.match(pruebaOfrecida(ya, ['partida'])[0], /^Documental: partida\.$/);
});

test('todos los escritos de una sola parte ofrecen presentarse como apoderado', () => {
  for (const e of ESCRITOS_POR_BLOQUES) {
    const campo = e.campos.find((c) => c.clave === 'presentacion');
    if (e.modelo === 'viaje-nota' || e.modelo === 'divorcio-conjunto-bloques') {
      assert.equal(campo, undefined);
      continue;
    }
    for (const presentacion of campo!.opciones!) {
      const todos = Object.fromEntries(e.bloques.map((b) => [b.id, true]));
      const t = e.armar({ ...PARTES, presentacion }, todos as never);
      const con = presentacion !== CON_PATROCINIO;
      assert.equal(/en representación de Progenitora A/.test(t.cuerpo), con, e.modelo);
      assert.equal(/poder que se acompaña/.test(t.cuerpo), presentacion === APODERADO, e.modelo);
      assert.equal(/(Documental|Se acompaña): poder[;.]/.test(t.cuerpo), presentacion === APODERADO, e.modelo);
      assert.match(t.cuerpo, /domicilio electrónico en letrada\.c/, e.modelo);
      for (const r of t.renglones) for (const p of r.partes) if (p.tipo === 'norma') assert.ok(e.normas[p.norma], p.norma);
    }
  }
  const divorcio = ESCRITOS_POR_BLOQUES.find((e) => e.modelo === 'divorcio-demanda-bloques')!;
  assert.ok(divorcio.avisos({ presentacion: APODERADO }, {}, HOY).some((a) => /facultades expresas/.test(a.texto)));
});

test('si la otra parte no aporta nada, no se pide ni se ofrece prueba', () => {
  const v = { aporta: 'No aporta nada', aporte_desde: 'desde marzo de 2026', prueba_aporte: 'los comprobantes de transferencia' };
  const t = alimentos(v);
  assert.match(t, /Progenitor B no aporta nada desde marzo de 2026\. Si sostiene que pagó, le corresponde probarlo \(art\. 894, inc\. a, del mismo Código\)\. Que la niña/);
  assert.doesNotMatch(t, /comprobantes de transferencia/);
  assert.match(alimentos({ ...v, aporte_desde: '' }), /no aporta nada\. Si sostiene/);
  assert.equal(DEMANDA_ALIMENTOS.campoVisible(CAMPOS.find((c) => c.clave === 'prueba_aporte')!, v), false);
});

test('si aporta una parte, los comprobantes son optativos', () => {
  const v = { aporta: 'Aporta una parte', aporte_monto: '100000', aporte_desde: 'marzo de 2026' };
  assert.match(alimentos(v), /aporta solo \$ 100\.000 por mes desde marzo de 2026\. Que la niña/);
  assert.match(alimentos({ ...v, prueba_aporte: 'los comprobantes de transferencia' }), /marzo de 2026, según surge de los comprobantes de transferencia\. Que[^]*Documental: .*comprobantes de transferencia/);
});

test('los testigos y los informes no arrastran lo que ya dice la frase', () => {
  assert.deepEqual(testigosDe({ testigos: 'Testigo D, Calle Cuatro 400; y\ny Testigo E, Calle Cinco 500.\n' }), ['Testigo D, Calle Cuatro 400', 'Testigo E, Calle Cinco 500']);
  assert.match(alimentos({ oficio_a: 'su empleador', otra_como: 'el demandado' }), /oficio a su empleador para que informe los ingresos del demandado\./);
  assert.match(alimentos({ oficio_a: 'su empleador', oficio_sobre: 'el sueldo neto' }), /para que informe el sueldo neto\./);
  const t = alimentos({ oficio_a: 'su empleador, para que remita los recibos de sueldo' });
  assert.match(t, /oficio a su empleador, para que remita los recibos de sueldo\./);
  assert.equal(t.match(/para que remita/g)!.length, 1);
});

test('el tema con escrito preparado reemplaza a las plantillas generales', () => {
  for (const id of PLANTILLAS_REEMPLAZADAS) assert.ok(ESCRITOS.some((e) => e.id === id) || MODELOS.some((m) => m.id === id), id);
  assert.equal(porBloquesDe({ titulo: 'Reclamo de alimentos para la hija', materia: 'Familia' })[0].modelo, 'alim-demanda-bloques');
  assert.deepEqual(porBloquesDe({ titulo: 'Despido sin causa', materia: 'Laboral' }), []);
});
