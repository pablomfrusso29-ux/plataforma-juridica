// «Llegó una cédula»: qué se propone según qué notifican. Son reglas fijas, sin
// IA: el plazo sale del motor (src/lib/plazos/reglas.ts), con su norma. El
// abogado confirma todo antes de agendar.
import {
  buscarPlazo,
  buscarRegla,
  calcularPlazo,
  COMPUTO,
  esDiaHabil,
  fechaCorta,
  NOMBRE_TIPO_DIAS,
  normaDelRegimen,
  normaParaGuardar,
  proximoDiaHabil,
  sumar,
  TIPO_DIAS_FUERO,
  type Fuente,
  type Fuero,
  type JurisdiccionConPlazos,
  type ResultadoPlazo,
  type TipoDias,
  type TipoProceso,
} from '../plazos';
import { formatoCorto } from '../fechas';
import type { RolParte, TipoExpediente } from '../tipos';
import type { Regimen, ReglaRegimen } from '../plazos/armar';
import { sinAvisoElectronico, tieneReglaElectronica } from './electronica';
import { AVISO_ELECTRONICA_DE_OTRA } from './lectura';

export type Proceso = 'civil' | 'ejecutivo' | 'laboral' | 'contencioso' | 'administrativo';

export const NOMBRE_PROCESO: Record<Proceso, string> = {
  civil: 'Civil y comercial',
  ejecutivo: 'Ejecutivo',
  laboral: 'Laboral',
  contencioso: 'Contencioso administrativo',
  administrativo: 'Expediente administrativo',
};

const FUERO: Record<Proceso, Fuero> = {
  civil: 'civil',
  ejecutivo: 'civil',
  laboral: 'civil',
  contencioso: 'contencioso',
  administrativo: 'administrativo',
};

const EDICION_147 = 'https://www.legistdf.gob.ar/lp/leyes/Ediciones%20Digitales/147%20Final.pdf';
const ley147 = (articulo: string, pagina: number): Fuente => ({
  norma: `Ley 147 (TDF), ${articulo}`,
  url: `${EDICION_147}#page=${pagina}`,
  oficial: true,
});

/** Lo que se puede hacer frente a la notificación. */
export type Opcion = {
  titulo: string;
  /** Plazo del motor. Sin regla, los días los escribe el abogado (o es una audiencia). */
  reglaId?: string;
  /** Se hace en la audiencia que fija la cédula. */
  audiencia?: true;
  /** Norma de la vía cuando no hay regla. */
  fuente?: Fuente;
  /** Modelo de escrito (src/lib/escritos/modelos.ts). */
  modelo?: string;
  aviso?: string;
  /** Qué pasa después; reemplaza al del tipo. */
  despues?: string;
};

/** Cuándo se propone cada tarea: enseguida, unos días antes de vencer o el día del vencimiento. */
type Cuando = 'ya' | 'borrador' | 'vencimiento';
type TareaTipo = [titulo: string, cuando: Cuando];

export type Respuesta = {
  texto: string;
  /** Si falta, vale para todos los del tipo. */
  procesos?: Proceso[];
  /** Tipo de proceso cargado en el expediente que la deja elegida. */
  tipoProceso?: TipoProceso | TipoProceso[];
  /** Si la carátula lo dice, queda elegida. */
  caratula?: RegExp;
  opciones: Opcion[];
  /** Otros plazos que corren a la vez. `desde` es la notificación, salvo que diga audiencia. */
  extras?: { titulo: string; reglaId: string; desde?: 'audiencia' }[];
  avisos?: string[];
  tareas?: TareaTipo[];
  /** Qué pasa después; reemplaza al del tipo. */
  despues?: string;
  /** El acto cierra la vía administrativa. */
  agotaVia?: true;
};

export type TipoNotificacion = {
  id: string;
  procesos: Proceso[];
  titulo: string;
  pregunta?: string;
  respuestas: Respuesta[];
  avisos?: string[];
  /** Solo si la carátula lo dice. */
  avisosPorCaratula?: { caratula: RegExp; aviso: string }[];
  tareas: TareaTipo[];
  despues?: string;
  /** La notifica la Administración: la regla de la cédula electrónica judicial no se aplica. */
  administrativa?: true;
};

export const BORRADOR: TareaTipo = ['Tener listo el borrador', 'borrador'];
export const AVISAR_RECURSO: TareaTipo[] = [['Avisarle al cliente y decidir si se recurre', 'ya'], BORRADOR];
export const PEDIR_RESPUESTA: TareaTipo[] = [['Mandarle al cliente lo que llegó y pedirle respuesta', 'ya'], BORRADOR];
export const PEDIR_VERSION: TareaTipo = ['Pedirle al cliente su versión y los documentos', 'ya'];
export const DEMANDA: TareaTipo[] = [PEDIR_VERSION, ['Revisar si hay excepciones previas', 'ya'], BORRADOR];
const VA_EN_PERSONA: TareaTipo = ['Avisarle al cliente que tiene que ir en persona', 'ya'];

export const PRESENTAR = 'Cuando lo presentes, tocá «Marcar como presentado» en el escrito: queda anotado en el expediente y ahí tildás lo que quedó cumplido.';

const ACLARACION: Opcion = {
  titulo: 'Pedir aclaración',
  reglaId: 'civ-aclaratoria',
  modelo: 'aclaratoria',
  aviso: 'Si pedís aclaración, los plazos de los otros recursos corren desde que te notifican lo que se resuelva (Ley 147, art. 267.2).',
};

