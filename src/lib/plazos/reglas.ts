/**
 * Plazos de Tierra del Fuego con la norma que los funda.
 *
 * Solo se cargan plazos cuyo texto pudimos leer. Los de la Ley 147 se
 * cotejaron el 21/12/2026 con la edición digital oficial de la Legislatura.
 * Cuando la fuente no es el texto oficial, `fuente.oficial` es false y la app
 * lo muestra.
 */

import type { Fuente } from './calendario';

export type TipoDias = 'habiles_judiciales' | 'habiles_administrativos';

export type Fuero = 'administrativo' | 'contencioso' | 'civil';

export type ReglaComputo = {
  /** Desde cuándo y cómo se cuenta. */
  computo: Fuente;
  /** Plazo de gracia: presentación el día hábil siguiente, en las primeras horas. */
  gracia: Fuente & { detalle: string };
};

export type Regla = {
  id: string;
  fuero: Fuero;
  titulo: string;
  dias: number;
  tipoDias: TipoDias;
  /** Desde qué acto corre (para mostrar al usuario). */
  desde: string;
  fuente: Fuente;
  nota?: string;
};

const LEY_141: Omit<Fuente, 'norma'> = {
  url: 'https://www.legistdf.gob.ar/lp/leyes/Provinciales/LEYP141.pdf',
  oficial: true,
};
const LEY_133: Omit<Fuente, 'norma'> = {
  url: 'https://legistdf.gob.ar/lp/leyes/Provinciales/LEYP133.pdf',
  oficial: true,
};
const CPCC_OFICIAL: Omit<Fuente, 'norma'> = {
  url: 'https://www.legistdf.gob.ar/lp/leyes/Ediciones%20Digitales/147%20Final.pdf',
  oficial: true,
};

export const NOMBRE_FUERO: Record<Fuero, string> = {
  administrativo: 'Procedimiento administrativo (Ley 141)',
  contencioso: 'Contencioso administrativo (Ley 133)',
  civil: 'Civil, comercial, laboral (Ley 147)',
};

export const NOMBRE_TIPO_DIAS: Record<TipoDias, string> = {
  habiles_judiciales: 'días hábiles judiciales',
  habiles_administrativos: 'días hábiles administrativos',
};

export const COMPUTO: Record<Fuero, ReglaComputo> = {
  administrativo: {
    computo: { ...LEY_141, norma: 'Ley 141 (TDF), arts. 59 y 60' },
    gracia: {
      ...LEY_141,
      norma: 'Ley 141 (TDF), art. 61',
      detalle: 'dentro de las dos primeras horas del horario administrativo',
    },
  },
  contencioso: {
    computo: { ...LEY_133, norma: 'Ley 133 (TDF), art. 15' },
    gracia: {
      ...CPCC_OFICIAL,
      norma: 'Ley 147 (TDF), art. 139.3, aplicable por art. 16 Ley 133',
      detalle: 'dentro de las dos primeras horas de despacho',
    },
  },
  civil: {
    computo: { ...CPCC_OFICIAL, norma: 'Ley 147 (TDF), art. 168' },
    gracia: {
      ...CPCC_OFICIAL,
      norma: 'Ley 147 (TDF), art. 139.3',
      detalle: 'dentro de las dos primeras horas de despacho',
    },
  },
};

export const TIPO_DIAS_FUERO: Record<Fuero, TipoDias> = {
  administrativo: 'habiles_administrativos',
  contencioso: 'habiles_judiciales',
  civil: 'habiles_judiciales',
};

