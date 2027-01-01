// Cómo se funda cada reclamo de una demanda de familia. Son los puntos por los
// que suele atacarla la otra parte: se los señala a quien redacta, y solo los de
// los reclamos que van en el escrito. Los textos del Código (arts. 442 a 445,
// 524 a 526, 543, 544, 658 a 661, 669 y 710) son los de la base. Los de la Ley
// 147 de Tierra del Fuego se leyeron en la Biblioteca el 1/1/2027. Que el
// reembolso sea un derecho propio del progenitor lo dice también la Cámara de
// Familia de Mendoza (30/06/2023, fallo mza-cf20000010929, p. 7).
import { queReclama, type Reclamo } from './normas-de-base.ts';

/** Si queda en un solo lugar, la otra parte puede decir que el reclamo tiene tope. */
const SEGUN_LA_PRUEBA = 'El monto se pide «o lo que en más o en menos resulte de la prueba»: la fórmula va las tres veces que aparece el importe, en el objeto, en el punto que lo calcula y en el petitorio.';

const COMPENSACION = `Compensación económica. El centro es quien la reclama, no lo que tiene la otra parte: que el otro tenga más no alcanza. Contalo en este orden, con los hechos del caso:
1. su trayectoria laboral al empezar la unión: qué trabajo tenía, con qué tareas, desde cuándo, cuánto ganaba, su formación y sus bienes;
2. qué cambió por la vida en común y por qué: cuándo dejó o redujo ese trabajo, con el acuerdo entre los dos si lo hubo, y qué tareas asumió;
3. cómo quedó al terminar: su edad, el tiempo fuera del trabajo, lo que gana hoy y qué posibilidades reales tiene de volver a emplearse, con el cuidado del hijo a su cargo si es así;
4. por qué ese empeoramiento viene de la unión y de su ruptura;
5. recién entonces, lo de la otra parte: para comparar, y por lo que el cliente colaboró con su actividad.
Lo que no surja va en su marca, por ejemplo [completar: ingreso del cliente al empezar la unión]. Pedí la prueba de esa trayectoria: recibos de sueldo, informe del empleador anterior y aportes. Separá en párrafos distintos por qué corresponde y cuánto se pide. Para el monto, mostrá la cuenta que trae el caso; si no hay ninguna, poné [completar: cómo se calculó la compensación].
${SEGUN_LA_PRUEBA}`;

const ALIMENTOS = `Alimentos.
- El cuidado diario vale como aporte, pero ninguna norma le pone al otro el total del gasto en dinero: no escribas que le corresponde «la totalidad» ni el 100%. Justificá la proporción que se pide con lo que gana cada uno, lo que necesita el hijo y quién lo cuida. Si la cuota que se pide es igual al gasto entero, avisalo en faltantes. Si es menor, explicá la diferencia en una oración: es lo que queda a cargo de quien lo cuida, además de su trabajo diario. Si es mayor, decí con qué hecho se justifica.
- El gasto mensual va por rubro. Si el caso trae solo el total, poné [completar: detalle del gasto mensual por rubro].
- La habitación es parte de los alimentos: decí si el gasto denunciado la incluye. Si el detalle por rubro dice que no la incluye, contalo así, sin marca, y no ofrezcas comprobantes de «la parte de la casa»: los recibos de servicios van aparte. Si no surge, poné [completar: si el gasto mensual incluye la vivienda del hijo]. Si el hijo vive en una casa de la otra parte, anticipá que puede decir que ya aporta la vivienda: nombrá que la casa es suya, aclará que la cuota en dinero es para los demás rubros, que la casa no cubre, y quién paga los servicios y las expensas, con los hechos. Cerrá ese punto pidiendo que, si el hijo tiene que dejar esa casa, la cuota se ajuste para cubrir la vivienda, y repetilo en el petitorio: es un pedido sobre la cuota, no sobre la casa. No escribas que la casa no es un aporte ni ofrezcas un descuento; avisalo en faltantes con «Confirmá: ».
- De los ingresos de quien trabaja por su cuenta o tiene un negocio, decí si son lo que factura o lo que le queda. Si no surge, poné [completar: si ese ingreso es facturación o ganancia] y no lo des por ganancia.
- Pedí cómo se actualiza la cuota, también la provisoria. Si es un porcentaje del sueldo, sube con el sueldo. Si no, usá el mecanismo que trae el caso. Si no trae ninguno, y el hijo tiene hasta 12 años, pedila como porcentaje de la canasta de crianza que publica el INDEC, según el último valor publicado al vencer cada cuota: así se actualiza sola. Poné [completar: qué porcentaje de la canasta de crianza se pide] y no escribas el valor de la canasta de memoria. Si es más grande, el índice de precios al consumidor del INDEC, y [completar: cada cuánto se actualiza la cuota]. No propongas otro índice.
- Si los provisorios superan la cuota definitiva, decí por qué con un hecho del caso; si no hay ninguno, avisalo en faltantes.
- La demanda la hace el progenitor en representación del hijo (art. 661, inc. a): decilo en la presentación.
- Desde cuándo se pide la cuota va en el objeto, en un punto y en el petitorio, con la misma fecha en los tres. El Código la hace correr desde la demanda, o desde la intimación por medio fehaciente si la demanda se presenta dentro de los seis meses (arts. 548 y 669). Un reclamo de palabra no es fehaciente: no la pidas desde ahí. Si hubo intimación fehaciente, pedila desde esa fecha.
- Las costas, en una oración simple: las paga el demandado, porque si salieran de la cuota el hijo recibiría menos de lo que necesita.
- La otra parte es quien mejor puede probar lo que gana: pedí, con el art. 710, que acompañe los papeles de su actividad y sus ingresos, además de los informes.`;

