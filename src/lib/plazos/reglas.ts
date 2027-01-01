/**
 * Plazos de Tierra del Fuego con la norma que los funda.
 *
 * Solo se cargan plazos cuyo texto pudimos leer. Los de la Ley 147 se
 * cotejaron el 21/12/2026 con la edición digital oficial de la Legislatura, y
 * los de las Leyes 141 y 133 el 23/12/2026. El art. 646 de la Ley 147
 * (apelación laboral) y los plazos de demanda, excepciones, liquidación,
 * pericia, casación, sumarísimo y ejecutivo se leyeron en esa misma edición el
 * 25/12/2026. El de la Ley 962 se leyó el
 * 24/12/2026 y el de la Ley 804, el 25/12/2026, en el texto actualizado de
 * SAIJ (Ministerio de Justicia).
 * Cuando la fuente no es el texto oficial, `fuente.oficial` es false y la app
 * lo muestra.
 */

import type { Fuente } from './calendario';

export type TipoDias = 'habiles_judiciales' | 'habiles_administrativos' | 'corridos';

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
  /**
   * 'administracion': el plazo lo tiene la Administración para resolver, no el
   * abogado para presentar. No hay plazo de gracia: al cumplirse sin respuesta
   * se abre el paso siguiente, que explica `alCumplirse`.
   */
  obligado?: 'administracion';
  /** Qué se puede hacer desde el día siguiente (solo con `obligado`). */
  alCumplirse?: string;
};

/** Leyes 141 y 133 en la edición digital de la Legislatura, abierta en la página del artículo. */
const EDICION_141_133 = 'https://www.legistdf.gob.ar/lp/leyes/Ediciones%20Digitales/Ley%20141-133-110-162.pdf';
function ley(numero: 141 | 133, articulo: string, pagina: number): Fuente {
  return { norma: `Ley ${numero} (TDF), ${articulo}`, url: `${EDICION_141_133}#page=${pagina}`, oficial: true };
}
const CPCC_OFICIAL: Omit<Fuente, 'norma'> = {
  url: 'https://www.legistdf.gob.ar/lp/leyes/Ediciones%20Digitales/147%20Final.pdf',
  oficial: true,
};
/** Ley 147 en la edición digital de la Legislatura, abierta en la página del artículo. */
function cpcc(articulo: string, pagina: number): Fuente {
  return { ...CPCC_OFICIAL, url: `${CPCC_OFICIAL.url}#page=${pagina}`, norma: `Ley 147 (TDF), ${articulo}` };
}

export const NOMBRE_FUERO: Record<Fuero, string> = {
  administrativo: 'Procedimiento administrativo (Ley 141)',
  contencioso: 'Contencioso administrativo (Ley 133)',
  civil: 'Civil, comercial, laboral (Ley 147)',
};

export const NOMBRE_TIPO_DIAS: Record<TipoDias, string> = {
  habiles_judiciales: 'días hábiles judiciales',
  habiles_administrativos: 'días hábiles administrativos',
  corridos: 'días corridos',
};

