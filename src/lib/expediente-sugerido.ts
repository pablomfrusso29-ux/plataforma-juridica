// Propone los datos de un expediente nuevo con lo que ya se sabe del caso, para
// no volver a escribirlos. El abogado los corrige antes de guardar.
import type { Caso, DatosExpediente, Problema, TipoExpediente } from './tipos';

type DelCaso = Pick<Caso, 'titulo' | 'materia' | 'contraparte'>;

const minuscula = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

/** Judicial o administrativo, según el camino que eligió el análisis. */
export function tipoSugerido(p: Pick<Problema, 'camino'> | null): TipoExpediente {
  return p?.camino === 'tramite_administrativo' ? 'administrativo' : 'judicial';
}

export function sugerirExpediente(
  tipo: TipoExpediente,
  caso: DelCaso,
  cliente: string | null,
  p: Pick<Problema, 'camino'> | null,
): Partial<DatosExpediente> {
  const otra = caso.contraparte?.trim() || null;
  const materia = caso.materia?.trim() || null;
  if (tipo === 'administrativo') {
    return { tipo, caratula: cliente ? `${cliente} s/ ${minuscula(caso.titulo.trim())}` : '', organismo: otra, fuero: materia };
  }
  const nosDemandan = p?.camino === 'contestacion_demanda';
  // Sin las dos partes no hay carátula que proponer.
  const [actora, demandada] = nosDemandan ? [otra, cliente] : [cliente, otra];
  return {
    tipo,
    caratula: actora && demandada ? `${actora} c/ ${demandada} s/ ${minuscula(materia ?? caso.titulo.trim())}` : '',
    organismo: null,
    fuero: materia,
    rol_cliente: nosDemandan ? 'demandada' : p?.camino === 'accion_judicial' ? 'actora' : null,
  };
}
