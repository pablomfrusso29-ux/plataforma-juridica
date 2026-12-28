import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Valores } from './bloques';
import { adaptar, armarDemanda, avisosDeLaDemanda, BLOQUES, CAMPOS, DEMANDA_CUIDADO, esDeCuidado, NORMAS, seleccionPropuesta, type Seleccion } from './demanda-cuidado';
import { ESCRITOS_POR_BLOQUES } from './por-bloques';

const HOY = '2026-12-28';
/** Caso inventado. */
const CASO: Valores = {
  cliente: 'Progenitora A', documento: '10.000.001', domicilio_real: 'Calle Uno 100', otra_parte: 'Progenitor B', domicilio_otra: 'Calle Dos 200',
  convivencia: 'Estuvieron casados', separados_desde: 'marzo de 2026', letrado: 'Letrada C', matricula: '000', domicilio: 'Calle Tres 300',
  hijos: 'Niña Ejemplo, DNI 50.000.001, de 9 años', hijos_como: 'la hija', ciudad: 'Ushuaia', mediacion_fecha: '05/10/2026', mediacion_fin: 'sin acuerdo el 02/11/2026',
  vive_con: 'Quien demanda', vive_domicilio: 'Calle Uno 100', rutina: 'Su madre la lleva a la escuela.', ve_al_otro: 'Tienen contacto', ve_dias: 'los sábados', sin_contacto: 'agosto de 2026', prueba_actual: 'las constancias de la escuela',
  reside_con: 'Quien demanda', com_razones: 'viven cerca', prueba_com: 'los domicilios', alt_periodo: 'una semana', alt_razones: 'ya funciona así', prueba_alt: 'los mensajes', alt_fechas: 'por mitades',
  uni_hechos: 'el 3 de mayo la dejó sola', prueba_uni: 'el informe de la escuela', reg_dias: 'los martes de 17 a 20', reg_fechas: 'por mitades', reg_medio: 'videollamada, a las 19', reg_traslado: 'su padre, en la casa de la madre',
  aco_plazo: 'tres meses', aco_quien: 'la abuela paterna', aco_hechos: 'hace un año que no se ven', prueba_aco: 'el informe profesional',
  inc_origen: 'el convenio homologado', inc_fecha: '01/03/2026', inc_veces: 'el 3 y el 10 de octubre', prueba_inc: 'los mensajes de esas fechas', inc_medida: 'que se recuperen los días perdidos',
  pro_que: 'el régimen propuesto', pro_urgencia: 'lleva tres meses sin verlo', prueba_pro: 'los mensajes', oficio_a: 'la escuela', oficio_sobre: 'quién la retira', testigos: 'Testigo D', testigos_sobre: 'la rutina',
};
const COMBINACIONES = Array.from({ length: 2 ** BLOQUES.length }, (_, n) => Object.fromEntries(BLOQUES.map((b, i) => [b.id, !!(n & (1 << i))])) as Seleccion)
  // Las tres formas de cuidado se excluyen.
  .filter((s) => Number(s.com) + Number(s.alt) + Number(s.uni) <= 1);
const NADA = COMBINACIONES[0];
const con = (...ids: (keyof Seleccion)[]): Seleccion => ({ ...NADA, ...Object.fromEntries(ids.map((i) => [i, true])) });

test('con todos los datos no queda nada por completar ni restos de la plantilla', () => {
  assert.equal(COMBINACIONES.length, 64);
  for (const s of COMBINACIONES)
    for (const hijos_como of ['el hijo', 'las hijas'])
      for (const extra of [{}, { convivencia: 'No convivieron', ve_al_otro: 'No tienen contacto' }] as Valores[]) {
        const r = armarDemanda({ ...CASO, ...extra, hijos_como }, s);
        assert.deepEqual(r.faltan, []);
        assert.doesNotMatch(r.cuerpo, /[{}[\]|]|undefined|completar|\b(de|a) el |\.\.|,,| {2}/);
      }
});

test('todo campo obligatorio se usa, y todo faltante tiene su campo', () => {
  const usados = new Set<string>();
  for (const s of COMBINACIONES)
    for (const v of [{}, { convivencia: 'Estuvieron casados', ve_al_otro: 'Tienen contacto', oficio_a: 'x', testigos: 'x' }, { ve_al_otro: 'No tienen contacto' }, { vive_con: 'Quien demanda' }] as Valores[])
      for (const f of armarDemanda(v, s).faltan) usados.add(f);
  assert.deepEqual([...usados].filter((f) => !CAMPOS.some((c) => c.clave === f)), []);
  assert.deepEqual(CAMPOS.filter((c) => !/opcional|Cómo te presentás/.test(c.etiqueta) && !usados.has(c.clave)).map((c) => c.clave), []);
});

