// Pedido de aumento de una cuota alimentaria ya fijada, por bloques. En Tierra del
// Fuego tramita como incidente en el mismo expediente.
//
// Lo que depende de la provincia (código procesal, mediación, plazos) está junto en
// LOCAL: para otra provincia se cambia esa parte y el resto sigue igual.
//
// Pablo leyó y aprobó los textos el 28/12/2026. Las normas se cotejaron ese día con la
// Biblioteca. Si se cambia un texto, hay que cambiar VERSION_TEXTOS y volver a pasarlo
// por su revisión.

import { leerFecha } from '../fechas';
import {
  avisosDeFechas,
  CAMPOS_PRUEBA,
  camposQueFaltan,
  deLaLey,
  delCodigo,
  hoja,
  lector,
  leerMonto,
  limpio,
  pruebaOfrecida,
  pruebaVisible,
  segunHijos,
  testigosDe,
  textoPlano,
  type Armado,
  type AvisoEscrito,
  type Bloque,
  type CampoEscrito,
  type Derivados,
  type EscritoPorBloques,
  type Grupo,
  type NormaCitada,
  type Valores,
} from './bloques';
import { hijosComo, hijosDe, hijosEnTexto, totalDeGastos } from './demanda-alimentos';

const VERSION_TEXTOS = '2026-12-28';

// --- Lo que cambia según la provincia ------------------------------------------------

const LOCAL = {
  normas: {
    l147_206: deLaLey(147, 206),
    l147_208_1: deLaLey(147, 208, '.1'),
    l147_593_1: deLaLey(147, 593, '.1'),
    l147_598_1: deLaLey(147, 598, '.1'),
    l147_598_2: deLaLey(147, 598, '.2'),
    l804_18: deLaLey(804, 18),
  },
  tramite: '[[l147_598_1|art. 598.1 de la Ley provincial 147]]',
  mediacion:
    'El formulario se presentó el {{mediacion_fecha}}. La mediación terminó {{mediacion_fin}}, según la constancia que se acompaña ([[l804_18|art. 18 de la Ley provincial 804]]).',
  desdeCuando:
    'La nueva cuota debe regir desde la notificación de este pedido ([[l147_598_2|art. 598.2 de la Ley provincial 147]]). Por eso se pide que el traslado se notifique con urgencia. La diferencia que se acumule hasta la resolución se pagará con una cuota suplementaria ([[l147_593_1|art. 593.1 de la misma ley]]).',
  prueba: 'Se ofrece la siguiente prueba ([[l147_206|art. 206 de la Ley provincial 147]]):',
  traslado: 'Se corra traslado por cinco días ([[l147_208_1|art. 208.1 de la Ley provincial 147]]).',
  avisoMediacion: 'La Ley 804 pide mediación previa en alimentos y no aclara si incluye el aumento (art. 18). Depende del juzgado: consultá su criterio antes de presentar.',
  maximoTestigos: 5,
  avisoTestigos: 'Son más de cinco testigos, que es el máximo en un incidente (art. 211.2 de la Ley 147).',
};

/** Las únicas normas que el escrito puede citar. */
export const NORMAS: Record<string, NormaCitada> = {
  ...Object.fromEntries([544, 554, 659, 660].map((n) => [`c${n}`, delCodigo(n)])),
  ...LOCAL.normas,
};

// --- Datos --------------------------------------------------------------------

export type BloqueId = 'cre' | 'inf' | 'ing' | 'tie' | 'pro';
export type Seleccion = Record<BloqueId, boolean>;
const MOTIVOS = ['cre', 'inf', 'ing', 'tie'] as const;

const SI = 'Sí';
const NO = 'No';

