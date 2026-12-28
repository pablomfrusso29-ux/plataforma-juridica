// Demanda de alimentos por bloques, para Tierra del Fuego, con hasta cuatro hijos.
// El abogado elige qué fundamentos van y el resto del escrito se ajusta: la
// sumilla, el objeto, la numeración, la prueba y el petitorio.
//
// Pablo leyó y aprobó los bloques el 28/12/2026. Si se cambia un texto,
// hay que cambiar VERSION_TEXTOS y volver a pasarlo por su revisión.
// Las normas se cotejaron el 28/12/2026 con la Biblioteca. Los fallos son de la
// provincia, se leyeron completos y no entran solos en el escrito: qué fallo se
// cita lo decide el abogado.

import { diasEntre, formatoCorto, hoyISO, leerFecha } from '../fechas';
import {
  diceParaQue,
  pedidoDeInformes,
  pruebaVisible,
  camposDelLetrado,
  encabezado,
  NORMA_DEL_PODER,
  enNombre,
  elPoder,
  avisosDeFechas,
  camposQueFaltan,
  componer,
  deLaLey,
  delCodigo,
  edadEn,
  escribirMonto,
  lector,
  leerMonto,
  limpio,
  listaDeDocumentos,
  testigosDe,
  textoPlano,
  type Armado,
  type AvisoEscrito,
  type Bloque,
  type CampoEscrito,
  type Dato,
  type Derivados,
  type EscritoPorBloques,
  type Grupo,
  type NormaCitada,
  type Renglon,
  type Valores,
} from './bloques';

const VERSION_TEXTOS = '2026-12-28';
/** Si el caso, por su materia o su título, es de alimentos. */
export const esDeAlimentos = (caso: { titulo: string; materia: string | null }) => /\baliment|\bcuota alimentaria/i.test(`${caso.materia ?? ''} ${caso.titulo}`);

// --- Normas -------------------------------------------------------------------

const CCYC = 'Código Civil y Comercial';

/** Las únicas normas que el escrito puede citar. */
export const NORMAS: Record<string, NormaCitada> = {
  ...NORMA_DEL_PODER,
  c544: delCodigo(544),
  c658: delCodigo(658),
  c659: delCodigo(659),
  c660: delCodigo(660),
  c661: delCodigo(661, ', inc. a'),
  c662: delCodigo(662),
  c663: delCodigo(663),
  c669: delCodigo(669),
  c894: delCodigo(894, ', inc. a'),
  c716: delCodigo(716),
  l147_586_1: deLaLey(147, 586, '.1'),
  l147_586_2: deLaLey(147, 586, '.2'),
  l147_586_3: deLaLey(147, 586, '.3'),
  l147_587: deLaLey(147, 587),
  l147_592_1: deLaLey(147, 592, '.1'),
  l147_592_2: deLaLey(147, 592, '.2'),
  l147_593_1: deLaLey(147, 593, '.1'),
  l804_18: deLaLey(804, 18),
  l531_5: deLaLey(531, 5),
  l162_13: deLaLey(162, 13, ', inc. i'),
};

// --- Datos --------------------------------------------------------------------

export const RUBROS = [
  { clave: 'gasto_comida', nombre: 'Comida' },
  { clave: 'gasto_vivienda', nombre: 'Vivienda y servicios' },
  { clave: 'gasto_educacion', nombre: 'Educación y transporte' },
  { clave: 'gasto_ropa', nombre: 'Ropa' },
  { clave: 'gasto_salud', nombre: 'Salud' },
  { clave: 'gasto_esparcimiento', nombre: 'Esparcimiento' },
  { clave: 'gasto_asistencia', nombre: 'Cuidado y otros gastos' },
];

/** Con varios hijos, estos gastos son de la casa y se cargan una sola vez. */
const COMUNES = new Set(['gasto_comida', 'gasto_vivienda']);
const PROPIOS = RUBROS.filter((r) => !COMUNES.has(r.clave));

const CUANTOS = ['Uno', 'Dos', 'Tres', 'Cuatro'];
const PARA_TODOS = 'Una cuota para todos';
const PARA_CADA_UNO = 'Una cuota para cada uno';
const ORDINAL = ['primer', 'segundo', 'tercer', 'cuarto'];
/** Los campos del primer hijo no llevan número. */
const con = (clave: string, i: number) => (i === 0 ? clave : `${clave}_${i + 1}`);
const NUMEROS = CUANTOS.map((_, i) => i);
/** Cuántos hijos hay; si no se contestó, uno. */
const cuantos = (v: Valores) => Math.max(1, CUANTOS.indexOf(v.cuantos) + 1);

function camposDelHijo(i: number): CampoEscrito[] {
  const grupo = con('hijo', i);
  const cual = i === 0 ? '' : ` del ${ORDINAL[i]} hijo o hija`;
  return [
    { clave: con('hijo', i), grupo, etiqueta: 'Nombre completo del hijo o la hija', ...(cual && { marca: `nombre${cual}` }) },
    { clave: con('hijo_dni', i), grupo, etiqueta: 'DNI del hijo o la hija', ...(cual && { marca: `DNI${cual}` }) },
    { clave: con('hijo_como', i), grupo, etiqueta: 'Cómo nombrarlo en el escrito', marca: 'el niño o la niña', opciones: ['el niño', 'la niña', 'el adolescente', 'la adolescente', 'el joven', 'la joven'] },
    { clave: con('nacimiento', i), grupo, etiqueta: 'Fecha de nacimiento', ...(cual && { marca: `fecha de nacimiento${cual}` }), fecha: true },
    { clave: con('estudio', i), grupo, etiqueta: 'Qué estudia', marca: 'carrera u oficio que estudia' },
    { clave: con('institucion', i), grupo, etiqueta: 'Dónde estudia', marca: 'institución donde estudia' },
    { clave: con('carga', i), grupo, etiqueta: 'Qué le exige la cursada', marca: 'horarios o carga de la cursada', ayuda: 'Ej.: cursar de lunes a viernes de 8 a 16' },
    { clave: con('prueba_estudio', i), grupo, etiqueta: 'Con qué se prueba', marca: 'prueba de los estudios', ayuda: 'Ej.: la constancia de alumno regular y las materias aprobadas' },
  ];
}

const NO_APORTA = 'No aporta nada';
const APORTA_PARTE = 'Aporta una parte';

