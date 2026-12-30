/** Las piezas con que se arman los regímenes de `regimenes.ts` y `regimenes-fueros.ts`. */

import type { Fuente } from './calendario';
import type { JurisdiccionConPlazos } from './jurisdicciones';
import type { Regla, ReglaComputo, TipoDias } from './reglas';

export type ReglaRegimen = Omit<Regla, 'fuero'>;

export type Regimen = ReglaComputo & {
  id: string;
  jurisdiccion: JurisdiccionConPlazos;
  nombre: string;
  tipoDias: TipoDias;
  /** Lo que el cálculo no puede resolver solo y hay que controlar siempre. */
  avisos: string[];
  reglas: ReglaRegimen[];
};

/** [id, título, días, desde qué acto corre, artículo, nota, tipo de días si no son hábiles judiciales] */
export type Fila = [string, string, number, string, string, string?, TipoDias?];

export const T = 'la notificación del traslado';
export const R = 'la notificación de la resolución';
export const S = 'la notificación de la sentencia';
export const D = 'la notificación de la demanda';

export function armar(prefijo: string, cita: (articulo: string) => Fuente, filas: Fila[], deTodos: TipoDias = 'habiles_judiciales'): ReglaRegimen[] {
  return filas.map(([id, titulo, dias, desde, articulo, nota, tipoDias]) => ({
    id: `${prefijo}-${id}`,
    titulo,
    dias,
    tipoDias: tipoDias ?? deTodos,
    desde,
    fuente: cita(articulo),
    nota,
  }));
}

export const SAIJ = 'https://www.argentina.gob.ar/normativa/provincial';
export const cpccn = (a: string): Fuente => ({
  norma: `CPCCN (Ley 17.454), ${a}`,
  url: 'https://servicios.infoleg.gob.ar/infolegInternet/anexos/15000-19999/16547/texact.htm',
  oficial: true,
});
export const pba = (a: string): Fuente => ({
  norma: `CPCC Buenos Aires (Decreto-Ley 7425/68), ${a}`,
  url: `${SAIJ}/ley-7425-123456789-0abc-defg-524-7000bvorpyel/actualizacion`,
  oficial: true,
});
export const cba = (a: string): Fuente => ({
  norma: `CPCC Córdoba (Ley 8465), ${a}`,
  url: `${SAIJ}/ley-8465-123456789-0abc-defg-564-8000ovorpyel/actualizacion`,
  oficial: true,
});
export const mza = (a: string): Fuente => ({
  norma: `CPCCT Mendoza (Ley 9001), ${a}`,
  url: `${SAIJ}/ley-9001-123456789-0abc-defg-100-9000mvorpyel/actualizacion`,
  oficial: true,
});

export const ASUETOS = 'No están cargados los asuetos ni las suspensiones de plazos por juzgado, ciudad o departamento judicial.';