const ALIMENTOS_TDF = `- La ley provincial manda pagar la cuota «desde la fecha de presentado el formulario para mediación» (Ley provincial 147, art. 592.1): fundalo ahí, además del Código. Si el formulario ya se presentó, pedila desde esa fecha. Si todavía no se presentó o no surge, pedila «desde la presentación del formulario de mediación o desde la demanda, lo que ocurra primero», sin decir que se presentó. Si hubo una intimación fehaciente anterior, dejá a salvo esa fecha con el art. 669 del Código.
- Pedí también, en el objeto, en un punto y en el petitorio, que si el demandado llega a deber tres cuotas seguidas o cinco alternadas, provisorias o definitivas, el juez ordene inscribirlo en el Registro de Deudores Alimentarios Morosos (Ley provincial 531, arts. 3 y 4). Es para el caso de incumplimiento: no digas que hoy es deudor moroso. Además va el pedido de que se acompañe a la cédula el texto de esa ley (art. 5).`;

const REEMBOLSO = `Reembolso de lo gastado en el hijo.
- Lo reclama el progenitor que pagó, por derecho propio y no en representación del hijo. Pedilo solo si los hechos muestran que pagó esos gastos desde la separación; si no surge, no lo pidas y avisalo en faltantes con «Confirmá: ».
- Es solo la parte del otro, desde la separación hasta la fecha desde la que se pide la cuota (la intimación fehaciente, la demanda de alimentos u otra que fije la ley de la provincia), menos lo que pagó. Mostrá la cuenta que trae el caso, o poné [completar: cuenta del reembolso]. Los importes se copian como vienen; si se pide una suma redondeada, decilo al lado: «que se redondea en».
- Ofrecé comprobantes solo de los rubros cargados: si no incluyen la vivienda, no nombres «la parte de la casa», aunque figure así en los papeles recibidos.
- ${SEGUN_LA_PRUEBA}`;

const SOLO_ALIMENTOS = `Los alimentos van solos en este escrito, porque no se acumulan a otra pretensión (art. 543). Decilo en una oración, junto con el trámite que corresponde, y que lo demás se reclama por separado sin renunciar a nada. No pidas el uso de la vivienda, la compensación ni ningún otro reclamo, tampoco provisorios. En los hechos contá solo lo que sirve a los alimentos.`;
const SIN_REEMBOLSO = `El reembolso de lo gastado antes de la cuota no se pide acá: es un crédito del progenitor por derecho propio (art. 669) y va en el otro escrito. Acá pedí la cuota desde la fecha que corresponda.`;
const ALIMENTOS_APARTE = `Los alimentos del hijo van en otra demanda, porque no se acumulan a otra pretensión (art. 543). Acá no pidas la cuota, los provisorios ni las litisexpensas, y no ofrezcas prueba que sirva solo para eso. Alcanza con una oración que diga que se reclaman por separado.`;