export const CAMPOS: CampoEscrito[] = [
  { clave: 'cliente', grupo: 'partes', etiqueta: 'Quién reclama', marca: 'quien reclama' },
  { clave: 'documento', grupo: 'partes', etiqueta: 'DNI de quien reclama' },
  { clave: 'domicilio_real', grupo: 'partes', etiqueta: 'Domicilio real de quien reclama' },
  { clave: 'otra_parte', grupo: 'partes', etiqueta: 'La otra parte (nombre completo)' },
  { clave: 'otra_como', grupo: 'partes', etiqueta: 'Cómo nombrar a la otra parte', marca: 'demandado o demandada', opciones: ['el demandado', 'la demandada'] },
  { clave: 'domicilio_otra', grupo: 'partes', etiqueta: 'Domicilio de la otra parte' },
  ...camposDelLetrado(),

  { clave: 'cuantos', grupo: 'hijo', etiqueta: '¿Por cuántos hijos se reclama?', opciones: CUANTOS },
  ...camposDelHijo(0),
  { clave: 'ciudad', grupo: 'hijo', etiqueta: 'Ciudad donde vive', ayuda: 'Define el juzgado competente (art. 716 del Código Civil y Comercial).' },

  ...NUMEROS.slice(1).flatMap(camposDelHijo),

  { clave: 'cuota_forma', grupo: 'cuota', etiqueta: 'Cómo se pide', marca: 'si se pide una cuota para todos o para cada uno', ayuda: 'Con una para cada uno queda claro cuánto se deja de pagar cuando un hijo llega a la edad límite.', opciones: [PARA_TODOS, PARA_CADA_UNO] },
  { clave: 'cuota', grupo: 'cuota', etiqueta: 'Cuota mensual que se pide', ayuda: 'Monto o porcentaje. Lo decidís vos: la app no recomienda uno.' },
  ...NUMEROS.map((i): CampoEscrito => ({ clave: `cuota_${i + 1}`, grupo: 'cuota', etiqueta: `Cuota mensual del ${ORDINAL[i]} hijo o hija`, ayuda: 'Monto o porcentaje. Lo decidís vos.' })),
  { clave: 'actualizacion', grupo: 'cuota', etiqueta: 'Cómo se actualiza', ayuda: 'Ej.: cada tres meses por el índice de precios al consumidor' },

  { clave: 'mediacion_fecha', grupo: 'fechas', etiqueta: 'Cuándo se presentó el formulario de mediación', fecha: true },
  { clave: 'mediacion_fin', grupo: 'fechas', etiqueta: 'Cómo terminó la mediación', marca: 'cómo terminó la mediación', ayuda: 'Ej.: sin acuerdo el 02/11/2026' },
  {
    clave: 'intimacion_fecha',
    grupo: 'fechas',
    etiqueta: 'Cuándo recibió una intimación (si la hubo)',
    marca: 'fecha de la intimación',
    ayuda: 'Por carta documento u otro medio fehaciente. Si no la hubo, dejalo vacío.',
    fecha: true,
  },

  { clave: 'hechos', grupo: 'hechos', etiqueta: 'Hechos', ayuda: 'En orden de fechas: separación, con quién vive, qué se paga y qué no', largo: true },

  { clave: 'aporta', grupo: 'obl', etiqueta: '¿La otra parte aporta algo?', marca: 'si aporta algo', opciones: [NO_APORTA, APORTA_PARTE] },
  { clave: 'aporte_monto', grupo: 'obl', etiqueta: 'Cuánto aporta por mes' },
  { clave: 'aporte_desde', grupo: 'obl', etiqueta: 'Desde cuándo', marca: 'desde cuándo aporta así', ayuda: 'Ej.: marzo de 2026. Si nunca aportó nada, dejalo vacío.' },
  { clave: 'prueba_aporte', grupo: 'obl', etiqueta: 'Comprobantes que se acompañan (opcional)', ayuda: 'Ej.: los comprobantes de transferencia. Si solo querés decirlo, dejalo vacío.' },

  ...RUBROS.map((r): CampoEscrito => ({ clave: r.clave, grupo: 'nec', etiqueta: `${r.nombre} ($ por mes)` })),
  ...NUMEROS.flatMap((i) => PROPIOS.map((r): CampoEscrito => ({ clave: `${r.clave}_${i + 1}`, grupo: `gastos_${i + 1}`, etiqueta: `${r.nombre} ($ por mes)` }))),
  { clave: 'prueba_gastos', grupo: 'nec', etiqueta: 'Con qué se prueban', marca: 'prueba de los gastos', ayuda: 'Ej.: las facturas y el contrato de alquiler' },

  { clave: 'trabajo', grupo: 'pos', etiqueta: 'En qué trabaja la otra parte', marca: 'trabajo de la otra parte', ayuda: 'Ej.: un comercio, con empleo registrado. Si es informal, poné cuántos días por mes y cuánto por día.' },
  { clave: 'ingresos', grupo: 'pos', etiqueta: 'Cuánto gana por mes, aproximadamente' },
  { clave: 'bienes', grupo: 'pos', etiqueta: 'Bienes u otros ingresos (opcional)', ayuda: 'Ej.: un automóvil y un local alquilado' },
  { clave: 'prueba_ingresos', grupo: 'pos', etiqueta: 'Documentos que lo muestran (opcional)' },
  { clave: 'oficio_a', grupo: 'pos', etiqueta: 'A quién se piden informes', marca: 'a quién se piden informes', ayuda: 'Ej.: su empleador, o ARCA y ANSES' },
  { clave: 'oficio_sobre', grupo: 'pos', etiqueta: 'Qué tienen que informar (opcional)', marca: 'qué se pide informar', ayuda: 'Si lo dejás vacío, se piden sus ingresos.' },

  { clave: 'tareas', grupo: 'cui', etiqueta: 'De qué se ocupa quien reclama', marca: 'tareas de cuidado', ayuda: 'Ej.: llevarlo a la escuela, los turnos médicos y las comidas' },
  { clave: 'prueba_cuidado', grupo: 'cui', etiqueta: 'Documentos que lo muestran', marca: 'prueba del cuidado', ayuda: 'Ej.: la constancia de la escuela. Si solo hay testigos, dejalo vacío.' },

  { clave: 'cuota_provisoria', grupo: 'pro', etiqueta: 'Cuota provisoria que se pide', ayuda: 'Monto o porcentaje. Lo decidís vos.' },
  { clave: 'urgencia', grupo: 'pro', etiqueta: 'Por qué no se puede esperar', marca: 'por qué no se puede esperar', ayuda: 'Ej.: se deben dos meses de alquiler' },
  { clave: 'prueba_urgencia', grupo: 'pro', etiqueta: 'Con qué se prueba', marca: 'prueba de la urgencia', ayuda: 'Ej.: la intimación del locador' },

  { clave: 'testigos', grupo: 'prueba', etiqueta: 'Testigos (opcional)', ayuda: 'Nombre y domicilio, uno por renglón. Son tres como máximo.', largo: true },
  { clave: 'testigos_sobre', grupo: 'prueba', etiqueta: 'Sobre qué declaran', marca: 'sobre qué declaran', ayuda: 'Ej.: quién cuida al niño cada día' },
];

