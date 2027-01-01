// Qué tipos de demanda ya revisó un abogado de punta a punta: desde la entrevista
// hasta el Word. Mientras un tipo no esté, la app lo avisa antes de redactar y al
// lado del escrito. Un tipo se da por revisado agregándolo a REVISADOS.
import type { Problema } from './tipos';

export type TipoDeDemanda = 'despido' | 'danos' | 'cobro' | 'divorcio' | 'alimentos' | 'compensacion' | 'sucesion' | 'amparo';

/** Los que aprobó el abogado. Todavía ninguno. */
export const REVISADOS: readonly TipoDeDemanda[] = [];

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

const SENALES: [TipoDeDemanda, RegExp][] = [
  ['despido', /\bdespid|\bdespedid/],
  ['danos', /\bdanos\b|\baccidente|\bchoque\b|\bsiniestro\b/],
  ['cobro', /\bcobr(o|ar)\b|\bimpag|\bfacturas?\b/],
  ['divorcio', /\bdivorci/],
  ['alimentos', /\baliment/],
  ['compensacion', /\bcompensacion economica/],
  ['sucesion', /\bsucesi|\bsucesori|\bherenci|\bhereder/],
  ['amparo', /\bamparo\b/],
];

const llano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

type DelCaso = Pick<Problema, 'titulo' | 'pretension' | 'materia'>;

/** Todos los tipos que nombra el caso. Cobrar lo que se debe por un despido no es un cobro de pesos. */
export function tiposDeDemanda(p: DelCaso): TipoDeDemanda[] {
  const t = llano([p.materia, p.titulo, p.pretension].filter(Boolean).join('\n'));
  const tipos = SENALES.filter(([, senal]) => senal.test(t)).map(([tipo]) => tipo);
  return tipos.includes('despido') ? tipos.filter((x) => x !== 'cobro') : tipos;
}

/** El aviso para una demanda, o null si todo lo que lleva ya está revisado. Si no se reconoce el tipo, avisa. */
export function avisoSinRevisar(p: DelCaso, escrito: string, revisados: readonly TipoDeDemanda[] = REVISADOS): string | null {
  if (escrito !== 'demanda') return null;
  const tipos = tiposDeDemanda(p);
  const faltan = tipos.filter((x) => !revisados.includes(x));
  if (tipos.length && !faltan.length) return null;
  const cual = faltan.length === 1 ? ` de ${NOMBRES[faltan[0]]}` : ' de este tipo';
  return `Las demandas${cual} que arma la app todavía no pasaron por la revisión completa de un abogado. Controlá las normas, los plazos, el trámite y los montos antes de usarla.`;
}