export const ES_DE_ALIMENTOS = /\balimentos?\b|\balimentari[ao]s?\b/i;
const ALIMENTOS_INCIDENTE =
  'Si resuelve un aumento, una disminución o el cese de la cuota, va por incidente (Ley 147, art. 598.1) y se apelaría en 6 días (art. 276.1). No tenemos un fallo que lo confirme: por prudencia, contá 5.';

export const TIPOS: TipoNotificacion[] = [
  {
    id: 'demanda',
    procesos: ['civil'],
    titulo: 'Traslado de una demanda',
    pregunta: '¿Qué trámite dice la cédula?',
    respuestas: [
      { texto: 'Ordinario', tipoProceso: 'ordinario', opciones: [{ titulo: 'Contestar la demanda', reglaId: 'civ-contestacion-ordinario', modelo: 'contesta-demanda' }] },
      { texto: 'Ordinario, contra la Provincia, un municipio o una comuna', opciones: [{ titulo: 'Contestar la demanda', reglaId: 'civ-contestacion-estado', modelo: 'contesta-demanda' }] },
      { texto: 'Sumario', tipoProceso: 'sumario', opciones: [{ titulo: 'Contestar la demanda', reglaId: 'civ-contestacion-sumario', modelo: 'contesta-demanda' }] },
      {
        texto: 'Sumarísimo',
        tipoProceso: 'sumarisimo',
        opciones: [{ titulo: 'Contestar la demanda', reglaId: 'civ-contestacion-sumarisimo', modelo: 'contesta-demanda' }],
        avisos: ['En el sumarísimo no se admiten excepciones previas ni reconvención (Ley 147, art. 433.1).'],
        tareas: [PEDIR_VERSION, BORRADOR],
      },
    ],
    tareas: DEMANDA,
    despues: PRESENTAR,
  },
  {
    id: 'demanda',
    procesos: ['laboral'],
    titulo: 'Traslado de una demanda',
    pregunta: '¿Cómo dice la cédula que se contesta?',
    respuestas: [
      {
        // Va primero: si el juzgado dio un plazo y se espera la audiencia, se pierde la contestación.
        texto: 'Por escrito, en un plazo',
        opciones: [{ titulo: 'Contestar la demanda', reglaId: 'civ-contestacion-sumario', modelo: 'contesta-demanda' }],
        avisos: [
          'La Ley 147 prevé que en lo laboral se conteste en una audiencia (art. 642.2), pero hay juzgados que ordenan contestar antes por escrito, en los 10 días del sumario (arts. 431.1 y 638). Vale lo que ordena la cédula. Si da otros días, escribilos en «Otro plazo».',
          'Presentá la prueba y las excepciones con la contestación. No cuentes con los 3 días posteriores a la audiencia (Ley 147, art. 642.3): están pensados para cuando se contesta en la audiencia.',
        ],
        tareas: [['Pedirle recibos, legajo, contratos y registros', 'ya'], PEDIR_VERSION, ['Revisar si hay excepciones previas', 'ya'], ['Tener lista la contestación y la prueba', 'borrador']],
        despues: PRESENTAR,
      },
      {
        texto: 'En la audiencia',
        opciones: [{ titulo: 'Contestar la demanda en la audiencia', audiencia: true, fuente: ley147('art. 642.2', 85), modelo: 'contesta-demanda' }],
        extras: [{ titulo: 'Último día para ofrecer toda la prueba', reglaId: 'lab-ofrecer-prueba', desde: 'audiencia' }],
        avisos: ['Se contesta y se oponen excepciones en la audiencia, y las partes tienen que ir en persona (Ley 147, art. 642.2). Controlá que la cédula no dé además un plazo para contestar por escrito.'],
      },
    ],
    tareas: [VA_EN_PERSONA, ['Pedirle recibos, legajo y registros', 'ya'], ['Tener lista la contestación y la prueba', 'borrador']],
    despues: 'Si el juez deriva a mediación, el plazo para ofrecer prueba se suspende (Ley 147, art. 642.2).',
  },
  {
    id: 'demanda',
    procesos: ['contencioso'],
    titulo: 'Traslado de una demanda',
    pregunta: '¿Qué trámite tiene?',
    respuestas: [
      {
        texto: 'Ordinario',
        tipoProceso: 'contencioso',
        opciones: [{ titulo: 'Contestar la demanda', reglaId: 'ca-contestacion', modelo: 'contesta-demanda' }],
        extras: [{ titulo: 'Último día para las excepciones previas', reglaId: 'ca-excepciones' }],
      },
      { texto: 'Sumario', tipoProceso: 'contencioso_sumario', opciones: [{ titulo: 'Contestar la demanda', reglaId: 'ca-contestacion-sumario', modelo: 'contesta-demanda' }] },
    ],
    tareas: DEMANDA,
    despues: PRESENTAR,
  },
  {
    id: 'pago',
    procesos: ['ejecutivo'],
    titulo: 'Intimación de pago',
    respuestas: [{ texto: 'Intimación de pago', opciones: [{ titulo: 'Oponer excepciones', reglaId: 'eje-excepciones', modelo: 'excepciones-ejecutivo' }] }],
    avisos: ['Se oponen todas en un solo escrito, con la prueba ofrecida. Si no se oponen, el juez dicta sentencia de remate (Ley 147, art. 478).'],
    tareas: [['Preguntarle al cliente si pagó y pedirle los comprobantes', 'ya'], ['Constituir domicilio', 'vencimiento'], BORRADOR],
    despues: PRESENTAR,
  },
  {
    id: 'traslado',
    procesos: ['civil', 'ejecutivo', 'laboral', 'contencioso'],
    titulo: 'Traslado de un escrito o de documentos',
    pregunta: '¿De qué es el traslado?',
    respuestas: [
      { procesos: ['civil', 'ejecutivo', 'laboral'], texto: 'Un escrito o documentos', opciones: [{ titulo: 'Contestar el traslado', reglaId: 'civ-traslado', modelo: 'contesta-traslado' }] },
      {
        procesos: ['civil'],
        texto: 'Un escrito, en un sumarísimo',
        tipoProceso: 'sumarisimo',
        opciones: [{ titulo: 'Contestar el traslado', reglaId: 'civ-sumarisimo', modelo: 'contesta-traslado' }],
      },
      { procesos: ['contencioso'], texto: 'Un escrito o documentos', opciones: [{ titulo: 'Contestar el traslado', reglaId: 'ca-traslado', modelo: 'contesta-traslado' }] },
      { procesos: ['contencioso'], texto: 'Un pedido de medida cautelar', opciones: [{ titulo: 'Contestar la medida cautelar', reglaId: 'ca-vista-cautelar', modelo: 'contesta-cautelar' }] },
      { procesos: ['civil'], texto: 'Excepciones previas', opciones: [{ titulo: 'Contestar las excepciones', reglaId: 'civ-traslado-excepciones', modelo: 'contesta-traslado' }] },
      { procesos: ['ejecutivo'], texto: 'Excepciones', opciones: [{ titulo: 'Contestar las excepciones', reglaId: 'eje-traslado-excepciones', modelo: 'contesta-traslado' }] },
      { procesos: ['civil'], texto: 'Una reconvención', opciones: [{ titulo: 'Contestar la reconvención', reglaId: 'civ-contestacion-reconvencion', modelo: 'contesta-demanda' }] },
      {
        procesos: ['civil', 'ejecutivo', 'laboral'],
        texto: 'Una liquidación',
        opciones: [{ titulo: 'Contestar la liquidación', reglaId: 'civ-traslado-liquidacion', modelo: 'contesta-traslado' }],
        tareas: [['Rehacer la cuenta de la liquidación', 'ya'], BORRADOR],
      },
    ],
    tareas: PEDIR_RESPUESTA,
    despues: PRESENTAR,
  },
  {
    id: 'resolucion',
    procesos: ['civil', 'ejecutivo', 'laboral'],
    titulo: 'Una providencia o resolución que me perjudica',
    respuestas: [
      {
        texto: 'Resolución',
        opciones: [
          { titulo: 'Recurso de reposición', reglaId: 'civ-reposicion', modelo: 'reposicion' },
          { titulo: 'Apelación', reglaId: 'civ-apelacion-interlocutoria', modelo: 'apelacion-interlocutoria', aviso: 'Antes de apelar, controlá que la resolución sea apelable.' },
          ACLARACION,
        ],
      },
    ],
    tareas: AVISAR_RECURSO,
    despues: PRESENTAR,
  },
  {
    id: 'sentencia',
    procesos: ['civil'],
    titulo: 'Una sentencia',
    pregunta: '¿De dónde es?',
    respuestas: [
      {
        texto: 'Primera instancia',
        opciones: [{ titulo: 'Apelar la sentencia', reglaId: 'civ-apelacion-definitiva', modelo: 'apelacion-definitiva' }, ACLARACION],
        avisos: ['Si es de alimentos, elegí «Primera instancia, alimentos»: se apela en 5 días, no en 15.'],
      },
      {
        texto: 'Primera instancia, sumarísimo',
        tipoProceso: 'sumarisimo',
        opciones: [{ titulo: 'Apelar la sentencia', reglaId: 'civ-apelacion-sumarisimo', modelo: 'apelacion-definitiva' }, ACLARACION],
      },
      {
        texto: 'Primera instancia, alimentos',
        caratula: ES_DE_ALIMENTOS,
        opciones: [{ titulo: 'Apelar la sentencia', reglaId: 'civ-apelacion-sumarisimo', modelo: 'alim-apelacion' }, ACLARACION],
        avisos: [
          'La sentencia que fija alimentos se apela en 5 días, no en 15: el Superior Tribunal le aplicó las reglas del sumarísimo (expte. 2734/20 STJ-SR, mayo de 2021; Código Civil y Comercial, art. 543; Ley 147, art. 433.2).',
          ALIMENTOS_INCIDENTE,
        ],
      },
      {
        texto: 'Cámara',
        opciones: [
          {
            titulo: 'Recurso de casación',
            reglaId: 'civ-casacion',
            modelo: 'casacion',
            aviso: 'La casación no procede contra cualquier sentencia: controlá el monto y los demás límites (Ley 147, art. 286).',
          },
          ACLARACION,
        ],
      },
    ],
    tareas: AVISAR_RECURSO,
    despues: PRESENTAR,
  },
  {
    id: 'sentencia',
    procesos: ['laboral'],
    titulo: 'Una sentencia',
    respuestas: [{ texto: 'Sentencia', opciones: [{ titulo: 'Apelar la sentencia', reglaId: 'lab-apelacion-definitiva', modelo: 'apelacion-definitiva' }, ACLARACION] }],
    avisos: ['En lo laboral son 6 días, no los 15 del juicio civil.'],
    tareas: AVISAR_RECURSO,
    despues: PRESENTAR,
  },
  {
    id: 'sentencia',
    procesos: ['ejecutivo'],
    titulo: 'Sentencia de remate',
    respuestas: [{ texto: 'Sentencia de remate', opciones: [{ titulo: 'Apelar la sentencia de remate', fuente: ley147('art. 490', 68), modelo: 'apelacion-definitiva' }] }],
    avisos: ['El art. 490 de la Ley 147 dice en qué casos se apela, pero no el plazo. La app no lo supone: los días los ponés vos.'],
    tareas: AVISAR_RECURSO,
    despues: PRESENTAR,
  },
  {
    id: 'pericia',
    procesos: ['civil', 'laboral'],
    titulo: 'Un dictamen pericial',
    respuestas: [{ texto: 'Dictamen', opciones: [{ titulo: 'Pedir aclaraciones o impugnar la pericia', reglaId: 'civ-pericia', modelo: 'impugna-pericia' }] }],
    avisos: ['También se puede hacer en la audiencia de prueba (Ley 147, art. 419).'],
    tareas: [['Mandarle el dictamen al cliente o a su consultor técnico', 'ya'], BORRADOR],
    despues: PRESENTAR,
  },
  {
    id: 'audiencia',
    procesos: ['civil', 'laboral'],
    titulo: 'Una audiencia',
    respuestas: [{ texto: 'Audiencia', opciones: [{ titulo: 'Ir a la audiencia', audiencia: true }] }],
    avisos: [
      'A la audiencia preliminar la parte tiene que ir en persona. Si falta sin justificar, se dan por reconocidos los hechos que afirmó la otra parte, salvo prueba en contrario o cuestiones de orden público (Ley 147, art. 369).',
    ],
    tareas: [VA_EN_PERSONA, ['Preparar la audiencia con el cliente', 'borrador']],
    despues: 'Lo que se resuelva en la audiencia se tiene por notificado en el acto (Ley 147, art. 148): los plazos corren desde ese día.',
  },
  {
    id: 'acto',
    procesos: ['administrativo'],
    titulo: 'Una resolución que rechaza o sanciona',
    pregunta: '¿Quién la firmó?',
    respuestas: [
      {
        texto: 'Ministerio, secretaría o dirección',
        opciones: [
          {
            titulo: 'Recurso de reconsideración',
            reglaId: 'adm-reconsideracion',
            modelo: 'reconsideracion',
            aviso: 'La reconsideración lleva implícito el jerárquico en subsidio (Ley 141, art. 130).',
            despues: `${PRESENTAR} Desde ese día tienen 30 días hábiles administrativos para resolver (Ley 141, art. 129). Si no contestan, podés pedir que lo eleven al superior (art. 131).`,
          },
          {
            titulo: 'Recurso jerárquico',
            reglaId: 'adm-jerarquico',
            modelo: 'jerarquico',
            despues: `${PRESENTAR} Si no lo resuelven a tiempo (Ley 141, art. 135), podés pedir pronto despacho (art. 103) o ir al amparo por mora (art. 161).`,
          },
          { titulo: 'Aclaratoria', reglaId: 'adm-aclaratoria', modelo: 'aclaratoria-administrativa' },
        ],
      },
      {
        texto: 'Ente autárquico o descentralizado',
        opciones: [
          { titulo: 'Recurso de reconsideración', reglaId: 'adm-reconsideracion', modelo: 'reconsideracion' },
          {
            titulo: 'Recurso de alzada',
            reglaId: 'adm-alzada',
            modelo: 'alzada',
            aviso: 'Si elegís ir a juicio, perdés la vía administrativa (Ley 141, art. 138). Controlá también si el ente tiene su propia ley (art. 137).',
          },
        ],
      },
      {
        texto: 'Resolvió mi recurso y cerró la vía',
        agotaVia: true,
        opciones: [{ titulo: 'Demanda contencioso administrativa', reglaId: 'ca-demanda', modelo: 'demanda-contenciosa' }],
        tareas: [['Avisarle al cliente y decidir si se va a juicio', 'ya'], ['Pedir copia del expediente administrativo', 'ya'], BORRADOR],
      },
    ],
    tareas: [
      ['Pedir vista del expediente: suspende el plazo (Ley 141, art. 50)', 'ya'],
      ['Avisarle al cliente y pedirle los documentos', 'ya'],
      ['Ver si conviene pedir que se suspenda el acto', 'ya'],
      BORRADOR,
    ],
    despues: PRESENTAR,
  },
  {
    id: 'alegar',
    procesos: ['administrativo'],
    titulo: 'Vista para alegar',
    respuestas: [{ texto: 'Vista para alegar', opciones: [{ titulo: 'Presentar el alegato', reglaId: 'adm-alegato', modelo: 'alegato-administrativo' }] }],
    tareas: [['Repasar la prueba producida', 'ya'], BORRADOR],
    despues: PRESENTAR,
  },
  {
    id: 'elevado',
    procesos: ['administrativo'],
    titulo: 'Aviso de que mi recurso llegó al superior',
    respuestas: [{ texto: 'Recurso elevado', opciones: [{ titulo: 'Mejorar o ampliar los fundamentos', reglaId: 'adm-mejorar-recurso', modelo: 'mejora-fundamentos' }] }],
    tareas: [['Ver qué conviene sumar al recurso', 'ya'], BORRADOR],
    despues: 'Cuando vencen estos 5 días empieza el plazo para que resuelvan el jerárquico: 30 días hábiles administrativos (Ley 141, art. 135). Lo podés agendar con «Agregar vencimiento».',
  },
  {
    id: 'vista',
    procesos: ['administrativo'],
    titulo: 'Traslado, vista o intimación',
    respuestas: [{ texto: 'Traslado, vista o intimación', opciones: [{ titulo: 'Contestar la vista o el traslado', reglaId: 'adm-supletorio', modelo: 'contesta-vista-administrativa' }] }],
    tareas: PEDIR_RESPUESTA,
    despues: PRESENTAR,
  },
  {
    id: 'otro',
    procesos: ['civil', 'ejecutivo', 'laboral', 'contencioso', 'administrativo'],
    titulo: 'Otra cosa',
    respuestas: [{ texto: 'Otra cosa', opciones: [{ titulo: 'Presentar lo que pide la cédula' }] }],
    tareas: [['Avisarle al cliente', 'ya'], BORRADOR],
  },
];