/** Cada campo por su clave. */
const CAMPO = new Map(CAMPOS.map((c) => [c.clave, c]));

/** Los campos que no hacen falta con lo ya contestado no se piden. */
function campoVisible(c: CampoEscrito, v: Valores): boolean {
  const varios = cuantos(v) > 1;
  if (c.clave === 'cuota_forma') return varios;
  if (c.clave === 'cuota') return !varios || v.cuota_forma !== PARA_CADA_UNO;
  const cuota = c.clave.match(/^cuota_(\d)$/);
  if (cuota) return varios && v.cuota_forma === PARA_CADA_UNO && Number(cuota[1]) <= cuantos(v);
  // Con varios hijos, los gastos de cada uno tienen su propio lugar.
  if (PROPIOS.some((r) => r.clave === c.clave)) return !varios;
  const estudio = c.clave.match(/^(?:estudio|institucion|carga|prueba_estudio)(?:_(\d))?$/);
  if (estudio) return deVeintiuno(hijosDe(v)[Number(estudio[1] ?? 1) - 1]?.edad);
  // Que no aporta es un hecho negativo: no se pide con qué probarlo.
  if (c.clave === 'aporte_monto' || c.clave === 'prueba_aporte') return v.aporta !== NO_APORTA;
  if (c.clave === 'oficio_sobre') return pruebaVisible(c.clave, v);
  if (c.clave === 'testigos_sobre') return !!v.testigos?.trim();
  return true;
}

// --- Los hijos --------------------------------------------------------------------

export type Hijo = { i: number; nombre: string; dni: string; como: string; nacimiento: string; edad: number | null };

/** Los hijos cargados, con su edad si la fecha de nacimiento está completa. */
export function hijosDe(v: Valores, hoy = hoyISO()): Hijo[] {
  return NUMEROS.slice(0, cuantos(v)).map((i) => {
    const nacimiento = leerFecha(v[con('nacimiento', i)] ?? '') ?? '';
    return {
      i,
      nombre: limpio(v, con('hijo', i)),
      dni: limpio(v, con('hijo_dni', i)),
      como: limpio(v, con('hijo_como', i)),
      nacimiento,
      edad: nacimiento ? edadEn(nacimiento, hoy) : null,
    };
  });
}

const deDieciocho = (edad: number | null | undefined) => edad != null && edad >= 18 && edad < 21;
const deVeintiuno = (edad: number | null | undefined) => edad != null && edad >= 21 && edad < 25;
/** Mientras no se sepa la edad, se lo trata como menor. */
const esMenor = (h: Hijo) => h.edad === null || h.edad < 18;

/** «Niña Ejemplo, DNI 50.000.001, de 9 años; …» para los escritos que los piden juntos. */
export const hijosEnTexto = (hijos: Hijo[]) =>
  hijos
    .filter((h) => h.nombre)
    .map((h) => [h.nombre, h.dni && `DNI ${h.dni}`, h.edad !== null && h.edad > 0 && `de ${h.edad} ${h.edad === 1 ? 'año' : 'años'}`].filter(Boolean).join(', '))
    .join('; ');

/** «el hijo», «la hija», «los hijos» o «las hijas»; vacío si falta cómo nombrar a alguno. */
export function hijosComo(hijos: Hijo[]): string {
  if (hijos.length === 0 || hijos.some((h) => !h.como)) return '';
  const ellas = hijos.every((h) => h.como.startsWith('la '));
  return hijos.length === 1 ? (ellas ? 'la hija' : 'el hijo') : ellas ? 'las hijas' : 'los hijos';
}

// --- Bloques --------------------------------------------------------------------

export type BloqueId = 'obl' | 'may' | 'est' | 'nec' | 'pos' | 'cui' | 'pro' | 'int';
export type Seleccion = Record<BloqueId, boolean>;

type Fallo = Bloque['fallos'][number];

const CAMARA_11400: Omit<Fallo, 'dice'> = { id: 'juris-111913', cita: 'Cámara de Apelaciones de Río Grande, expte. 11400/2025, 27/08/2025' };
const CAMARA_11417: Omit<Fallo, 'dice'> = { id: 'juris-112483', cita: 'Cámara de Apelaciones de Río Grande, expte. 11417/2025, 03/09/2025' };
const CAMARA_11299: Omit<Fallo, 'dice'> = { id: 'juris-111923', cita: 'Cámara de Apelaciones de Río Grande, expte. 11299/2025, 21/08/2025' };

