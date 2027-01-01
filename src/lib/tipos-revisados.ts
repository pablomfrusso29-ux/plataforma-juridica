// Qué tipos de demanda ya revisó un abogado de punta a punta: desde la entrevista
// hasta el Word. Mientras un tipo no esté, la app lo avisa antes de redactar y al
// lado del escrito. Un tipo se da por revisado agregándolo a REVISADOS.
import { tiposDeDemanda, type TipoDeDemanda } from '../../supabase/functions/_shared/tipos-de-demanda';

import { NOMBRE_JURISDICCION, type Jurisdiccion } from './portales/portales';
import type { Problema } from './tipos';

export { tiposDeDemanda, type TipoDeDemanda };

/** Los que aprobó el abogado el 1/1/2027, con un caso de prueba de cada uno en Tierra del Fuego. */
export const REVISADOS: readonly TipoDeDemanda[] = ['despido', 'danos', 'cobro', 'divorcio', 'sucesion', 'amparo'];

const NOMBRES: Record<TipoDeDemanda, string> = {
  despido: 'despido',
  danos: 'daños y perjuicios',
  cobro: 'cobro de pesos',
  divorcio: 'divorcio',
  alimentos: 'alimentos',
  compensacion: 'compensación económica',
  sucesion: 'sucesión',
  amparo: 'amparo',
};

/** El aviso para una demanda, o null si todo lo que lleva ya está revisado. Si no se reconoce el tipo, avisa. */
export function avisoSinRevisar(p: Pick<Problema, 'titulo' | 'pretension' | 'materia'>, escrito: string, provincia: Jurisdiccion, revisados: readonly TipoDeDemanda[] = REVISADOS): string | null {
  if (escrito !== 'demanda') return null;
  const tipos = tiposDeDemanda(p);
  const faltan = tipos.filter((x) => !revisados.includes(x));
  if (tipos.length && !faltan.length) {
    if (provincia === 'tdf') return null;
    return `Este tipo de demanda se revisó con un caso de Tierra del Fuego${provincia === 'otra' ? '' : `, no de ${NOMBRE_JURISDICCION[provincia]}`}. Controlá el trámite, los plazos y las normas de la provincia antes de usarla.`;
  }
  const cual = faltan.length === 1 ? ` de ${NOMBRES[faltan[0]]}` : ' de este tipo';
  return `Las demandas${cual} que arma la app todavía no pasaron por la revisión completa de un abogado. Controlá las normas, los plazos, el trámite y los montos antes de usarla.`;
}
