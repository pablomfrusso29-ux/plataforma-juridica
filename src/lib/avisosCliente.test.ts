import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  aQuienAvisar,
  armarAviso,
  cuidadosDelCliente,
  documentosDelAnalisis,
  envioPara,
  esCasoProtegido,
  esDelicado,
  FALTA,
  medioDelCaso,
  MENSAJE_NEUTRO,
  plazosDelHecho,
  propuestaDeAviso,
  proximaAudiencia,
  responder,
  saludo,
  type CasoParaAvisar,
} from './avisosCliente';
import type { AvisoCliente, TipoMovimiento } from './tipos';

// Partes y casos inventados.
const HOY = '2026-12-14';
type Mov = CasoParaAvisar['expedientes'][number]['movimientos'][number];
const mov = (id: string, fecha: string, tipo: TipoMovimiento, titulo: string, descripcion: string | null = null): Mov => ({
  id,
  fecha,
  tipo,
  titulo,
  descripcion,
  created_at: `${fecha}T12:00:00-03:00`,
});
const aviso = (fecha: string, mas: Partial<AvisoCliente> = {}): AvisoCliente => ({
  id: 'av',
  caso_id: 'c',
  clase: 'movimiento',
  hecho: null,
  estado: 'mandado',
  texto: 'Hola.',
  created_at: `${fecha}T15:00:00-03:00`,
  ...mas,
});
function caso(movimientos: Mov[], mas: Partial<CasoParaAvisar> = {}, tipo: 'judicial' | 'administrativo' = 'judicial'): CasoParaAvisar {
  return {
    id: 'c', user_id: 'u', cliente_id: 'k', consulta_id: null, titulo: 'Filtraciones desde la terraza', materia: 'Civil', contraparte: null,
    descripcion: null, etapa: 'tramite', tipo: 'juicio', paso: 'prueba', pasos_hechos: [], resultado: null, resultado_detalle: null,
    fecha_inicio: '2026-10-01', fecha_cierre: null, created_at: '', updated_at: '', medio_aviso: null, medio_aviso_detalle: null,
    clientes: { nombre: 'Consorcio de un edificio', tipo: 'empresa', telefono: '2901 555555' },
    expedientes: [{ id: 'e', tipo, estado: 'activo', jurisdiccion: 'tdf', movimientos }],
    vencimientos: [], problemas: [], escritos: [], avisos_cliente: [],
    ...mas,
  };
}
const venc = (titulo: string, fecha: string, mas = {}) => ({ id: titulo, titulo, fecha, movimiento_id: null, norma: null, cumplido: false, ...mas });
const mensaje = (c: CasoParaAvisar) => armarAviso(c, propuestaDeAviso(c, HOY)!, HOY);

test('un escrito presentado se avisa, con la feria que viene', () => {
  const c = caso([mov('1', HOY, 'escrito_propio', 'Contestación de demanda', 'Ojo: falta la firma')]);
  assert.equal(propuestaDeAviso(c, HOY)?.clase, 'movimiento');
  const t = mensaje(c);
  assert.match(t, /^Hola\. Hoy contestamos la demanda\./);
  assert.match(t, /Del 17 de diciembre al 31 de enero de 2027 hay feria judicial/);
  assert.doesNotMatch(t, /firma/, 'la descripción es interna');
  // La feria es judicial: no va en un trámite administrativo.
  assert.doesNotMatch(mensaje(caso([mov('1', HOY, 'escrito_propio', 'Recurso jerárquico')], {}, 'administrativo')), /feria/);
});

test('lo que ya se avisó, o se prefirió no avisar, no vuelve', () => {
  const m = [mov('1', HOY, 'cedula', 'Traslado de un escrito')];
  assert.equal(propuestaDeAviso(caso(m, { avisos_cliente: [aviso(HOY)] }), HOY), null);
  assert.equal(propuestaDeAviso(caso(m, { avisos_cliente: [aviso(HOY, { estado: 'omitido', texto: null, hecho: 'm-1' })] }), HOY), null);
  // Un aviso anterior al movimiento no cuenta, y contestar otra pregunta tampoco.
  assert.ok(propuestaDeAviso(caso(m, { avisos_cliente: [aviso('2026-12-10')] }), HOY));
  assert.ok(propuestaDeAviso(caso(m, { avisos_cliente: [aviso(HOY, { clase: 'respuesta' })] }), HOY));
  assert.equal(propuestaDeAviso(caso(m, { avisos_cliente: [aviso(HOY, { clase: 'respuesta', hecho: 'm-1' })] }), HOY), null);
});

test('las notas, lo futuro y lo viejo no son novedad', () => {
  assert.equal(propuestaDeAviso(caso([mov('1', HOY, 'nota', 'Llamar al perito')]), HOY), null);
  assert.equal(propuestaDeAviso(caso([mov('1', '2026-12-20', 'audiencia', 'Audiencia preliminar')]), HOY), null);
  assert.equal(propuestaDeAviso(caso([mov('1', '2026-12-05', 'cedula', 'Traslado')]), HOY), null);
});