/** La propuesta reguladora habla de los alimentos aunque no se los demande (art. 439). */
const ALIMENTOS_DEL_DIVORCIO = `Los alimentos de los hijos no se demandan en este escrito: no pidas que se condene a pagarlos, ni provisorios, ni litisexpensas. La propuesta reguladora igual tiene que decir qué se propone (art. 439). Si la otra parte ya pasa un monto y el cliente no quiere discutirlo, proponé mantenerlo, con el importe y la forma de pago que surgen del caso, aclarando que no es una renuncia. No digas que se reclaman por separado si el caso no lo dice.`;

const LITISEXPENSAS = `Litisexpensas. Si se piden, son solo para los gastos del reclamo de alimentos. No incluyas los de otros reclamos, como la compensación económica o la vivienda, tampoco sus pericias: para esos está el beneficio de litigar sin gastos. Si una prueba sirve a los dos reclamos, decí qué parte se pide por los alimentos.`;

const VIVIENDA_DE_LA_UNION = `Uso de la vivienda.
- El plazo no puede pasar de dos años contados desde el cese de la convivencia, no desde la sentencia. Decí cuánto se pide, hasta qué fecha llega y por qué hace falta ese tiempo, con hechos: la edad y la escuela del hijo, los ingresos del cliente, lo que tardaría en conseguir otra vivienda. Pedir el máximo sin explicarlo no alcanza.`;
const VIVIENDA_DEL_MATRIMONIO = `Uso de la vivienda.
- Decí cuánto tiempo se pide y por qué hace falta, con hechos: la edad y la escuela de los hijos, los ingresos del cliente, lo que tardaría en conseguir otra vivienda.`;
const RENTA = `- La otra parte puede pedir una renta por el uso. Anticipá en una o dos oraciones por qué no corresponde en este caso, con hechos (quién usa la casa, los ingresos de cada uno, que la habitación del hijo es parte de los alimentos). No la ofrezcas ni propongas un monto.`;

const CAUTELAR = `Medida cautelar sobre la vivienda. Si los hechos muestran un riesgo actual (le piden que deje la casa, la ponen en venta), pedí que hasta la sentencia la otra parte no cambie la situación: que no impida el acceso, no cambie la cerradura y no saque a quienes viven ahí. 
- Si la casa está solo a nombre de la otra parte y ya le pidió que la deje, pedí también que mientras dure el juicio no la venda, no la ceda ni la grave, y que se anote en el registro: así, si la vendiera, el comprador sabe del reclamo. Son pedidos distintos del de que no se enajene durante el plazo de la atribución, que recién vale desde la sentencia: van los dos. El peligro es que figura como único dueño y ya quiere que se vayan. No digas que la está por vender si los hechos no lo cuentan, y en faltantes poné «Confirmá: » si hay algún indicio de venta, porque lo refuerza.
- Mostrá con un hecho cada requisito: el derecho verosímil y el peligro de esperar. No digas que la otra parte ya hizo algo que los hechos no cuentan.
- Si no le pidió que deje la casa ni hay otro hecho que muestre el riesgo, no la pidas y avisalo en faltantes con «Confirmá: ».`;
const CAUTELAR_TDF = `- Que no la venda se funda en el art. 259, prohibición de contratar, que se inscribe en el registro, y la anotación de litis en el art. 257, porque la atribución que se pide termina inscripta.
- Lo demás, en la Ley provincial 147: el art. 258, prohibición de innovar, con sus tres requisitos, también que no alcance otra medida; el art. 223.2, lo que tiene que decir el pedido; el art. 226.1, que se resuelve sin oír antes a la otra parte; y el art. 227, la contracautela. Ofrecé caución juratoria y aclará que el juez la gradúa. Si se pide el beneficio de litigar sin gastos, recordá que quien lo tiene no da caución (art. 228.2).
- Los reclamos que van juntos se acumulan con el art. 97 de la misma ley.`;
/** Ni la compensación, ni la vivienda, ni el reembolso están entre los casos del art. 336.2: queda el monto o la regla general. */
const TRAMITE_TDF = `Trámite. La Ley provincial 147 no le da uno especial a la compensación económica, al uso de la vivienda ni al reembolso. Pedí el juicio ordinario, que es la regla general (art. 335), «o el que V.S. determine», sin marca para completar. Poné en faltantes, en un solo punto: «Confirmá: el trámite. Se pidió el ordinario; si lo reclamado no supera 125 veces la tasa de justicia de monto indeterminado, va por el sumario (Ley 147, art. 336.1). Los reclamos juntos tienen que ir por el mismo (art. 97, inc. c)».`;
/** Los de la Ley 147 que usan esas reglas, con su id en la Biblioteca. */
const DE_LA_CAUTELAR = ['097', '223', '226', '227', '228', '257', '258', '259'].map((n) => `ley-tdf-147-${n}`);