export const BLOQUES: (Bloque & { id: BloqueId })[] = [
  {
    id: 'obl',
    titulo: 'Obligación de ambos progenitores',
    exige: 'El vínculo, y que el hijo tenga menos de 21 años.',
    prueba: 'Partida, movimientos bancarios y mensajes sobre los pagos.',
    cuandoNo: 'Si el hijo ya cumplió 21. Si estudia, está el bloque «Hijo de 21 a 24 años que estudia», que tiene otros requisitos.',
    fallos: [],
    porque: (v) =>
      v.aporta === NO_APORTA
        ? 'La otra parte no aporta nada.'
        : v.aporta === APORTA_PARTE
          ? `La otra parte aporta solo ${v.aporte_monto?.trim() ? `${escribirMonto(v.aporte_monto)} por mes` : 'una parte'}.`
          : 'Rige para los dos, aunque el hijo viva con uno solo.',
  },
  {
    id: 'may',
    titulo: 'Hijo de 18 a 20 años',
    exige: 'Que el hijo viva con quien reclama y tenga menos de 21 años.',
    prueba: 'Partida y certificado de domicilio.',
    cuandoNo: 'Si no convive con quien reclama. También puede discutirse si tiene recursos suficientes, pero eso lo debe probar el otro progenitor.',
    fallos: [],
    porque: (v, hoy) => (hijosDe(v, hoy).some((h) => deDieciocho(h.edad)) ? 'Hay un hijo de esa edad.' : 'Solo si hay un hijo de esa edad que vive con quien reclama.'),
  },
  {
    id: 'est',
    titulo: 'Hijo de 21 a 24 años que estudia',
    exige: 'Que el estudio le impida sostenerse y que se acredite que el pedido es viable. Lo puede pedir el hijo o el progenitor con quien convive.',
    prueba: 'Constancia de alumno regular, materias aprobadas, horarios y gastos de estudio.',
    cuandoNo: 'Si solo está inscripto y no cursa, o si trabaja y puede mantenerse.',
    fallos: [],
    porque: (v, hoy) => (hijosDe(v, hoy).some((h) => deVeintiuno(h.edad)) ? 'Hay un hijo de esa edad. Dejalo solo si estudia.' : 'Solo si hay un hijo de esa edad que estudia.'),
  },
  {
    id: 'nec',
    titulo: 'Necesidades del hijo',
    exige: 'Necesidades concretas dentro de los rubros que enumera el art. 659.',
    prueba: 'Facturas, recibo de alquiler, cuota escolar y gastos médicos.',
    cuandoNo: 'Siempre corresponde. Si falta un comprobante, conviene decir que el gasto es estimado.',
    fallos: [{ ...CAMARA_11417, dice: 'Tomó como parámetro principal las necesidades del hijo, sin dejar de lado los ingresos del obligado.' }],
    porque: (v) => {
      const n = gastosCargados(v).length;
      return n === 0 ? 'De acá sale el monto de la cuota.' : n === 1 ? 'Hay un gasto cargado.' : `Hay ${n} gastos cargados.`;
    },
    siFalta: 'Sin este bloque, el juez no tiene de dónde calcular la cuota.',
  },
  {
    id: 'pos',
    titulo: 'Posibilidades de quien debe pagar',
    exige: 'Denunciar el caudal en la demanda, aunque sea aproximado.',
    prueba: 'Informes al empleador, ARCA, ANSES, bancos y registros.',
    cuandoNo: 'Siempre corresponde. Si el trabajo es informal, hay que indicar cuánto gana por día y cuántos días trabaja al mes.',
    fallos: [
      {
        ...CAMARA_11400,
        dice: 'No admitió el monto pedido porque, entre otras razones, no se había dicho cuántos días por mes trabajaba el padre. Igual elevó la cuota provisoria de $ 250.000 a $ 400.000.',
      },
    ],
    porque: (v) => (v.trabajo?.trim() ? `Trabaja en ${v.trabajo.trim().replace(/\.$/, '')}.` : 'La Ley 147 pide denunciar sus ingresos y bienes.'),
    siFalta: 'La Ley 147 exige denunciar el caudal del otro en la demanda, aunque sea aproximado (art. 586.2).',
  },
  {
    id: 'cui',
    titulo: 'Valor económico del cuidado',
    exige: 'Que quien reclama tenga asumido el cuidado personal y realice las tareas cotidianas.',
    prueba: 'Testigos, constancias de la escuela y turnos médicos.',
    cuandoNo: 'Si no tiene a su cargo el cuidado. Si es compartido, hay que adaptarlo (art. 666 del Código Civil y Comercial).',
    fallos: [{ ...CAMARA_11400, dice: 'Ante el cuidado exclusivo de la madre, sostuvo que el padre debía hacer un esfuerzo económico mayor (arts. 658 y 660).' }],
    porque: () => 'Corresponde si el hijo vive con quien reclama. Si no es así, sacalo.',
  },
  {
    id: 'pro',
    titulo: 'Alimentos provisorios',
    exige: 'La norma no enumera requisitos. Conviene mostrar el vínculo, los gastos y la urgencia.',
    prueba: 'Partida, comprobantes de los gastos y reclamos de pago.',
    cuandoNo: 'Si ya hay una cuota provisoria vigente. En ese caso se pide modificarla.',
    fallos: [{ ...CAMARA_11400, dice: 'Los provisorios rigen desde que se piden hasta la sentencia. En ese caso, la cuota se ajustaba cada tres meses por el índice de precios.' }],
    porque: (v) => (v.urgencia?.trim() ? 'Cargaste por qué no se puede esperar.' : 'Permite cobrar una cuota antes de la sentencia.'),
  },
  {
    id: 'int',
    titulo: 'Pedir la cuota desde la intimación',
    exige: 'Una intimación recibida por medio fehaciente y la demanda dentro de los seis meses.',
    prueba: 'Carta documento con aviso de recibo.',
    cuandoNo: 'Si pasaron más de seis meses desde la intimación.',
    fallos: [
      { ...CAMARA_11299, dice: 'Confirmó la fecha de la mediación. Rechazó ir más atrás porque la demanda no se había iniciado dentro de los seis meses.' },
      {
        id: 'juris-91748',
        cita: 'Superior Tribunal de Justicia de Tierra del Fuego, expte. 1882/14, 02/09/2014',
        dice: 'Con el Código anterior, resolvió que lo gastado antes es un crédito del progenitor que pagó, no del hijo. Va como un reclamo distinto.',
      },
    ],
    porque: (v, hoy) => {
      const i = intimacion(v, hoy);
      if (!i) return 'Solo si hubo una intimación. Si no lo elegís, la cuota se pide desde la mediación.';
      return i.aTiempo
        ? `Hubo una intimación el ${formatoCorto(i.fecha)}. Hay que presentar la demanda hasta el ${formatoCorto(i.limite)}.`
        : `Hubo una intimación el ${formatoCorto(i.fecha)}, pero los seis meses vencieron el ${formatoCorto(i.limite)}.`;
    },
  },
];

/** La misma fecha seis meses después; si ese día no existe, el último del mes. */
export function seisMesesDespues(iso: string): string {
  const [a, m, d] = iso.split('-').map(Number);
  const ultimo = new Date(a, m + 6, 0).getDate();
  const f = new Date(a, m - 1 + 6, Math.min(d, ultimo));
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
}

