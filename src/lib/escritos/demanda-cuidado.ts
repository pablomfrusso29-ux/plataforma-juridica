// Demanda de cuidado personal, de régimen de comunicación o de las dos cosas, por
// bloques, para Tierra del Fuego. El título, el objeto y el petitorio se ajustan a lo
// que se elija.
//
// Pablo leyó y aprobó los textos el 28/12/2026. Las normas se cotejaron ese día con la
// Biblioteca. Si se cambia un texto, hay que cambiar VERSION_TEXTOS y volver a pasarlo
// por su revisión.

import { hoyISO, leerFecha } from '../fechas';
import {
  avisosDeFechas,
  CAMPOS_PRUEBA,
  camposQueFaltan,
  deLaLey,
  delCodigo,
  edadEn,
  hoja,
  lector,
  limpio,
  pruebaOfrecida,
  pruebaVisible,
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
  type Valores,
} from './bloques';

const VERSION_TEXTOS = '2026-12-28';

/** Si el caso, por su materia o su título, es de cuidado personal o de comunicación. */
export const esDeCuidado = (caso: { titulo: string; materia: string | null }) =>
  /\bcuidado personal|\btenencia de|\br[eé]gimen de (comunicaci[oó]n|visitas)/i.test(`${caso.materia ?? ''} ${caso.titulo}`);

/** Las únicas normas que el escrito puede citar. */
export const NORMAS: Record<string, NormaCitada> = {
  ...Object.fromEntries([557, 650, 651, 652, 653, 655, 656, 707, 716, 723].map((n) => [`c${n}`, delCodigo(n)])),
  c706: delCodigo(706, ', inc. c'),
  c721: delCodigo(721, ', inc. d'),
  l804_18: deLaLey(804, 18),
  l147_260: deLaLey(147, 260),
};

// --- Datos --------------------------------------------------------------------

export type BloqueId = 'com' | 'alt' | 'uni' | 'reg' | 'aco' | 'inc' | 'pro';
export type Seleccion = Record<BloqueId, boolean>;

const QUIEN_PIDE = 'Quien demanda';
const EL_OTRO = 'El otro progenitor';
const CUAL = [QUIEN_PIDE, EL_OTRO];
const CASADOS = 'Estuvieron casados';
const UNION = 'Convivieron sin casarse';
const NUNCA = 'No convivieron';
const LO_VE = 'Tienen contacto';
const NO_LO_VE = 'No tienen contacto';

