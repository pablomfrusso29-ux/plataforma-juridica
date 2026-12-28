// Demanda de alimentos por bloques, para Tierra del Fuego y un hijo menor de
// edad. El abogado elige qué fundamentos van y el resto del escrito se ajusta:
// la sumilla, el objeto, la numeración, la prueba y el petitorio.
//
// Pablo leyó y aprobó los nueve bloques el 28/12/2026. Si se cambia un texto,
// hay que cambiar VERSION_TEXTOS y volver a pasarlo por su revisión.
// Las normas se cotejaron el 28/12/2026 con la Biblioteca. Los fallos son de la
// provincia, se leyeron completos y no entran solos en el escrito: qué fallo se
// cita lo decide el abogado.

import { diasEntre, formatoCorto, leerFecha } from '../fechas';
import { componer, camposQueFaltan, escribirMonto, leerMonto, textoPlano, type Dato, type Renglon } from './bloques';

export const MODELO_DEMANDA = 'alim-demanda-bloques';
export const TITULO_DEMANDA = 'Demanda de alimentos por bloques';
/** Queda guardada con cada escrito, para saber con qué textos se armó. */
export const VERSION_TEXTOS = '2026-12-28';
/** En false, la pantalla avisa que los textos son un borrador. */
export const TEXTOS_VALIDADOS: boolean = true;

/** Si el caso, por su materia o su título, es de alimentos. */
export const esDeAlimentos = (caso: { titulo: string; materia: string | null }) => /\baliment|\bcuota alimentaria/i.test(`${caso.materia ?? ''} ${caso.titulo}`);

// --- Normas -------------------------------------------------------------------

const CCYC = 'Código Civil y Comercial';

export type NormaCitada = {
  nombre: string;
  /** Dónde está en la Biblioteca: el artículo del Código o el de la ley provincial. */
  ccyc?: number;
  ley?: { norma: string; articulo: string };
};

const delCodigo = (articulo: number, inciso = ''): NormaCitada => ({ nombre: `${CCYC}, art. ${articulo}${inciso}`, ccyc: articulo });
const deLaLey = (ley: number, articulo: number, detalle = ''): NormaCitada => ({
  nombre: `Ley provincial ${ley}, art. ${articulo}${detalle}`,
  ley: { norma: `ley-tdf-${ley}`, articulo: `ley-tdf-${ley}-${String(articulo).padStart(3, '0')}` },
});

