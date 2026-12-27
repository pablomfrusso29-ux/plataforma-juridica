// Las etapas de cada tipo de caso y qué conviene hacer en cada una.
//
// Es una guía de trabajo, no una regla: no sale de una norma ni calcula plazos
// (eso lo hace src/lib/plazos, cada uno con su norma). El abogado avanza,
// vuelve o saltea etapas como necesite.
import type { VistaCaso } from './caso';
import { NOMBRE_ETAPA, type Caso, type EtapaCaso, type Expediente, type TipoCaso, type TipoExpediente } from './tipos';

export const NOMBRE_TIPO_CASO: Record<TipoCaso, string> = {
  consulta: 'Consulta',
  reclamo_pago: 'Reclamo de pago',
  sumario: 'Sumario administrativo',
  mixto: 'Mixto: administrativo y judicial',
  juicio: 'Juicio',
};

type Paso = {
  nombre: string;
  /** La etapa general que le corresponde, la que usan las listas. */
  etapa: Exclude<EtapaCaso, 'cerrado'>;
  acciones: AccionDePaso[];
};

/** A dónde lleva una acción. */
export type Destino =
  | { a: 'vista'; vista: VistaCaso }
  | { a: 'audio' }
  | { a: 'analisis' }
  | { a: 'calcular' }
  | { a: 'biblioteca' }
  /** Redactar con IA desde el análisis. Sin `tipo`, el abogado elige el escrito. */
  | { a: 'redactar'; tipo?: string }
  /** Un modelo que se completa con los datos del expediente. */
  | { a: 'modelo'; modelo: string; expediente: TipoExpediente }
  | { a: 'expediente'; expediente: TipoExpediente };

export type AccionDePaso = { titulo: string; detalle: string; destino: Destino };

const CARGAR_ENTREVISTA: AccionDePaso = { titulo: 'Cargar la entrevista', detalle: 'El audio se transcribe y se resume solo', destino: { a: 'audio' } };
const ANALIZAR: AccionDePaso = { titulo: 'Analizar el caso', detalle: 'Problemas jurídicos y fuentes', destino: { a: 'analisis' } };
const PRECEDENTES: AccionDePaso = { titulo: 'Buscar precedentes', detalle: 'En la Biblioteca, también por voz', destino: { a: 'biblioteca' } };
const CALCULAR: AccionDePaso = { titulo: 'Calcular el plazo', detalle: 'Desde la notificación, con la norma a la vista', destino: { a: 'calcular' } };
const AUDIENCIA: AccionDePaso = { titulo: 'Anotar una audiencia', detalle: 'Queda en Tareas y plazos', destino: { a: 'vista', vista: 'plazos' } };
const PEDIR_VISTA: AccionDePaso = {
  titulo: 'Pedir vista del expediente',
  detalle: 'Modelo con los datos del expediente',
  destino: { a: 'modelo', modelo: 'vista-actuaciones', expediente: 'administrativo' },
};
const PREPARAR_RECURSO: AccionDePaso = {
  titulo: 'Preparar el recurso',
  detalle: 'Elegís cuál; toma los hechos y las fuentes del análisis',
  destino: { a: 'redactar' },
};
const PREPARAR_DEMANDA: AccionDePaso = {
  titulo: 'Preparar la demanda',
  detalle: 'Toma los hechos y las fuentes del análisis',
  destino: { a: 'redactar', tipo: 'demanda' },
};
const JUDICIAL: AccionDePaso = {
  titulo: 'Abrir el expediente judicial',
  detalle: 'Sus movimientos y el enlace al portal judicial',
  destino: { a: 'expediente', expediente: 'judicial' },
};
const cargar = (titulo: string): AccionDePaso => ({
  titulo,
  detalle: 'Con la fecha en que la notificaron',
  destino: { a: 'vista', vista: 'actuaciones' },
});