/** Lo que se sabe del expediente para no preguntarlo. El abogado lo puede cambiar. */
export function procesoDe(e: { tipo: TipoExpediente; tipo_proceso: TipoProceso | null; fuero: string | null; organismo: string | null }): Proceso {
  if (e.tipo === 'administrativo') return 'administrativo';
  if (e.tipo_proceso === 'ejecutivo' || e.tipo_proceso === 'laboral') return e.tipo_proceso;
  if (e.tipo_proceso === 'contencioso' || e.tipo_proceso === 'contencioso_sumario') return 'contencioso';
  // Lo que dice el fuero manda; el organismo solo ayuda si el fuero no está cargado.
  const t = e.fuero || e.organismo || '';
  if (/contencios/i.test(t)) return 'contencioso';
  if (/laboral|trabajo/i.test(t) && !/civil/i.test(t)) return 'laboral';
  return 'civil';
}

/** Cómo queda en el expediente el fuero que eligió el abogado, para no preguntarlo de nuevo. */
export function datosDeProceso(p: Proceso): { fuero: string | null; tipo_proceso: TipoProceso | null } {
  if (p === 'administrativo') return { fuero: null, tipo_proceso: null };
  if (p === 'ejecutivo') return { fuero: NOMBRE_PROCESO.civil, tipo_proceso: 'ejecutivo' };
  return { fuero: NOMBRE_PROCESO[p], tipo_proceso: p === 'laboral' ? 'laboral' : null };
}