export const CAMPOS: CampoEscrito[] = [
  { clave: 'cliente', grupo: 'partes', etiqueta: 'Quién demanda', marca: 'quien demanda' },
  { clave: 'documento', grupo: 'partes', etiqueta: 'DNI de quien demanda' },
  { clave: 'domicilio_real', grupo: 'partes', etiqueta: 'Domicilio real de quien demanda' },
  { clave: 'otra_parte', grupo: 'partes', etiqueta: 'El otro progenitor (nombre completo)', marca: 'el otro progenitor' },
  { clave: 'domicilio_otra', grupo: 'partes', etiqueta: 'Domicilio del otro progenitor' },
  { clave: 'convivencia', grupo: 'partes', etiqueta: '¿Convivieron?', marca: 'si convivieron', opciones: [CASADOS, UNION, NUNCA] },
  { clave: 'separados_desde', grupo: 'partes', etiqueta: 'Desde cuándo no conviven', marca: 'desde cuándo no conviven', ayuda: 'Ej.: marzo de 2026' },
  { clave: 'letrado', grupo: 'partes', etiqueta: 'Abogado o abogada' },
  { clave: 'matricula', grupo: 'partes', etiqueta: 'Matrícula' },
  { clave: 'domicilio', grupo: 'partes', etiqueta: 'Domicilio constituido' },

  { clave: 'hijos', grupo: 'hijos', etiqueta: 'Nombre, DNI y edad de cada uno', marca: 'nombre, DNI y edad de los hijos', ayuda: 'Ej.: Niña Ejemplo, DNI 00.000.000, de 9 años' },
  { clave: 'hijos_como', grupo: 'hijos', etiqueta: 'Cómo nombrarlos en el escrito', marca: 'el hijo o la hija', opciones: ['el hijo', 'la hija', 'los hijos', 'las hijas'] },
  { clave: 'ciudad', grupo: 'hijos', etiqueta: 'Ciudad donde está su centro de vida', marca: 'ciudad', ayuda: 'Define el juzgado competente (art. 716 del Código Civil y Comercial).' },

  { clave: 'mediacion_fecha', grupo: 'mediacion', etiqueta: 'Cuándo se presentó el formulario', marca: 'fecha del formulario de mediación', fecha: true },
  { clave: 'mediacion_fin', grupo: 'mediacion', etiqueta: 'Cómo terminó', marca: 'cómo terminó la mediación', ayuda: 'Ej.: sin acuerdo el 02/11/2026' },

  { clave: 'vive_con', grupo: 'actual', etiqueta: 'Con quién vive hoy', marca: 'con quién vive hoy', opciones: CUAL },
  { clave: 'vive_domicilio', grupo: 'actual', etiqueta: 'En qué domicilio', marca: 'domicilio donde vive hoy' },
  { clave: 'rutina', grupo: 'actual', etiqueta: 'Quién se ocupa de cada cosa', marca: 'quién se ocupa de la escuela, la salud y las actividades', ayuda: 'En frases completas. Ej.: Su madre la lleva a la escuela. Su padre la acompaña al pediatra.', largo: true },
  { clave: 've_al_otro', grupo: 'actual', etiqueta: 'Contacto con el otro progenitor', marca: 'si hay contacto con el otro progenitor', opciones: [LO_VE, NO_LO_VE] },
  { clave: 've_dias', grupo: 'actual', etiqueta: 'Qué días y horarios', marca: 'días y horarios actuales', ayuda: 'Ej.: los sábados de 10 a 18' },
  { clave: 'sin_contacto', grupo: 'actual', etiqueta: 'Desde cuándo no hay contacto', marca: 'desde cuándo no hay contacto', ayuda: 'Ej.: agosto de 2026' },
  { clave: 'prueba_actual', grupo: 'actual', etiqueta: 'Con qué se prueba', marca: 'prueba de la situación actual', ayuda: 'Ej.: las constancias de la escuela y del pediatra' },
  { clave: 'prohibicion', grupo: 'actual', etiqueta: '¿Hay una prohibición de contacto vigente? (opcional)', opciones: ['No', 'Sí'] },

  { clave: 'reside_con', grupo: 'com', etiqueta: 'Con quién viviría de manera principal', marca: 'con quién viviría', opciones: CUAL },
  { clave: 'com_razones', grupo: 'com', etiqueta: 'Por qué pueden compartir el cuidado', marca: 'razones para compartir el cuidado', ayuda: 'Ej.: viven cerca y los dos se ocupan de la escuela' },
  { clave: 'prueba_com', grupo: 'com', etiqueta: 'Con qué se prueba', marca: 'prueba del cuidado compartido' },

  { clave: 'alt_periodo', grupo: 'alt', etiqueta: 'Cuánto tiempo con cada uno', marca: 'período con cada progenitor', ayuda: 'Ej.: una semana' },
  { clave: 'alt_razones', grupo: 'alt', etiqueta: 'Por qué es mejor que el indistinto', marca: 'razones del cuidado alternado' },
  { clave: 'prueba_alt', grupo: 'alt', etiqueta: 'Con qué se prueba', marca: 'prueba del cuidado alternado', ayuda: 'Que las dos casas tienen lugar y están cerca de la escuela' },
  { clave: 'alt_fechas', grupo: 'alt', etiqueta: 'Cómo se reparten vacaciones, feriados y cumpleaños', marca: 'reparto de vacaciones, feriados y cumpleaños', ayuda: 'Ej.: por mitades y de manera alternada' },

  { clave: 'uni_hechos', grupo: 'uni', etiqueta: 'Conductas concretas, con su fecha', marca: 'conductas concretas con su fecha', ayuda: 'Hechos, no calificaciones. Van en una sola frase.', largo: true },
  { clave: 'prueba_uni', grupo: 'uni', etiqueta: 'Con qué se prueban', marca: 'prueba de esas conductas', ayuda: 'Ej.: el informe de la escuela y la medida de protección' },

  { clave: 'reg_dias', grupo: 'reg', etiqueta: 'Días y horarios', marca: 'días y horarios propuestos', ayuda: 'Ej.: los martes y jueves de 17 a 20, y fines de semana por medio' },
  { clave: 'reg_fechas', grupo: 'reg', etiqueta: 'Cómo se reparten vacaciones, feriados y cumpleaños', marca: 'reparto de vacaciones, feriados y cumpleaños', ayuda: 'Ej.: por mitades y de manera alternada' },
  { clave: 'reg_medio', grupo: 'reg', etiqueta: 'Contacto los demás días', marca: 'medio y horario de contacto', ayuda: 'Ej.: videollamada, a las 19' },
  { clave: 'reg_traslado', grupo: 'reg', etiqueta: 'Quién se ocupa de los traslados y dónde', marca: 'quién se ocupa de los traslados y dónde', ayuda: 'Ej.: su padre, en la casa de la madre' },

  { clave: 'aco_plazo', grupo: 'aco', etiqueta: 'Por cuánto tiempo', marca: 'plazo de los encuentros acompañados', ayuda: 'Ej.: tres meses' },
  { clave: 'aco_quien', grupo: 'aco', etiqueta: 'En presencia de quién', marca: 'persona o institución que acompaña', ayuda: 'Ej.: la abuela paterna' },
  { clave: 'aco_hechos', grupo: 'aco', etiqueta: 'Por qué', marca: 'hechos que lo justifican' },
  { clave: 'prueba_aco', grupo: 'aco', etiqueta: 'Con qué se prueba', marca: 'prueba de esos hechos' },

  { clave: 'inc_origen', grupo: 'inc', etiqueta: 'Dónde se fijó el régimen', marca: 'dónde se fijó el régimen', opciones: ['la sentencia', 'el convenio homologado'] },
  { clave: 'inc_fecha', grupo: 'inc', etiqueta: 'Fecha de la sentencia o de la homologación', fecha: true },
  { clave: 'inc_veces', grupo: 'inc', etiqueta: 'Qué días se incumplió', marca: 'fechas de los incumplimientos', ayuda: 'Ej.: el 3, el 10 y el 17 de octubre de 2026' },
  { clave: 'prueba_inc', grupo: 'inc', etiqueta: 'Con qué se prueba', marca: 'prueba de los incumplimientos', ayuda: 'Ej.: los mensajes de cada fecha' },
  { clave: 'inc_medida', grupo: 'inc', etiqueta: 'Qué medida se pide', marca: 'medida para asegurar el cumplimiento', ayuda: 'Tiene que ser razonable. Ej.: que se recuperen los días perdidos' },

  { clave: 'pro_que', grupo: 'pro', etiqueta: 'Qué se pide mientras dure el proceso', marca: 'cuidado o régimen provisorio', ayuda: 'Ej.: el régimen de comunicación propuesto' },
  { clave: 'pro_urgencia', grupo: 'pro', etiqueta: 'Por qué es urgente', marca: 'por qué es urgente', ayuda: 'Ej.: lleva tres meses sin ver a su padre' },
  { clave: 'prueba_pro', grupo: 'pro', etiqueta: 'Con qué se prueba', marca: 'prueba de la urgencia' },

  ...CAMPOS_PRUEBA,
];