export const CAMPOS: CampoEscrito[] = [
  { clave: 'caratula', grupo: 'expediente', etiqueta: 'Carátula', marca: 'carátula del expediente' },
  { clave: 'numero', grupo: 'expediente', etiqueta: 'Número', marca: 'número del expediente' },

  { clave: 'cliente', grupo: 'partes', etiqueta: 'Quién reclama', marca: 'quien reclama' },
  { clave: 'documento', grupo: 'partes', etiqueta: 'DNI de quien reclama' },
  { clave: 'domicilio_real', grupo: 'partes', etiqueta: 'Domicilio real de quien reclama' },
  { clave: 'otra_parte', grupo: 'partes', etiqueta: 'El otro progenitor (nombre completo)', marca: 'el otro progenitor' },
  { clave: 'letrado', grupo: 'partes', etiqueta: 'Abogado o abogada' },
  { clave: 'matricula', grupo: 'partes', etiqueta: 'Matrícula' },
  { clave: 'domicilio', grupo: 'partes', etiqueta: 'Domicilio constituido' },

  { clave: 'hijos', grupo: 'hijos', etiqueta: 'Nombre, DNI y edad de cada uno', marca: 'nombre, DNI y edad de los hijos', ayuda: 'Ej.: Niña Ejemplo, DNI 00.000.000, de 9 años' },
  { clave: 'hijos_como', grupo: 'hijos', etiqueta: 'Cómo nombrarlos en el escrito', marca: 'el hijo o la hija', opciones: ['el hijo', 'la hija', 'los hijos', 'las hijas'] },

  { clave: 'cuota_actual', grupo: 'vigente', etiqueta: 'Cuota actual', ayuda: 'Monto o porcentaje' },
  { clave: 'vig_origen', grupo: 'vigente', etiqueta: 'Dónde se fijó', marca: 'dónde se fijó la cuota', opciones: ['sentencia', 'convenio homologado'] },
  { clave: 'vig_fecha', grupo: 'vigente', etiqueta: 'Cuándo se fijó', marca: 'fecha en que se fijó la cuota', fecha: true },
  { clave: 'vig_actualiza', grupo: 'vigente', etiqueta: '¿Se actualiza?', marca: 'si la cuota se actualiza', opciones: [NO, SI] },
  { clave: 'vig_como', grupo: 'vigente', etiqueta: 'Cómo se actualiza hoy', marca: 'cómo se actualiza hoy', ayuda: 'Ej.: una vez por año, por el índice de precios al consumidor' },
  { clave: 'edad_antes', grupo: 'vigente', etiqueta: 'Edad que tenían los hijos', marca: 'edad al fijarse la cuota', ayuda: 'Solo el número. Ej.: 4, o 4 y 7' },
  { clave: 'gastos_antes', grupo: 'vigente', etiqueta: 'Gastos mensuales en ese momento', marca: 'gastos al fijarse la cuota', ayuda: 'Si armaste acá la demanda de alimentos, viene de ahí. Revisalo.' },

  { clave: 'cuota', grupo: 'pedido', etiqueta: 'Cuota que se pide', ayuda: 'Monto o porcentaje. Lo decidís vos: la app no recomienda uno.' },
  { clave: 'actualizacion', grupo: 'pedido', etiqueta: 'Cómo se va a actualizar', marca: 'forma de actualización', ayuda: 'Ej.: cada tres meses por el índice de precios al consumidor' },

  { clave: 'hubo_mediacion', grupo: 'mediacion', etiqueta: '¿Hubo mediación por el aumento?', opciones: [NO, SI] },
  { clave: 'mediacion_fecha', grupo: 'mediacion', etiqueta: 'Cuándo se presentó el formulario', marca: 'fecha del formulario de mediación', fecha: true },
  { clave: 'mediacion_fin', grupo: 'mediacion', etiqueta: 'Cómo terminó', marca: 'cómo terminó la mediación', ayuda: 'Ej.: sin acuerdo el 02/11/2026' },

  { clave: 'edad_ahora', grupo: 'cre', etiqueta: 'Edad que tienen hoy', marca: 'edad actual', ayuda: 'Solo el número. Ej.: 7, o 7 y 10' },
  { clave: 'cambio', grupo: 'cre', etiqueta: 'Qué cambió en su vida', marca: 'cambio concreto', ayuda: 'Sigue a la edad. Ej.: empezó la escuela primaria' },
  { clave: 'gastos_ahora', grupo: 'cre', etiqueta: 'Gastos mensuales de hoy', marca: 'gastos mensuales de hoy' },
  { clave: 'prueba_cre', grupo: 'cre', etiqueta: 'Con qué se prueba', marca: 'prueba de los gastos de hoy', ayuda: 'Ej.: las facturas y la constancia de la escuela' },

  { clave: 'inf_porcentaje', grupo: 'inf', etiqueta: 'Cuánto subió el índice de precios', marca: 'porcentaje del índice de precios', ayuda: 'Desde que se fijó la cuota. Ej.: un 48%' },
  { clave: 'prueba_inf', grupo: 'inf', etiqueta: 'De dónde sale el dato', marca: 'informe del índice de precios', ayuda: 'Ej.: el informe del INDEC que se acompaña' },
  { clave: 'inf_cubre', grupo: 'inf', etiqueta: 'Qué se cubre hoy con esa cuota', marca: 'parte de los gastos que se cubre hoy', ayuda: 'Ej.: la mitad de los gastos' },

  { clave: 'ingresos_antes', grupo: 'ing', etiqueta: 'Cuánto ganaba al fijarse la cuota', marca: 'ingresos al fijarse la cuota' },
  { clave: 'ingresos', grupo: 'ing', etiqueta: 'Cuánto gana hoy, aproximadamente', marca: 'ingresos de hoy' },
  { clave: 'trabajo', grupo: 'ing', etiqueta: 'Por qué trabajo o actividad', marca: 'trabajo de hoy', ayuda: 'Ej.: su empleo en un comercio' },
  { clave: 'prueba_ing', grupo: 'ing', etiqueta: 'Con qué se prueba', marca: 'prueba de los ingresos', ayuda: 'Ej.: el informe que se pide a su empleador' },

  { clave: 'tie_antes', grupo: 'tie', etiqueta: 'Cuánto tiempo pasaban antes con el otro progenitor', marca: 'tiempo con el otro progenitor antes', ayuda: 'Ej.: tres días por semana' },
  { clave: 'tie_desde', grupo: 'tie', etiqueta: 'Desde cuándo cambió', marca: 'desde cuándo cambió', ayuda: 'Ej.: marzo de 2026' },
  { clave: 'tie_ahora', grupo: 'tie', etiqueta: 'Cuánto tiempo pasan ahora', marca: 'tiempo con el otro progenitor ahora', ayuda: 'Ej.: un sábado por medio' },
  { clave: 'tareas', grupo: 'tie', etiqueta: 'Qué asumió quien reclama', marca: 'tareas que asumió', ayuda: 'Ej.: los traslados a la escuela y las comidas' },
  { clave: 'prueba_tie', grupo: 'tie', etiqueta: 'Con qué se prueba', marca: 'prueba del cambio en el cuidado' },

  { clave: 'cuota_provisoria', grupo: 'pro', etiqueta: 'Cuota provisoria que se pide', ayuda: 'Monto o porcentaje. Lo decidís vos.' },
  { clave: 'urgencia', grupo: 'pro', etiqueta: 'Por qué no se puede esperar', marca: 'por qué no se puede esperar', ayuda: 'Ej.: se deben dos meses de alquiler' },
  { clave: 'prueba_pro', grupo: 'pro', etiqueta: 'Con qué se prueba', marca: 'prueba de la urgencia' },

  ...CAMPOS_PRUEBA,
];