test('sin novedades: a los 15 días del último movimiento o aviso', () => {
  const m = [mov('1', '2026-11-16', 'escrito_propio', 'Recurso de reconsideración')];
  const c = caso(m, {}, 'administrativo');
  assert.deepEqual([propuestaDeAviso(c, HOY)?.clase, propuestaDeAviso(c, HOY)?.titulo], ['sin_novedades', '28 días sin movimientos']);
  assert.match(mensaje(c), /lo último fue el 16 de noviembre, cuando presentamos el recurso de reconsideración/);
  assert.ok(propuestaDeAviso(caso(m, { avisos_cliente: [aviso('2026-11-29')] }), HOY));
  assert.equal(propuestaDeAviso(caso(m, { avisos_cliente: [aviso('2026-11-30')] }), HOY), null);
  assert.equal(propuestaDeAviso(caso([]), HOY), null, 'sin nada hecho no hay qué contar');
});

test('una sentencia o un rechazo se hablan antes', () => {
  assert.ok(esDelicado({ tipo: 'cedula', titulo: 'Una sentencia: primera instancia' }));
  assert.ok(esDelicado({ tipo: 'resolucion', titulo: 'Resolución 10/26' }));
  assert.ok(!esDelicado({ tipo: 'escrito_propio', titulo: 'Apelación de sentencia' }));
  assert.ok(!esDelicado({ tipo: 'cedula', titulo: 'Traslado de un escrito' }));
  const c = caso([mov('1', '2026-12-11', 'cedula', 'Una sentencia'), mov('2', HOY, 'escrito_propio', 'Acompaña documentos')], {
    vencimientos: [venc('Apelar la sentencia', '2027-02-04', { movimiento_id: '1', norma: 'Ley 147, art. 646' })],
  });
  const p = propuestaDeAviso(c, HOY)!;
  assert.deepEqual([p.clase, p.hecho?.clave], ['delicado', 'm-1'], 'aunque no sea lo último');
  assert.equal(plazosDelHecho(c, p.hecho!).length, 1);
  assert.match(mensaje(c), /Como te conté por teléfono, el 11 de diciembre nos notificaron/);
  assert.doesNotMatch(mensaje(c), /febrero/, 'el vencimiento no va en el mensaje');
});

test('violencia familiar: sin medio acordado no hay mensaje', () => {
  const m = [mov('1', HOY, 'escrito_propio', 'Demanda')];
  for (const titulo of ['Violencia familiar', 'Exclusión del hogar', 'Prohibición de acercamiento', 'Medidas de protección']) {
    const c = caso(m, { titulo });
    assert.ok(esCasoProtegido(c), titulo);
    assert.equal(propuestaDeAviso(c, HOY)?.clase, 'apagado');
    assert.equal(mensaje(c), '');
    assert.equal(envioPara(c, 'Hola'), null);
  }
  assert.ok(esCasoProtegido(caso(m, { problemas: [{ titulo: 'Violencia de género', documentos: null, problema_escritos: [] }] })));
  const divorcio = { titulo: 'Divorcio', hechos: 'Hay una denuncia por violencia de género.', documentos: null, problema_escritos: [] };
  assert.equal(medioDelCaso(caso(m, { titulo: 'Divorcio', problemas: [divorcio] })), 'apagado', 'lo dicen los hechos');
  assert.ok(!esCasoProtegido(caso(m, { titulo: 'Violencia laboral' })));
  assert.equal(medioDelCaso(caso(m)), 'whatsapp');
});

test('el contacto directo respeta todos los casos del cliente', () => {
  const comun = caso([], { id: 'a' });
  const falta = caso([], { id: 'b', titulo: 'Violencia familiar', etapa: 'cerrado' });
  const siempre = caso([], { id: 'c', titulo: 'Violencia familiar', medio_aviso: 'whatsapp' });
  const persona = caso([], { id: 'd', medio_aviso: 'persona' });
  const ids = (r: ReturnType<typeof cuidadosDelCliente<CasoParaAvisar>>) => [r.porAcordar.map((c) => c.id), r.acordados.map((c) => c.id), r.consulta];
  assert.deepEqual(ids(cuidadosDelCliente([comun, siempre], [{ titulo: 'Choque', hechos: null }])), [[], [], false]);
  assert.deepEqual(ids(cuidadosDelCliente([comun, falta, siempre, persona], [])), [['b'], ['d'], false]);
  assert.ok(cuidadosDelCliente([comun], [{ titulo: 'Divorcio', hechos: 'Denunció violencia de género.' }]).consulta);
});

test('cada medio acordado', () => {
  const con = (medio_aviso: CasoParaAvisar['medio_aviso'], medio_aviso_detalle: string | null = null) =>
    caso([], { titulo: 'Violencia familiar', medio_aviso, medio_aviso_detalle });
  assert.deepEqual(
    ['persona', 'llamada'].map((m) => envioPara(con(m as 'persona'), 'Hola.')?.modo),
    ['contar', 'contar'],
  );
  const otro = envioPara(con('otro', '2901 444444'), 'Hola. Salió la sentencia.');
  assert.ok(otro?.modo === 'whatsapp' && otro.texto === MENSAJE_NEUTRO && otro.telefono === '2901 444444');
  const wa = envioPara(con('whatsapp'), 'Hola.');
  assert.ok(wa?.modo === 'whatsapp' && wa.telefono === '2901 555555' && wa.texto === 'Hola.');
  assert.equal(envioPara(con('persona'), 'Hola. Como te conté por teléfono, hoy pasó algo. Si dudás, escribime.')?.texto, 'Hola. Hoy pasó algo. Si dudás, preguntame.');
});