const CAMPO = new Map(CAMPOS.map((c) => [c.clave, c]));

function campoVisible(c: CampoEscrito, v: Valores): boolean {
  if (c.clave === 'separados_desde') return v.convivencia !== NUNCA;
  if (c.clave === 've_dias') return v.ve_al_otro === LO_VE;
  if (c.clave === 'sin_contacto') return v.ve_al_otro === NO_LO_VE;
  return pruebaVisible(c.clave, v);
}

// --- Bloques --------------------------------------------------------------------

export const BLOQUES: (Bloque & { id: BloqueId })[] = [
  {
    id: 'com',
    titulo: 'Cuidado compartido indistinto',
    exige: 'El juez debe otorgarlo primero, salvo que no sea posible o perjudique al hijo.',
    prueba: 'La organización actual, los horarios de trabajo y la distancia entre las casas.',
    cuandoNo: 'Si hay conductas concretas que dañan al hijo.',
    fallos: [
      {
        id: 'ba-187701',
        cita: 'Cámara de Apelación de Trenque Lauquen, causa 93.702, 15/05/2023',
        dice: 'De otra provincia. Mantuvo el cuidado indistinto y rechazó pasar al alternado, porque los chicos no podían dormir en la casa del padre.',
      },
    ],
    porque: () => 'Es la primera alternativa que fija la ley (art. 651). Si solo se discute la comunicación, sacalo.',
  },
  {
    id: 'alt',
    titulo: 'Cuidado compartido alternado',
    exige: 'Razones fundadas que muestren que es mejor para el hijo que el indistinto.',
    prueba: 'Que las dos casas tienen lugar, están cerca de la escuela y ya funcionan así.',
    cuandoNo: 'Si el hijo no puede dormir en una de las casas o si las distancias lo complican.',
    fallos: [],
    porque: () => 'Si pasa períodos con cada progenitor. Reemplaza al indistinto.',
  },
  {
    id: 'uni',
    titulo: 'Cuidado unipersonal',
    exige: 'Es excepcional. El juez mira quién facilita el trato con el otro, la edad y la opinión del hijo, y la situación existente.',
    prueba: 'Informes de la escuela o de salud, denuncias, medidas de protección y testigos directos.',
    cuandoNo: 'Si solo hay mala relación entre los adultos.',
    fallos: [
      {
        id: 'ba-194116',
        cita: 'Cámara Segunda de Apelación de La Plata, causa 138.143, 23/12/2024',
        dice: 'De otra provincia. Dijo que el cuidado de uno solo es excepcional y que esa excepcionalidad debe probarse. Confirmó el compartido pese al conflicto entre los progenitores.',
      },
    ],
    porque: () => 'Solo con hechos concretos que perjudiquen al hijo. Reemplaza al compartido.',
  },
  {
    id: 'reg',
    titulo: 'Régimen de comunicación',
    exige: 'El plan indica lugar y tiempo con cada uno, responsabilidades, fechas especiales y contacto a distancia (art. 655 del Código Civil y Comercial).',
    prueba: 'Horarios de escuela y de trabajo, domicilios y lo que se venía haciendo.',
    cuandoNo: 'Con cuidado alternado: ahí alcanza con el reparto de vacaciones y fechas especiales.',
    fallos: [],
    porque: () => 'Fija días, horarios, vacaciones y traslados.',
  },
  {
    id: 'aco',
    titulo: 'Encuentros acompañados',
    exige: 'Toda decisión debe tener en cuenta el interés superior del hijo.',
    prueba: 'Informes profesionales, medidas de protección vigentes o antecedentes concretos.',
    cuandoNo: 'Si no hay un riesgo concreto.',
    fallos: [],
    porque: () => 'Es transitorio. También lo puede ofrecer quien quiere recuperar el contacto.',
  },
  {
    id: 'inc',
    titulo: 'Incumplimiento del régimen',
    exige: 'Un régimen fijado por sentencia o convenio homologado, y un incumplimiento reiterado.',
    prueba: 'La resolución, los mensajes de cada fecha, constancias policiales y testigos.',
    cuandoNo: 'Si el régimen era solo de palabra. En ese caso se pide que se fije uno, con «Régimen de comunicación».',
    fallos: [],
    porque: () => 'Solo si ya había un régimen fijado por sentencia o convenio homologado.',
  },
  {
    id: 'pro',
    titulo: 'Medida provisoria',
    exige: 'Si convivieron, un proceso de divorcio o urgencia (arts. 721 y 723 del Código Civil y Comercial). Si no, un perjuicio inminente o irreparable (art. 260 de la Ley 147).',
    prueba: 'El tiempo que lleva sin contacto, un cambio brusco de casa o de escuela, o un riesgo actual.',
    cuandoNo: 'Si hoy hay una organización que funciona.',
    fallos: [],
    porque: (v) => (v.ve_al_otro === NO_LO_VE ? 'Hoy no hay contacto: conviene pedir algo mientras dure el proceso.' : 'Solo si hay una urgencia mientras dure el proceso.'),
  },
];

