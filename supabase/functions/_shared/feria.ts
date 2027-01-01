// La feria judicial al presentar una demanda con algo urgente. En enero hay feria
// en todo el país; la de invierno y los últimos días de diciembre cambian cada
// año y en cada provincia, así que ahí el pedido va por si coincide. Las fechas
// exactas las tiene el calendario de la app (src/lib/plazos/calendario.ts).

/** Ley 147 de Tierra del Fuego, art. 165: habilitación de días y horas para lo urgente. */
export const ARTICULO_DE_HABILITACION = 'ley-tdf-147-165';

/** `hoy`: AAAA-MM-DD. */
export function bloqueDeFeria(hoy: string): string {
  const [mes, dia] = [Number(hoy.slice(5, 7)), Number(hoy.slice(8, 10))];
  const segura = mes === 1;
  if (!segura && mes !== 7 && !(mes === 12 && dia >= 10)) return '';
  return `<feria_judicial>
${segura ? 'La fecha de hoy cae en la feria judicial de enero.' : 'La fecha de hoy está cerca de una feria judicial o dentro de ella.'} Si el escrito pide algo que no puede esperar (una medida cautelar, el uso provisorio de la vivienda, alimentos provisorios), pedí también que se habilite la feria judicial para tratarlo${segura ? '' : ', «si la presentación o el trámite coincidieran con ella»'}: en el objeto, en el punto de lo urgente y en el petitorio. Explicá con un hecho del caso qué se pierde si se espera. Fundalo en la norma de la habilitación de días y horas solo si está en la lista. No lo dejes solo en faltantes. Si no hay nada urgente, no lo pidas.
</feria_judicial>`;
}