export const tiposDe = (proceso: Proceso) => TIPOS.filter((t) => t.procesos.includes(proceso));

export function respuestasDe(tipo: TipoNotificacion, proceso: Proceso): Respuesta[] {
  return tipo.respuestas.filter((r) => !r.procesos || r.procesos.includes(proceso));
}

/** Qué respuesta queda elegida al empezar: la que dice la carátula, la del tipo de proceso cargado o, si no hay, la primera. */
export function respuestaInicial(tipo: TipoNotificacion, proceso: Proceso, tipoProceso: TipoProceso | null, caratula = ''): number {
  const respuestas = respuestasDe(tipo, proceso);
  const porCaratula = respuestas.findIndex((r) => r.caratula?.test(caratula));
  if (porCaratula >= 0) return porCaratula;
  return Math.max(0, respuestas.findIndex((r) => tipoProceso && [r.tipoProceso].flat().includes(tipoProceso)));
}

export type Entrada = {
  proceso: Proceso;
  /** El que tiene cargado el expediente, si lo tiene. */
  tipoProceso: TipoProceso | null;
  caratula: string;
  tipo: TipoNotificacion;
  /** Fuera de Tierra del Fuego: con qué código se cuenta (los tipos son los de provincias.ts). */
  regimen?: Regimen;
  respuesta: number;
  opcion: number;
  /** La notificación dice qué recursos hay (o que cierra la vía). Solo para actos administrativos. */
  indicaRecursos: boolean;
  /** Fechas ISO; null si lo escrito no es una fecha. */
  notificacion: string | null;
  audiencia: string | null;
  /** Día en que se dictó la resolución: solo para los plazos que corren desde ahí (correDesdeElDictado). */
  dictado?: string | null;
  hora: string;
  electronica: boolean;
  /** Días que fija la cédula o que escribe el abogado; null si no puso nada. */
  dias: number | null;
  hoy: string;
};