function intimacion(v: Valores, hoy: string): { fecha: string; limite: string; aTiempo: boolean } | null {
  const fecha = leerFecha(v.intimacion_fecha ?? '');
  if (!fecha) return null;
  const limite = seisMesesDespues(fecha);
  return { fecha, limite, aTiempo: hoy <= limite && fecha <= hoy };
}

/** Lo que se propone con lo que se sabe del caso. */
export function seleccionPropuesta(v: Valores, hoy: string): Seleccion {
  const hijos = hijosDe(v, hoy);
  return {
    obl: true,
    may: hijos.some((h) => deDieciocho(h.edad)),
    est: hijos.some((h) => deVeintiuno(h.edad)),
    nec: true,
    pos: true,
    cui: hijos.some(esMenor),
    pro: true,
    int: intimacion(v, hoy)?.aTiempo ?? false,
  };
}

/** Los datos que hay que tener, por tema: los de los bloques solo si van. */
function gruposDeDatos(s: Seleccion, v: Valores): Grupo[] {
  const n = cuantos(v);
  const cada = NUMEROS.slice(0, n);
  return [
    { id: 'partes', titulo: 'Las partes y el abogado' },
    { id: 'hijo', titulo: n > 1 ? 'El primer hijo o hija' : 'El hijo o la hija' },
    ...cada.slice(1).map((i) => ({ id: con('hijo', i), titulo: `El ${ORDINAL[i]} hijo o hija` })),
    { id: 'cuota', titulo: 'La cuota' },
    { id: 'fechas', titulo: 'Mediación e intimación' },
    { id: 'hechos', titulo: 'Los hechos' },
    ...BLOQUES.filter((b) => s[b.id] && CAMPOS.some((c) => c.grupo === b.id)).flatMap(({ id, titulo }) =>
      id === 'nec' && n > 1
        ? [{ id, titulo: 'Gastos comunes de la casa' }, ...cada.map((i) => ({ id: `gastos_${i + 1}`, titulo: `Gastos del ${ORDINAL[i]} hijo o hija` }))]
        : [{ id, titulo }],
    ),
    { id: 'prueba', titulo: 'Testigos' },
  ];
}

// --- Datos que salen de otros ----------------------------------------------------

type Gasto = { clave: string; nombre: string; grupo: string; texto: string; monto: number | null };

function gastosCargados(v: Valores): Gasto[] {
  const n = cuantos(v);
  const leer = (clave: string, nombre: string, grupo: string): Gasto[] => (limpio(v, clave) ? [{ clave, nombre, grupo, texto: limpio(v, clave), monto: leerMonto(v[clave]) }] : []);
  if (n === 1) return RUBROS.flatMap((r) => leer(r.clave, r.nombre, 'nec'));
  return [
    ...RUBROS.filter((r) => COMUNES.has(r.clave)).flatMap((r) => leer(r.clave, r.nombre, 'nec')),
    ...NUMEROS.slice(0, n).flatMap((i) => PROPIOS.flatMap((r) => leer(`${r.clave}_${i + 1}`, r.nombre, `gastos_${i + 1}`))),
  ];
}

/** La suma de los gastos cargados; vacía si no hay o si alguno no es un monto. */
export function totalDeGastos(v: Valores): string {
  const t = total(v);
  return 'valor' in t ? t.valor : '';
}

const MONTOS = new Set(['cuota', ...NUMEROS.map((i) => `cuota_${i + 1}`), 'cuota_provisoria', 'aporte_monto', 'ingresos']);

const DERIVADOS: Derivados = {
  hijo_de: { de: 'hijo_como', armar: (c) => (c.startsWith('la ') ? 'hija' : 'hijo') },
  su_hijo: { de: 'hijo_como', armar: (c) => (c.startsWith('la ') ? 'su hija' : 'su hijo') },
  ...Object.fromEntries(NUMEROS.map((i) => [con('nacido', i), { de: con('hijo_como', i), armar: (c: string) => (c.startsWith('la ') ? 'nacida' : 'nacido') }])),
  libera: { de: 'otra_como', armar: (c) => (c.startsWith('la ') ? 'la' : 'lo') },
  intimado: { de: 'otra_como', armar: (c) => (c.startsWith('la ') ? 'intimada' : 'intimado') },
};

function total(v: Valores): Dato {
  const gastos = gastosCargados(v);
  const malo = gastos.find((g) => g.monto === null);
  if (gastos.length === 0 || malo) return { falta: malo?.clave ?? RUBROS[0].clave, etiqueta: 'total de los gastos' };
  return { valor: escribirMonto(gastos.reduce((s, g) => s + g.monto!, 0)) };
}

/** «los hijos» o «las hijas», cuando son varios. */
function losHijos(v: Valores): Dato {
  const hijos = hijosDe(v);
  const sin = hijos.find((h) => !h.como);
  return sin ? { falta: con('hijo_como', sin.i), etiqueta: 'los hijos o las hijas' } : { valor: hijosComo(hijos) };
}

// --- Armado ---------------------------------------------------------------------

const DEL_CODIGO = `del ${CCYC}`;

type Texto = string | { item: string };

const enLista = (t: string[]) => (t.length > 1 ? `${t.slice(0, -1).join(', ')} y ${t.at(-1)}` : (t[0] ?? ''));
const nombreDe = (h: Hijo) => `{{${con('hijo', h.i)}}}`;
const aniosDe = (edad: number) => (edad < 1 ? 'menos de un año' : edad === 1 ? 'un año' : `${edad} años`);

/** Cómo se nombra a los hijos menores de edad: todos, uno solo o algunos. */
function losMenores(hijos: Hijo[]): string {
  const menores = hijos.filter(esMenor);
  if (menores.length === 1) return `{{${con('hijo_como', menores[0].i)}}}`;
  return menores.length === hijos.length ? '{{los_hijos}}' : '{{los_hijos}} menores de edad';
}