/** Las únicas normas que el escrito puede citar. */
export const NORMAS: Record<string, NormaCitada> = {
  c544: delCodigo(544),
  c658: delCodigo(658),
  c659: delCodigo(659),
  c660: delCodigo(660),
  c661: delCodigo(661, ', inc. a'),
  c669: delCodigo(669),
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

export type GrupoId = 'partes' | 'hijo' | 'cuota' | 'fechas' | 'hechos' | 'prueba' | BloqueId;

export type CampoDemanda = {
  clave: string;
  grupo: GrupoId;
  etiqueta: string;
  /** Cómo se marca en el texto si falta; sin esto, con la etiqueta. */
  marca?: string;
  ayuda?: string;
  largo?: boolean;
  fecha?: boolean;
  opciones?: string[];
};

export const RUBROS = [
  { clave: 'gasto_comida', nombre: 'Comida' },
  { clave: 'gasto_vivienda', nombre: 'Vivienda y servicios' },
  { clave: 'gasto_educacion', nombre: 'Educación y transporte' },
  { clave: 'gasto_ropa', nombre: 'Ropa' },
  { clave: 'gasto_salud', nombre: 'Salud' },
  { clave: 'gasto_esparcimiento', nombre: 'Esparcimiento' },
  { clave: 'gasto_asistencia', nombre: 'Cuidado y otros gastos' },
];

const NO_APORTA = 'No aporta nada';
const APORTA_PARTE = 'Aporta una parte';

export const CAMPOS: CampoDemanda[] = [
  { clave: 'cliente', grupo: 'partes', etiqueta: 'Quién reclama', marca: 'quien reclama' },
  { clave: 'documento', grupo: 'partes', etiqueta: 'DNI de quien reclama' },
  { clave: 'domicilio_real', grupo: 'partes', etiqueta: 'Domicilio real de quien reclama' },
  { clave: 'otra_parte', grupo: 'partes', etiqueta: 'La otra parte (nombre completo)' },
  { clave: 'otra_como', grupo: 'partes', etiqueta: 'Cómo nombrar a la otra parte', marca: 'demandado o demandada', opciones: ['el demandado', 'la demandada'] },
  { clave: 'domicilio_otra', grupo: 'partes', etiqueta: 'Domicilio de la otra parte' },
  { clave: 'letrado', grupo: 'partes', etiqueta: 'Abogado o abogada' },
  { clave: 'matricula', grupo: 'partes', etiqueta: 'Matrícula' },
  { clave: 'domicilio', grupo: 'partes', etiqueta: 'Domicilio constituido' },

  { clave: 'hijo', grupo: 'hijo', etiqueta: 'Nombre completo del hijo o la hija' },
  { clave: 'hijo_dni', grupo: 'hijo', etiqueta: 'DNI del hijo o la hija' },
  { clave: 'hijo_como', grupo: 'hijo', etiqueta: 'Cómo nombrarlo en el escrito', marca: 'el niño o la niña', opciones: ['el niño', 'la niña', 'el adolescente', 'la adolescente'] },
  { clave: 'nacimiento', grupo: 'hijo', etiqueta: 'Fecha de nacimiento', fecha: true },
  { clave: 'ciudad', grupo: 'hijo', etiqueta: 'Ciudad donde vive', ayuda: 'Define el juzgado competente (art. 716 del Código Civil y Comercial).' },

  { clave: 'cuota', grupo: 'cuota', etiqueta: 'Cuota mensual que se pide', ayuda: 'Monto o porcentaje. Lo decidís vos: la app no recomienda uno.' },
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
  { clave: 'aporte_desde', grupo: 'obl', etiqueta: 'Desde cuándo', marca: 'desde cuándo aporta así', ayuda: 'Ej.: marzo de 2026' },
  { clave: 'prueba_aporte', grupo: 'obl', etiqueta: 'Con qué se prueba', marca: 'prueba de los pagos', ayuda: 'Ej.: los comprobantes de transferencia' },

  ...RUBROS.map((r): CampoDemanda => ({ clave: r.clave, grupo: 'nec', etiqueta: `${r.nombre} ($ por mes)` })),
  { clave: 'prueba_gastos', grupo: 'nec', etiqueta: 'Con qué se prueban', marca: 'prueba de los gastos', ayuda: 'Ej.: las facturas y el contrato de alquiler' },

  { clave: 'trabajo', grupo: 'pos', etiqueta: 'En qué trabaja la otra parte', marca: 'trabajo de la otra parte', ayuda: 'Ej.: un comercio, con empleo registrado. Si es informal, poné cuántos días por mes y cuánto por día.' },
  { clave: 'ingresos', grupo: 'pos', etiqueta: 'Cuánto gana por mes, aproximadamente' },
  { clave: 'bienes', grupo: 'pos', etiqueta: 'Bienes u otros ingresos (opcional)', ayuda: 'Ej.: un automóvil y un local alquilado' },
  { clave: 'prueba_ingresos', grupo: 'pos', etiqueta: 'Documentos que lo muestran (opcional)' },
  { clave: 'oficio_a', grupo: 'pos', etiqueta: 'A quién se piden informes', marca: 'a quién se piden informes', ayuda: 'Ej.: su empleador, o ARCA y ANSES' },

  { clave: 'tareas', grupo: 'cui', etiqueta: 'De qué se ocupa quien reclama', marca: 'tareas de cuidado', ayuda: 'Ej.: llevarlo a la escuela, los turnos médicos y las comidas' },
  { clave: 'prueba_cuidado', grupo: 'cui', etiqueta: 'Documentos que lo muestran', marca: 'prueba del cuidado', ayuda: 'Ej.: la constancia de la escuela. Si solo hay testigos, dejalo vacío.' },

  { clave: 'cuota_provisoria', grupo: 'pro', etiqueta: 'Cuota provisoria que se pide', ayuda: 'Monto o porcentaje. Lo decidís vos.' },
  { clave: 'urgencia', grupo: 'pro', etiqueta: 'Por qué no se puede esperar', marca: 'por qué no se puede esperar', ayuda: 'Ej.: se deben dos meses de alquiler' },
  { clave: 'prueba_urgencia', grupo: 'pro', etiqueta: 'Con qué se prueba', marca: 'prueba de la urgencia', ayuda: 'Ej.: la intimación del locador' },

  { clave: 'testigos', grupo: 'prueba', etiqueta: 'Testigos (opcional)', ayuda: 'Nombre y domicilio, uno por renglón. Son tres como máximo.', largo: true },
  { clave: 'testigos_sobre', grupo: 'prueba', etiqueta: 'Sobre qué declaran', marca: 'sobre qué declaran', ayuda: 'Ej.: quién cuida al niño cada día' },
];

/** Cada campo por su clave. */
export const CAMPO = new Map(CAMPOS.map((c) => [c.clave, c]));

/** Los campos que no hacen falta con lo ya contestado no se piden. */
export function campoVisible(c: CampoDemanda, v: Valores): boolean {
  if (c.clave === 'aporte_monto') return v.aporta !== NO_APORTA;
  if (c.clave === 'testigos_sobre') return !!v.testigos?.trim();
  return true;
}

const GRUPOS_FIJOS: { id: GrupoId; titulo: string }[] = [
  { id: 'partes', titulo: 'Las partes y el abogado' },
  { id: 'hijo', titulo: 'El hijo o la hija' },
  { id: 'cuota', titulo: 'La cuota' },
  { id: 'fechas', titulo: 'Mediación e intimación' },
  { id: 'hechos', titulo: 'Los hechos' },
  { id: 'prueba', titulo: 'Testigos' },
];

// --- Bloques --------------------------------------------------------------------

export type BloqueId = 'obl' | 'nec' | 'pos' | 'cui' | 'pro' | 'int';
export type Valores = Record<string, string>;
export type Seleccion = Record<BloqueId, boolean>;

type Fallo = { id: string; cita: string; dice: string };

export type Bloque = {
  id: BloqueId;
  titulo: string;
  exige: string;
  prueba: string;
  cuandoNo: string;
  fallos: Fallo[];
  /** Por qué se propone, con lo que ya se sabe del caso. */
  porque: (v: Valores, hoy: string) => string;
  /** Lo que se pierde si se saca. */
  siFalta?: string;
};

const CAMARA_11400: Omit<Fallo, 'dice'> = { id: 'juris-111913', cita: 'Cámara de Apelaciones de Río Grande, expte. 11400/2025, 27/08/2025' };
const CAMARA_11417: Omit<Fallo, 'dice'> = { id: 'juris-112483', cita: 'Cámara de Apelaciones de Río Grande, expte. 11417/2025, 03/09/2025' };
const CAMARA_11299: Omit<Fallo, 'dice'> = { id: 'juris-111923', cita: 'Cámara de Apelaciones de Río Grande, expte. 11299/2025, 21/08/2025' };

export const BLOQUES: Bloque[] = [
  {
    id: 'obl',
    titulo: 'Obligación de ambos progenitores',
    exige: 'El vínculo, y que el hijo tenga menos de 21 años.',
    prueba: 'Partida, movimientos bancarios y mensajes sobre los pagos.',
    cuandoNo: 'Si el hijo ya cumplió 21. Si estudia, corresponde el art. 663 del Código Civil y Comercial, que tiene otros requisitos.',
    fallos: [],
    porque: (v) =>
      v.aporta === NO_APORTA
        ? 'La otra parte no aporta nada.'
        : v.aporta === APORTA_PARTE
          ? `La otra parte aporta solo ${v.aporte_monto?.trim() ? `${escribirMonto(v.aporte_monto)} por mes` : 'una parte'}.`
          : 'Rige para los dos, aunque el hijo viva con uno solo.',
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
  return { obl: true, nec: true, pos: true, cui: true, pro: true, int: intimacion(v, hoy)?.aTiempo ?? false };
}

export function guardarSeleccion(s: Seleccion): string {
  return BLOQUES.filter((b) => s[b.id]).map((b) => b.id).join(',');
}

export function leerSeleccion(texto: string | undefined): Seleccion | null {
  if (texto === undefined) return null;
  const ids = texto.split(',');
  return Object.fromEntries(BLOQUES.map((b) => [b.id, ids.includes(b.id)])) as Seleccion;
}

/** Los datos que hay que tener, por tema: los de los bloques solo si van. */
export function gruposDeDatos(s: Seleccion): { id: GrupoId; titulo: string }[] {
  const deBloques = BLOQUES.filter((b) => s[b.id] && CAMPOS.some((c) => c.grupo === b.id)).map(({ id, titulo }) => ({ id, titulo }));
  return [...GRUPOS_FIJOS.filter((g) => g.id !== 'prueba'), ...deBloques, ...GRUPOS_FIJOS.filter((g) => g.id === 'prueba')];
}

// --- Datos que salen de otros ----------------------------------------------------

const limpio = (v: Valores, clave: string) => (v[clave] ?? '').trim();

function gastosCargados(v: Valores) {
  return RUBROS.flatMap((r) => (limpio(v, r.clave) ? [{ ...r, texto: limpio(v, r.clave), monto: leerMonto(v[r.clave]) }] : []));
}

const testigosDe = (v: Valores) => limpio(v, 'testigos').split('\n').map((t) => t.trim().replace(/[.;,]$/, '')).filter(Boolean);

/** «los comprobantes» → «comprobantes», para la lista de prueba documental. */
const sinArticulo = (t: string) => t.replace(/^(el|la|los|las|un|una|unos|unas) /i, '').replace(/[.;,]$/, '');

const MONTOS = new Set(['cuota', 'cuota_provisoria', 'aporte_monto', 'ingresos']);

/** Datos que se arman con otro campo: si ese falta, lo que se pide es ese. */
const DERIVADOS: Record<string, { de: string; armar: (valor: string) => string }> = {
  hijo_de: { de: 'hijo_como', armar: (c) => (c.startsWith('la ') ? 'hija' : 'hijo') },
  su_hijo: { de: 'hijo_como', armar: (c) => (c.startsWith('la ') ? 'su hija' : 'su hijo') },
  libera: { de: 'otra_como', armar: (c) => (c.startsWith('la ') ? 'la' : 'lo') },
  intimado: { de: 'otra_como', armar: (c) => (c.startsWith('la ') ? 'intimada' : 'intimado') },
};

function lector(v: Valores): (clave: string) => Dato {
  return (clave) => {
    if (clave === 'total') {
      const gastos = gastosCargados(v);
      const malo = gastos.find((g) => g.monto === null);
      if (gastos.length === 0 || malo) return { falta: malo?.clave ?? RUBROS[0].clave, etiqueta: 'total de los gastos' };
      return { valor: escribirMonto(gastos.reduce((s, g) => s + g.monto!, 0)) };
    }
    const derivado = DERIVADOS[clave];
    const origen = derivado?.de ?? clave;
    const valor = limpio(v, origen);
    const campo = CAMPO.get(origen)!;
    // Una fecha mal escrita no entra en el escrito.
    if (!valor || (campo.fecha && !leerFecha(valor))) return { falta: origen, etiqueta: campo.marca ?? campo.etiqueta };
    if (derivado) return { valor: derivado.armar(valor) };
    if (campo.fecha) return { valor: formatoCorto(leerFecha(valor)) };
    return { valor: MONTOS.has(clave) ? escribirMonto(valor) : valor };
  };
}

// --- Armado ---------------------------------------------------------------------

const DEL_CODIGO = `del ${CCYC}`;

type Texto = string | { item: string };

function fundamento(id: Exclude<BloqueId, 'int'>, v: Valores): Texto[] {
  switch (id) {
    case 'obl': {
      const aporte = v.aporta === NO_APORTA ? 'no aporta' : v.aporta === APORTA_PARTE ? 'aporta solo {{aporte_monto}} por mes' : '{{aporta}}';
      return [
        `Ambos progenitores tienen la obligación de criar a sus hijos, alimentarlos y educarlos conforme a su condición y fortuna, aunque el cuidado personal esté a cargo de uno de ellos ([[c658|art. 658 ${DEL_CODIGO}]]). En este caso, {{otra_parte}} ${aporte} desde {{aporte_desde}}, según surge de {{prueba_aporte}}. Que {{hijo_como}} viva con {{cliente}} no {{libera}} libera de esa obligación.`,
      ];
    }
    case 'nec':
      return [
        `Los alimentos comprenden manutención, educación, esparcimiento, vestimenta, habitación, asistencia y gastos por enfermedad ([[c659|art. 659 ${DEL_CODIGO}]]). Los gastos mensuales de {{hijo_como}} son:`,
        ...gastosCargados(v).map((g) => ({ item: `${g.nombre}: ${escribirMonto(g.texto)}.` })),
        'Suman {{total}} y surgen de {{prueba_gastos}}.',
      ];
    case 'pos':
      return [
        `La cuota debe ser proporcional a las posibilidades económicas de quien la debe y a las necesidades de quien la recibe ([[c659|art. 659 ${DEL_CODIGO}]]). {{otra_parte}} trabaja en {{trabajo}} y percibe alrededor de {{ingresos}} por mes${limpio(v, 'prueba_ingresos') ? ', según surge de {{prueba_ingresos}}' : ''}.${limpio(v, 'bienes') ? ' Además, tiene {{bienes}}.' : ''} Se denuncia así su caudal en forma aproximada ([[l147_586_2|art. 586.2 de la Ley 147]]) y se pide informe a {{oficio_a}}.`,
      ];
    case 'cui': {
      const testigos = testigosDe(v).length > 0;
      const documentos = limpio(v, 'prueba_cuidado') !== '';
      const prueba = documentos || !testigos ? `según surge de {{prueba_cuidado}}${testigos ? ' y dirán los testigos ofrecidos' : ''}` : 'como dirán los testigos ofrecidos';
      return [
        `Las tareas cotidianas que realiza {{cliente}} en el cuidado personal de {{hijo_como}} tienen un valor económico y constituyen un aporte a su manutención ([[c660|art. 660 ${DEL_CODIGO}]]). En este caso, se ocupa de {{tareas}}, ${prueba}. Ese aporte debe considerarse al fijar la cuota a cargo de {{otra_parte}}.`,
      ];
    }
    case 'pro':
      return [
        `El juez puede fijar alimentos provisorios desde el principio de la causa ([[c544|art. 544 ${DEL_CODIGO}]]). {{^hijo_como}} no puede esperar hasta la sentencia, porque {{urgencia}}, según surge de {{prueba_urgencia}}. Por eso se pide una cuota provisoria de {{cuota_provisoria}}, que se actualice {{actualizacion}} hasta que se dicte sentencia.`,
      ];
  }
}

const DESDE_MEDIACION =
  'La cuota debe abonarse desde la fecha en que se presentó el formulario de mediación, el {{mediacion_fecha}} ([[l147_592_1|art. 592.1 de la Ley 147]]), según la constancia que se acompaña. Las cuotas atrasadas devengan intereses ([[l147_592_2|art. 592.2 de la misma ley]]).';
const DESDE_INTIMACION = `{{otra_parte}} fue {{intimado}} por medio fehaciente el {{intimacion_fecha}}, y esta demanda se presenta dentro de los seis meses. Por eso la cuota se debe desde ese día ([[c669|art. 669 ${DEL_CODIGO}]]).`;

export type Armado = { sumilla: string; renglones: Renglon[]; cuerpo: string; faltan: string[] };

export function armarDemanda(v: Valores, s: Seleccion): Armado {
  const dato = lector(v);
  const renglones: Renglon[] = [];
  const poner = (clase: Renglon['clase'], texto: string, bloque?: string) =>
    renglones.push({ clase, partes: componer(texto, dato), ...(bloque ? { bloque } : {}) });
  const lista = (textos: string[]) => textos.forEach((t, i) => poner('item', `${i + 1}. ${t}`));

  poner('parrafo', 'Señor juez o señora jueza de Familia:');
  poner(
    'parrafo',
    '{{cliente}}, DNI {{documento}}, con domicilio real en {{domicilio_real}}, con el patrocinio de {{letrado}} (matrícula {{matricula}}) y domicilio constituido en {{domicilio}}, se presenta y dice:',
  );

  poner('titulo', 'I. OBJETO');
  poner(
    'parrafo',
    `Promueve demanda de alimentos contra {{otra_parte}}, con domicilio en {{domicilio_otra}}, a favor de {{su_hijo}}, {{hijo}}. Pide una cuota mensual de {{cuota}}, que se actualice {{actualizacion}}${s.pro ? ', y una cuota provisoria de {{cuota_provisoria}} hasta la sentencia' : ''}.`,
  );
  poner('parrafo', `El juzgado es competente porque {{hijo_como}} tiene su centro de vida en {{ciudad}} ([[c716|art. 716 ${DEL_CODIGO}]]).`);

  poner('titulo', 'II. VÍNCULO');
  poner(
    'parrafo',
    `{{hijo}}, DNI {{hijo_dni}}, nació el {{nacimiento}} y es {{hijo_de}} de {{cliente}} y de {{otra_parte}}, según la partida que se acompaña. La demanda se promueve en su representación ([[c661|art. 661, inc. a, ${DEL_CODIGO}]]). Queda así acreditado el título por el que se piden los alimentos ([[l147_586_1|art. 586.1 de la Ley 147]]).`,
  );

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
    poner('subtitulo', `${++n}. ${b.titulo}`, b.id);
    for (const t of fundamento(b.id, v)) {
      if (typeof t === 'string') poner('parrafo', t, b.id);
      else poner('item', t.item, b.id);
    }
  }
  poner('subtitulo', `${++n}. Desde cuándo se debe`, 'int');
  poner('parrafo', s.int ? DESDE_INTIMACION : DESDE_MEDIACION, 'int');

  // La prueba reúne lo que cada fundamento invocó.
  const documentos = [
    'partida de nacimiento',
    'constancia de mediación',
    ...(s.obl ? [limpio(v, 'prueba_aporte')] : []),
    ...(s.nec ? [limpio(v, 'prueba_gastos')] : []),
    ...(s.pos ? [limpio(v, 'prueba_ingresos')] : []),
    ...(s.cui ? [limpio(v, 'prueba_cuidado')] : []),
    ...(s.pro ? [limpio(v, 'prueba_urgencia')] : []),
    ...(s.int ? ['carta documento con aviso de recibo'] : []),
  ].filter(Boolean).map(sinArticulo);
  const testigos = testigosDe(v);
  poner('titulo', 'VI. PRUEBA');
  poner('parrafo', 'Se ofrece la siguiente prueba ([[l147_586_3|art. 586.3 de la Ley 147]]):');
  lista([
    `Documental: ${[...new Set(documentos)].join('; ')}.`,
    ...(s.pos ? ['Informativa: se libre oficio a {{oficio_a}} para que informe los ingresos de {{otra_como}}.'] : []),
    ...(testigos.length ? [`Testimonial: ${testigos.join('; ')}, para que ${testigos.length > 1 ? 'declaren' : 'declare'} sobre {{testigos_sobre}}.`] : []),
  ]);

  poner('titulo', 'VII. PETITORIO');
  poner('parrafo', 'Por lo expuesto, se solicita que:');
  lista([
    'Se tenga por presentada la demanda y por acreditado el vínculo.',
    ...(s.pro ? ['Se fije una cuota provisoria de {{cuota_provisoria}}.'] : []),
    `Se ordene la prueba${s.pos ? ' informativa' : ''} y se señale la audiencia del [[l147_587|art. 587 de la Ley 147]].`,
    'Se acompañe a la cédula el texto de la Ley 531, como manda su [[l531_5|art. 5]].',
    `Se fije una cuota definitiva de {{cuota}}, por mes adelantado, que se actualice {{actualizacion}}, desde el {{${s.int ? 'intimacion_fecha' : 'mediacion_fecha'}}}.`,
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

export type AvisoDemanda = { grupo: GrupoId; texto: string };

export function avisosDeLaDemanda(v: Valores, s: Seleccion, hoy: string): AvisoDemanda[] {
  const avisos: AvisoDemanda[] = BLOQUES.flatMap((b) => (b.siFalta && !s[b.id] ? [{ grupo: b.id, texto: b.siFalta }] : []));
  const sumar = (grupo: GrupoId, texto: string) => avisos.push({ grupo, texto });

  for (const c of CAMPOS) {
    if (c.fecha && limpio(v, c.clave) && !leerFecha(v[c.clave])) sumar(c.grupo, `${c.etiqueta}: la fecha no es válida. Usá dd/mm/aaaa.`);
  }

  const nacio = leerFecha(v.nacimiento ?? '');
  if (nacio) {
    const [a, m, d] = nacio.split('-').map(Number);
    const [ha, hm, hd] = hoy.split('-').map(Number);
    const edad = ha - a - (hm < m || (hm === m && hd < d) ? 1 : 0);
    if (diasEntre(nacio, hoy) < 0) sumar('hijo', 'La fecha de nacimiento es posterior a hoy.');
    else if (edad >= 21) sumar('hijo', 'Ya cumplió 21 años. Este escrito no corresponde: si estudia, mirá el art. 663 del Código Civil y Comercial.');
    else if (edad >= 18)
      sumar('hijo', 'Ya cumplió 18 años. Este escrito es para menores de edad: quien convive reclama por derecho propio (art. 662 del Código Civil y Comercial).');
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
    for (const g of gastosCargados(v)) if (g.monto === null) sumar('nec', `${g.nombre}: escribí solo el monto, por ejemplo 220.000. Así se puede sumar.`);
  }
  if (testigosDe(v).length > 3) sumar('prueba', 'Son más de tres testigos, que es el máximo (art. 587.1 de la Ley 147).');
  return avisos;
}