const PASOS = {
  consulta: { nombre: 'Consulta', etapa: 'consulta', acciones: [CARGAR_ENTREVISTA, ANALIZAR] },
  recibida: { nombre: 'Recibida', etapa: 'consulta', acciones: [CARGAR_ENTREVISTA] },
  en_analisis: { nombre: 'En análisis', etapa: 'consulta', acciones: [ANALIZAR, PRECEDENTES] },
  respondida: {
    nombre: 'Respondida',
    etapa: 'consulta',
    acciones: [{ titulo: 'Anotar la respuesta', detalle: 'Queda en Actuaciones', destino: { a: 'vista', vista: 'actuaciones' } }],
  },
  intimacion: {
    nombre: 'Intimación',
    etapa: 'intimacion',
    acciones: [
      {
        titulo: 'Preparar la carta documento',
        detalle: 'Toma los hechos y las fuentes del análisis',
        destino: { a: 'redactar', tipo: 'carta-documento' },
      },
    ],
  },
  negociacion: {
    nombre: 'Negociación',
    etapa: 'negociacion',
    acciones: [
      { titulo: 'Preparar una propuesta', detalle: 'Nota para la otra parte', destino: { a: 'redactar', tipo: 'nota' } },
      { titulo: 'Anotar lo que ofrecieron', detalle: 'Queda en Actuaciones', destino: { a: 'vista', vista: 'actuaciones' } },
    ],
  },
  acuerdo: {
    nombre: 'Acuerdo',
    etapa: 'negociacion',
    acciones: [
      { titulo: 'Guardar el acuerdo', detalle: 'Queda en Documentos', destino: { a: 'vista', vista: 'documentos' } },
      { titulo: 'Anotar las fechas de pago', detalle: 'Quedan en Tareas y plazos', destino: { a: 'vista', vista: 'plazos' } },
    ],
  },
  inicio: { nombre: 'Inicio', etapa: 'tramite', acciones: [cargar('Cargar la notificación'), PEDIR_VISTA] },
  vista: {
    nombre: 'Vista',
    etapa: 'tramite',
    acciones: [
      { titulo: 'Subir las actuaciones', detalle: 'Los PDF o las fotos del expediente', destino: { a: 'vista', vista: 'documentos' } },
      { titulo: 'Analizar los cargos', detalle: 'Problemas jurídicos y fuentes', destino: { a: 'analisis' } },
      PEDIR_VISTA,
    ],
  },
  descargo: {
    nombre: 'Descargo',
    etapa: 'tramite',
    acciones: [
      {
        titulo: 'Preparar el descargo',
        detalle: 'Toma los hechos y las fuentes del análisis',
        destino: { a: 'redactar', tipo: 'descargo' },
      },
      { titulo: 'Pedir más plazo', detalle: 'Nota con los datos del caso', destino: { a: 'redactar', tipo: 'nota' } },
      // El motor de plazos todavía no tiene una regla con norma para el descargo.
      { titulo: 'Anotar el vencimiento', detalle: 'La app todavía no calcula el plazo del descargo: cargá la fecha a mano', destino: { a: 'vista', vista: 'plazos' } },
    ],
  },
  prueba: { nombre: 'Prueba', etapa: 'tramite', acciones: [AUDIENCIA, { titulo: 'Subir la prueba', detalle: 'Queda en Documentos', destino: { a: 'vista', vista: 'documentos' } }] },
  resolucion: { nombre: 'Resolución', etapa: 'tramite', acciones: [cargar('Cargar la resolución'), CALCULAR] },
  recurso: { nombre: 'Recurso', etapa: 'tramite', acciones: [PREPARAR_RECURSO, CALCULAR, PRECEDENTES] },
  recurso_administrativo: {
    nombre: 'Recurso administrativo',
    etapa: 'tramite',
    acciones: [PREPARAR_RECURSO, PEDIR_VISTA, CALCULAR, PRECEDENTES],
  },
  juicio: { nombre: 'Juicio', etapa: 'tramite', acciones: [PREPARAR_DEMANDA, JUDICIAL] },
  reclamo_previo: {
    nombre: 'Reclamo previo',
    etapa: 'tramite',
    acciones: [
      {
        titulo: 'Preparar el reclamo',
        detalle: 'Elegís si es carta documento, nota o reclamo administrativo',
        destino: { a: 'redactar' },
      },
    ],
  },
  demanda: { nombre: 'Demanda', etapa: 'tramite', acciones: [PREPARAR_DEMANDA, PRECEDENTES] },
  contestacion: {
    nombre: 'Contestación',
    etapa: 'tramite',
    acciones: [
      {
        titulo: 'Preparar la contestación',
        detalle: 'Toma los hechos y las fuentes del análisis',
        destino: { a: 'redactar', tipo: 'contestacion-demanda' },
      },
      CALCULAR,
      JUDICIAL,
    ],
  },
  sentencia: { nombre: 'Sentencia', etapa: 'tramite', acciones: [cargar('Cargar la sentencia'), CALCULAR, JUDICIAL] },
  ejecucion: { nombre: 'Ejecución', etapa: 'tramite', acciones: [JUDICIAL] },
} satisfies Record<string, Paso>;

export type IdPaso = keyof typeof PASOS;

