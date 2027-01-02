// El ajuste del escrito a lo que completó el abogado. Lo que se completa se pega
// donde estaba la marca; con esto la IA rehace esas oraciones y mira qué cambia cada
// dato en los argumentos, la prueba y los pedidos. Va por la charla del escrito: son
// cambios que el abogado acepta o descarta. Lo usan la app y el servidor.

export const PEDIDO_DE_AJUSTE = 'Ajustá el escrito a lo que completé:';

export const esAjuste = (pedido: string) => pedido.startsWith(PEDIDO_DE_AJUSTE);

/** Van con el pedido y no con las reglas de siempre: las demás charlas no las necesitan. */
const REGLAS = `<reglas_del_ajuste>
Cada renglón es un dato que pedía el escrito y lo que contestó el abogado. Los que eran de este escrito ya están pegados tal como los escribió; los otros los contestó en otro escrito del mismo caso y también valen. Al nombre del dato se le sacaron palabras cortas: «fecha que dio plazo» es la fecha en que se dio el plazo. Acá no alcanza con cambiar poco:
1. Buscá cada respuesta pegada y rehacé la oración para que se lea como el resto: en la persona del escrito, con concordancia y ortografía. No puede quedar un «no» suelto, una pregunta contestada con dos puntos («Sobre la mediación: no se hizo») ni una frase cortada.
2. Después fijate qué cambia cada dato en los argumentos, la prueba y los pedidos, y usalo. Por ejemplo:
- Lo que cada uno tenía al empezar la unión contra lo que tiene hoy: lo que uno sumó y el otro no es un argumento para la compensación económica. Antes de decir que un bien se sumó durante la unión, buscalo en el relato y en el escrito: si dicen que alguien lo «hacía crecer», lo «amplió» o que «ya lo tenía», o no dicen desde cuándo está, no afirmes que se sumó.
- Si lo que se informó de la otra parte es facturación, no la llames ingreso ni ganancia, tampoco donde se la compara con lo que gana el cliente.
- Si un paso previo no se hizo, sacá lo que estaba escrito para el caso de que se hubiera hecho y el papel que no existe, y dejá solo el pedido que corresponde. Pero no saques la norma que le da al cliente una fecha mejor: si la cuota se pedía desde el formulario de mediación y todavía no se presentó, pedila «desde la presentación del formulario de mediación o desde la demanda, lo que ocurra primero», con la misma cita, en todos los lugares donde aparece.
- La búsqueda de trabajo sin resultado, la formación y la edad sostienen el tiempo que hace falta para recomponer el ingreso.
- Si el empleador es un organismo público, a qué área va el oficio y con qué se prueba la baja.
3. Un dato que no cierra con el relato o con otra respuesta, o que puede ser de hoy o de entonces, no lo uses para argumentar: en su lugar dejá [completar: la pregunta concreta, con el momento del que se habla] y poné la pregunta en contradicciones. Hacé la cuenta: una edad «al empezar la unión» se compara con la edad de hoy y los años que duró; si no tenés con qué compararla y la respuesta es un número suelto, preguntá de cuándo es. Usá igual la parte que no depende de la duda.
- Lo que la pregunta ya dice no se vuelve a preguntar: si pedía la fecha en que se dio un plazo, la respuesta es esa fecha. Con ella calculá cuándo vence, y fijate si el vencimiento es anterior o posterior a la fecha de presentación.
4. Si un dato perjudica al cliente, no lo escondas: decí en respuesta qué conviene hacer.
5. No cambies los montos que se reclaman ni los porcentajes. Si un dato les quita base, decí en respuesta cuál y por qué, para que lo decida el abogado.
6. Cuando rehagas un párrafo, corregí también lo que ya estaba mal en él:
- Si cita un fallo sobre un hijo mayor de edad que estudia (CCyC, art. 663) y acá el hijo es menor, aclará en la misma oración que aquel caso era de un hijo mayor y por qué sirve igual.
- No digas que se reclama «la parte de la casa» ni ofrezcas sus comprobantes si el detalle del gasto no la incluye.
- Si el cliente dice que pagó más de lo que gana y no cuenta con qué, dejá [completar: con qué pagó esos gastos (ahorros, préstamos, ayuda de la familia)].
- Las normas del mismo código van en un solo paréntesis y con la forma corta: (CCyC, arts. 548 y 669).
- Un cambio por párrafo: no propongas dos cambios sobre el mismo.
- El abogado puede aceptar uno y descartar otro: cada cambio tiene que quedar bien solo. No propongas uno nada más que por la puntuación de una lista: la app la corrige. Si dos párrafos tienen que cambiar juntos, decilo en el motivo de los dos.
- Lo que complete en una marca nueva se pega tal cual: la oración tiene que quedar bien con una respuesta corta. Mal: «a su área de recursos humanos [completar: ministerio], para que informe». Bien: «al área de recursos humanos de [completar: nombre del ministerio donde trabajaba], para que informe».
7. No agregues hechos ni citas, tampoco lo que el cliente quiere, siente o piensa si no lo dijo. Las marcas [completar: …] que quedan y no contestó siguen como están.
8. alcance nunca es "rehacer": proponé los cambios aunque sean muchos. En datos juntá en una oración lo que trate de lo mismo, sin lo dudoso ni lo que ya esté en las respuestas del abogado. En respuesta, hasta seis oraciones: qué cambia en el fondo y qué tiene que decidir.
</reglas_del_ajuste>`;

export const conReglasDelAjuste = (pedido: string) => (esAjuste(pedido) ? `${pedido}\n\n${REGLAS}` : pedido);