export type VencimientoPropuesto = {
  titulo: string;
  fecha: string;
  /** Null en las audiencias: la fecha la fija la cédula. */
  plazo_dias: number | null;
  tipo_dias: TipoDias | null;
  norma: string | null;
};

export type Propuesta = {
  opcion: Opcion;
  respuesta: Respuesta;
  /** El primero es el principal. */
  vencimientos: VencimientoPropuesto[];
  /** De dónde sale el principal, en una línea. */
  cuenta: string;
  fuente: Fuente | null;
  /** Null en las audiencias. */
  calculo: ResultadoPlazo | null;
  avisos: string[];
  tareas: { titulo: string; fecha: string }[];
  despues: string | null;
  /** Para el escrito: regla que funda el plazo, o la clave de NORMA_SIN_REGLA. */
  reglaDelEscrito: string;
};

/** Días hábiles antes de vencer en que conviene tener el borrador. */
export function diasDeBorrador(habiles: number) {
  return habiles >= 10 ? 3 : 1;
}

export function anterior(fecha: string, dias: number, tipoDias: TipoDias, jurisdiccion?: JurisdiccionConPlazos): string {
  let d = fecha;
  for (let n = dias; n > 0; ) {
    d = sumar(d, -1);
    if (esDiaHabil(d, tipoDias, jurisdiccion)) n--;
  }
  return d;
}

