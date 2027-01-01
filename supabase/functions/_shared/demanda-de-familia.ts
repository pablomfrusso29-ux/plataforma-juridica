// Cómo se funda cada reclamo de una demanda de familia. Son los puntos por los
// que suele atacarla la otra parte: se los señala a quien redacta, y solo los de
// los reclamos que van en el escrito. Los textos del Código (arts. 442 a 445,
// 524 a 526, 544, 658 a 660 y 669) son los de la base.
import { queReclama, type Reclamo } from './normas-de-base.ts';

const COMPENSACION = `Compensación económica. El centro es quien la reclama, no lo que tiene la otra parte: que el otro tenga más no alcanza. Contalo en este orden, con los hechos del caso:
1. cómo estaba al empezar la unión: trabajo, antigüedad, ingreso, formación y bienes;
2. qué cambió por la vida en común y por qué, con el acuerdo entre los dos si lo hubo;
3. cómo quedó al terminar;
4. por qué ese empeoramiento viene de la unión y de su ruptura;
5. recién entonces, lo de la otra parte: para comparar, y por lo que el cliente colaboró con su actividad.
Lo que no surja va en su marca, por ejemplo [completar: ingreso del cliente al empezar la unión]. Separá en párrafos distintos por qué corresponde y cuánto se pide. Para el monto, mostrá la cuenta que trae el caso; si no hay ninguna, poné [completar: cómo se calculó la compensación].`;

const ALIMENTOS = `Alimentos.
- El cuidado diario vale como aporte, pero ninguna norma le pone al otro el total del gasto en dinero: no escribas que le corresponde «la totalidad» ni el 100%. Justificá la proporción que se pide con lo que gana cada uno, lo que necesita el hijo y quién lo cuida. Si la cuota que se pide es igual al gasto entero, avisalo en faltantes.
- El gasto mensual va por rubro. Si el caso trae solo el total, poné [completar: detalle del gasto mensual por rubro].
- De los ingresos de quien trabaja por su cuenta o tiene un negocio, decí si son lo que factura o lo que le queda. Si no surge, poné [completar: si ese ingreso es facturación o ganancia] y no lo des por ganancia.
- Pedí cómo se actualiza la cuota, también la provisoria. Si es un porcentaje del sueldo, sube con el sueldo. Si es una suma fija, usá el mecanismo que trae el caso; si no trae ninguno, el índice de precios al consumidor del INDEC, y [completar: cada cuánto se actualiza la cuota]. No propongas otro índice.
- Si los provisorios superan la cuota definitiva, decí por qué con un hecho del caso; si no hay ninguno, avisalo en faltantes.
- El reembolso de lo ya gastado es solo la parte del otro, desde la separación hasta la demanda o la intimación fehaciente, menos lo que pagó. Mostrá la cuenta que trae el caso, o poné [completar: cuenta del reembolso].`;

const LITISEXPENSAS = (otros: string) => `Litisexpensas. Si se piden, son solo para los gastos del reclamo de alimentos. No incluyas los de ${otros}, tampoco sus pericias: para esos está el beneficio de litigar sin gastos. Si una prueba sirve a los dos reclamos, decí qué parte se pide por los alimentos.`;

const VIVIENDA_DE_LA_UNION = `Uso de la vivienda.
- El plazo no puede pasar de dos años contados desde el cese de la convivencia, no desde la sentencia. Decí cuánto se pide, hasta qué fecha llega y por qué hace falta ese tiempo, con hechos: la edad y la escuela del hijo, los ingresos del cliente, lo que tardaría en conseguir otra vivienda. Pedir el máximo sin explicarlo no alcanza.`;
const VIVIENDA_DEL_MATRIMONIO = `Uso de la vivienda.
- Decí cuánto tiempo se pide y por qué hace falta, con hechos: la edad y la escuela de los hijos, los ingresos del cliente, lo que tardaría en conseguir otra vivienda.`;
const RENTA = `- La otra parte puede pedir una renta por el uso. Anticipá en una o dos oraciones por qué no corresponde en este caso, con hechos (quién usa la casa, los ingresos de cada uno, que la habitación del hijo es parte de los alimentos). No la ofrezcas ni propongas un monto.`;

/** Bajar o terminar una cuota la pide quien paga: ahí estas reglas irían al revés. */
const AL_REVES = /(reducir|reduccion|disminu\w+|rebaja|bajar|cese|cesacion|extincion) (de |de la |la |su )*(cuota|alimentos|obligacion alimentaria)/;

export function bloqueDeFamilia(caso: Reclamo): string {
  const q = caso.tipo === 'demanda' ? queReclama(caso) : null;
  if (!q) return '';
  const alimentos = q.alimentos && q.hijo && !AL_REVES.test(q.pide);
  const otros = [q.compensacion && 'la compensación económica', q.vivienda && 'la vivienda'].filter(Boolean).join(' ni de ');
  const partes = [
    q.compensacion && COMPENSACION,
    alimentos && ALIMENTOS,
    alimentos && otros && LITISEXPENSAS(otros),
    q.vivienda && `${q.union ? VIVIENDA_DE_LA_UNION : VIVIENDA_DEL_MATRIMONIO}\n${RENTA}`,
  ].filter(Boolean);
  return partes.length ? `<como_fundar_cada_reclamo>\n${partes.join('\n\n')}\n</como_fundar_cada_reclamo>` : '';
}
