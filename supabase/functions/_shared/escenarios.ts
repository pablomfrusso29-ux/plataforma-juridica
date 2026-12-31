// Lo que se le pide a la IA para el cuadro de cuánto se arriesga en un juicio por
// despido: lee los datos de la demanda y los de la empresa. La cuenta la hace la app.

export const INSTRUCCIONES_ESCENARIOS = `Leés un juicio laboral argentino en el que el estudio defiende a la empresa demandada, y sacás los datos para calcular cuánto arriesga. No calculás nada ni opinás: la cuenta la hace un programa.

- Usá solo lo que está escrito. Lo que no surge va vacío: "" en las fechas y -1 en los números. Las respuestas del abogado valen más que el relato. Fechas en formato aaaa-mm-dd.
- Separá siempre lo que pide la demanda de lo que dice la empresa. No copies un dato de una parte en la otra: si la empresa no dijo nada sobre un punto, ese dato va vacío.
- egreso: el día en que terminó la relación según la demanda (si el trabajador se consideró despedido, el día de ese telegrama).
- vencimiento: si la empresa sostiene que venció un contrato a plazo fijo, el día en que dice que venció. Si no lo sostiene, "".
- aviso_vencimiento: true solo si consta que la empresa le avisó por escrito el vencimiento, entre uno y dos meses antes.
- preaviso: true solo si consta que le dieron el preaviso del despido.
- ingreso_demanda: la fecha desde la que la demanda pide contar la antigüedad; si pide una antigüedad reconocida anterior al ingreso, esa. ingreso_empresa: la fecha de ingreso que sostiene la empresa o que surge de sus recibos y registros.
- sueldo_demanda: el sueldo mensual que la demanda toma de base. sueldo_empresa: el sueldo mensual del último recibo o el que sostiene la empresa.
- diferencias: el total que la demanda reclama por diferencias salariales, horas extra u otros rubros mensuales, si da una suma. No incluyas indemnizaciones, aguinaldo, vacaciones ni sueldos posteriores al vencimiento del contrato.
- pagado: lo que la empresa pagó al terminar o después, en total; 0 si se dice que no pagó nada.
- inicio_juicio: el día en que se presentó la demanda, según el cargo, el sello o el sistema del tribunal; si solo consta la fecha del escrito, esa. No uses la fecha del telegrama, de la conciliación previa ni de la notificación.
- dudas: hasta 3 frases cortas con lo que haya que confirmar porque los papeles se contradicen. No pongas lo que simplemente falta.`;

const fecha = { type: 'string' } as const;
const numero = { type: 'number' } as const;
const siNo = { type: 'boolean' } as const;
const propiedades = {
  egreso: fecha,
  vencimiento: fecha,
  aviso_vencimiento: siNo,
  preaviso: siNo,
  ingreso_demanda: fecha,
  ingreso_empresa: fecha,
  sueldo_demanda: numero,
  sueldo_empresa: numero,
  diferencias: numero,
  pagado: numero,
  inicio_juicio: fecha,
  dudas: { type: 'array', items: { type: 'string' } },
} as const;

export const ESQUEMA_ESCENARIOS = { type: 'object', additionalProperties: false, required: Object.keys(propiedades), properties: propiedades };