function fundamento(id: Exclude<BloqueId, 'int'>, v: Valores, hijos: Hijo[]): Texto[] {
  const varios = hijos.length > 1;
  const ref = varios ? 'los_hijos' : 'hijo_como';
  switch (id) {
    case 'obl': {
      const aporte =
        v.aporta === NO_APORTA
          ? `no aporta nada${limpio(v, 'aporte_desde') ? ' desde {{aporte_desde}}' : ''}. Si sostiene que pagó, le corresponde probarlo ([[c894|art. 894, inc. a, del mismo Código]])`
          : `${v.aporta === APORTA_PARTE ? 'aporta solo {{aporte_monto}} por mes' : '{{aporta}}'} desde {{aporte_desde}}${limpio(v, 'prueba_aporte') ? ', según surge de {{prueba_aporte}}' : ''}`;
      return [
        `Ambos progenitores tienen la obligación de criar a sus hijos, alimentarlos y educarlos conforme a su condición y fortuna, aunque el cuidado personal esté a cargo de uno de ellos ([[c658|art. 658 ${DEL_CODIGO}]]). En este caso, {{otra_parte}} ${aporte}. Que {{${ref}}} ${varios ? 'vivan' : 'viva'} con {{cliente}} no {{libera}} libera de esa obligación.`,
      ];
    }
    case 'may': {
      const estos = hijos.filter((h) => deDieciocho(h.edad));
      if (estos.length === 0) return [];
      const nombres = enLista(estos.map(nombreDe));
      const quien = estos.length > 1 ? `${nombres} tienen entre 18 y 20 años y viven` : `${nombres} tiene ${estos[0].edad} años y vive`;
      return [
        `${quien} con {{cliente}}. La obligación alimentaria se extiende hasta los veintiún años ([[c658|art. 658 ${DEL_CODIGO}]]). {{cliente}} puede pedir la contribución del otro progenitor, porque convive con ${nombres} ([[c662|art. 662 del mismo Código]]).`,
      ];
    }
    case 'est':
      return hijos
        .filter((h) => deVeintiuno(h.edad))
        .map(
          (h) =>
            `${nombreDe(h)} tiene ${h.edad} años y estudia {{${con('estudio', h.i)}}} en {{${con('institucion', h.i)}}}. La cursada le exige {{${con('carga', h.i)}}}, y eso le impide ganar lo necesario para mantenerse, según surge de {{${con('prueba_estudio', h.i)}}}. Por eso la obligación subsiste hasta los veinticinco años ([[c663|art. 663 ${DEL_CODIGO}]]).`,
        );
    case 'nec': {
      const gastos = gastosCargados(v);
      const juntos = (grupo: string, de: string) => {
        const suyos = gastos.filter((g) => g.grupo === grupo);
        return suyos.length ? [{ item: `${de}: ${suyos.map((g) => `${g.nombre.toLowerCase()}, ${escribirMonto(g.texto)}`).join('; ')}.` }] : [];
      };
      return [
        `Los alimentos comprenden manutención, educación, esparcimiento, vestimenta, habitación, asistencia y gastos por enfermedad ([[c659|art. 659 ${DEL_CODIGO}]]). Los gastos mensuales${varios ? '' : ' de {{hijo_como}}'} son:`,
        ...(varios
          ? [...juntos('nec', 'Gastos comunes de la casa'), ...hijos.flatMap((h) => juntos(`gastos_${h.i + 1}`, `Gastos de ${nombreDe(h)}`))]
          : gastos.map((g) => ({ item: `${g.nombre}: ${escribirMonto(g.texto)}.` }))),
        'Suman {{total}} y surgen de {{prueba_gastos}}.',
      ];
    }
    case 'pos':
      return [
        `La cuota debe ser proporcional a las posibilidades económicas de quien la debe y a las necesidades de quien la recibe ([[c659|art. 659 ${DEL_CODIGO}]]). {{otra_parte}} trabaja en {{trabajo}} y percibe alrededor de {{ingresos}} por mes${limpio(v, 'prueba_ingresos') ? ', según surge de {{prueba_ingresos}}' : ''}.${limpio(v, 'bienes') ? ' Además, tiene {{bienes}}.' : ''} Se denuncia así su caudal en forma aproximada ([[l147_586_2|art. 586.2 de la Ley 147]]) y ${diceParaQue(v) ? 'se piden informes para conocerlo' : 'se pide informe a {{oficio_a}}'}.`,
      ];
    case 'cui': {
      const testigos = testigosDe(v).length > 0;
      const documentos = limpio(v, 'prueba_cuidado') !== '';
      const prueba = documentos || !testigos ? `según surge de {{prueba_cuidado}}${testigos ? ' y dirán los testigos ofrecidos' : ''}` : 'como dirán los testigos ofrecidos';
      return [
        `Las tareas cotidianas que realiza {{cliente}} en el cuidado personal de ${hijos.some(esMenor) ? losMenores(hijos) : `{{${ref}}}`} tienen un valor económico y constituyen un aporte a su manutención ([[c660|art. 660 ${DEL_CODIGO}]]). En este caso, se ocupa de {{tareas}}, ${prueba}. Ese aporte debe considerarse al fijar la cuota a cargo de {{otra_parte}}.`,
      ];
    }
    case 'pro':
      return [
        `El juez puede fijar alimentos provisorios desde el principio de la causa ([[c544|art. 544 ${DEL_CODIGO}]]). {{^${ref}}} no ${varios ? 'pueden' : 'puede'} esperar hasta la sentencia, porque {{urgencia}}, según surge de {{prueba_urgencia}}. Por eso se pide una cuota provisoria de {{cuota_provisoria}}, que se actualice {{actualizacion}} hasta que se dicte sentencia.`,
      ];
  }
}

const DESDE_MEDIACION =
  'La cuota debe abonarse desde la fecha en que se presentó el formulario de mediación, el {{mediacion_fecha}} ([[l147_592_1|art. 592.1 de la Ley 147]]), según la constancia que se acompaña. Las cuotas atrasadas devengan intereses ([[l147_592_2|art. 592.2 de la misma ley]]).';
const DESDE_INTIMACION = `{{otra_parte}} fue {{intimado}} por medio fehaciente el {{intimacion_fecha}}, y esta demanda se presenta dentro de los seis meses. Por eso la cuota se debe desde ese día ([[c669|art. 669 ${DEL_CODIGO}]]).`;