/** Las tres formas de cuidado se reemplazan entre sí. */
const EXCLUYE: Record<string, string[]> = { com: ['alt', 'uni'], alt: ['com', 'uni'], uni: ['com', 'alt'] };

export function seleccionPropuesta(v: Valores, _hoy = '', elegidos: Partial<Seleccion> = {}): Seleccion {
  return { com: !elegidos.alt && !elegidos.uni, alt: false, uni: false, reg: !elegidos.alt, aco: false, inc: false, pro: v.ve_al_otro === NO_LO_VE };
}

function gruposDeDatos(s: Seleccion): Grupo[] {
  return [
    { id: 'partes', titulo: 'Los progenitores y el abogado' },
    { id: 'hijos', titulo: 'El hijo, la hija o los hijos' },
    { id: 'mediacion', titulo: 'Mediación' },
    { id: 'actual', titulo: 'Cómo vive hoy' },
    ...BLOQUES.filter((b) => s[b.id]).map(({ id, titulo }) => ({ id, titulo })),
    { id: 'prueba', titulo: 'Informes y testigos' },
  ];
}

// --- Armado ---------------------------------------------------------------------

/** La forma que concuerda con «el hijo», «la hija», «los hijos» o «las hijas». */
const segun = (uno: string, varios: string) => ({ de: 'hijos_como', armar: (c: string) => (/^l[oa]s /.test(c) ? varios : uno) });
const conGenero = (elHijo: string, laHija: string, losHijos: string, lasHijas: string) => ({
  de: 'hijos_como',
  armar: (c: string) => ({ 'el hijo': elHijo, 'la hija': laHija, 'los hijos': losHijos, 'las hijas': lasHijas })[c] ?? elHijo,
});