export const COMPUTO: Record<Fuero, ReglaComputo> = {
  administrativo: {
    computo: ley(141, 'arts. 59 y 60', 12),
    gracia: {
      ...ley(141, 'art. 61', 12),
      detalle: 'dentro de las dos primeras horas del horario administrativo',
    },
  },
  contencioso: {
    computo: ley(133, 'art. 15', 28),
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

const LEY_1496 = 'https://www.argentina.gob.ar/normativa/provincial/ley-1496-123456789-0abc-defg-694-1000vvorpyel/actualizacion';

export const REGLAS: Regla[] = [
  // Procedimiento administrativo provincial: Ley 141.
  {
    id: 'adm-reconsideracion',
    fuero: 'administrativo',
    titulo: 'Recurso de reconsideración',
    dias: 10,
    tipoDias: 'habiles_administrativos',
    desde: 'la notificación del acto',
    fuente: ley(141, 'art. 127', 18),
  },
  {
    id: 'adm-jerarquico',
    fuero: 'administrativo',
    titulo: 'Recurso jerárquico',
    dias: 15,
    tipoDias: 'habiles_administrativos',
    desde: 'la notificación del acto',
    fuente: ley(141, 'art. 134', 19),
  },
  {
    id: 'adm-aclaratoria',
    fuero: 'administrativo',
    titulo: 'Aclaratoria',
    dias: 5,
    tipoDias: 'habiles_administrativos',
    desde: 'la notificación del acto definitivo',
    fuente: ley(141, 'art. 147', 20),
  },
  {
    id: 'adm-alegato',
    fuero: 'administrativo',
    titulo: 'Alegato (vista para alegar)',
    dias: 10,
    tipoDias: 'habiles_administrativos',
    desde: 'la notificación de la vista',
    fuente: ley(141, 'art. 85', 14),
  },
  {
    id: 'adm-mejorar-recurso',
    fuero: 'administrativo',
    titulo: 'Mejorar o ampliar los fundamentos del recurso ante el superior',
    dias: 5,
    tipoDias: 'habiles_administrativos',
    desde: 'la notificación de que el superior recibió las actuaciones',
    fuente: ley(141, 'art. 132', 19),
    nota: 'Es optativo. Cuando vencen estos 5 días empieza el plazo para que resuelvan el jerárquico (art. 135).',
  },
  {
    id: 'adm-supletorio',
    fuero: 'administrativo',
    titulo: 'Trámites, traslados, vistas e informes sin plazo fijado',
    dias: 5,
    tipoDias: 'habiles_administrativos',
    desde: 'la notificación',
    fuente: ley(141, 'art. 62', 12),
  },
  {
    id: 'adm-revision',
    fuero: 'administrativo',
    titulo: 'Recurso de revisión',
    dias: 30,
    tipoDias: 'habiles_administrativos',
    desde: 'que se recobran los documentos, cesa la fuerza mayor o se comprueban los hechos',
    fuente: ley(141, 'art. 142', 20),
    nota: 'Cargá como fecha de inicio el día en que ocurrió el hecho que habilita la revisión.',
  },
  {
    id: 'adm-recurso-sin-indicacion',
    fuero: 'administrativo',
    titulo: 'Recurso, si la notificación no indicó los recursos',
    dias: 90,
    tipoDias: 'habiles_administrativos',
    desde: 'la notificación que no indicó los recursos',
    fuente: ley(141, 'art. 54', 11),
    nota: 'Reemplaza al plazo de 10 o 15 días solo si la notificación no indicó qué recursos había. Si lo que omitió es que el acto agotaba la vía administrativa, el plazo para demandar empieza cuando terminan estos 90 días. En procedimientos especiales con recurso judicial directo que no se indicó, el plazo empieza a los 60 días de la notificación.',
  },
  {
    id: 'adm-alzada',
    fuero: 'administrativo',
    titulo: 'Recurso de alzada (entes autárquicos o descentralizados)',
    dias: 15,
    tipoDias: 'habiles_administrativos',
    desde: 'la notificación del acto',
    fuente: ley(141, 'arts. 134 y 140', 19),
    nota: 'El art. 140 aplica en forma supletoria el plazo del recurso jerárquico. Solo procede por razones de legitimidad, y elegir la vía judicial hace perder la administrativa (art. 138).',
  },
  {
    id: 'adm-reclamo',
    fuero: 'administrativo',
    titulo: 'Reclamo por hechos, omisiones, actos generales o reglamentos',
    dias: 30,
    tipoDias: 'habiles_administrativos',
    desde: 'la toma de conocimiento',
    fuente: ley(141, 'art. 149', 20),
    nota: 'Cargá como fecha de inicio el día en que se conoció el hecho, la omisión o el acto general. La prueba se ofrece con el reclamo. El art. 152 enumera los casos en que no hace falta reclamar antes.',
  },
  {
    id: 'adm-apelacion-consumo',
    fuero: 'administrativo',
    titulo: 'Apelación contra una sanción provincial de Defensa del Consumidor',
    dias: 5,
    tipoDias: 'habiles_administrativos',
    desde: 'la notificación de la resolución que sanciona',
    fuente: {
      norma: 'Ley 962 (TDF), arts. 12 inc. c) y 38',
      url: 'https://www.argentina.gob.ar/normativa/provincial/ley-962-123456789-0abc-defg-164-1000vvorpyel/actualizacion',
      oficial: true,
    },
    nota: 'Se presenta fundada ante la autoridad de aplicación y la resuelve el Juzgado Civil y Comercial. Si la sanción es multa, hay que depositar antes el total. En el mismo plazo se puede cerrar pagando el 50 % (art. 41). Si la notificación indicó otro plazo, no conviene confiarse: el de la ley es este. Texto de SAIJ: cotejar con el Boletín Oficial.',
  },

  // Plazos de la Administración para resolver: si se cumplen, hay silencio.
  {
    id: 'adm-silencio',
    fuero: 'administrativo',
    titulo: 'Silencio de la Administración sin plazo especial',
    dias: 45,
    tipoDias: 'habiles_administrativos',
    desde: 'la presentación de la petición',
    fuente: ley(141, 'art. 102', 16),
    obligado: 'administracion',
    alCumplirse: 'El silencio se interpreta como negativa. Se puede pedir pronto despacho (art. 103) o ir al amparo por mora (art. 161).',
    nota: 'Solo si ninguna norma especial fija otro plazo. Para recursos y reclamos usá los plazos propios de cada uno.',
  },
  {
    id: 'adm-silencio-pronto-despacho',
    fuero: 'administrativo',
    titulo: 'Silencio después del pronto despacho',
    dias: 15,
    tipoDias: 'habiles_administrativos',
    desde: 'la presentación del pronto despacho',
    fuente: ley(141, 'art. 103', 16),
    obligado: 'administracion',
    alCumplirse: 'Se considera que hay silencio de la Administración y se puede iniciar el amparo por mora.',
    nota: 'El pronto despacho es optativo, pero una vez presentado no se puede iniciar el amparo por mora (art. 161) hasta que venza este plazo.',
  },
  {
    id: 'adm-resolver-reconsideracion',
    fuero: 'administrativo',
    titulo: 'Plazo para que resuelvan la reconsideración',
    dias: 30,
    tipoDias: 'habiles_administrativos',
    desde: 'la interposición del recurso',
    fuente: ley(141, 'art. 129', 18),
    obligado: 'administracion',
    alCumplirse: 'El recurso se puede reputar denegado tácitamente y pedir que se eleve al superior (art. 131).',
    nota: 'Si el recurso se recibió a prueba, corre desde la presentación del alegato o desde que venció el plazo para alegar.',
  },
  {
    id: 'adm-resolver-jerarquico',
    fuero: 'administrativo',
    titulo: 'Plazo para que resuelvan el jerárquico',
    dias: 30,
    tipoDias: 'habiles_administrativos',
    desde: 'el vencimiento de los 5 días para mejorar o ampliar el recurso (art. 132)',
    fuente: ley(141, 'art. 135', 19),
    obligado: 'administracion',
    alCumplirse: 'Se puede pedir pronto despacho (art. 103) o ir al amparo por mora (art. 161).',
    nota: 'No corre desde que se presentó el recurso: empieza cuando vencen los 5 días del art. 132, que se cuentan desde que se notifica que el superior recibió las actuaciones. Si se recibió a prueba, corre desde el alegato o el vencimiento del plazo para alegar.',
  },
  {
    id: 'adm-resolver-reclamo',
    fuero: 'administrativo',
    titulo: 'Plazo para que resuelvan el reclamo',
    dias: 30,
    tipoDias: 'habiles_administrativos',
    desde: 'la presentación del reclamo',
    fuente: ley(141, 'art. 151', 21),
    obligado: 'administracion',
    alCumplirse: 'Se puede pedir pronto despacho; si pasan otros 15 días sin resolver, hay silencio de la Administración (art. 151).',
  },

  // Contencioso administrativo: Ley 133.
  {
    id: 'ca-demanda',
    fuero: 'contencioso',
    titulo: 'Demanda contencioso administrativa',
    dias: 90,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación o publicación de la decisión que agota la vía administrativa',
    fuente: ley(133, 'art. 24', 30),
    nota: 'Si la vía se agotó por denegatoria tácita, la demanda puede iniciarse en cualquier momento, sin perjuicio de la prescripción (art. 24, segundo párrafo). Si la notificación no indicó que el acto agotaba la vía, estos 90 días empiezan recién cuando terminan los 90 días administrativos del art. 54 de la Ley 141.',
  },
  {
    id: 'ca-lesividad',
    fuero: 'contencioso',
    titulo: 'Acción de lesividad',
    dias: 90,
    tipoDias: 'habiles_judiciales',
    desde: 'el dictado de la resolución que declara lesivo el acto',
    fuente: ley(133, 'art. 83', 36),
  },
  {
    id: 'ca-contestacion',
    fuero: 'contencioso',
    titulo: 'Contestación de demanda (ordinario)',
    dias: 30,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación del traslado',
    fuente: ley(133, 'art. 33', 31),
  },
  {
    id: 'ca-excepciones',
    fuero: 'contencioso',
    titulo: 'Excepciones previas',
    dias: 15,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación del traslado de la demanda',
    fuente: ley(133, 'art. 35', 31),
    nota: 'Se oponen dentro de los primeros 15 días del plazo para contestar.',
  },
  {
    id: 'ca-contestacion-sumario',
    fuero: 'contencioso',
    titulo: 'Contestación de demanda (sumario)',
    dias: 15,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación del traslado',
    fuente: ley(133, 'art. 63', 34),
  },
  {
    id: 'ca-traslado',
    fuero: 'contencioso',
    titulo: 'Traslado o vista sin plazo fijado',
    dias: 5,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación',
    fuente: ley(133, 'art. 15', 28),
  },
  {
    id: 'ca-vista-cautelar',
    fuero: 'contencioso',
    titulo: 'Contestar la vista o el traslado de una medida cautelar',
    dias: 3,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación de la vista',
    fuente: ley(133, 'art. 18', 29),
    nota: 'Vencido el plazo, el tribunal resuelve la cautelar. Tramita por separado y no interrumpe el juicio principal (art. 18). Fijate si el despacho habilitó días, horas o la feria: en ese caso vence antes.',
  },
  {
    id: 'ca-expedientes-administrativos',
    fuero: 'contencioso',
    titulo: 'Remitir los expedientes administrativos al tribunal (organismo demandado)',
    dias: 10,
    tipoDias: 'habiles_judiciales',
    desde: 'que el organismo recibe el requerimiento',
    fuente: ley(133, 'art. 29', 30),
    nota: 'Si no se remiten, el tribunal puede estar a los hechos que expuso la parte actora para decidir si admite el proceso (art. 29).',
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
    titulo: 'Apelación de sentencia definitiva civil o comercial (recurso fundado)',
    dias: 15,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación de la sentencia',
    fuente: { ...CPCC_OFICIAL, norma: 'Ley 147 (TDF), art. 275.1' },
    nota: 'No sirve para el juicio laboral, que tiene 6 días (art. 646), ni para el sumarísimo ni la sentencia de alimentos, que tienen 5 (art. 433.2).',
  },
  {
    id: 'lab-apelacion-definitiva',
    fuero: 'civil',
    titulo: 'Apelación de sentencia definitiva laboral',
    dias: 6,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación de la sentencia',
    fuente: { ...CPCC_OFICIAL, url: `${CPCC_OFICIAL.url}#page=86`, norma: 'Ley 147 (TDF), art. 646' },
    nota: 'El art. 646 (último párrafo, agregado por la Ley 552) fija 6 días para apelar las sentencias definitivas y las resoluciones sobre medidas cautelares en el juicio laboral.',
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
    nota: 'En el sumarísimo son 3 días (art. 433.2).',
  },
  {
    id: 'civ-contestacion-ordinario',
    fuero: 'civil',
    titulo: 'Contestación de demanda (ordinario)',
    dias: 20,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación del traslado',
    fuente: cpcc('art. 352.1', 51),
  },
  {
    id: 'civ-contestacion-estado',
    fuero: 'civil',
    titulo: 'Contestación de demanda contra la Provincia, una municipalidad o una comuna (ordinario)',
    dias: 30,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación del traslado',
    fuente: cpcc('art. 352.2', 51),
  },
  {
    id: 'civ-contestacion-sumario',
    fuero: 'civil',
    titulo: 'Contestación de demanda (sumario)',
    dias: 10,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación del traslado',
    fuente: cpcc('art. 431.1', 61),
  },
  {
    id: 'civ-contestacion-sumarisimo',
    fuero: 'civil',
    titulo: 'Contestación de demanda (sumarísimo)',
    dias: 5,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación del traslado',
    fuente: cpcc('art. 433.2', 61),
    nota: 'En el sumarísimo no se admiten excepciones previas ni reconvención (art. 433.1).',
  },
  {
    id: 'civ-traslado-excepciones',
    fuero: 'civil',
    titulo: 'Contestación de las excepciones previas',
    dias: 10,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación del traslado',
    fuente: cpcc('art. 362', 52),
    nota: 'Con la contestación se acompaña la prueba instrumental y se ofrece la restante.',
  },
  {
    id: 'civ-contestacion-reconvencion',
    fuero: 'civil',
    titulo: 'Contestación de la reconvención',
    dias: 20,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación del traslado',
    fuente: cpcc('art. 367', 52),
  },
  {
    id: 'civ-traslado-liquidacion',
    fuero: 'civil',
    titulo: 'Contestación de la liquidación',
    dias: 5,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación del traslado',
    fuente: cpcc('art. 438.2', 62),
  },
  {
    id: 'civ-pericia',
    fuero: 'civil',
    titulo: 'Pedir aclaraciones o impugnar la pericia',
    dias: 5,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación del dictamen',
    fuente: cpcc('art. 419', 59),
    nota: 'También se puede hacer en la audiencia de prueba.',
  },
  {
    id: 'civ-sumarisimo',
    fuero: 'civil',
    titulo: 'Plazos del sumarísimo (salvo contestar la demanda y apelar)',
    dias: 3,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación',
    fuente: cpcc('art. 433.2', 61),
    nota: 'Contestar la demanda, apelar y contestar el memorial tienen 5 días.',
  },
  {
    // Alimentos: fallo leído el 25/12/2026, https://juris.justierradelfuego.gov.ar/fallo/101900 (págs. 2 a 4).
    id: 'civ-apelacion-sumarisimo',
    fuero: 'civil',
    titulo: 'Apelación en el sumarísimo o de la sentencia de alimentos (recurso fundado)',
    dias: 5,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación de la sentencia',
    fuente: cpcc('art. 433.2', 61),
    nota: 'En el sumarísimo solo se apelan la sentencia definitiva y lo que decrete o deniegue medidas precautorias (art. 433.5). La sentencia que fija alimentos también se apela en 5 días: el Superior Tribunal le aplicó las reglas del sumarísimo por el art. 543 del Código Civil y Comercial (expte. 2734/20 STJ-SR, mayo de 2021). Ese fallo no trata el aumento, la disminución ni el cese de la cuota.',
  },
  {
    id: 'civ-pago-alimentos',
    fuero: 'civil',
    titulo: 'Pago de los alimentos después de la intimación',
    dias: 5,
    tipoDias: 'habiles_judiciales',
    desde: 'la intimación de pago',
    fuente: cpcc('art. 596', 80),
    nota: 'Corre para quien fue condenado a pagar. Si no paga, sin otro trámite se embarga y se ordena la venta de los bienes necesarios.',
  },
  {
    // Texto de SAIJ (Ministerio de Justicia), leído el 25/12/2026.
    id: 'civ-recusar-mediador',
    fuero: 'civil',
    titulo: 'Recusar al mediador',
    dias: 3,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación de su designación',
    fuente: {
      norma: 'Ley 804 (TDF), Anexo III, art. 2',
      url: 'https://www.argentina.gob.ar/normativa/provincial/ley-804-123456789-0abc-defg-003-1000vvorpyel/actualizacion',
      oficial: true,
    },
    nota: 'Las causales son las de los jueces en la Ley 147. Lo que se resuelve sobre la recusación no se apela.',
  },
  {
    id: 'civ-casacion',
    fuero: 'civil',
    titulo: 'Recurso de casación',
    dias: 15,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación de la sentencia',
    fuente: cpcc('art. 288', 42),
    nota: 'No procede contra cualquier sentencia: controlá el monto y los demás límites (art. 286).',
  },
  {
    id: 'amp-contestacion',
    fuero: 'civil',
    titulo: 'Contestar el amparo',
    dias: 3,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación del traslado',
    fuente: { norma: 'Ley 1496 (TDF), art. 7', url: LEY_1496, oficial: true },
    nota: 'Es improrrogable y sin plazo de gracia; el juez lo puede acortar (art. 7).',
  },
  {
    id: 'amp-apelacion',
    fuero: 'civil',
    titulo: 'Apelar en el amparo, con el recurso fundado',
    dias: 2,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación de la resolución',
    fuente: { norma: 'Ley 1496 (TDF), art. 16', url: LEY_1496, oficial: true },
    nota: 'Sin plazo de gracia. Solo se apelan la sentencia, el rechazo sin trámite, la caducidad, la recusación y lo resuelto sobre cautelares (art. 16).',
  },
  {
    id: 'amp-casacion',
    fuero: 'civil',
    titulo: 'Recurso de casación en el amparo',
    dias: 2,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación de la sentencia de la Cámara',
    fuente: { norma: 'Ley 1496 (TDF), art. 17', url: LEY_1496, oficial: true },
    nota: 'Sin plazo de gracia. No procede contra lo resuelto sobre cautelares (art. 18).',
  },
  {
    id: 'eje-excepciones',
    fuero: 'civil',
    titulo: 'Excepciones en el juicio ejecutivo',
    dias: 5,
    tipoDias: 'habiles_judiciales',
    desde: 'la intimación de pago',
    fuente: cpcc('art. 478.2', 67),
    nota: 'Se oponen todas en un solo escrito, con la prueba. En el mismo plazo hay que constituir domicilio (art. 478.4).',
  },
  {
    id: 'eje-traslado-excepciones',
    fuero: 'civil',
    titulo: 'Contestación de las excepciones del ejecutivo',
    dias: 5,
    tipoDias: 'habiles_judiciales',
    desde: 'la notificación del traslado',
    fuente: cpcc('art. 483.2', 68),
    nota: 'Con la contestación se ofrece la prueba.',
  },
  {
    id: 'lab-ofrecer-prueba',
    fuero: 'civil',
    titulo: 'Ofrecer la prueba en el juicio laboral',
    dias: 3,
    tipoDias: 'habiles_judiciales',
    desde: 'la audiencia',
    fuente: cpcc('art. 642.3', 85),
    nota: 'Se ofrece toda la prueba en la audiencia o hasta 3 días después. Si el juez deriva a mediación, el plazo se suspende (art. 642.2).',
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

/** «Vence el» para lo que tiene que presentar el abogado; «Se cumple el» para lo que tiene que resolver la Administración. */
export function verboPlazo(regla: Pick<Regla, 'obligado'> | null): 'Vence' | 'Se cumple' {
  return regla?.obligado ? 'Se cumple' : 'Vence';
}