test('el orden: lo delicado, las novedades, sin novedades y los apagados', () => {
  const a = caso([mov('1', HOY, 'escrito_propio', 'Demanda')], { id: 'a' });
  const b = caso([mov('2', '2026-11-01', 'escrito_propio', 'Demanda')], { id: 'b' });
  const c = caso([mov('3', HOY, 'resolucion', 'Resolución')], { id: 'c' });
  const d = caso([], { id: 'd', titulo: 'Violencia familiar' });
  assert.deepEqual(aQuienAvisar([d, b, a, c, caso([])], HOY).map((x) => x.caso.id), ['c', 'a', 'b', 'd']);
});

test('un escrito presentado sin expediente también se avisa', () => {
  const c = caso([], { expedientes: [], escritos: [{ id: 'x', titulo: 'Carta documento', presentado_el: HOY, presentado_en: null }] });
  assert.equal(propuestaDeAviso(c, HOY)?.hecho?.clave, 'p-x');
  assert.match(mensaje(c), /presentamos un escrito: «Carta documento»/);
});

test('el saludo usa el nombre solo si se reconoce', () => {
  const de = (nombre: string, tipo: 'persona' | 'empresa' = 'persona') => saludo({ nombre, tipo });
  assert.equal(de('Ana Ejemplo'), 'Hola, Ana.');
  assert.equal(de('EJEMPLO, ANA MARÍA'), 'Hola, Ana.');
  for (const n of ['EJEMPLO ANA', 'EJEMPLO: conductora']) assert.equal(de(n), 'Hola.', n);
  assert.equal(de('Comercio SRL', 'empresa'), 'Hola.');
});

const nada = { quePaso: '', documentos: [], tieneQueIr: null };

test('respuestas: novedades y cuánto falta, sin prometer fechas', () => {
  const c = caso([mov('1', '2026-12-10', 'audiencia', 'Audiencia preliminar')], { vencimientos: [venc('Ir a la audiencia, 10:00', '2027-02-25')] });
  const n = responder(c, 'novedades', nada, HOY);
  assert.match(n.texto, /Lo último fue el 10 de diciembre, cuando fue la audiencia\.\n\nLo próximo es la audiencia, el jueves 25 de febrero a las 10:00/);
  assert.equal(n.hecho?.clave, 'm-1');
  const f = responder(c, 'cuanto_falta', nada, HOY).texto;
  assert.match(f, /en esta etapa: prueba\. Después viene: sentencia\./);
  assert.doesNotMatch(f, /ejecución/);
});

test('respuestas: lo que el caso no dice se pide antes de mandar', () => {
  const c = caso([mov('1', '2026-12-10', 'audiencia', 'Audiencia preliminar')], { vencimientos: [venc('Ir a la audiencia, 10:00', '2027-02-25')] });
  for (const id of ['que_paso', 'documentos', 'tengo_que_ir'] as const) {
    const r = responder(c, id, nada, HOY);
    assert.ok(r.pide && r.texto.includes(FALTA), id);
    assert.ok(!responder(c, id, { quePaso: 'No hubo acuerdo.', documentos: ['las fotos'], tieneQueIr: false }, HOY).texto.includes(FALTA), id);
  }
  assert.match(responder(c, 'que_paso', { ...nada, quePaso: 'No hubo acuerdo.' }, HOY).texto, /\(el 10 de diciembre\): no hubo acuerdo\./);
  assert.match(responder(c, 'documentos', { ...nada, documentos: ['las fotos'] }, HOY).texto, /1\. Las fotos/);
  const sin = caso([]);
  assert.match(responder(sin, 'que_paso', nada, HOY).texto, /Todavía no hubo audiencia/);
  assert.match(responder(sin, 'tengo_que_ir', nada, HOY).texto, /no hay ninguna audiencia fijada/);
});

test('la audiencia no se confunde con sus tareas ni con las cumplidas', () => {
  const vencimientos = [
    venc('Preparar la audiencia con el cliente', '2026-12-15'),
    venc('Último día para ofrecer prueba antes de la audiencia', '2026-12-16'),
    venc('Ir a la audiencia', '2026-12-17', { cumplido: true }),
    venc('Audiencia de mediación', '2026-12-29'),
  ];
  assert.deepEqual(proximaAudiencia({ vencimientos }, HOY), { fecha: '2026-12-29', hora: null });
});

test('los documentos del análisis salen de a uno', () => {
  const problemas = [{ titulo: 'x', documentos: '- Póliza.\n- Fotos del auto; presupuesto del taller\n2. Póliza', problema_escritos: [] }];
  assert.deepEqual(documentosDelAnalisis({ problemas }), ['Póliza', 'Fotos del auto', 'presupuesto del taller']);
});