const DERIVADOS: Derivados = {
  la_partida: segun('la partida que se acompaña', 'las partidas que se acompañan'),
  vive: segun('vive', 'viven'),
  esta: segun('está', 'están'),
  este: segun('esté', 'estén'),
  estara: segun('estará', 'estarán'),
  resida: segun('resida', 'residan'),
  tiene: segun('tiene', 'tienen'),
  comunicara: segun('comunicará', 'comunicarán'),
  sea: segun('sea', 'sean'),
  oido: conGenero('oído', 'oída', 'oídos', 'oídas'),
  lo: conGenero('lo', 'la', 'los', 'las'),
};

/** El nombre del progenitor que se eligió en `campo`, o el del otro. */
function progenitor(v: Valores, campo: string, otro = false): Dato {
  if (!v[campo]) return { falta: campo, etiqueta: CAMPO.get(campo)!.marca! };
  return parte(v, (v[campo] === QUIEN_PIDE) !== otro ? 'cliente' : 'otra_parte');
}

function parte(v: Valores, clave: 'cliente' | 'otra_parte'): Dato {
  const nombre = limpio(v, clave);
  return nombre ? { valor: nombre } : { falta: clave, etiqueta: CAMPO.get(clave)!.marca! };
}

const DEL = 'del Código Civil y Comercial';