const CAMPO = new Map(CAMPOS.map((c) => [c.clave, c]));

function campoVisible(c: CampoEscrito, v: Valores): boolean {
  if (c.clave === 'vig_como') return v.vig_actualiza === SI;
  if (c.clave === 'mediacion_fecha' || c.clave === 'mediacion_fin') return v.hubo_mediacion === SI;
  return pruebaVisible(c.clave, v);
}

// --- Bloques --------------------------------------------------------------------

export const BLOQUES: (Bloque & { id: BloqueId })[] = [
  {
    id: 'cre',
    titulo: 'El hijo creció',
    exige: 'Un cambio desde que se fijó la cuota: la edad y las necesidades nuevas.',
    prueba: 'Facturas actuales y constancias de la escuela.',
    cuandoNo: 'Si la cuota se fijó hace poco y los gastos son los mismos.',
    fallos: [
      {
        id: 'mza-cc20000007548',
        cita: 'Primera Cámara en lo Civil de Mendoza, Segunda Circunscripción, expte. 28.555, 21/11/2016',
        dice: 'De otra provincia. Hay que probar el cambio, tanto si la cuota vino de sentencia como de acuerdo. El mayor gasto por la edad se presume, aunque no el monto.',
      },
    ],
    porque: () => 'Es el motivo más común: con la edad cambian los gastos.',
  },
  {
    id: 'inf',
    titulo: 'La cuota perdió valor',
    exige: 'Una cuota en pesos que no se movió mientras subían los precios.',
    prueba: 'La publicación oficial del índice de precios.',
    cuandoNo: 'Si la cuota es un porcentaje del sueldo o ya se actualiza por un índice.',
    fallos: [
      {
        id: 'mza-cc20000009544',
        cita: 'Segunda Cámara en lo Civil de Mendoza, Primera Circunscripción, expte. 53.487, 04/06/2019',
        dice: 'De otra provincia. Elevó la parte en dinero de $ 5.000 a $ 11.000, por la inflación, la edad del hijo y los recursos del padre.',
      },
    ],
    porque: (v) =>
      noPierdeValor(v) ? 'Es un porcentaje o ya se actualiza: este motivo pierde fuerza.' : leerMonto(v.cuota_actual ?? '') !== null ? 'La cuota es un monto fijo.' : 'Si la cuota es un monto fijo que no se actualiza.',
  },
  {
    id: 'ing',
    titulo: 'El otro progenitor gana más',
    exige: 'Comparar lo que ganaba al fijarse la cuota con lo que gana hoy.',
    prueba: 'Informes al empleador, ARCA y ANSES.',
    cuandoNo: 'Si solo subió lo mismo que los precios: ahí alcanza con el motivo anterior.',
    fallos: [],
    porque: () => 'Solo si sus ingresos mejoraron desde entonces.',
  },
  {
    id: 'tie',
    titulo: 'Cambió el tiempo de cuidado',
    exige: 'Que quien reclama se ocupe hoy de más tareas de cuidado que antes.',
    prueba: 'Mensajes, constancias de la escuela y testigos.',
    cuandoNo: 'Si el reparto del tiempo es el mismo que cuando se fijó la cuota.',
    fallos: [],
    porque: () => 'Solo si hoy pasan menos tiempo con el otro progenitor.',
  },
  {
    id: 'pro',
    titulo: 'Aumento provisorio',
    exige: 'El juez puede fijar alimentos provisorios al comienzo o durante la causa (art. 544). La norma no menciona de manera expresa el aumento.',
    prueba: 'Deudas de alquiler o de escuela, y gastos médicos pendientes.',
    cuandoNo: 'Si no hay una urgencia que se pueda mostrar.',
    fallos: [],
    porque: () => 'Solo si no se puede esperar hasta la resolución.',
  },
];