/** Bajar o terminar una cuota la pide quien paga: ahí estas reglas irían al revés. */
export const AL_REVES = /(reducir|reduccion|disminu\w+|rebaja|bajar|cese|cesacion|extincion) (de |de la |la |su )*(cuota|alimentos|obligacion alimentaria)/;

const llevaCautelar = (caso: Reclamo) => caso.tipo === 'demanda' && !!queReclama(caso)?.vivienda;
const DEL_TRAMITE = ['097', '335', '336'].map((n) => `ley-tdf-147-${n}`);
/** Los reclamos de dinero o de la vivienda, sin otros que tienen su propio trámite. */
function llevaTramite(caso: Reclamo): boolean {
  const q = caso.tipo === 'demanda' ? queReclama(caso) : null;
  return !!q && !q.alimentos && !q.divorcio && !q.cuidado && !!(q.compensacion || q.vivienda || q.reembolso);
}
/** Desde cuándo manda pagar la cuota la ley provincial. */
const DE_LA_CUOTA = 'ley-tdf-147-592';
function pideCuota(caso: Reclamo): boolean {
  const q = caso.tipo === 'demanda' ? queReclama(caso) : null;
  return !!q && !!q.alimentos && !!q.hijo && !AL_REVES.test(q.pide);
}
export const articulosDeCautelar = (caso: Reclamo, jurisdiccion: string) =>
  jurisdiccion === 'tdf' ? [...new Set([...(llevaCautelar(caso) ? DE_LA_CAUTELAR : []), ...(llevaTramite(caso) ? DEL_TRAMITE : []), ...(pideCuota(caso) ? [DE_LA_CUOTA] : [])])] : [];

/** `aparte`: los reclamos del caso que van en otro escrito. */
export function bloqueDeFamilia(caso: Reclamo, { aparte = [], jurisdiccion = '' }: { aparte?: string[]; jurisdiccion?: string } = {}): string {
  const q = caso.tipo === 'demanda' ? queReclama(caso) : null;
  if (!q) return '';
  const alimentos = pideCuota(caso);
  const afuera = aparte.join('; ').toLowerCase();
  const reembolsoAfuera = /reembols/.test(afuera);
  const otros = q.compensacion || q.vivienda || q.cuidado || q.divorcio || q.reembolso;
  const partes = [
    alimentos && !otros && aparte.length > 0 && SOLO_ALIMENTOS,
    !q.alimentos && /\baliment/.test(afuera) && (q.divorcio ? ALIMENTOS_DEL_DIVORCIO : ALIMENTOS_APARTE),
    q.compensacion && COMPENSACION,
    alimentos && [ALIMENTOS, jurisdiccion === 'tdf' && ALIMENTOS_TDF].filter(Boolean).join('\n'),
    alimentos && LITISEXPENSAS,
    alimentos && reembolsoAfuera && SIN_REEMBOLSO,
    (q.reembolso || (alimentos && !reembolsoAfuera)) && REEMBOLSO,
    q.vivienda && `${q.union ? VIVIENDA_DE_LA_UNION : VIVIENDA_DEL_MATRIMONIO}\n${RENTA}`,
    jurisdiccion === 'tdf' && llevaTramite(caso) && TRAMITE_TDF,
    llevaCautelar(caso) && [CAUTELAR, jurisdiccion === 'tdf' && CAUTELAR_TDF].filter(Boolean).join('\n'),
  ].filter(Boolean);
  return partes.length ? `<como_fundar_cada_reclamo>\n${partes.join('\n\n')}\n</como_fundar_cada_reclamo>` : '';
}