export function armarDemanda(v: Valores, s: Seleccion): Armado {
  const cuidado = s.com || s.alt || s.uni;
  const { renglones, poner, titulo, lista } = hoja(
    lector(v, {
      campos: CAMPO,
      montos: new Set(),
      derivados: DERIVADOS,
      calculados: {
        conviviente: () => progenitor(v, 'vive_con'),
        no_conviviente: () => progenitor(v, 'vive_con', true),
        residencia: () => progenitor(v, 'reside_con'),
        // Con quién es la comunicación: quien no tendría a los hijos de manera principal.
        visita: () => (s.uni ? parte(v, 'otra_parte') : progenitor(v, s.com ? 'reside_con' : 'vive_con', true)),
      },
    }),
  );

  const pedidos = [
    ...(cuidado ? ['se fije el cuidado personal'] : []),
    ...(s.reg ? [cuidado ? 'el régimen de comunicación' : 'se fije el régimen de comunicación'] : []),
  ];
  const objeto = pedidos.length ? pedidos.join(' y ') : 'se resuelva sobre la comunicación';

  poner('parrafo', 'Señor juez o señora jueza de Familia:');
  poner(
    'parrafo',
    '{{cliente}}, DNI {{documento}}, con domicilio real en {{domicilio_real}}, con el patrocinio de {{letrado}} (matrícula {{matricula}}) y domicilio constituido en {{domicilio}}, se presenta y dice:',
  );

  titulo('OBJETO');
  poner('parrafo', `Promueve demanda contra {{otra_parte}}, con domicilio en {{domicilio_otra}}, para que ${objeto} de {{hijos_como}}.`);

  titulo('VÍNCULO Y COMPETENCIA');
  const convivencia =
    v.convivencia === NUNCA ? 'Los progenitores no convivieron.' : v.convivencia ? 'No conviven desde {{separados_desde}}.' : '{{^convivencia}}.';
  poner(
    'parrafo',
    `{{cliente}} y {{otra_parte}} son los progenitores de {{hijos}}, según {{la_partida}}. ${convivencia} El centro de vida de {{hijos_como}} está en {{ciudad}}. Por eso el juzgado es competente ([[c716|art. 716 ${DEL}]]).`,
  );

  titulo('MEDIACIÓN');
  poner(
    'parrafo',
    'El formulario se presentó el {{mediacion_fecha}}. La mediación terminó {{mediacion_fin}}, según la constancia que se acompaña ([[l804_18|art. 18 de la Ley provincial 804]]).',
  );

  titulo('SITUACIÓN ACTUAL');
  const contacto =
    v.ve_al_otro === LO_VE ? 'Con {{no_conviviente}} {{esta}} {{ve_dias}}' : v.ve_al_otro === NO_LO_VE ? 'No {{tiene}} contacto con {{no_conviviente}} desde {{sin_contacto}}' : 'Con {{no_conviviente}}: {{ve_al_otro}}';
  poner('parrafo', `Hoy {{hijos_como}} {{vive}} con {{conviviente}} en {{vive_domicilio}}. {{^rutina}}. ${contacto}, según surge de {{prueba_actual}}.`);

  if (s.com) {
    titulo('CUIDADO PERSONAL COMPARTIDO', 'com');
    poner(
      'parrafo',
      `Se pide el cuidado personal compartido con modalidad indistinta, y que {{hijos_como}} {{resida}} de manera principal con {{residencia}} ([[c650|art. 650 ${DEL}]]). Es la primera alternativa que fija la ley ([[c651|art. 651 del mismo Código]]). Los dos progenitores pueden compartir las decisiones y las tareas, porque {{com_razones}}, según surge de {{prueba_com}}.`,
      'com',
    );
  }
  if (s.alt) {
    titulo('CUIDADO PERSONAL ALTERNADO', 'alt');
    poner(
      'parrafo',
      `Se pide el cuidado personal compartido con modalidad alternada ([[c650|art. 650 ${DEL}]]). {{^hijos_como}} {{estara}} {{alt_periodo}} con cada progenitor. En este caso es más beneficioso que el indistinto ([[c656|art. 656 del mismo Código]]), porque {{alt_razones}}, según surge de {{prueba_alt}}. Las vacaciones, los feriados y los cumpleaños se repartirán así: {{alt_fechas}}.`,
      'alt',
    );
  }
  if (s.uni) {
    titulo('CUIDADO PERSONAL UNIPERSONAL', 'uni');
    poner(
      'parrafo',
      `Se pide que el cuidado personal quede a cargo de {{cliente}}. El cuidado compartido perjudicaría a {{hijos_como}} por estas conductas de {{otra_parte}}: {{uni_hechos}}, según surge de {{prueba_uni}} ([[c656|art. 656 ${DEL}]]). {{cliente}} facilita el trato con el otro progenitor y mantiene el centro de vida actual ([[c653|art. 653 del mismo Código]]).`,
      'uni',
    );
  }
  if (s.reg) {
    titulo('RÉGIMEN DE COMUNICACIÓN', 'reg');
    const base = s.uni
      ? `{{visita}} tiene el derecho y el deber de una comunicación fluida con {{hijos_como}} ([[c652|art. 652 ${DEL}]]).`
      : `Corresponde fijar los tiempos de {{hijos_como}} con cada progenitor ([[c655|art. 655]] y [[c656|art. 656 ${DEL}]]).`;
    poner(
      'parrafo',
      `${base} Se propone que {{este}} con {{visita}} {{reg_dias}}. Las vacaciones, los feriados y los cumpleaños se repartirán así: {{reg_fechas}}. Los demás días se {{comunicara}} por {{reg_medio}}. {{^lo}} buscará y {{lo}} llevará de regreso {{reg_traslado}}.`,
      'reg',
    );
  }
  if (s.aco) {
    titulo('ENCUENTROS ACOMPAÑADOS', 'aco');
    poner(
      'parrafo',
      `Se pide que, por {{aco_plazo}}, los encuentros sean en presencia de {{aco_quien}}, porque {{aco_hechos}}, según surge de {{prueba_aco}}. Es una medida transitoria, para cuidar a {{hijos_como}} sin cortar el vínculo ([[c706|art. 706, inc. c, ${DEL}]]).`,
      'aco',
    );
  }
  if (s.inc) {
    titulo('INCUMPLIMIENTO DEL RÉGIMEN', 'inc');
    poner(
      'parrafo',
      `El régimen fijado por {{inc_origen}} el {{inc_fecha}} se incumplió estas veces: {{inc_veces}}, según surge de {{prueba_inc}}. Por eso se piden medidas razonables para asegurar que se cumpla ([[c557|art. 557 ${DEL}]]): {{inc_medida}}.`,
      'inc',
    );
  }
  if (s.pro) {
    titulo('MEDIDA PROVISORIA', 'pro');
    const norma = v.convivencia === NUNCA ? '[[l147_260|art. 260 de la Ley provincial 147]]' : `[[c721|art. 721, inc. d]], y [[c723|art. 723 ${DEL}]]`;
    poner(
      'parrafo',
      `Mientras dure el proceso, se pide que se fije de manera provisoria {{pro_que}} (${norma}). Es urgente porque {{pro_urgencia}}, según surge de {{prueba_pro}}.`,
      'pro',
    );
  }

  titulo('DERECHO A SER OÍDO');
  poner('parrafo', `Se pide que {{hijos_como}} {{sea}} {{oido}} y que su opinión se tenga en cuenta según su edad y madurez ([[c707|art. 707 ${DEL}]]).`);

  titulo('PRUEBA');
  poner('parrafo', 'Se ofrece la siguiente prueba:');
  lista([
    ...pruebaOfrecida(v, [
      /^l[oa]s /.test(v.hijos_como ?? '') ? 'partidas de nacimiento' : 'partida de nacimiento',
      'constancia de mediación',
      limpio(v, 'prueba_actual'),
      ...BLOQUES.filter((b) => s[b.id]).map((b) => limpio(v, `prueba_${b.id}`)),
    ]),
    'Informe del equipo interdisciplinario sobre la situación de {{hijos_como}}.',
  ]);

  titulo('PETITORIO');
  poner('parrafo', 'Por lo expuesto, se solicita que:');
  lista([
    'Se tenga por presentada la demanda y por ofrecida la prueba.',
    'Se corra traslado a {{otra_parte}}.',
    'Se dé intervención al Ministerio Público.',
    ...(s.pro ? ['Se fije de manera provisoria {{pro_que}}.'] : []),
    'Se oiga a {{hijos_como}}.',
    ...(s.com ? ['Se fije el cuidado personal compartido con modalidad indistinta, con residencia principal con {{residencia}}.'] : []),
    ...(s.alt ? ['Se fije el cuidado personal compartido con modalidad alternada.'] : []),
    ...(s.uni ? ['Se fije el cuidado personal unipersonal a cargo de {{cliente}}.'] : []),
    ...(s.reg ? ['Se fije el régimen de comunicación propuesto.'] : []),
    ...(s.aco ? ['Se disponga que, por {{aco_plazo}}, los encuentros sean en presencia de {{aco_quien}}.'] : []),
    ...(s.inc ? ['Se ordenen las medidas para asegurar que se cumpla el régimen de comunicación.'] : []),
  ]);
  poner('parrafo', 'Proveer de conformidad, que será justicia.');

  const temas = [...(cuidado ? ['CUIDADO PERSONAL'] : []), ...(s.reg || s.aco ? ['RÉGIMEN DE COMUNICACIÓN'] : [])];
  return {
    sumilla: [
      temas.length ? `DEMANDA POR ${temas.join(' Y ')}.` : 'PROMUEVE DEMANDA.',
      ...(s.inc ? ['PIDE MEDIDAS POR INCUMPLIMIENTO.'] : []),
      ...(s.pro ? ['PIDE MEDIDA PROVISORIA.'] : []),
      'OFRECE PRUEBA.',
    ].join(' '),
    renglones,
    cuerpo: textoPlano(renglones),
    faltan: camposQueFaltan(renglones),
  };
}