/** Una cuota en porcentaje, o que ya se actualiza, acompaña a los precios. */
const noPierdeValor = (v: Valores) => v.vig_actualiza === SI || /%|por ciento/i.test(v.cuota_actual ?? '');

export function seleccionPropuesta(v: Valores): Seleccion {
  return { cre: true, inf: leerMonto(v.cuota_actual ?? '') !== null && !noPierdeValor(v), ing: false, tie: false, pro: false };
}

function gruposDeDatos(s: Seleccion): Grupo[] {
  return [
    { id: 'expediente', titulo: 'El expediente' },
    { id: 'partes', titulo: 'Las partes y el abogado' },
    { id: 'hijos', titulo: 'El hijo, la hija o los hijos' },
    { id: 'vigente', titulo: 'La cuota vigente' },
    { id: 'pedido', titulo: 'La cuota que se pide' },
    { id: 'mediacion', titulo: 'Mediación' },
    ...BLOQUES.filter((b) => s[b.id]).map(({ id, titulo }) => ({ id, titulo })),
    { id: 'prueba', titulo: 'Informes y testigos' },
  ];
}

// --- Armado ---------------------------------------------------------------------

const MONTOS = new Set(['cuota_actual', 'cuota', 'cuota_provisoria', 'gastos_antes', 'gastos_ahora', 'ingresos_antes', 'ingresos']);

const DERIVADOS: Derivados = {
  anios_antes: { de: 'edad_antes', armar: (c) => (c === '1' ? 'un año' : `${c} años`) },
  tenia: segunHijos('tenía', 'tenían'),
  paso: segunHijos('pasó', 'pasaron'),
  pasaba: segunHijos('pasaba', 'pasaban'),
  pasa: segunHijos('pasa', 'pasan'),
};

const DEL = 'del Código Civil y Comercial';

