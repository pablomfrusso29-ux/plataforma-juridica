// Lo que muestra la app del cuadro de la demanda. La lógica que comparte con el
// servidor está en supabase/functions/_shared/cuadro.ts.
import type { Peso, Postura, puntosDelCuadro } from '../../supabase/functions/_shared/cuadro';
import type { CuadroProblema, Problema } from './tipos';

/** Pasado esto, el armado se cortó y se puede pedir de nuevo (igual que en el servidor). */
export const MINUTOS_CUADRO = 7;

export const cuadroEnCurso = (c: Pick<CuadroProblema, 'estado' | 'iniciado_at'>, ahora: number) =>
  c.estado === 'generando' && ahora - Date.parse(c.iniciado_at) < MINUTOS_CUADRO * 60_000;

/** El análisis cambió después: las defensas o las fuentes pueden ser otras. */
export const cuadroViejo = (c: Pick<CuadroProblema, 'hecho_at'>, p: Pick<Problema, 'tablero_at'>) =>
  !!c.hecho_at && !!p.tablero_at && Date.parse(p.tablero_at) > Date.parse(c.hecho_at);

export const NOMBRE_POSTURA: Record<Postura, string> = { niega: 'Se niega', reconoce: 'Se reconoce', discute: 'Se discute' };
export const TITULO_PESO: Record<Peso, string> = { decisivo: 'Lo que define el juicio', importante: 'Importantes', menor: 'Menores' };

const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** «18 puntos: 6 se niegan, 2 se reconocen y 10 se discuten.» */
export function resumenDelCuadro(puntos: ReturnType<typeof puntosDelCuadro>): string {
  const de = (x: Postura) => puntos.filter((p) => p.postura === x).length;
  const partes = [
    de('niega') && cuantos(de('niega'), 'se niega', 'se niegan'),
    de('reconoce') && cuantos(de('reconoce'), 'se reconoce', 'se reconocen'),
    de('discute') && cuantos(de('discute'), 'se discute', 'se discuten'),
  ].filter((x): x is string => !!x);
  const lista = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}` : partes[0];
  return `${cuantos(puntos.length, 'punto', 'puntos')}: ${lista}.`;
}