/** Una regla de Tierra del Fuego o del régimen, con su norma y la forma de contar. */
function reglaDe(id: string, regimen?: Regimen) {
  if (!regimen) {
    const regla = buscarRegla(id)!;
    return { regla, norma: normaParaGuardar(regla), contar: (desde: string) => calcularPlazo({ notificacion: desde, dias: regla.dias, fuero: regla.fuero }) };
  }
  const { regla } = buscarPlazo(id)!;
  return {
    regla,
    norma: normaDelRegimen(regimen, regla),
    contar: (desde: string) => calcularPlazo({ notificacion: desde, dias: regla.dias, regimen, tipoDias: regla.tipoDias }),
  };
}

/** En algunos plazos la ley cuenta desde que se dictó la resolución y no desde que se notificó. */
export const correDesdeElDictado = (o: Opcion | undefined): boolean => !!o?.reglaId && !!buscarPlazo(o.reglaId)?.regla.desde.startsWith('que se dicta');

/** Qué hay que hacer y hasta cuándo, o qué dato falta para saberlo. */
export function proponer(e: Entrada): { falta: string } | Propuesta {
  const respuesta = respuestasDe(e.tipo, e.proceso)[e.respuesta];
  const opcion = respuesta?.opciones[e.opcion];
  if (!opcion) return { falta: e.tipo.pregunta && e.respuesta < 0 ? `Falta un dato para saber el plazo: ${e.tipo.pregunta}` : 'Elegí qué te notifican.' };
  if (!e.notificacion) return { falta: 'Escribí la fecha de notificación como dd/mm/aaaa.' };
  // Fuera de Tierra del Fuego la electrónica se puede tener por notificada unos días después (electronica.ts).
  if (e.notificacion > e.hoy && (!e.regimen || e.tipo.administrativa)) return { falta: 'La fecha de notificación no puede ser posterior a hoy.' };
  if (opcion.audiencia && !e.audiencia) return { falta: 'Escribí el día de la audiencia como dd/mm/aaaa.' };
  if (opcion.audiencia && e.audiencia! < e.notificacion) return { falta: 'La audiencia no puede ser anterior a la notificación.' };

  const dictado = e.regimen && correDesdeElDictado(opcion);
  if (dictado && !e.dictado) return { falta: 'Este plazo corre desde que se dictó la resolución, no desde que te notificaron. Escribí esa fecha como dd/mm/aaaa.' };
  if (dictado && e.dictado! > e.notificacion) return { falta: 'La resolución no puede ser posterior a la notificación.' };
  const desde = dictado ? e.dictado! : e.notificacion;

  const cargada = opcion.reglaId ? reglaDe(opcion.reglaId, e.regimen) : null;
  const regla = cargada?.regla ?? null;
  const fuero = regla && 'fuero' in regla ? (regla.fuero as Fuero) : FUERO[e.proceso];
  const tipoDias = regla?.tipoDias ?? e.regimen?.tipoDias ?? TIPO_DIAS_FUERO[fuero];
  const dias = e.dias ?? regla?.dias ?? null;
  if (!opcion.audiencia && !dias) {
    return { falta: 'La app no tiene un plazo cargado para esto. Escribí los días que da la cédula o la norma.' };
  }
  if (!opcion.audiencia && (!Number.isInteger(dias) || dias! < 1 || dias! > 365)) {
    return { falta: 'Los días del plazo tienen que ser un número entre 1 y 365.' };
  }

  const calculo = opcion.audiencia
    ? null
    : e.regimen
      ? calcularPlazo({ notificacion: desde, dias: dias!, regimen: e.regimen, tipoDias })
      : calcularPlazo({ notificacion: e.notificacion, dias: dias!, fuero });
  const vence = calculo?.vencimiento ?? e.audiencia!;
  // Los días escritos a mano solo cuentan como «otro plazo» si son distintos de los de la norma.
  const deLaCedula = !!calculo && (!regla || dias !== regla.dias);

  const avisos = [...(e.tipo.avisos ?? []), ...(respuesta.avisos ?? [])];
  if (dictado) avisos.push('Se contó desde el día en que se dictó la resolución, no desde la notificación.');
  if (opcion.aviso) avisos.push(opcion.aviso);
  avisos.push(...(e.tipo.avisosPorCaratula ?? []).filter((x) => x.caratula.test(e.caratula)).map((x) => x.aviso));
  if (e.regimen && regla?.nota) avisos.push(regla.nota);
  // El expediente dice sumarísimo y se eligió otra cosa: ahí casi todos los plazos son más cortos.
  const corto = e.regimen && e.tipoProceso === 'sumarisimo' ? e.regimen.reglas.find((r) => r.id.endsWith('-plazo-sumarisimo')) : undefined;
  if (corto && regla && !regla.id.includes('sumarisimo') && regla.dias > corto.dias) {
    avisos.push(`El expediente está cargado como sumarísimo: ahí los plazos son de ${corto.dias} días, salvo excepciones (${corto.fuente.norma}). Si corresponde, escribilo en «Otro plazo».`);
  }
  const agregarSumarisimo = !e.regimen && e.proceso === 'civil' && (!e.tipoProceso || e.tipoProceso === 'sumarisimo');
  if (agregarSumarisimo && e.tipo.id === 'pericia') {
    avisos.push('Si es un sumarísimo son 3 días (Ley 147, art. 433.2): escribilo en «Otro plazo».');
  }
  if (agregarSumarisimo && e.tipo.id === 'resolucion' && opcion.reglaId === 'civ-apelacion-interlocutoria') {
    avisos.push('En el sumarísimo solo se apelan la sentencia y las medidas precautorias, en 5 días (Ley 147, arts. 433.2 y 433.5).');
  }
  if (!e.regimen && e.proceso === 'civil' && opcion.reglaId === 'civ-apelacion-interlocutoria' && ES_DE_ALIMENTOS.test(e.caratula)) {
    avisos.push(ALIMENTOS_INCIDENTE);
  }
  if (deLaCedula && regla) avisos.push(`Usé los ${dias} días que escribiste. La norma da ${regla.dias} (${regla.fuente.norma}).`);

  const computo = (e.regimen ?? COMPUTO[fuero]).computo.norma;
  const norma = !calculo
    ? (opcion.fuente?.norma ?? null)
    : !deLaCedula
      ? cargada!.norma
      : opcion.fuente
        ? `Plazo cargado a mano: la norma de la vía (${opcion.fuente.norma}) no lo fija. Cómputo: ${computo}`
        : `Plazo que fija la cédula. Cómputo: ${computo}`;
  const vencimientos: VencimientoPropuesto[] = [
    {
      titulo: opcion.audiencia && e.hora.trim() ? `${opcion.titulo}, ${e.hora.trim()}` : opcion.titulo,
      fecha: vence,
      plazo_dias: calculo ? dias : null,
      tipo_dias: calculo ? tipoDias : null,
      norma,
    },
  ];
  const sumarExtra = (titulo: string, reglaId: string, desde: string) => {
    const { regla: r, norma: suya, contar } = reglaDe(reglaId, e.regimen);
    const c = contar(desde);
    vencimientos.push({ titulo, fecha: c.vencimiento, plazo_dias: r.dias, tipo_dias: r.tipoDias, norma: suya });
    return c.vencimiento;
  };
  for (const x of respuesta.extras ?? []) sumarExtra(x.titulo, x.reglaId, x.desde === 'audiencia' ? e.audiencia! : e.notificacion);
  if (e.tipo.id === 'acto' && !e.indicaRecursos) {
    if (respuesta.agotaVia) {
      const r = buscarRegla('adm-recurso-sin-indicacion')!;
      const desde = calcularPlazo({ notificacion: e.notificacion, dias: r.dias, fuero: r.fuero }).vencimiento;
      avisos.push(
        `Como no avisó que cerraba la vía, los 90 días para demandar empiezan recién cuando termina el plazo del art. 54 de la Ley 141, el ${fechaCorta(desde)}. La fecha propuesta es la más prudente.`,
      );
    } else {
      sumarExtra('Tope para recurrir: la notificación no indicó los recursos', 'adm-recurso-sin-indicacion', e.notificacion);
      avisos.push('Como la notificación no indicó los recursos, el tope es de 90 días (Ley 141, art. 54). Conviene presentarlo igual en el plazo común.');
    }
  }
  const administrativa = e.tipo.administrativa || (!e.regimen && e.proceso === 'administrativo');
  if (e.electronica && (administrativa || !tieneReglaElectronica(e.regimen?.jurisdiccion ?? 'tdf'))) avisos.push(AVISO_ELECTRONICA_DE_OTRA);
  avisos.push(...(e.regimen ? sinAvisoElectronico(calculo?.avisos ?? []) : (calculo?.avisos ?? [])));

  // La feria frena los plazos, no el trabajo del estudio: «ya» es el próximo día de semana que no sea feriado.
  const manana = proximoDiaHabil(e.hoy, 'habiles_administrativos', e.regimen?.jurisdiccion);
  // Nada se agenda para atrás: si el vencimiento ya pasó, las tareas son para hoy.
  const noAntesDeHoy = (f: string) => (f < e.hoy ? e.hoy : f);
  const fechaDe: Record<Cuando, string> = {
    ya: noAntesDeHoy(manana < vence ? manana : vence),
    borrador: noAntesDeHoy(anterior(vence, calculo ? diasDeBorrador(dias!) : 3, tipoDias, e.regimen?.jurisdiccion)),
    vencimiento: noAntesDeHoy(vence),
  };

  return {
    opcion,
    respuesta,
    vencimientos,
    cuenta: calculo ? `${dias} ${NOMBRE_TIPO_DIAS[tipoDias]}${deLaCedula ? ', el plazo que escribiste' : ''}.` : 'Fecha que fija la cédula.',
    fuente: deLaCedula ? (opcion.fuente ?? null) : (regla?.fuente ?? opcion.fuente ?? null),
    calculo,
    avisos: [...new Set(avisos)],
    tareas: (respuesta.tareas ?? e.tipo.tareas).map(([titulo, cuando]) => ({ titulo, fecha: fechaDe[cuando] })),
    despues: opcion.despues ?? respuesta.despues ?? e.tipo.despues ?? null,
    reglaDelEscrito: !calculo ? 'lab-audiencia' : !deLaCedula ? regla!.id : opcion.fuente ? 'a-mano' : 'cedula',
  };
}