const TEXTOS: Record<(typeof MOTIVOS)[number], string> = {
  cre: `Desde entonces {{hijos_como}} {{paso}} de {{edad_antes}} a {{edad_ahora}} años y {{cambio}}. Hoy sus gastos mensuales suman {{gastos_ahora}}, según surge de {{prueba_cre}} ([[c659|art. 659 ${DEL}]]).`,
  inf: 'La cuota sigue en {{cuota_actual}} desde el {{vig_fecha}}. En ese período el índice de precios al consumidor subió {{inf_porcentaje}}, según {{prueba_inf}}. Con ese monto hoy se cubre solo {{inf_cubre}}.',
  ing: `Al fijarse la cuota, {{otra_parte}} percibía {{ingresos_antes}}. Hoy percibe alrededor de {{ingresos}} por {{trabajo}}, según surge de {{prueba_ing}} ([[c659|art. 659 ${DEL}]]).`,
  tie: `Al fijarse la cuota, {{hijos_como}} {{pasaba}} {{tie_antes}} con {{otra_parte}}. Desde {{tie_desde}} {{pasa}} {{tie_ahora}}, y {{cliente}} asumió {{tareas}}. Esas tareas tienen un valor económico ([[c660|art. 660 ${DEL}]]), según surge de {{prueba_tie}}.`,
};

export function armarPedido(v: Valores, s: Seleccion): Armado {
  const { renglones, poner, titulo, lista } = hoja(lector(v, { campos: CAMPO, montos: MONTOS, derivados: DERIVADOS }));
  const mediacion = v.hubo_mediacion === SI;
  const varios = /^l[oa]s /.test(v.hijos_como ?? '');

  poner('parrafo', 'Señor juez o señora jueza de Familia:');
  poner(
    'parrafo',
    '{{cliente}}, DNI {{documento}}, con domicilio real en {{domicilio_real}}, con el patrocinio de {{letrado}} (matrícula {{matricula}}) y domicilio constituido en {{domicilio}}, se presenta y dice:',
  );

  titulo('OBJETO');
  poner(
    'parrafo',
    `En el expediente «{{caratula}}», número {{numero}}, {{cliente}} promueve incidente de aumento de la cuota alimentaria de {{hijos_como}}, {{hijos}}, a cargo de {{otra_parte}}. Pide que se eleve de {{cuota_actual}} a {{cuota}}, y que se actualice {{actualizacion}} ([[c554|art. 554 ${DEL}]] y ${LOCAL.tramite}).`,
  );

  titulo('LA CUOTA VIGENTE');
  const actualiza = v.vig_actualiza === SI ? 'se actualiza {{vig_como}}' : v.vig_actualiza === NO ? 'no tiene actualización' : '{{vig_actualiza}}';
  poner(
    'parrafo',
    `La cuota actual es de {{cuota_actual}}. Se fijó el {{vig_fecha}} por {{vig_origen}} y ${actualiza}. En ese momento {{hijos_como}} {{tenia}} {{anios_antes}} y sus gastos eran {{gastos_antes}}.`,
  );

  if (mediacion) {
    titulo('MEDIACIÓN');
    poner('parrafo', LOCAL.mediacion);
  }

  const motivos = MOTIVOS.filter((m) => s[m]);
  if (motivos.length) {
    titulo('QUÉ CAMBIÓ');
    motivos.forEach((m, i) => {
      const nombre = m === 'cre' && varios ? (v.hijos_como === 'las hijas' ? 'Las hijas crecieron' : 'Los hijos crecieron') : m === 'cre' && v.hijos_como === 'la hija' ? 'La hija creció' : BLOQUES.find((b) => b.id === m)!.titulo;
      poner('subtitulo', `${i + 1}. ${nombre}`, m);
      poner('parrafo', TEXTOS[m], m);
    });
  }

  if (s.pro) {
    titulo('AUMENTO PROVISORIO', 'pro');
    poner(
      'parrafo',
      `Mientras se resuelve el incidente, se pide que la cuota se eleve de manera provisoria a {{cuota_provisoria}} ([[c544|art. 544 ${DEL}]]). No se puede esperar porque {{urgencia}}, según surge de {{prueba_pro}}.`,
      'pro',
    );
  }

  titulo('DESDE CUÁNDO RIGE');
  poner('parrafo', LOCAL.desdeCuando);

  titulo('PRUEBA');
  poner('parrafo', LOCAL.prueba);
  lista(
    pruebaOfrecida(v, [
      v.vig_origen === 'convenio homologado' ? 'copia del convenio homologado' : v.vig_origen ? 'copia de la sentencia' : '',
      ...(mediacion ? ['constancia de mediación'] : []),
      ...BLOQUES.filter((b) => s[b.id]).map((b) => limpio(v, `prueba_${b.id}`)),
    ]),
  );

  titulo('PETITORIO');
  poner('parrafo', 'Por lo expuesto, se solicita que:');
  lista([
    'Se tenga por promovido el incidente y por ofrecida la prueba.',
    LOCAL.traslado,
    ...(s.pro ? ['Se eleve la cuota de manera provisoria a {{cuota_provisoria}}.'] : []),
    'Se eleve la cuota a {{cuota}}, que se actualice {{actualizacion}}, desde la notificación.',
    'Se fije una cuota suplementaria por las diferencias, con costas.',
  ]);
  poner('parrafo', 'Proveer de conformidad, que será justicia.');

  return {
    sumilla: `PROMUEVE INCIDENTE DE AUMENTO DE CUOTA ALIMENTARIA. ${s.pro ? 'PIDE AUMENTO PROVISORIO. ' : ''}OFRECE PRUEBA.`,
    renglones,
    cuerpo: textoPlano(renglones),
    faltan: camposQueFaltan(renglones),
  };
}