export const REGLAS: Regla[] = [
  // Procedimiento administrativo provincial: Ley 141.
  {
    id: 'adm-reconsideracion',
    fuero: 'administrativo',
    titulo: 'Recurso de reconsideración',
    dias: 10,
    tipoDias: 'habiles_administrativos',
    desde: 'la notificación del acto',
    fuente: { ...LEY_141, norma: 'Ley 141 (TDF), art. 127' },
  },
  {
    id: 'adm-jerarquico',
    fuero: 'administrativo',
    titulo: 'Recurso jerárquico',
    dias: 15,
    tipoDias: 'habiles_administrativos',
    desde: 'la notificación del acto',
    fuente: { ...LEY_141, norma: 'Ley 141 (TDF), art. 134' },
  },
  {
    id: 'adm-aclaratoria',
    fuero: 'administrativo',
    titulo: 'Aclaratoria',
    dias: 5,
    tipoDias: 'habiles_administrativos',
    desde: 'la notificación del acto definitivo',
    fuente: { ...LEY_141, norma: 'Ley 141 (TDF), art. 147' },
  },
  {
    id: 'adm-alegato',
    fuero: 'administrativo',
    titulo: 'Alegato (vista para alegar)',
    dias: 10,
    tipoDias: 'habiles_administrativos',
    desde: 'la notificación de la vista',
    fuente: { ...LEY_141, norma: 'Ley 141 (TDF), art. 85' },
  },
  {
    id: 'adm-supletorio',
    fuero: 'administrativo',
    titulo: 'Trámites, traslados, vistas e informes sin plazo fijado',
    dias: 5,
    tipoDias: 'habiles_administrativos',
    desde: 'la notificación',
    fuente: { ...LEY_141, norma: 'Ley 141 (TDF), art. 62' },
  },
  {
    id: 'adm-revision',
    fuero: 'administrativo',
    titulo: 'Recurso de revisión',
    dias: 30,
    tipoDias: 'habiles_administrativos',
    desde: 'que se recobran los documentos, cesa la fuerza mayor o se comprueban los hechos',
    fuente: { ...LEY_141, norma: 'Ley 141 (TDF), art. 142' },
    nota: 'Cargá como fecha de inicio el día en que ocurrió el hecho que habilita la revisión.',
  },

  // Contencioso administrativo: Ley 133.
  {
    id: 'ca-demanda',
    fuero: 'contencioso',
    titulo: 'Demanda contencioso administrativa',
    dias: 90,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación o publicación de la decisión que agota la vía administrativa',
    fuente: { ...LEY_133, norma: 'Ley 133 (TDF), art. 24' },
    nota: 'Si la vía se agotó por denegatoria tácita, la demanda puede iniciarse en cualquier momento, sin perjuicio de la prescripción (art. 24, segundo párrafo).',
  },
  {
    id: 'ca-lesividad',
    fuero: 'contencioso',
    titulo: 'Acción de lesividad',
    dias: 90,
    tipoDias: 'habiles_judiciales',
    desde: 'la resolución que declara lesivo el acto',
    fuente: { ...LEY_133, norma: 'Ley 133 (TDF), art. 83' },
  },
  {
    id: 'ca-contestacion',
    fuero: 'contencioso',
    titulo: 'Contestación de demanda (ordinario)',
    dias: 30,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación del traslado',
    fuente: { ...LEY_133, norma: 'Ley 133 (TDF), art. 33' },
  },
  {
    id: 'ca-excepciones',
    fuero: 'contencioso',
    titulo: 'Excepciones previas',
    dias: 15,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación del traslado de la demanda',
    fuente: { ...LEY_133, norma: 'Ley 133 (TDF), art. 35' },
    nota: 'Se oponen dentro de los primeros 15 días del plazo para contestar.',
  },
  {
    id: 'ca-contestacion-sumario',
    fuero: 'contencioso',
    titulo: 'Contestación de demanda (sumario)',
    dias: 15,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación del traslado',
    fuente: { ...LEY_133, norma: 'Ley 133 (TDF), art. 63' },
  },
  {
    id: 'ca-traslado',
    fuero: 'contencioso',
    titulo: 'Traslado o vista sin plazo fijado',
    dias: 5,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación',
    fuente: { ...LEY_133, norma: 'Ley 133 (TDF), art. 15' },
  },

  // Código Procesal Civil, Comercial, Laboral, Rural y Minero: Ley 147.
  {
    id: 'civ-reposicion',
    fuero: 'civil',
    titulo: 'Recurso de reposición (providencia fuera de audiencia)',
    dias: 3,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación de la providencia',
    fuente: { ...CPCC_OFICIAL, norma: 'Ley 147 (TDF), art. 269.1' },
  },
  {
    id: 'civ-traslado-reposicion',
    fuero: 'civil',
    titulo: 'Contestación del traslado de la reposición (trámite escrito)',
    dias: 3,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación del traslado',
    fuente: { ...CPCC_OFICIAL, norma: 'Ley 147 (TDF), art. 269.2' },
  },
  {
    id: 'civ-aclaratoria',
    fuero: 'civil',
    titulo: 'Aclaración y ampliación',
    dias: 3,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación de la providencia o sentencia',
    fuente: { ...CPCC_OFICIAL, norma: 'Ley 147 (TDF), art. 267.1' },
    nota: 'Los plazos de los otros recursos corren desde la notificación de lo que se resuelva sobre la aclaración (art. 267.2).',
  },
  {
    id: 'civ-apelacion-definitiva',
    fuero: 'civil',
    titulo: 'Apelación de sentencia definitiva (recurso fundado)',
    dias: 15,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación de la sentencia',
    fuente: { ...CPCC_OFICIAL, norma: 'Ley 147 (TDF), art. 275.1' },
  },
  {
    id: 'civ-contestacion-apelacion',
    fuero: 'civil',
    titulo: 'Contestación del traslado de la apelación (sentencia definitiva)',
    dias: 15,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación del traslado',
    fuente: { ...CPCC_OFICIAL, norma: 'Ley 147 (TDF), art. 275.1' },
  },
  {
    id: 'civ-apelacion-interlocutoria',
    fuero: 'civil',
    titulo: 'Apelación de interlocutoria dictada fuera de audiencia',
    dias: 6,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación de la resolución',
    fuente: { ...CPCC_OFICIAL, norma: 'Ley 147 (TDF), art. 276.1' },
  },
  {
    id: 'civ-contestacion-apelacion-interlocutoria',
    fuero: 'civil',
    titulo: 'Contestación del traslado de la apelación (interlocutoria fuera de audiencia)',
    dias: 6,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación del traslado',
    fuente: { ...CPCC_OFICIAL, norma: 'Ley 147 (TDF), art. 276.1' },
  },
  {
    id: 'civ-traslado',
    fuero: 'civil',
    titulo: 'Vistas y traslados sin plazo fijado',
    dias: 5,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación',
    fuente: { ...CPCC_OFICIAL, norma: 'Ley 147 (TDF), art. 172.1' },
  },
];

export function reglasDelFuero(fuero: Fuero): Regla[] {
  return REGLAS.filter((r) => r.fuero === fuero);
}

export function buscarRegla(id: string): Regla | undefined {
  return REGLAS.find((r) => r.id === id);
}

/** Texto de norma que se guarda en el vencimiento (la base lo exige). */
export function normaParaGuardar(regla: Pick<Regla, 'fuero' | 'fuente'>): string {
  return `${regla.fuente.norma}. Cómputo: ${COMPUTO[regla.fuero].computo.norma}`;
}