export function armarDemanda(v: Valores, s: Seleccion, hoy = hoyISO()): Armado {
  const hijos = hijosDe(v, hoy);
  const varios = hijos.length > 1;
  const menores = hijos.filter(esMenor);
  const dato = lector(v, { campos: CAMPO, montos: MONTOS, derivados: DERIVADOS, calculados: { total, los_hijos: losHijos } });
  const renglones: Renglon[] = [];
  const poner = (clase: Renglon['clase'], texto: string, bloque?: string) =>
    renglones.push({ clase, partes: componer(texto, dato), ...(bloque ? { bloque } : {}) });
  const lista = (textos: string[]) => textos.forEach((t, i) => poner('item', `${i + 1}. ${t}`));

  poner('parrafo', 'Señor juez o señora jueza de Familia:');
  poner(
    'parrafo',
    encabezado(v),
  );

  // Lo que sigue a «una cuota mensual de» y a «una cuota definitiva de».
  const cadaUno = varios && v.cuota_forma === PARA_CADA_UNO;
  const paraTodos = `para ${hijosComo(hijos).startsWith('las') ? 'las' : 'los'} ${CUANTOS[hijos.length - 1].toLowerCase()} ${hijosComo(hijos).startsWith('las') ? 'hijas' : 'hijos'}`;
  const laCuota = cadaUno
    ? enLista(hijos.map((h) => `{{cuota_${h.i + 1}}} para ${nombreDe(h)}`)).replace(/ y (?=\{\{cuota_)/, ' y de ').replace(/, (?=\{\{cuota_)/g, ', de ')
    : varios
      ? `{{cuota}} ${v.cuota_forma ? paraTodos : '{{cuota_forma}}'}`
      : '{{cuota}}';

  poner('titulo', 'I. OBJETO');
  poner(
    'parrafo',
    `${enNombre(v, 'Promueve')} demanda de alimentos contra {{otra_parte}}, con domicilio en {{domicilio_otra}}, a favor de ${varios ? `sus ${hijosComo(hijos).startsWith('las') ? 'hijas' : 'hijos'}: ${enLista(hijos.map(nombreDe))}` : '{{su_hijo}}, {{hijo}}'}. Pide una cuota mensual${varios && !cadaUno ? ' única' : ''} de ${laCuota}, que se actualice {{actualizacion}}${s.pro ? ', y una cuota provisoria de {{cuota_provisoria}} hasta la sentencia' : ''}.`,
  );
  poner(
    'parrafo',
    menores.length
      ? `El juzgado es competente porque ${losMenores(hijos)} ${menores.length > 1 ? 'tienen' : 'tiene'} su centro de vida en {{ciudad}} ([[c716|art. 716 ${DEL_CODIGO}]]).`
      : `El juzgado es competente porque ${varios ? '{{los_hijos}} viven' : '{{hijo_como}} vive'} en {{ciudad}}.`,
  );

  poner('titulo', 'II. VÍNCULO');
  if (varios) {
    poner('parrafo', '{{cliente}} y {{otra_parte}} son los progenitores de:');
    lista(
      hijos.map(
        (h) => `${nombreDe(h)}, DNI {{${con('hijo_dni', h.i)}}}, {{${con('nacido', h.i)}}} el {{${con('nacimiento', h.i)}}}${h.edad === null || h.edad < 0 ? '' : `, de ${aniosDe(h.edad)}`}.`,
      ),
    );
    poner(
      'parrafo',
      `El vínculo surge de las partidas que se acompañan ([[l147_586_1|art. 586.1 de la Ley 147]]).${menores.length ? ` La demanda se promueve en representación de los hijos menores de edad ([[c661|art. 661, inc. a, ${DEL_CODIGO}]]).` : ''}`,
    );
  } else {
    poner(
      'parrafo',
      `{{hijo}}, DNI {{hijo_dni}}, nació el {{nacimiento}} y es {{hijo_de}} de {{cliente}} y de {{otra_parte}}, según la partida que se acompaña.${menores.length ? ` La demanda se promueve en su representación ([[c661|art. 661, inc. a, ${DEL_CODIGO}]]).` : ''} Queda así acreditado el título por el que se piden los alimentos ([[l147_586_1|art. 586.1 de la Ley 147]]).`,
    );
  }

  poner('titulo', 'III. MEDIACIÓN');
  poner(
    'parrafo',
    'El formulario se presentó el {{mediacion_fecha}}. La mediación terminó {{mediacion_fin}}, según la constancia que se acompaña ([[l804_18|art. 18 de la Ley 804]]).',
  );

  poner('titulo', 'IV. HECHOS');
  const hechos = limpio(v, 'hechos');
  if (hechos) for (const p of hechos.split(/\n+/)) renglones.push({ clase: 'parrafo', partes: [{ tipo: 'dato', texto: p.trim() }] });
  else poner('parrafo', '{{hechos}}');

  poner('titulo', 'V. FUNDAMENTOS');
  let n = 0;
  for (const b of BLOQUES) {
    if (b.id === 'int' || !s[b.id]) continue;
    const textos = fundamento(b.id, v, hijos);
    if (textos.length === 0) continue;
    poner('subtitulo', `${++n}. ${b.id === 'nec' && varios ? 'Necesidades de los hijos' : b.titulo}`, b.id);
    for (const t of textos) {
      if (typeof t === 'string') poner('parrafo', t, b.id);
      else poner('item', t.item, b.id);
    }
  }
  poner('subtitulo', `${++n}. Desde cuándo se debe`, 'int');
  poner('parrafo', s.int ? DESDE_INTIMACION : DESDE_MEDIACION, 'int');

  // La prueba reúne lo que cada fundamento invocó.
  const documentos = [
    ...elPoder(v),
    varios ? 'partidas de nacimiento' : 'partida de nacimiento',
    'constancia de mediación',
    ...(s.may && hijos.some((h) => deDieciocho(h.edad)) ? ['certificado de domicilio'] : []),
    ...(s.est ? hijos.filter((h) => deVeintiuno(h.edad)).map((h) => limpio(v, con('prueba_estudio', h.i))) : []),
    ...(s.obl && v.aporta !== NO_APORTA ? [limpio(v, 'prueba_aporte')] : []),
    ...(s.nec ? [limpio(v, 'prueba_gastos')] : []),
    ...(s.pos ? [limpio(v, 'prueba_ingresos')] : []),
    ...(s.cui ? [limpio(v, 'prueba_cuidado')] : []),
    ...(s.pro ? [limpio(v, 'prueba_urgencia')] : []),
    ...(s.int ? ['carta documento con aviso de recibo'] : []),
  ];
  const testigos = testigosDe(v);
  poner('titulo', 'VI. PRUEBA');
  poner('parrafo', 'Se ofrece la siguiente prueba ([[l147_586_3|art. 586.3 de la Ley 147]]):');
  lista([
    `Documental: ${listaDeDocumentos(documentos)}.`,
    ...(s.pos ? [pedidoDeInformes(v, limpio(v, 'oficio_sobre') ? undefined : 'los ingresos de {{otra_como}}')] : []),
    ...(testigos.length ? [`Testimonial: ${testigos.join('; ')}, para que ${testigos.length > 1 ? 'declaren' : 'declare'} sobre {{testigos_sobre}}.`] : []),
  ]);

  poner('titulo', 'VII. PETITORIO');
  poner('parrafo', 'Por lo expuesto, se solicita que:');
  lista([
    'Se tenga por presentada la demanda y por acreditado el vínculo.',
    ...(s.pro ? ['Se fije una cuota provisoria de {{cuota_provisoria}}.'] : []),
    `Se ordene la prueba${s.pos ? ' informativa' : ''} y se señale la audiencia del [[l147_587|art. 587 de la Ley 147]].`,
    'Se acompañe a la cédula el texto de la Ley 531, como manda su [[l531_5|art. 5]].',
    `Se fije una cuota definitiva de ${laCuota}, por mes adelantado, que se actualice {{actualizacion}}, desde el {{${s.int ? 'intimacion_fecha' : 'mediacion_fecha'}}}.`,
    'Se fije una cuota suplementaria por lo atrasado ([[l147_593_1|art. 593.1 de la Ley 147]]), con intereses y costas.',
    'Se tenga presente que la demanda no paga tasa de justicia ([[l162_13|art. 13, inc. i, de la Ley 162]]).',
  ]);
  poner('parrafo', 'Proveer de conformidad, que será justicia.');

  return {
    sumilla: `PROMUEVE DEMANDA DE ALIMENTOS. ${s.pro ? 'PIDE CUOTA PROVISORIA. ' : ''}OFRECE PRUEBA.`,
    renglones,
    cuerpo: textoPlano(renglones),
    faltan: camposQueFaltan(renglones),
  };
}

// --- Avisos -----------------------------------------------------------------------

export function avisosDeLaDemanda(v: Valores, s: Seleccion, hoy: string): AvisoEscrito[] {
  const avisos: AvisoEscrito[] = BLOQUES.flatMap((b) => (b.siFalta && !s[b.id] ? [{ grupo: b.id, texto: b.siFalta }] : []));
  const sumar = (grupo: string, texto: string) => avisos.push({ grupo, texto });

  avisos.push(...avisosDeFechas(CAMPOS, v));

  const hijos = hijosDe(v, hoy);
  for (const h of hijos) {
    const grupo = con('hijo', h.i);
    if (h.edad === null) continue;
    if (diasEntre(h.nacimiento, hoy) < 0) sumar(grupo, 'La fecha de nacimiento es posterior a hoy.');
    else if (h.edad >= 25) sumar(grupo, 'Ya cumplió 25 años. La obligación por estudios llega hasta esa edad (art. 663 del Código Civil y Comercial): este escrito no corresponde.');
    else if (h.edad >= 21 && !s.est) sumar(grupo, 'Ya cumplió 21 años. Solo corresponde si estudia: sumá el bloque «Hijo de 21 a 24 años que estudia».');
    else if (h.edad >= 18 && h.edad < 21 && !s.may) sumar(grupo, 'Ya cumplió 18 años. Si vive con quien reclama, sumá el bloque «Hijo de 18 a 20 años».');
  }
  if (s.may && !hijos.some((h) => deDieciocho(h.edad))) sumar('may', 'Ningún hijo tiene entre 18 y 20 años según las fechas cargadas: este bloque no agrega nada.');
  if (s.est && !hijos.some((h) => deVeintiuno(h.edad))) sumar('est', 'Ningún hijo tiene entre 21 y 24 años según las fechas cargadas: este bloque no agrega nada.');
  if (!hijos.some(esMenor)) {
    sumar('hijo', 'No hay hijos menores de edad. El art. 716 del Código Civil y Comercial fija el juzgado por el centro de vida del menor: revisá con qué norma fundás la competencia.');
    if (s.cui) sumar('cui', 'Habla del cuidado personal, que corresponde a hijos menores de edad.');
  }

  const i = intimacion(v, hoy);
  if (s.int && i && !i.aTiempo) {
    sumar(
      'int',
      i.fecha > hoy
        ? 'La fecha de la intimación es posterior a hoy.'
        : `Los seis meses desde la intimación vencieron el ${formatoCorto(i.limite)}: ya no se puede pedir desde esa fecha (art. 669 del Código Civil y Comercial).`,
    );
  }

  if (s.nec) {
    for (const g of gastosCargados(v)) if (g.monto === null) sumar(g.grupo, `${g.nombre}: escribí solo el monto, por ejemplo 220.000. Así se puede sumar.`);
  }
  if (testigosDe(v).length > 3) sumar('prueba', 'Son más de tres testigos, que es el máximo (art. 587.1 de la Ley 147).');
  return avisos;
}

export const DEMANDA_ALIMENTOS: EscritoPorBloques = {
  modelo: 'alim-demanda-bloques',
  titulo: 'Demanda de alimentos por bloques',
  nombre: 'Demanda de alimentos',
  detalle: 'Para Tierra del Fuego, con uno o más hijos. No usa IA.',
  siempre: 'objeto, vínculo, mediación, hechos, prueba y petitorio',
  version: VERSION_TEXTOS,
  validado: true,
  normas: NORMAS,
  campos: CAMPOS,
  inicial: { cuantos: 'Uno' },
  bloques: BLOQUES,
  // «Desde cuándo se debe» queda siempre: cambia la fecha.
  siempreEnLaHoja: ['int'],
  campoVisible,
  grupos: (s, v) => gruposDeDatos(s as Seleccion, v),
  opcionales: ['prueba'],
  propuesta: seleccionPropuesta,
  armar: (v, s) => armarDemanda(v, s as Seleccion),
  avisos: (v, s, hoy) => avisosDeLaDemanda(v, s as Seleccion, hoy),
};
