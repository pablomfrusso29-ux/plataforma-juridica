// Escritos que la IA redacta desde el Tablero de análisis, a pedido del
// abogado: cada paso de la estrategia que termina en un escrito lleva su botón.
//
// La redacción la hace el servidor (analizar-consulta, acción «redactar»)
// solo con los hechos del problema y las fuentes del tablero. Lo que falta
// queda marcado «[completar: …]». Un test controla que el servidor conozca
// la misma lista.
import type { Cuando, FuenteProblema, OpcionDePaso } from './tipos';

export type Lado = 'particular' | 'administracion';

export const NOMBRE_LADO: Record<Lado, string> = {
  particular: 'Particular',
  administracion: 'Administración',
};

export type TipoRedaccion = {
  id: string;
  titulo: string;
  /** Texto del botón: «Redactar …». */
  boton: string;
  /** De qué lado se usa; vacío si sirve a los dos. */
  lados: Lado[];
};

export const REDACCIONES: TipoRedaccion[] = [
  { id: 'carta-documento', titulo: 'Carta documento o telegrama', boton: 'Redactar carta documento', lados: [] },
  { id: 'nota', titulo: 'Nota', boton: 'Redactar nota', lados: [] },
  { id: 'reclamo-administrativo', titulo: 'Reclamo administrativo', boton: 'Redactar reclamo', lados: ['particular'] },
  { id: 'descargo', titulo: 'Descargo', boton: 'Redactar descargo', lados: ['particular'] },
  { id: 'recurso-reconsideracion', titulo: 'Recurso de reconsideración', boton: 'Redactar reconsideración', lados: ['particular'] },
  { id: 'recurso-jerarquico', titulo: 'Recurso jerárquico', boton: 'Redactar recurso jerárquico', lados: ['particular'] },
  { id: 'apelacion-sancion', titulo: 'Apelación judicial contra una sanción administrativa', boton: 'Redactar apelación', lados: ['particular'] },
  { id: 'recurso-revision', titulo: 'Recurso de revisión', boton: 'Redactar recurso de revisión', lados: ['particular'] },
  { id: 'impugnacion', titulo: 'Impugnación de preadjudicación o dictamen de evaluación', boton: 'Redactar impugnación', lados: ['particular'] },
  { id: 'pedido-suspension', titulo: 'Pedido de suspensión del acto', boton: 'Redactar pedido de suspensión', lados: ['particular'] },
  { id: 'pronto-despacho', titulo: 'Pronto despacho', boton: 'Redactar pronto despacho', lados: ['particular'] },
  { id: 'demanda', titulo: 'Demanda', boton: 'Redactar demanda', lados: [] },
  { id: 'contestacion-demanda', titulo: 'Contestación de demanda', boton: 'Redactar contestación', lados: [] },
  { id: 'dictamen-juridico', titulo: 'Dictamen jurídico', boton: 'Redactar dictamen', lados: ['administracion'] },
  { id: 'proyecto-resolucion', titulo: 'Proyecto de resolución o decreto', boton: 'Redactar proyecto de resolución', lados: ['administracion'] },
  { id: 'providencia', titulo: 'Providencia de trámite', boton: 'Redactar providencia', lados: ['administracion'] },
  { id: 'demanda-lesividad', titulo: 'Demanda de lesividad', boton: 'Redactar demanda de lesividad', lados: ['administracion'] },
];

export function buscarRedaccion(id: string | null | undefined): TipoRedaccion | undefined {
  return REDACCIONES.find((r) => r.id === id);
}

export function redaccionesDelLado(lado: Lado): TipoRedaccion[] {
  return REDACCIONES.filter((r) => r.lados.length === 0 || r.lados.includes(lado));
}

/** Un paso de la estrategia; los tableros viejos guardaban solo el texto. */
export type PasoEstrategia = {
  paso: string;
  escrito: string | null;
  detalle: string | null;
  /** Null en los tableros armados antes de que el análisis indicara la urgencia. */
  cuando: Cuando | null;
  vence: boolean;
  decision: boolean;
  opciones: OpcionDePaso[];
  solo_con: string | null;
  /** De qué reclamos es. Vacío si el problema tiene uno solo o el análisis es viejo. */
  reclamos: string[];
};

const CUANDO: readonly unknown[] = ['ya', 'proximos', 'despues'];

const cadena = (x: unknown) => (typeof x === 'string' ? x.trim() : '');
const idDeEscrito = (x: unknown) => (typeof x === 'string' && buscarRedaccion(x) ? x : null);

function opcionesDe(x: unknown): OpcionDePaso[] {
  if (!Array.isArray(x)) return [];
  const validas = x
    .filter((y): y is Record<string, unknown> => !!y && typeof y === 'object')
    .map((y) => ({
      titulo: cadena(y.titulo),
      requiere: cadena(y.requiere),
      a_favor: cadena(y.a_favor),
      en_contra: cadena(y.en_contra),
      paso: cadena(y.paso) || cadena(y.titulo),
      detalle: cadena(y.detalle),
      pasos: Array.isArray(y.pasos) ? y.pasos.map(cadena).filter(Boolean) : [],
      escrito: idDeEscrito(y.escrito),
    }))
    .filter((y) => y.titulo);
  // Con una sola opción no hay nada que elegir.
  return validas.length > 1 ? validas : [];
}

export function pasosDeEstrategia(estrategia: unknown): PasoEstrategia[] {
  if (!Array.isArray(estrategia)) return [];
  return estrategia
    .map((x): PasoEstrategia => {
      const y = (x && typeof x === 'object' ? x : { paso: x }) as Record<string, unknown>;
      const opciones = opcionesDe(y.opciones);
      return {
        paso: cadena(y.paso),
        escrito: idDeEscrito(y.escrito),
        detalle: cadena(y.detalle) || null,
        cuando: CUANDO.includes(y.cuando) ? (y.cuando as Cuando) : null,
        vence: y.vence === true,
        decision: y.decision === true || opciones.length > 0,
        opciones,
        solo_con: cadena(y.solo_con) || null,
        reclamos: Array.isArray(y.reclamos) ? y.reclamos.map(cadena).filter(Boolean) : [],
      };
    })
    .filter((x) => !!x.paso);
}

/** Marca de dato que falta en un proyecto. */
export const MARCA_FALTA = /\[completar:[^\]]*\]/gi;

export function faltantesEnTexto(texto: string | null | undefined): string[] {
  return [...(texto ?? '').matchAll(MARCA_FALTA)].map((m) => m[0]);
}

/** Las fuentes que la IA puede citar: las del tablero, salvo las descartadas. */
export function fuentesParaRedactar(fuentes: FuenteProblema[]): FuenteProblema[] {
  return fuentes.filter((f) => f.decision !== 'descartada');
}

export const AVISO_PROYECTO =
  'Proyecto redactado con IA a partir de los hechos y las fuentes del tablero. Revisalo, completá lo marcado y verificá cada cita antes de presentarlo.';
