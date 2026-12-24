// Matriz de argumentos del tablero y cotejo de citas: qué le falta a cada
// argumento, cuántas citas se cotejaron y qué trae el análisis para empezar.
import { agruparPorClase } from './tablero';
import { CLASES_FUENTE, type Argumento, type FuenteProblema, type PapelFuente, type Problema } from './tipos';

export type EstadoArgumento = { texto: string; listo: boolean };

/** De qué lado entra una fuente en un argumento, según su posición. El abogado lo puede cambiar. */
export function papelSugerido(f: Pick<FuenteProblema, 'posicion'>): PapelFuente {
  return f.posicion === 'en_contra' ? 'objecion' : 'fundamento';
}

/** Las fuentes de un argumento con su papel, sin las que ya no están o se descartaron. */
export function fuentesDeArgumento(a: Pick<Argumento, 'argumento_fuentes'>, fuentes: FuenteProblema[], papel: PapelFuente): FuenteProblema[] {
  return a.argumento_fuentes
    .filter((x) => x.papel === papel)
    .map((x) => fuentes.find((f) => f.id === x.fuente_id))
    .filter((f): f is FuenteProblema => !!f && f.decision !== 'descartada');
}

export function citas(n: number): string {
  return n === 1 ? '1 cita' : `${n} citas`;
}

/** Lo primero que falta para poder usar el argumento en un escrito. */
export function estadoDelArgumento(a: Argumento, fuentes: FuenteProblema[]): EstadoArgumento {
  const fundamento = fuentesDeArgumento(a, fuentes, 'fundamento');
  const objecion = fuentesDeArgumento(a, fuentes, 'objecion');
  const falta = (texto: string) => ({ texto, listo: false });
  if (!a.titulo.trim()) return falta('Falta escribir el argumento');
  if (fundamento.length === 0) return falta('Falta una fuente que lo sostenga');
  if (!a.objecion.trim() && objecion.length === 0) return falta('Falta prever la objeción');
  if (!a.respuesta.trim()) return falta('Falta la respuesta');
  const sinCotejar = [...fundamento, ...objecion].filter((f) => !f.cotejada_el).length;
  if (sinCotejar > 0) return falta(`${citas(sinCotejar)} sin cotejar`);
  return { texto: 'Listo', listo: true };
}

/** Citas a la vista en el tablero (sin descartadas ni las que no tienen respaldo) y cuántas se cotejaron. */
export function cuentaDeCotejo(fuentes: FuenteProblema[]): { total: number; cotejadas: number } {
  const grupos = agruparPorClase(fuentes);
  const visibles = CLASES_FUENTE.flatMap((c) => grupos[c].visibles);
  return { total: visibles.length, cotejadas: visibles.filter((f) => !!f.cotejada_el).length };
}

/**
 * Los contraargumentos del análisis que todavía no están en la matriz. Al
 * traerlos, el contraargumento va como objeción, con su respuesta; el argumento
 * propio lo escribe el abogado.
 */
export function contraargumentosPorTraer(
  p: Pick<Problema, 'contraargumentos'>,
  argumentos: Pick<Argumento, 'objecion'>[],
): { objecion: string; respuesta: string }[] {
  const ya = new Set(argumentos.map((a) => a.objecion.trim()));
  return p.contraargumentos
    .map((c) => ({ objecion: c.argumento.trim(), respuesta: (c.respuesta ?? '').trim() }))
    .filter((c) => c.objecion && !ya.has(c.objecion));
}