/** Los pasos de cada tipo, en el orden en que suelen darse. Al final de todos va «Cerrado». */
export const PASOS_DE: Record<TipoCaso, IdPaso[]> = {
  consulta: ['recibida', 'en_analisis', 'respondida'],
  reclamo_pago: ['consulta', 'intimacion', 'negociacion', 'acuerdo'],
  sumario: ['inicio', 'vista', 'descargo', 'prueba', 'resolucion', 'recurso'],
  mixto: ['consulta', 'recurso_administrativo', 'resolucion', 'juicio'],
  juicio: ['consulta', 'reclamo_previo', 'demanda', 'contestacion', 'prueba', 'sentencia', 'ejecucion'],
};

/** Lo que se guarda del caso al moverse de etapa. */
export type Guia = { tipo: TipoCaso; paso: IdPaso; pasos_hechos: IdPaso[] };

/** La guía guardada en el caso; nula si no tiene tipo. Un paso que ya no existe vuelve al primero. */
export function guiaDelCaso(c: Pick<Caso, 'tipo' | 'paso' | 'pasos_hechos'>): Guia | null {
  if (!c.tipo) return null;
  const pasos = PASOS_DE[c.tipo];
  return {
    tipo: c.tipo,
    paso: pasos.find((p) => p === c.paso) ?? pasos[0],
    pasos_hechos: pasos.filter((p) => c.pasos_hechos.includes(p)),
  };
}

export const etapaDelPaso = (p: IdPaso): EtapaCaso => PASOS[p].etapa;
export const accionesDelPaso = (p: IdPaso): AccionDePaso[] => PASOS[p].acciones;

/**
 * Elegir o cambiar el tipo. Si el paso actual también está en el tipo nuevo,
 * sigue ahí; si no, arranca en el primero de la misma etapa general, con los
 * anteriores como recorridos.
 */
export function elegirTipo(tipo: TipoCaso, etapa: EtapaCaso, antes: Guia | null): Guia {
  const pasos = PASOS_DE[tipo];
  if (antes && pasos.includes(antes.paso)) {
    return { tipo, paso: antes.paso, pasos_hechos: pasos.filter((p) => antes.pasos_hechos.includes(p)) };
  }
  const general = antes ? etapaDelPaso(antes.paso) : etapa;
  const i = Math.max(0, pasos.findIndex((p) => etapaDelPaso(p) === general));
  return { tipo, paso: pasos[i], pasos_hechos: pasos.slice(0, i) };
}

/** Ir a otro paso. Al avanzar, el actual queda hecho y los del medio, salteados; al volver, se destildan los que siguen. */
export function irAlPaso(g: Guia, paso: IdPaso): Guia {
  const pasos = PASOS_DE[g.tipo];
  const destino = pasos.indexOf(paso);
  const hechos = destino > pasos.indexOf(g.paso) ? [...g.pasos_hechos, g.paso] : g.pasos_hechos;
  return { ...g, paso, pasos_hechos: pasos.filter((p, i) => i < destino && hechos.includes(p)) };
}

export type EstadoPaso = 'hecho' | 'actual' | 'salteado' | 'falta';

export function pasosConEstado(g: Guia, cerrado: boolean): { id: IdPaso; nombre: string; estado: EstadoPaso }[] {
  const pasos = PASOS_DE[g.tipo];
  const actual = pasos.indexOf(g.paso);
  return pasos.map((id, i) => ({
    id,
    nombre: PASOS[id].nombre,
    estado:
      i === actual ? (cerrado ? 'hecho' : 'actual') : i > actual ? 'falta' : g.pasos_hechos.includes(id) ? 'hecho' : 'salteado',
  }));
}

/** En qué está el caso, en palabras: el paso de su tipo o, si no tiene, la etapa general. */
export function nombreDeEtapa(c: Pick<Caso, 'etapa' | 'tipo' | 'paso' | 'pasos_hechos'>): string {
  const g = guiaDelCaso(c);
  return g && c.etapa !== 'cerrado' ? PASOS[g.paso].nombre : NOMBRE_ETAPA[c.etapa];
}

/** Lo que le falta al caso para hacer la acción; nulo si se puede hacer ya. */
export function loQueFalta(
  d: Destino,
  caso: { analizado: boolean; expedientes: Pick<Expediente, 'tipo'>[] },
): 'analisis' | 'expediente' | null {
  if (d.a === 'redactar') return caso.analizado ? null : 'analisis';
  if (d.a === 'modelo' || d.a === 'expediente') return caso.expedientes.some((e) => e.tipo === d.expediente) ? null : 'expediente';
  return null;
}