// --- Avisos -----------------------------------------------------------------------

export function avisosDeLaDemanda(v: Valores, s: Seleccion, hoy: string): AvisoEscrito[] {
  const avisos = avisosDeFechas(CAMPOS, v);
  const sumar = (grupo: string, texto: string) => avisos.push({ grupo, texto });
  if (!BLOQUES.some((b) => b.id !== 'pro' && s[b.id])) sumar('com', 'Falta elegir qué se pide: el cuidado, el régimen de comunicación o las medidas para que se cumpla.');
  if (s.alt && s.reg) sumar('reg', 'Con cuidado alternado no hace falta: el reparto de vacaciones y fechas especiales ya va en ese bloque.');
  if (v.prohibicion === 'Sí') {
    if (s.reg) sumar('reg', 'Hay una prohibición de contacto vigente. Revisala antes de proponer días y horarios.');
    if (s.com || s.alt) sumar(s.com ? 'com' : 'alt', 'Hay una prohibición de contacto vigente. Revisá si corresponde el cuidado compartido.');
  }
  if (s.uni && v.vive_con === EL_OTRO) sumar('uni', 'Contestaste que hoy vive con el otro progenitor, y este bloque dice que se mantiene el centro de vida actual. Corregilo a mano si no es así.');
  if (s.pro && !limpio(v, 'mediacion_fin')) {
    sumar('mediacion', 'Si no hubo mediación, la medida urgente se puede pedir antes: el juez la resuelve y después deriva (art. 18 de la Ley 804). En ese caso, corregí esta parte a mano.');
  }
  for (const [clave, texto] of [
    ['mediacion_fecha', 'La fecha del formulario es posterior a hoy.'],
    ['inc_fecha', 'La fecha de la sentencia o de la homologación es posterior a hoy.'],
  ]) {
    const fecha = leerFecha(v[clave] ?? '');
    if (fecha && fecha > hoy && (clave !== 'inc_fecha' || s.inc)) sumar(CAMPO.get(clave)!.grupo, texto);
  }
  return avisos;
}

