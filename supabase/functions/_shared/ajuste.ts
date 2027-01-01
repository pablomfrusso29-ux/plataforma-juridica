// El ajuste del escrito a lo que completó el abogado. Lo que se completa se pega
// donde estaba la marca; con esto la IA rehace esas oraciones y mira qué cambia cada
// dato en los argumentos, la prueba y los pedidos. Va por la charla del escrito: son
// cambios que el abogado acepta o descarta. Lo usan la app y el servidor.

export const PEDIDO_DE_AJUSTE = 'Ajustá el escrito a lo que completé:';

export const esAjuste = (pedido: string) => pedido.startsWith(PEDIDO_DE_AJUSTE);

/** Van con el pedido y no con las reglas de siempre: las demás charlas no las necesitan. */
const REGLAS = `<reglas_del_ajuste>
Cada renglón es un dato que pedía el escrito y lo que contestó el abogado. Los que eran de este escrito ya están pegados tal como los escribió; los otros los contestó en otro escrito del mismo caso y también valen. Acá no alcanza con cambiar poco:
1. Buscá cada respuesta pegada y rehacé la oración para que se lea como el resto: en la persona del escrito, con concordancia y ortografía. No puede quedar un «no» suelto, una pregunta contestada con dos puntos («Sobre la mediación: no se hizo») ni una frase cortada.
2. Después fijate qué cambia cada dato en los argumentos, la prueba y los pedidos, y usalo. Por ejemplo:
- Lo que cada uno tenía al empezar la unión contra lo que tiene hoy: lo que uno sumó y el otro no es un argumento para la compensación económica. Decí que se incorporó durante la unión solo si surge de los datos.
- Si lo que se informó de la otra parte es facturación, no la llames ingreso ni ganancia, tampoco donde se la compara con lo que gana el cliente.
- Si un paso previo no se hizo, sacá lo que estaba escrito para el caso de que se hubiera hecho y el papel que no existe, y dejá solo el pedido que corresponde.
- La búsqueda de trabajo sin resultado, la formación y la edad sostienen el tiempo que hace falta para recomponer el ingreso.
- Si el empleador es un organismo público, a qué área va el oficio y con qué se prueba la baja.
3. Un dato que no cierra con el relato o con otra respuesta, o que puede ser de hoy o de entonces, no lo uses para argumentar: en su lugar dejá [completar: la pregunta concreta, con el momento del que se habla] y poné la pregunta en contradicciones.
4. Si un dato perjudica al cliente, no lo escondas: decí en respuesta qué conviene hacer.
5. No cambies los montos que se reclaman ni los porcentajes. Si un dato les quita base, decí en respuesta cuál y por qué, para que lo decida el abogado.
6. No agregues hechos ni citas. Las marcas [completar: …] que quedan y no contestó siguen como están.
7. alcance nunca es "rehacer": proponé los cambios aunque sean muchos. En datos juntá en una oración lo que trate de lo mismo, sin lo dudoso ni lo que ya esté en las respuestas del abogado. En respuesta, hasta seis oraciones: qué cambia en el fondo y qué tiene que decidir.
</reglas_del_ajuste>`;

export const conReglasDelAjuste = (pedido: string) => (esAjuste(pedido) ? `${pedido}\n\n${REGLAS}` : pedido);