/**
 * Lo que se propone cuando el plazo lo elige el abogado: en las provincias que
 * todavía no tienen armada la respuesta a cada notificación.
 */
export function proponerPlazo(e: {
  regimen: Regimen;
  regla: ReglaRegimen | null;
  titulo: string;
  calculado: { fecha: string; plazo_dias: number; tipo_dias: TipoDias; norma: string };
  resultado: ResultadoPlazo;
  electronica?: boolean;
  hoy: string;
}): Propuesta {
  const { calculado: c, regla, hoy } = e;
  const j = e.regimen.jurisdiccion;
  const noAntesDeHoy = (f: string) => (f < hoy ? hoy : f);
  const manana = proximoDiaHabil(hoy, 'habiles_administrativos', j);
  return {
    opcion: { titulo: e.titulo },
    respuesta: { texto: e.titulo, opciones: [] },
    vencimientos: [{ titulo: e.titulo, fecha: c.fecha, plazo_dias: c.plazo_dias, tipo_dias: c.tipo_dias, norma: c.norma }],
    cuenta: `${c.plazo_dias} ${NOMBRE_TIPO_DIAS[c.tipo_dias]}.`,
    fuente: regla?.fuente ?? null,
    calculo: e.resultado,
    avisos: [...new Set([...(e.electronica && !e.resultado.avisos.some((a) => /electr[oó]nica/i.test(a)) ? [AVISO_ELECTRONICA_DE_OTRA] : []), ...(regla?.nota ? [regla.nota] : []), ...e.resultado.avisos])],
    tareas: [
      { titulo: 'Avisarle al cliente', fecha: noAntesDeHoy(manana < c.fecha ? manana : c.fecha) },
      { titulo: 'Tener listo el borrador', fecha: noAntesDeHoy(anterior(c.fecha, diasDeBorrador(c.plazo_dias), c.tipo_dias, j)) },
    ],
    despues: null,
    reglaDelEscrito: 'a-mano',
  };
}