test('solo cita normas de la lista cotejada', () => {
  for (const convivencia of ['Estuvieron casados', 'No convivieron'])
    for (const p of COMBINACIONES.flatMap((s) => armarDemanda({ ...CASO, convivencia }, s).renglones.flatMap((r) => r.partes))) {
      if (p.tipo === 'texto') assert.doesNotMatch(p.texto, /\barts?\./);
      if (p.tipo !== 'norma') continue;
      const n = NORMAS[p.norma];
      assert.ok(p.texto.startsWith(`art. ${n.ccyc ?? Number(n.ley!.articulo.slice(-3))}`), `${p.texto} no es ${p.norma}`);
    }
});

test('las formas de cuidado se reemplazan y el alternado saca el régimen', () => {
  const p = seleccionPropuesta(CASO);
  assert.deepEqual([p.com, p.alt, p.uni, p.reg], [true, false, false, true]);
  const alt = seleccionPropuesta(CASO, HOY, { alt: true });
  assert.deepEqual([alt.com, alt.reg], [false, false]);
  assert.equal(seleccionPropuesta(CASO, HOY, { uni: true }).reg, true);
  assert.deepEqual(DEMANDA_CUIDADO.excluye!.uni, ['com', 'alt']);
});

test('la comunicación es con quien no tiene la residencia principal', () => {
  const v = { ...CASO, reside_con: 'El otro progenitor' };
  assert.match(armarDemanda(v, con('com', 'reg')).cuerpo, /que esté con Progenitora A los martes/);
  assert.match(armarDemanda(v, con('uni', 'reg')).cuerpo, /Progenitor B tiene el derecho y el deber[^]*que esté con Progenitor B los martes/);
  assert.match(armarDemanda({ ...CASO, vive_con: 'El otro progenitor' }, con('reg')).cuerpo, /que esté con Progenitora A los martes/);
});

test('el objeto, la sumilla y el petitorio siguen lo elegido', () => {
  const soloReg = armarDemanda(CASO, con('reg'));
  assert.equal(soloReg.sumilla, 'DEMANDA POR RÉGIMEN DE COMUNICACIÓN. OFRECE PRUEBA.');
  assert.match(soloReg.cuerpo, /para que se fije el régimen de comunicación de la hija\./);
  assert.doesNotMatch(soloReg.cuerpo, /Se fije el cuidado/);
  const inc = armarDemanda(CASO, con('inc'));
  assert.equal(inc.sumilla, 'PROMUEVE DEMANDA. PIDE MEDIDAS POR INCUMPLIMIENTO. OFRECE PRUEBA.');
  assert.match(armarDemanda({ ...CASO, convivencia: 'No convivieron' }, con('reg', 'pro')).cuerpo, /art\. 260 de la Ley provincial 147/);
});

test('concuerda con varios hijos', () => {
  const r = armarDemanda({ ...CASO, hijos_como: 'los hijos' }, con('com', 'reg')).cuerpo;
  assert.match(r, /Hoy los hijos viven con/);
  assert.match(r, /que estén con Progenitor B[^]*se comunicarán por[^]*Los buscará y los llevará/);
  assert.match(r, /que los hijos sean oídos/);
});

test('avisa lo que no corresponde', () => {
  const textos = (v: Valores, s: Seleccion = seleccionPropuesta(v)) => avisosDeLaDemanda(v, s, HOY).map((a) => a.texto).join('\n');
  assert.equal(textos(CASO), '');
  assert.match(textos(CASO, NADA), /Falta elegir/);
  assert.match(textos(CASO, con('alt', 'reg')), /no hace falta/);
  assert.match(textos({ ...CASO, prohibicion: 'Sí' }), /prohibición de contacto/);
  assert.match(textos({ ...CASO, vive_con: 'El otro progenitor' }, con('uni')), /centro de vida actual/);
  assert.match(textos({ ...CASO, mediacion_fin: '' }, con('reg', 'pro')), /se puede pedir antes/);
});

test('toma los datos del hijo de los otros escritos', () => {
  const v = adaptar({ hijo: 'Niña Ejemplo', hijo_dni: '50.000.001', hijo_como: 'la niña', nacimiento: '01/01/2015' });
  assert.match(v.hijos, /^Niña Ejemplo, DNI 50\.000\.001, de \d+ años$/);
  assert.equal(v.hijos_como, 'la hija');
  assert.equal(adaptar({ hijos: 'x' }).hijos, 'x');
  const modelos: string[] = ESCRITOS_POR_BLOQUES.map((e) => e.modelo);
  for (const m of DEMANDA_CUIDADO.tomaDatosDe!) assert.ok(modelos.includes(m), m);
  assert.ok(esDeCuidado({ titulo: 'Régimen de comunicación', materia: null }));
  assert.ok(!esDeCuidado({ titulo: 'Alimentos', materia: 'Familia' }));
});

test('de una demanda de alimentos con varios hijos toma solo a los menores', () => {
  const otro = { cuantos: 'Dos', hijo: 'Joven Uno', hijo_como: 'el joven', nacimiento: '01/01/2000', hijo_2: 'Niña Dos', hijo_dni_2: '50.000.002', hijo_como_2: 'la niña' };
  assert.equal(adaptar(otro).hijos, 'Niña Dos, DNI 50.000.002');
  assert.equal(adaptar(otro).hijos_como, 'la hija');
});