/** Alimentos y viaje piden los datos de un solo hijo en campos separados. */
export function adaptar(otro: Valores): Valores {
  if (otro.hijos || !limpio(otro, 'hijo')) return otro;
  const nacio = leerFecha(otro.nacimiento ?? '');
  const anios = nacio ? edadEn(nacio, hoyISO()) : 0;
  return {
    ...otro,
    hijos: [limpio(otro, 'hijo'), otro.hijo_dni && `DNI ${limpio(otro, 'hijo_dni')}`, anios > 0 && `de ${anios} ${anios === 1 ? 'año' : 'años'}`].filter(Boolean).join(', '),
    hijos_como: otro.hijo_como ? (otro.hijo_como.startsWith('la ') ? 'la hija' : 'el hijo') : '',
  };
}

export const DEMANDA_CUIDADO: EscritoPorBloques = {
  modelo: 'cuidado-demanda-bloques',
  titulo: 'Demanda de cuidado personal y comunicación por bloques',
  nombre: 'Demanda de cuidado y comunicación',
  detalle: 'Para Tierra del Fuego. Sirve para pedir el cuidado, el régimen de comunicación o las dos cosas. No usa IA.',
  siempre: 'objeto, vínculo, mediación, situación actual, opinión del hijo, prueba y petitorio',
  version: VERSION_TEXTOS,
  validado: true,
  normas: NORMAS,
  campos: CAMPOS,
  bloques: BLOQUES,
  campoVisible,
  grupos: (s) => gruposDeDatos(s as Seleccion),
  tomaDatosDe: ['alim-demanda-bloques', 'divorcio-demanda-bloques', 'viaje-pedido-bloques'],
  adaptar,
  opcionales: ['prueba'],
  excluye: EXCLUYE,
  propuesta: seleccionPropuesta,
  armar: (v, s) => armarDemanda(v, s as Seleccion),
  avisos: (v, s, hoy) => avisosDeLaDemanda(v, s as Seleccion, hoy),
};