// --- Avisos -----------------------------------------------------------------------

export function avisosDelPedido(v: Valores, s: Seleccion, hoy: string): AvisoEscrito[] {
  const avisos = avisosDeFechas(CAMPOS.filter((c) => campoVisible(c, v)), v);
  const sumar = (grupo: string, texto: string) => avisos.push({ grupo, texto });
  if (!MOTIVOS.some((m) => s[m])) sumar('cre', 'Falta elegir al menos un motivo: hay que mostrar qué cambió desde que se fijó la cuota.');
  if (s.inf && noPierdeValor(v)) sumar('inf', 'La cuota es un porcentaje o ya se actualiza. Este motivo pierde fuerza, y el texto dice que la cuota no se movió: revisalo.');
  const actual = leerMonto(v.cuota_actual ?? '');
  for (const [clave, activo] of [
    ['cuota', true],
    ['cuota_provisoria', s.pro],
  ] as const) {
    const pedida = leerMonto(v[clave] ?? '');
    if (activo && actual !== null && pedida !== null && pedida <= actual) sumar(CAMPO.get(clave)!.grupo, 'No es mayor que la cuota vigente.');
  }
  if (v.hubo_mediacion !== SI) sumar('mediacion', LOCAL.avisoMediacion);
  const fijada = leerFecha(v.vig_fecha ?? '');
  if (fijada && fijada > hoy) sumar('vigente', 'La fecha en que se fijó la cuota es posterior a hoy.');
  if (testigosDe(v).length > LOCAL.maximoTestigos) sumar('prueba', LOCAL.avisoTestigos);
  return avisos;
}

/**
 * De los otros escritos del caso se toman los hijos. De la demanda de alimentos, además,
 * lo que entonces se gastaba y se ganaba: ahora es el punto de comparación. La cuota que
 * se pidió en ella no se toma, porque puede no ser la que se fijó.
 */
export function adaptar(otro: Valores): Valores {
  if (!limpio(otro, 'hijo')) return { hijos: limpio(otro, 'hijos'), hijos_como: limpio(otro, 'hijos_como') };
  const hijos = hijosDe(otro);
  const edades = hijos.map((h) => h.edad);
  return {
    hijos: hijosEnTexto(hijos),
    hijos_como: hijosComo(hijos),
    edad_ahora: edades.includes(null) ? '' : edades.join(', ').replace(/, (\d+)$/, ' y $1'),
    gastos_antes: totalDeGastos(otro),
    ingresos_antes: limpio(otro, 'ingresos'),
  };
}

export const AUMENTO_CUOTA: EscritoPorBloques = {
  modelo: 'alim-aumento-bloques',
  titulo: 'Pedido de aumento de cuota alimentaria por bloques',
  nombre: 'Aumento de cuota alimentaria',
  detalle: 'Para Tierra del Fuego, cuando ya hay una cuota fijada. No usa IA.',
  siempre: 'objeto, cuota vigente, desde cuándo rige, prueba y petitorio',
  enExpediente: true,
  version: VERSION_TEXTOS,
  validado: true,
  normas: NORMAS,
  campos: CAMPOS,
  bloques: BLOQUES,
  campoVisible,
  grupos: (s) => gruposDeDatos(s as Seleccion),
  tomaDatosDe: ['alim-demanda-bloques', 'cuidado-demanda-bloques', 'divorcio-demanda-bloques'],
  adaptar,
  opcionales: ['mediacion', 'prueba'],
  propuesta: seleccionPropuesta,
  armar: (v, s) => armarPedido(v, s as Seleccion),
  avisos: (v, s, hoy) => avisosDelPedido(v, s as Seleccion, hoy),
};
