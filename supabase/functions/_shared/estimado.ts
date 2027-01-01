// Los datos para estimar cuánto se puede pedir en un reclamo de alimentos o de
// compensación económica. La IA solo los lee del caso: la cuenta la hace la app
// (src/lib/estimado.ts), con reglas fijas.

/** La fila de respuestas donde se guardan: no es una pregunta del caso. */
export const PREGUNTA_ESTIMADO = 'Datos para estimar los montos';

/** Los rubros del gasto de los hijos: los mismos en los montos, en las preguntas y en la demanda por bloques. */
export const RUBROS = [
  { clave: 'gasto_comida', nombre: 'Comida' },
  { clave: 'gasto_vivienda', nombre: 'Vivienda y servicios' },
  { clave: 'gasto_educacion', nombre: 'Educación y transporte' },
  { clave: 'gasto_ropa', nombre: 'Ropa' },
  { clave: 'gasto_salud', nombre: 'Salud' },
  { clave: 'gasto_esparcimiento', nombre: 'Esparcimiento' },
  { clave: 'gasto_asistencia', nombre: 'Cuidado y otros gastos' },
] as const;
export type Rubro = (typeof RUBROS)[number]['clave'];

export const INSTRUCCIONES_ESTIMADO = `Leés un caso de familia de un estudio jurídico argentino y sacás los datos para estimar cuánto se puede pedir. No calculás nada: la cuenta la hace un programa.

- Usá solo lo que está escrito. Lo que no surge va vacío: "" en los textos y las fechas, y -1 en los números. Un cero va solo si el caso dice que no hubo. Las respuestas del abogado valen más que el relato.
- «Cliente» es la persona que atiende el estudio y «la otra parte», a quien se le reclama. Fechas en formato aaaa-mm-dd; si falta el día, el mes o el año, va "".
- edades: la edad que tiene hoy cada hijo por el que se reclaman alimentos, en años cumplidos. Lista vacía si no se sabe.
- trabaja: cómo trabaja la otra parte. "sueldo" si cobra un sueldo, una jubilación o una pensión; "independiente" si trabaja por su cuenta, tiene un comercio, un oficio o una empresa; "" si no surge.
- ingreso_otro: lo que gana por mes la otra parte, aunque sea una estimación. ingreso_cliente: lo que gana por mes el cliente; 0 solo si se dice que no tiene ingresos.
- gastos: lo que cuestan los hijos por mes, en total. Si solo están separados por rubro, sumalos.
- rubros: cuánto de ese gasto va a cada cosa, por mes. Si se cuenta hijo por hijo, sumalos. Deportes y salidas van en gasto_esparcimiento; la niñera y lo que no entra en otro rubro, en gasto_asistencia. Lo que el caso no separa va -1: no repartas el total.
- comprobantes: el total de los gastos de los hijos que el caso dice que se pueden probar con recibos o facturas. Si solo dice que hay comprobantes, sin el importe, va -1.
- pagado: lo que la otra parte ya pagó por los hijos desde la separación, en total; 0 si se dice que no pagó nada.
- union: "convivencia" o "matrimonio". inicio: el día en que empezaron a convivir o se casaron, el que sea anterior. cese: el día en que se separaron de hecho.
- interpelacion: el día en que la otra parte recibió una carta documento u otro medio fehaciente que le reclamó los alimentos. Si solo se sabe cuándo se mandó, va "" y lo decís en dudas.
- puesto: lo que se paga hoy por mes en el trabajo que el cliente dejó o no pudo hacer por la familia. Un sueldo viejo no sirve: va -1.
- dudas: hasta 3 frases cortas con lo que haya que confirmar porque el caso se contradice, porque un importe es solo un cálculo de alguien o porque no es claro. No pongas lo que simplemente falta.`;

const numero = { type: 'number' } as const;
const texto = { type: 'string' } as const;
export const ESQUEMA_ESTIMADO = {
  type: 'object',
  additionalProperties: false,
  required: ['edades', 'trabaja', 'ingreso_otro', 'ingreso_cliente', 'gastos', 'rubros', 'comprobantes', 'pagado', 'union', 'inicio', 'cese', 'interpelacion', 'puesto', 'dudas'],
  properties: {
    edades: { type: 'array', items: numero },
    trabaja: { type: 'string', enum: ['sueldo', 'independiente', ''] },
    ingreso_otro: numero,
    ingreso_cliente: numero,
    gastos: numero,
    rubros: {
      type: 'object',
      additionalProperties: false,
      required: RUBROS.map((r) => r.clave),
      properties: Object.fromEntries(RUBROS.map((r) => [r.clave, numero])),
    },
    comprobantes: numero,
    pagado: numero,
    union: { type: 'string', enum: ['convivencia', 'matrimonio', ''] },
    inicio: texto,
    cese: texto,
    interpelacion: texto,
    puesto: numero,
    dudas: { type: 'array', items: texto },
  },
} as const;