/** Dónde está una regla en las preguntas de la pantalla, para dejarla elegida al leer la cédula. */
export function ubicarRegla(proceso: Proceso, reglaId: string): { tipoId: string; respuesta: number; opcion: number } | null {
  for (const tipo of tiposDe(proceso)) {
    const respuestas = respuestasDe(tipo, proceso);
    for (let respuesta = 0; respuesta < respuestas.length; respuesta++) {
      const opcion = respuestas[respuesta].opciones.findIndex((o) => o.reglaId === reglaId);
      if (opcion >= 0) return { tipoId: tipo.id, respuesta, opcion };
    }
  }
  return null;
}

/** El fuero de un expediente que se crea desde la cédula, por la regla que se leyó. */
export function procesoDeLaRegla(regla: { id: string; fuero: Fuero }): Proceso {
  if (regla.id.startsWith('lab-')) return 'laboral';
  if (regla.id.startsWith('eje-')) return 'ejecutivo';
  return regla.fuero;
}

/** Cómo queda la notificación en el historial del expediente. */
export function movimientoDe(tipo: TipoNotificacion, respuesta: Respuesta, electronica: boolean, proceso: Proceso): { titulo: string; descripcion: string } {
  const varias = respuestasDe(tipo, proceso).length > 1;
  return {
    titulo: varias ? `${tipo.titulo}: ${respuesta.texto.charAt(0).toLowerCase()}${respuesta.texto.slice(1)}` : tipo.titulo,
    descripcion: electronica ? 'Notificación electrónica.' : 'Notificación en papel.',
  };
}

const ROL_EN_EL_RELATO: Partial<Record<RolParte, string>> = {
  actora: 'El cliente es la parte actora.',
  demandada: 'El cliente es la parte demandada.',
  tercero: 'El cliente interviene como tercero.',
  recurrente: 'El cliente es quien recurre.',
};

/** Lo que la cédula ya dice, para empezar el análisis sin volver a escribirlo. */
export function relatoDeCedula(c: {
  titulo: string;
  notificacion: string;
  electronica: boolean;
  caratula: string;
  numero: string | null;
  organismo: string | null;
  rol: RolParte | null;
  vencimientos: VencimientoPropuesto[];
}): string {
  const expediente = [`«${c.caratula.trim()}»`, c.numero && `expediente ${c.numero}`, c.organismo].filter(Boolean).join(', ');
  return [
    `Llegó una cédula. ${c.titulo}.`,
    `Se notificó el ${formatoCorto(c.notificacion)}, ${c.electronica ? 'por vía electrónica' : 'en papel'}.`,
    `Es en ${expediente}.`,
    (c.rol && ROL_EN_EL_RELATO[c.rol]) ?? null,
    ...c.vencimientos.map((v) => `Ya está agendado: ${v.titulo}, el ${formatoCorto(v.fecha)}${v.norma ? ` (${v.norma.split('. Cómputo')[0]})` : ''}.`),
  ]
    .filter(Boolean)
    .join('\n');
}
