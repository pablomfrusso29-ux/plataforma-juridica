// La tasa de justicia en Tierra del Fuego cuando una demanda de familia junta
// reclamos exentos con otros que pagan. Los textos de la Ley 162 (arts. 2, 4, 9
// y 13) y de la Ley 147 (art. 88) son los de la Biblioteca, leídos el 1/1/2027.

/** Las que hacen falta para fundarlo, con su id en la Biblioteca. */
export const ARTICULOS_DE_TASA = ['ley-tdf-162-002', 'ley-tdf-162-004', 'ley-tdf-162-009', 'ley-tdf-162-013', 'ley-tdf-147-088'];

const llano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Si la demanda de familia pide una compensación económica, que no está entre lo exento. */
export const llevaTasa = ({ tipo, jurisdiccion, materia, reclama }: { tipo: string; jurisdiccion: string; materia: string; reclama: string }) =>
  tipo === 'demanda' && jurisdiccion === 'tdf' && /famili|aliment|convivenc|divorci|matrimoni/.test(llano(materia)) && /\bcompensacion(es)?\b/.test(llano(reclama));

export const BLOQUE_DE_TASA = `<tasa_de_justicia>
La exención de la Ley provincial 162, art. 13, inc. i, alcanza a los alimentos, las litisexpensas y las actuaciones de familia sin carácter patrimonial. La compensación económica reclama un valor en dinero: no digas que está exenta, ni que lo está toda la demanda. En el punto de la tasa, o en el petitorio si no hay uno, separá:
- lo exento, con el inc. i: los alimentos y las litisexpensas, solo si se piden en este escrito. Del uso de la vivienda decí que no tiene carácter patrimonial.
- la compensación: el 3% de lo que se reclama (arts. 2 y 4), la mitad al iniciar (art. 9). No hagas la cuenta: la hace la aplicación.
- el reembolso de lo gastado en los hijos, si se pide: nombralo también. Es una suma de dinero, y no está claro si lo alcanza la exención de los alimentos: no digas que está exento. Decí que queda comprendido en el beneficio de litigar sin gastos, si se pide, y poné en faltantes: «Confirmá: si el reembolso paga tasa o se lo toma como alimentos (Ley 162, art. 13, inc. i)».
Si de los hechos surge que al cliente le faltan medios, decí que se pide el beneficio de litigar sin gastos (Ley 147, art. 88), que también exime de la tasa (Ley 162, art. 13, inc. a). Si no surge, poné en faltantes: «Confirmá: si el cliente va a pagar la tasa de la compensación o a pedir el beneficio de litigar sin gastos».
</tasa_de_justicia>`;
