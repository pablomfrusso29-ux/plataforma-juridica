// Cuánto se puede pedir en un reclamo de alimentos o de compensación económica.
// La IA solo lee los datos del caso; la cuenta la hace la app con reglas fijas,
// cada una con su fuente, y el monto lo elige el abogado. El método lo aprobó
// Pablo el 1/1/2027: si se cambia, hay que volver a pasarlo por su revisión.
// Lo que no se puede calcular dice qué dato falta: no se inventa.
import { CANASTA, comidaDeMas } from './canasta';
import { PREGUNTA_ESTIMADO, RUBROS } from '../../supabase/functions/_shared/estimado';
import { leerReclamos } from '../../supabase/functions/_shared/reclamos';

import { saludo } from './avisosCliente';
import { avisosDeImportes } from './control-escrito';
import { escribirMonto } from './escritos/bloques';
import { diasEntre, formatoCorto, leerFecha } from './fechas';
import { hayDetalle, partirGastos, respuestaConDetalle, sumaDelDetalle, type Detalle } from './gastos-del-hijo';
import { leerNumero, masMeses, numero, pesos } from './liquidacion';
import type { Cliente, Problema, RespuestaProblema } from './tipos';

export { PREGUNTA_ESTIMADO };

export type Monto = 'cuota' | 'provisorios' | 'reembolso' | 'compensacion';
export const MONTOS: Monto[] = ['cuota', 'provisorios', 'reembolso', 'compensacion'];
export type Elegidos = Record<Monto, number | null>;

/** Null o vacío: no se sabe. Cero es un dato. */
export type DatosEstimado = {
  edades: number[];
  trabaja: 'sueldo' | 'independiente' | '';
  ingreso_otro: number | null;
  ingreso_cliente: number | null;
  /** El total por mes: la suma de los rubros y lo que no está detallado. */
  gastos: number | null;
  rubros: Detalle;
  comprobantes: number | null;
  pagado: number | null;
  union: 'convivencia' | 'matrimonio' | '';
  inicio: string;
  cese: string;
  interpelacion: string;
  puesto: number | null;
  /** Los que llevaría recomponer el ingreso. */
  meses: number;
  /** Lo que el abogado decidió pedir; todo null hasta que lo confirma. */
  elegidos: Elegidos;
};

export const SIN_ELEGIR: Elegidos = { cuota: null, provisorios: null, reembolso: null, compensacion: null };

/** Los meses que tomó la Cámara de Apelaciones de Río Cuarto, 2.ª Nominación, sentencia 150 del 21/12/2023. */
const MESES_PARA_RECOMPONER = 36;
export const ESTIMADO_VACIO: DatosEstimado = {
  edades: [], trabaja: '', ingreso_otro: null, ingreso_cliente: null, gastos: null, rubros: {}, comprobantes: null, pagado: null,
  union: '', inicio: '', cese: '', interpelacion: '', puesto: null, meses: MESES_PARA_RECOMPONER, elegidos: SIN_ELEGIR,
};

// --- Valores publicados ------------------------------------------------------------

/** Salario mínimo por mes: Resolución 4/2026 del Consejo del Salario. Los importes se tomaron de la prensa. */
const SALARIO_MINIMO: [string, number][] = [['2026-12', 406_400], ['2027-01', 414_200], ['2027-02', 422_000], ['2027-03', 429_600], ['2027-04', 437_000]];
/** Recargo por zona desfavorable, como en el caso que cuenta el fallo 113066 de la Cámara de Tierra del Fuego. */
const ZONA = 1.3;

const canastaDe = (edad: number) => (CANASTA.tramos.find(([hasta]) => edad <= hasta) ?? CANASTA.tramos[CANASTA.tramos.length - 1])[1];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const mesEscrito = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1]} de ${m.slice(0, 4)}`;
const salarioMinimo = (hoy: string) => [...SALARIO_MINIMO].reverse().find(([m]) => m <= hoy.slice(0, 7)) ?? SALARIO_MINIMO[0];

// --- Los fallos en que se apoya: los ve el abogado, no van solos al escrito ------------

export type Fallo = { nombre: string; url: string };
const tdf = (id: number, nombre: string): Fallo => ({ nombre, url: `https://juris.justierradelfuego.gov.ar/fallo/${id}` });
const FALLOS_CUOTA = [
  tdf(111698, '20% para una hija (Cámara de Tierra del Fuego, 08/07/2025)'),
  tdf(110235, '30% para un hijo con terapias (Cámara de Tierra del Fuego, 21/10/2024)'),
  tdf(111131, '40% para dos adolescentes, con un mínimo en pesos (Cámara de Tierra del Fuego, 26/03/2025)'),
];
const FALLOS_PROVISORIOS = [
  tdf(112002, '15% (Cámara de Tierra del Fuego, 11/08/2025)'),
  tdf(112909, '20%, con un mínimo del 40% de la canasta (Cámara de Tierra del Fuego, 24/02/2026)'),
  tdf(112718, '25% (Cámara de Tierra del Fuego, 27/11/2025)'),
];

// --- La cuenta ------------------------------------------------------------------------

export type Cuenta = { titulo: string; filas: { nombre: string; monto: number; fuerte?: boolean }[]; nota?: string };
export type Estimacion = {
  monto: Monto;
  titulo: string;
  /** Null si falta un dato para calcularla. */
  rango: [number, number] | null;
  /** Lo que propone la app; null si lo tiene que elegir el abogado. */
  propuesto: number | null;
  /** Si lo propuesto es lo que ya paga, porque la cuenta da menos. */
  yaPaga?: number | null;
  cuentas: Cuenta[];
  falta: string[];
  norma: string;
  fallos: Fallo[];
};
export type Estimado = { estimaciones: Estimacion[]; avisos: string[] };
export type Contexto = { hoy: string; /** Del expediente, si ya se inició. */ inicioJuicio?: string; jurisdiccion: string; /** Lo que ya pasa por mes para los hijos, según el caso. */ pagaHoy?: number | null };

const redondo = (n: number) => Math.round(n);
const suma = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
/** Meses enteros entre dos fechas. */
export function mesesEntre(a: string, b: string): number {
  let n = 0;
  while (masMeses(a, n + 1) <= b) n++;
  return n;
}
const cantidad = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Lo que la otra parte ya pasa por mes para los hijos, si lo dice el relato o una respuesta. Null si no se dijo o si se dijeron dos montos. */
export function cuotaQueYaPaga(p: Pick<Problema, 'hechos'>, respuestas: Pick<RespuestaProblema, 'pregunta' | 'respuesta'>[] | null | undefined): number | null {
  const pasa = /\b(?:pasa|transfiere|deposita|aporta)\b/i;
  const mes = /por mes|mensual|cada mes|todos los meses/i;
  const otraCosa = /\b(?:cliente|abuel[oa]s?|alquiler|crédito|préstamo|hipoteca|tarjeta)\b/i;
  const enPesos = (t: string) => [...t.matchAll(/\d{1,3}(?:\.\d{3})+|\d{5,}/g)].map((x) => Number(x[0].replace(/\./g, '')));
  const montos = (t: string, contexto = t) => (pasa.test(contexto) && mes.test(contexto) && !otraCosa.test(contexto) ? enPesos(t) : []);
  const contestado = (respuestas ?? []).flatMap((r) => (r.respuesta ? montos(r.respuesta!, r.pregunta ?? '') : []));
  const dichos = new Set(contestado.length ? contestado : (p.hechos ?? '').split(/\.\s|\n|;/).flatMap((f) => montos(f)));
  return dichos.size === 1 ? [...dichos][0] : null;
}

/** El cliente ya cobra y dijo que ahora no quiere reclamar los alimentos: no se le arma esa demanda. */
export function dejaLosAlimentos(p: Pick<Problema, 'hechos' | 'pretension'>): boolean {
  const frases = [p.pretension, p.hechos].join('\n').split(/\.\s|\n|;/).filter((f) => /\bno (?:lo |la |los )?quiere (?:discutir|reclamar|pedir|tocar|cambiar|pelear)/i.test(f));
  return frases.some((f) => /\baliment|\bcuota/i.test(f)) || (cuotaQueYaPaga(p, null) !== null && frases.some((f) => /\bmonto|\bplata|\bdinero/i.test(f)));
}

function alimentos(d: DatosEstimado, { jurisdiccion, pagaHoy }: Contexto): Estimacion[] {
  const zona = jurisdiccion === 'tdf';
  const canasta = suma(d.edades.map(canastaDe));
  const conZona = redondo(canasta * (zona ? ZONA : 1));
  const minimo = redondo(canasta * 0.4);
  const deLaCanasta = `Canasta de crianza del INDEC, ${CANASTA.mes}${zona ? ', con el 30% por zona' : ''}`;
  const ingreso = d.ingreso_otro || null;
  const parte = (p: number) => redondo((ingreso ?? 0) * p / 100);
  const porcentajes = (ps: number[]) => ps.map((p) => ({ nombre: `${p}%`, monto: parte(p), fuerte: p === 20 }));
  const deQue = d.trabaja === 'sueldo' ? 'Desde su sueldo' : 'Desde su ingreso estimado';
  const tope = d.edades.length > 1 ? 40 : 30;
  const faltaIngreso = ingreso ? [] : ['cuánto gana la otra parte'];
  const control: Cuenta[] = [
    ...(canasta || d.gastos
      ? [{
          titulo: 'Para comparar: lo que necesitan los hijos',
          filas: [...(d.gastos ? [{ nombre: 'Gastos cargados', monto: d.gastos }] : []), ...(canasta ? [{ nombre: 'Canasta de crianza', monto: conZona }] : [])],
          nota: canasta ? `${deLaCanasta}.${d.edades.some((e) => e > 12) ? ' Llega hasta los 12 años: para los más grandes se usa ese último valor.' : ''}` : undefined,
        }]
      : []),
  ];
  const mitad = redondo(conZona / 2);
  const sinIngreso: Cuenta[] = canasta ? [{ titulo: 'Sin saber cuánto gana', filas: [{ nombre: 'La mitad de la canasta', monto: mitad, fuerte: true }], nota: 'Es un piso para empezar. Con el ingreso se pasa a un porcentaje.' }] : [];
  const falta = [...faltaIngreso, ...(d.edades.length ? [] : ['la edad de los hijos'])];
  const rango = (ps: number[]): [number, number] | null => (ingreso ? [parte(ps[0]), parte(ps[ps.length - 1])] : canasta ? [mitad, Math.max(mitad, d.gastos ?? 0)] : null);
  const segunCuenta = ingreso ? parte(20) : canasta ? mitad : null;
  // Pedir menos de lo que ya paga empeora al cliente.
  const sigue = pagaHoy && pagaHoy > (segunCuenta ?? 0) ? pagaHoy : null;
  const propuesto = sigue ?? segunCuenta;
  const yaPaga: Cuenta[] = pagaHoy ? [{ titulo: 'Lo que ya paga', filas: [{ nombre: 'Por mes, según el caso', monto: pagaHoy, fuerte: !!sigue }], nota: sigue ? 'Es más que lo que da la cuenta: se propone mantenerlo, para no pedir menos de lo que hoy reciben.' : undefined }] : [];
  const definitiva = tope === 40 ? [20, 30, 40] : [20, 25, 30];
  return [
    {
      monto: 'cuota',
      titulo: 'Cuota alimentaria, por mes',
      rango: rango(definitiva),
      propuesto,
      yaPaga: sigue,
      cuentas: [...yaPaga, ...(ingreso ? [{ titulo: deQue, filas: porcentajes(definitiva), nota: tope === 40 ? 'El 40% se encontró en un fallo para dos hijos.' : 'Para un solo hijo, el más alto que se encontró es del 30%.' }] : sinIngreso), ...control],
      falta,
      norma: 'CCyC, arts. 658, 659 y 660. La ley no fija un porcentaje: cuentan lo que puede pagar uno y lo que necesita el otro.',
      fallos: FALLOS_CUOTA,
    },
    {
      monto: 'provisorios',
      titulo: 'Alimentos provisorios, por mes',
      rango: rango([15, 20, 25]),
      propuesto,
      yaPaga: sigue,
      cuentas: [
        ...yaPaga,
        ...(ingreso ? [{ titulo: deQue, filas: porcentajes([15, 20, 25]) }] : sinIngreso),
        ...(canasta ? [{ titulo: 'Mínimo para pedir junto', filas: [{ nombre: '40% de la canasta', monto: minimo, fuerte: true }], nota: 'Sirve por si el ingreso baja o no se puede probar.' }] : []),
      ],
      falta,
      norma: 'CCyC, art. 544. Rigen mientras dura el juicio.',
      fallos: FALLOS_PROVISORIOS,
    },
  ];
}

/** Desde la interpelación corre la cuota, si la demanda se presenta dentro de los seis meses (CCyC, art. 669). */
function finDelReembolso(d: DatosEstimado, { hoy, inicioJuicio }: Contexto): { hasta: string; porque: string } {
  const demanda = inicioJuicio || hoy;
  const limite = d.interpelacion ? masMeses(d.interpelacion, 6) : '';
  if (d.interpelacion && d.interpelacion <= demanda && demanda <= limite) {
    return { hasta: d.interpelacion, porque: inicioJuicio ? 'Desde la intimación corre la cuota.' : `Desde la intimación corre la cuota, si la demanda se presenta hasta el ${formatoCorto(limite)}.` };
  }
  return { hasta: demanda, porque: inicioJuicio ? 'Desde la demanda corre la cuota.' : 'Se cuenta hasta hoy: desde la demanda corre la cuota.' };
}

function reembolso(d: DatosEstimado, c: Contexto): Estimacion {
  const base = { monto: 'reembolso' as const, titulo: 'Reembolso de lo ya gastado', norma: 'CCyC, art. 669. Se devuelve la parte de la otra persona en lo gastado: no va el porcentaje del sueldo.', fallos: [] };
  const { hasta, porque } = finDelReembolso(d, c);
  const falta = [
    ...(d.cese ? [] : ['la fecha de la separación']),
    ...(d.ingreso_otro ? [] : ['cuánto gana la otra parte']),
    ...(d.ingreso_cliente === null ? ['cuánto gana tu cliente'] : []),
    ...(d.gastos || d.comprobantes ? [] : ['cuánto gasta por mes en los hijos']),
  ];
  if (falta.length || d.cese >= hasta) return { ...base, rango: null, propuesto: null, cuentas: [], falta: falta.length ? falta : ['un período anterior a la demanda o a la intimación'] };
  // El mismo porcentaje que se muestra: así la cuenta del escrito se puede rehacer a mano.
  const proporcion = redondo((d.ingreso_otro! / (d.ingreso_otro! + d.ingreso_cliente!)) * 100) / 100;
  const pagado = d.pagado ?? 0;
  const meses = mesesEntre(d.cese, hasta);
  const dias = diasEntre(masMeses(d.cese, meses), hasta);
  const cuenta = (titulo: string, nombre: string, total: number, nota: string): Cuenta => ({
    titulo,
    filas: [
      { nombre, monto: redondo(total) },
      { nombre: `Parte de la otra persona, ${redondo(proporcion * 100)}%`, monto: redondo(total * proporcion) },
      { nombre: 'Ya pagó', monto: -pagado },
      { nombre: 'Saldo', monto: Math.max(0, redondo(total * proporcion) - pagado), fuerte: true },
    ],
    nota,
  });
  const periodo = [meses && cantidad(meses, 'mes', 'meses'), dias && cantidad(dias, 'día', 'días')].filter(Boolean).join(' y ');
  const todo = (d.gastos ?? 0) * (meses + dias / 30);
  // Si los comprobantes suman más que el gasto del período, manda lo que se puede probar.
  const cuentas = [
    ...(d.comprobantes ? [cuenta('Con los comprobantes que hay', 'Comprobantes', d.comprobantes, 'Es lo que hoy se puede probar.')] : []),
    ...(d.gastos ? [cuenta('Con todo el gasto del período', `${pesos(d.gastos)} × ${periodo}`, todo, d.comprobantes && todo > d.comprobantes ? `Faltan comprobantes por ${pesos(redondo(todo - d.comprobantes))}.` : d.comprobantes ? '' : 'Todavía no hay comprobantes cargados: sin prueba, puede bajar.')] : []),
  ];
  const saldos = cuentas.map((x) => x.filas[x.filas.length - 1].monto);
  return {
    ...base,
    rango: [Math.min(...saldos), Math.max(...saldos)],
    propuesto: saldos[0],
    cuentas,
    falta: [],
    norma: `${base.norma} Del ${formatoCorto(d.cese)} al ${formatoCorto(hasta)}. ${porque}${d.pagado === null ? ' No está cargado si la otra parte pagó algo: se tomó cero.' : ''}`,
  };
}

function compensacion(d: DatosEstimado, { hoy }: Contexto): Estimacion {
  const cuentas: Cuenta[] = [];
  const diferencia = (d.puesto ?? 0) - (d.ingreso_cliente ?? 0);
  if (d.puesto && d.ingreso_cliente !== null && diferencia > 0) {
    cuentas.push({
      titulo: 'Lo que tardaría en recomponer su ingreso',
      filas: [
        { nombre: 'Sueldo de hoy en el trabajo que dejó', monto: d.puesto },
        { nombre: 'Lo que gana ahora', monto: -d.ingreso_cliente },
        { nombre: `Diferencia × ${cantidad(d.meses, 'mes', 'meses')}`, monto: diferencia * d.meses, fuerte: true },
      ],
      nota: `La Cámara de Apelaciones de Río Cuarto, 2.ª Nominación, confirmó 36 meses de un sueldo básico (sentencia 150, 21/12/2023). Explicá por qué necesita ese tiempo.`,
    });
  }
  const meses = d.inicio && d.cese && d.inicio < d.cese ? mesesEntre(d.inicio, d.cese) : 0;
  if (meses) {
    const [mes, smvm] = salarioMinimo(hoy);
    cuentas.push({
      titulo: 'Salario mínimo por los meses de la unión',
      filas: [
        { nombre: `Salario mínimo, ${mesEscrito(mes)}`, monto: smvm },
        { nombre: `× ${cantidad(meses, 'mes', 'meses')}`, monto: smvm * meses },
        { nombre: 'La mitad', monto: redondo((smvm * meses) / 2), fuerte: true },
      ],
      nota: 'Así la calculó una actora en Mendoza. La Suprema Corte dejó un monto cercano, sin adoptar la fórmula (27/02/2026).',
    });
  }
  const totales = cuentas.map((x) => x.filas[x.filas.length - 1].monto);
  return {
    monto: 'compensacion',
    titulo: 'Compensación económica',
    rango: totales.length ? [Math.min(...totales), Math.max(...totales)] : null,
    propuesto: null,
    cuentas,
    falta: [
      ...(meses ? [] : ['desde y hasta cuándo duró la unión']),
      ...(d.puesto ? [] : ['cuánto pagan hoy por el trabajo que dejó']),
      ...(d.ingreso_cliente === null ? ['cuánto gana tu cliente'] : []),
    ],
    norma: `${d.union === 'matrimonio' ? 'CCyC, arts. 441 y 442' : d.union === 'convivencia' ? 'CCyC, arts. 524 y 525' : 'CCyC, arts. 441, 442, 524 y 525'}. La ley no da una fórmula: es una orientación y el monto lo elegís vos. Primero hay que probar el desequilibrio y que se debe a la unión y a la ruptura.`,
    fallos: [],
  };
}

/** Lo que falta repartir en rubros. */
export const sinDetallar = (d: Pick<DatosEstimado, 'gastos' | 'rubros'>) => Math.max(0, (d.gastos ?? 0) - sumaDelDetalle(d.rubros));

export type QueReclama = { alimentos: boolean; compensacion: boolean };

/** Con lo que propone la app en lo que el abogado todavía no tocó. */
export const montosDe = (e: Estimado, elegidos: Elegidos): Elegidos =>
  Object.fromEntries(MONTOS.map((m) => [m, elegidos[m] ?? e.estimaciones.find((x) => x.monto === m)?.propuesto ?? null])) as Elegidos;

export function estimar(d: DatosEstimado, que: QueReclama, c: Contexto): Estimado {
  const estimaciones = [...(que.alimentos ? [...alimentos(d, c), reembolso(d, c)] : []), ...(que.compensacion ? [compensacion(d, c)] : [])];
  const avisos: string[] = [];
  if (que.alimentos && d.ingreso_otro && d.trabaja === 'sueldo') avisos.push('El porcentaje se aplica al sueldo bruto menos los descuentos obligatorios. Fijate que el ingreso cargado sea ese.');
  if (que.alimentos && d.ingreso_otro && d.trabaja !== 'sueldo') {
    avisos.push('Los fallos del 20% y del 30% son de empleados. Si trabaja por su cuenta, el ingreso hay que probarlo: pedí informes a ARCA, bancos y billeteras virtuales, y a los registros de autos y de inmuebles.');
  }
  const falta = sinDetallar(d);
  if (que.alimentos && falta) avisos.push(`Falta el detalle por rubro de ${falta === d.gastos ? 'los gastos' : `${pesos(falta)} de los gastos`}: podés seguir igual, y la demanda lo marca para completar.`);
  if (que.alimentos && d.edades.length && c.hoy > masMeses(CANASTA.desde, 4)) avisos.push(`La canasta de crianza que tiene la app es de ${CANASTA.mes}: buscá el último valor del INDEC.`);
  if (que.compensacion && c.hoy.slice(0, 7) > SALARIO_MINIMO[SALARIO_MINIMO.length - 1][0]) avisos.push(`El último salario mínimo que tiene la app es de ${mesEscrito(SALARIO_MINIMO[SALARIO_MINIMO.length - 1][0])}.`);
  return { estimaciones, avisos };
}

/** La cuenta del reembolso elegido: qué parte del gasto carga a la otra persona y cuánto adelantó el cliente. */
function delReembolso(m: Elegidos, e: Estimado) {
  const filas = e.estimaciones.find((x) => x.monto === 'reembolso')?.cuentas.find((x) => x.filas[x.filas.length - 1].monto === m.reembolso)?.filas;
  const parte = Number(/(\d+)%/.exec(filas?.[1]?.nombre ?? '')?.[1]);
  return filas && parte ? { parte, adelantado: filas[0].monto + filas[2].monto } : null;
}

/** La cuota y el reembolso salen del mismo gasto: si cargan partes distintas, la otra parte lo va a señalar. */
export function partesDistintas(d: DatosEstimado, m: Elegidos, e: Estimado): string | null {
  const r = delReembolso(m, e);
  if (!r || !m.cuota || !d.gastos) return null;
  const deLaCuota = redondo((m.cuota / d.gastos) * 100);
  if (Math.abs(deLaCuota - r.parte) < 3) return null;
  return `La cuota es el ${deLaCuota}% del gasto de los hijos y el reembolso le carga a la otra parte el ${r.parte}%. Conviene usar la misma proporción o tener una razón para la diferencia. Con el ${r.parte}%, la cuota sería de ${pesos(redondo((d.gastos * r.parte) / 100))}.`;
}

/** Lo que dice haber pagado no sale de sus ingresos: falta contar de dónde salió. */
export function pagoMasDeLoQueGana(d: DatosEstimado, m: Elegidos, e: Estimado): string | null {
  const r = delReembolso(m, e);
  if (!r || d.ingreso_cliente === null || !d.gastos) return null;
  const meses = (r.adelantado + (d.pagado ?? 0)) / d.gastos;
  const gano = redondo(d.ingreso_cliente * meses);
  return r.adelantado > gano ? `Para el reembolso, tu cliente habría puesto ${pesos(r.adelantado)}, y en ese tiempo ganó cerca de ${pesos(gano)}. Preguntale con qué lo pagó: ahorros, préstamos o ayuda de la familia.` : null;
}

/** Lo que conviene mirar de los montos elegidos. */
export function avisosDeMontos(d: DatosEstimado, m: Elegidos, e: Estimado): string[] {
  const avisos = avisosDeImportes({ cuota: m.cuota, provisorios: m.provisorios, compensacion: m.compensacion, gasto: d.gastos });
  if (m.cuota && d.ingreso_otro && m.cuota > d.ingreso_otro * 0.4) avisos.push('La cuota supera el 40% de lo que gana la otra parte: no se encontró un fallo que llegue a tanto.');
  const canasta = suma(d.edades.map(canastaDe));
  if (m.cuota && canasta && d.trabaja !== 'sueldo' && m.cuota > canasta) avisos.push(`La cuota supera la canasta de crianza entera (${pesos(canasta)}, ${CANASTA.mes}): vas a tener que probar los gastos rubro por rubro.`);
  const comida = d.edades.length ? comidaDeMas(d.rubros.gasto_comida ?? 0, canasta) : null;
  if (comida) avisos.push(comida);
  avisos.push(...[partesDistintas(d, m, e), pagoMasDeLoQueGana(d, m, e)].filter((x) => x !== null));
  for (const x of e.estimaciones) {
    if (x.monto !== 'reembolso' && x.monto !== 'compensacion') continue;
    if (x.rango && (m[x.monto] ?? 0) > x.rango[1]) avisos.push(x.monto === 'reembolso' ? 'El reembolso supera lo que le toca a la otra parte por todo el período.' : 'La compensación supera las dos referencias: vas a tener que explicar la cuenta en la demanda.');
  }
  return avisos;
}

/** Los montos elegidos cuya cuenta cambió al corregir los datos: no se tocan, pero se avisa. Null si no cambió ninguna. */
export function avisoDeCambios(antes: Estimado, ahora: Estimado, elegidos: Elegidos): string | null {
  const cuenta = (x: Estimacion | undefined) => (!x?.rango ? null : x.propuesto !== null ? pesos(x.propuesto) : x.rango[0] === x.rango[1] ? pesos(x.rango[0]) : `${pesos(x.rango[0])} a ${pesos(x.rango[1])}`);
  const cambios = MONTOS.flatMap((m) => {
    const [a, b] = [antes, ahora].map((e) => e.estimaciones.find((x) => x.monto === m));
    if (!elegidos[m] || (cuenta(a) === cuenta(b) && String(a?.rango) === String(b?.rango))) return [];
    const da = !cuenta(b) ? 'ya no se puede calcular' : cuenta(a) === cuenta(b) ? `cambió: va de ${pesos(b!.rango![0])} a ${pesos(b!.rango![1])}` : `ahora da ${cuenta(b)}${cuenta(a) ? ` y antes, ${cuenta(a)}` : ''}`;
    return `${NOMBRE[m].charAt(0).toUpperCase()}${NOMBRE[m].slice(1)}: la cuenta ${da}; elegiste ${pesos(elegidos[m]!)}.`;
  });
  return cambios.length ? cambios.join(' ') : null;
}

// --- Cuándo se ofrece ------------------------------------------------------------------

const llano = (t: string | null | undefined) => (t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Qué se puede estimar en un problema; null si nada, o si al cliente lo demandan. */
export function queSeEstima(p: Pick<Problema, 'titulo' | 'materia' | 'pretension' | 'reclamos' | 'lado' | 'camino'>): QueReclama | null {
  if (p.lado === 'administracion' || p.camino === 'contestacion_demanda') return null;
  const t = llano([p.titulo, p.materia, p.pretension, ...(leerReclamos(p.reclamos)?.lista.map((r) => r.nombre) ?? [])].join(' · '));
  // Bajar o terminar una cuota la pide quien paga.
  const alReves = /(reducir|reduccion|disminu\w+|rebaja|bajar|cese|cesacion|extincion) (de |de la |la |su )*(cuota|alimentos|obligacion alimentaria)/.test(t);
  const que = { alimentos: !alReves && /\bcuota alimentaria|\balimentos\b|\balimentari[oa]s?\b/.test(t), compensacion: /compensacion economica/.test(t) };
  return que.alimentos || que.compensacion ? que : null;
}

// --- Cómo se guarda ----------------------------------------------------------------------

type Clave = Exclude<keyof DatosEstimado, 'elegidos' | 'rubros'>;
const RENGLONES: [Clave, string][] = [
  ['edades', 'Edad de los hijos'],
  ['trabaja', 'La otra parte trabaja'],
  ['ingreso_otro', 'Ingreso mensual de la otra parte'],
  ['ingreso_cliente', 'Ingreso mensual del cliente'],
  ['gastos', 'Gastos mensuales de los hijos'],
  ['comprobantes', 'Gastos con comprobantes'],
  ['pagado', 'Ya pagó la otra parte'],
  ['union', 'Tipo de unión'],
  ['inicio', 'Inicio de la unión'],
  ['cese', 'Separación'],
  ['interpelacion', 'Intimación recibida por la otra parte'],
  ['puesto', 'Sueldo actual del trabajo que dejó'],
  ['meses', 'Meses para recomponer el ingreso'],
];
export const TRABAJA = { sueldo: 'en relación de dependencia', independiente: 'por su cuenta' } as const;
const PEDIDO: Record<Monto, string> = { cuota: 'Cuota que se pide', provisorios: 'Provisorios que se piden', reembolso: 'Reembolso que se pide', compensacion: 'Compensación que se pide' };

const delRubro = (nombre: string) => `Gasto por mes en los hijos, ${nombre.toLowerCase()}`;

export function guardarEstimado(d: DatosEstimado): string {
  const lineas = RENGLONES.flatMap(([k, nombre]) => {
    const v = d[k];
    if (v === null || v === '') return [];
    if (Array.isArray(v)) return v.length ? `${nombre}: ${v.join(', ')}` : [];
    if (k === 'trabaja') return `${nombre}: ${TRABAJA[v as keyof typeof TRABAJA]}`;
    return `${nombre}: ${typeof v === 'number' ? numero(v) : k === 'union' ? v : formatoCorto(v)}`;
  });
  const rubros = RUBROS.flatMap((r) => (d.rubros[r.clave] ? `${delRubro(r.nombre)}: ${numero(d.rubros[r.clave]!)}` : []));
  return [...lineas, ...rubros, ...MONTOS.flatMap((m) => (d.elegidos[m] === null ? [] : `${PEDIDO[m]}: ${numero(d.elegidos[m])}`))].join('\n');
}

/** «6 y 9», «6, 9»; null si no son edades. */
export function leerEdades(t: string): number[] | null {
  const xs = t.split(/[^\d]+/).filter(Boolean).map(Number);
  return /^[\d\s,;y.años]*$/.test(t) && xs.every((x) => x <= 25) ? xs : null;
}

export function leerEstimado(t: string): DatosEstimado {
  const de = new Map(t.split('\n').map((l) => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]));
  const texto = (k: Clave) => de.get(RENGLONES.find(([x]) => x === k)![1]) ?? '';
  const monto = (v: string | undefined) => (v ? leerNumero(v) : null);
  const fecha = (k: Clave) => leerFecha(texto(k)) ?? '';
  const union = texto('union');
  return {
    edades: leerEdades(texto('edades')) ?? [],
    trabaja: (Object.keys(TRABAJA) as (keyof typeof TRABAJA)[]).find((k) => TRABAJA[k] === texto('trabaja')) ?? '',
    ingreso_otro: monto(texto('ingreso_otro')),
    ingreso_cliente: monto(texto('ingreso_cliente')),
    gastos: monto(texto('gastos')),
    rubros: Object.fromEntries(RUBROS.flatMap((r) => { const n = monto(de.get(delRubro(r.nombre))); return n ? [[r.clave, n]] : []; })),
    comprobantes: monto(texto('comprobantes')),
    pagado: monto(texto('pagado')),
    union: union === 'convivencia' || union === 'matrimonio' ? union : '',
    inicio: fecha('inicio'),
    cese: fecha('cese'),
    interpelacion: fecha('interpelacion'),
    puesto: monto(texto('puesto')),
    meses: monto(texto('meses')) || MESES_PARA_RECOMPONER,
    elegidos: Object.fromEntries(MONTOS.map((m) => [m, monto(de.get(PEDIDO[m]))])) as Elegidos,
  };
}

/** Lo que devolvió la IA. Lo que no surge del caso queda sin dato. */
export function estimadoDeLaIA(x: Record<string, unknown>): DatosEstimado {
  const fecha = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && leerFecha(v.split('-').reverse().join('/')) ? v : '');
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
  const leidos = (x.rubros && typeof x.rubros === 'object' ? x.rubros : {}) as Record<string, unknown>;
  const rubros: Detalle = Object.fromEntries(RUBROS.flatMap((r) => (n(leidos[r.clave]) ? [[r.clave, n(leidos[r.clave])]] : [])));
  return {
    ...ESTIMADO_VACIO,
    edades: (Array.isArray(x.edades) ? x.edades : []).filter((e): e is number => typeof e === 'number' && e >= 0 && e <= 25).map(Math.floor),
    trabaja: x.trabaja === 'sueldo' || x.trabaja === 'independiente' ? x.trabaja : '',
    ingreso_otro: n(x.ingreso_otro),
    ingreso_cliente: n(x.ingreso_cliente),
    gastos: hayDetalle(rubros) ? Math.max(n(x.gastos) ?? 0, sumaDelDetalle(rubros)) : n(x.gastos),
    rubros,
    comprobantes: n(x.comprobantes),
    pagado: n(x.pagado),
    union: x.union === 'convivencia' || x.union === 'matrimonio' ? x.union : '',
    inicio: fecha(x.inicio),
    cese: fecha(x.cese),
    interpelacion: fecha(x.interpelacion),
    puesto: n(x.puesto),
  };
}

export const respuestaDelEstimado = (problemaId: string, respuestas: RespuestaProblema[] | null | undefined) =>
  (respuestas ?? []).find((r) => r.problema_id === problemaId && r.pregunta === PREGUNTA_ESTIMADO) ?? null;

/** El detalle por rubro que ya está en el caso, como lo pide la demanda por bloques. */
export function gastosParaLaDemanda(respuestas: Pick<RespuestaProblema, 'pregunta' | 'respuesta'>[]): Record<string, string> {
  const montos = respuestas.map((r) => (r.pregunta === PREGUNTA_ESTIMADO ? leerEstimado(r.respuesta).rubros : {})).find(hayDetalle);
  const detalle = montos ?? partirGastos(respuestaConDetalle(respuestas)?.respuesta ?? '').detalle;
  return Object.fromEntries(Object.entries(detalle).map(([k, n]) => [k, escribirMonto(n)]));
}

export const hayElegidos = (m: Elegidos) => MONTOS.some((k) => m[k] !== null);

// --- Lo que va a la demanda y al cliente ------------------------------------------------

/** El porcentaje del ingreso que es un monto, si da uno redondo. */
function porcentajeDe(monto: number, ingreso: number | null): string | null {
  const p = ingreso ? Math.round((monto / ingreso) * 1000) / 10 : 0;
  return ingreso && p > 0 && p <= 100 && Math.abs((ingreso * p) / 100 - monto) < 1 ? `${numero(p)}%` : null;
}

/** Con sueldo va en porcentaje, que se actualiza solo; si trabaja por su cuenta, en pesos. En la demanda, esos pesos van como parte de la canasta. */
function comoSePide(monto: number, d: DatosEstimado): { porcentaje: string | null; enPesos: string } {
  return { porcentaje: d.trabaja === 'sueldo' ? porcentajeDe(monto, d.ingreso_otro) : null, enPesos: pesos(monto) };
}

/** La cuota como parte de la canasta de crianza, que se actualiza sola. Null si no se sabe la edad o la canasta no llega. */
function enCanasta(monto: number, edades: number[]): string | null {
  if (!edades.length || edades.some((x) => x > 12)) return null;
  const canasta = suma(edades.map(canastaDe));
  const varios = edades.length > 1;
  return `el ${Math.round((monto / canasta) * 100)}% de ${varios ? 'la suma de las canastas de crianza del INDEC' : 'la canasta de crianza del INDEC'}, según el tramo de la edad ${varios ? 'de cada hijo' : 'del hijo'} y el último valor publicado al vencer cada cuota; hoy, unos ${pesos(monto)} por mes (${varios ? 'las canastas suman' : 'la canasta es de'} ${pesos(canasta)}, ${CANASTA.mes}). La canasta llega hasta los 12 años: pedí que después la cuota se actualice todos los meses por el índice de precios al consumidor del INDEC`;
}

/** Los que van en el escrito y no tienen monto, con lo que falta para estimarlos. */
export const montosSinElegir = (d: DatosEstimado, e: Estimado, solo: Monto[] | null = null): string[] =>
  e.estimaciones
    .filter((x) => d.elegidos[x.monto] === null && (!solo || solo.includes(x.monto)))
    .map((x) => `${NOMBRE[x.monto]}${!x.rango && x.falta.length ? ` (falta ${x.falta.length > 1 ? `${x.falta.slice(0, -1).join(', ')} y ${x.falta.at(-1)}` : x.falta[0]})` : ''}`);

function detalleParaLaDemanda(d: DatosEstimado): string {
  const falta = sinDetallar(d);
  const rubros = RUBROS.flatMap((r) => (d.rubros[r.clave] ? `${r.nombre.toLowerCase()}, ${pesos(d.rubros[r.clave]!)}` : []));
  return `Lo que se gasta por mes en los hijos, para contarlo en los hechos (no es un pedido): ${rubros.join('; ')}${falta ? `; sin detallar, ${pesos(falta)} [completar: detalle del resto del gasto mensual]` : ''}. En total, ${pesos(d.gastos ?? 0)}.${!falta && !d.rubros.gasto_vivienda ? ' No incluye la vivienda ni los servicios.' : ''}`;
}

/** Los montos que eligió el abogado, como los recibe quien redacta la demanda. */
export function textoDeMontos(d: DatosEstimado, e: Estimado, solo: Monto[] | null = null): string | null {
  const m: Elegidos = solo ? { ...SIN_ELEGIR, ...Object.fromEntries(solo.map((k) => [k, d.elegidos[k]])) } : d.elegidos;
  const minimo = redondo(suma(d.edades.map(canastaDe)) * 0.4);
  if (!hayElegidos(m)) return null;
  const mensual = (nombre: string, x: number) => {
    const { porcentaje, enPesos } = comoSePide(x, d);
    const piso = minimo && minimo < x ? ` Mínimo a pedir junto: el 40% de la canasta de crianza del INDEC, hoy ${pesos(minimo)} por mes (${CANASTA.mes}).` : '';
    return porcentaje
      ? `${nombre}: el ${porcentaje} de todos los ingresos de la otra parte, menos los descuentos obligatorios; hoy, ${enPesos} por mes.${piso}`
      : enCanasta(x, d.edades)
        ? `${nombre}: ${enCanasta(x, d.edades)}.`
      : `${nombre}: ${enPesos} por mes, con actualización mensual por el índice de precios al consumidor del INDEC.${piso}`;
  };
  const cuentaDe = (x: Monto) => {
    const c = e.estimaciones.find((y) => y.monto === x)?.cuentas.find((y) => y.filas[y.filas.length - 1].monto === m[x]);
    return c ? ` Cuenta: ${c.filas.map((f) => `${f.nombre}, ${f.monto < 0 ? '− ' : ''}${pesos(Math.abs(f.monto))}`).join('; ')}.` : ' La cuenta no está cargada: marcala para completar.';
  };
  return [
    'Montos que eligió el abogado. Cada uno es un pedido aparte: no se suman y no hay un total.',
    m.cuota && mensual('Cuota alimentaria', m.cuota),
    m.provisorios && mensual('Alimentos provisorios', m.provisorios),
    (m.cuota || m.provisorios || m.reembolso) && hayDetalle(d.rubros) && detalleParaLaDemanda(d),
    m.reembolso && `Reembolso de gastos: ${pesos(m.reembolso)}.${cuentaDe('reembolso')}`,
    m.reembolso && pagoMasDeLoQueGana(d, m, e) && 'El cliente gana menos que lo que dice haber pagado. Contalo en el punto del reembolso con esta marca: [completar: con qué pagó el cliente los gastos del hijo]. No inventes de dónde salió.',
    (m.reembolso || m.cuota) && partesDistintas(d, d.elegidos, e) && `Poné en faltantes: «Confirmá: ${partesDistintas(d, d.elegidos, e)}». En el escrito no compares las dos proporciones.`,
    m.compensacion && `Compensación económica: ${pesos(m.compensacion)}.${cuentaDe('compensacion')}`,
    (m.cuota || m.provisorios) && d.trabaja !== 'sueldo' && d.ingreso_otro && `El ingreso de la otra parte (${pesos(d.ingreso_otro)}) es una estimación: presentalo así y pedí la prueba para acreditarlo.`,
  ]
    .filter(Boolean)
    .join('\n');
}

/** El mensaje para el cliente. Dice lo que se va a pedir, nunca lo que va a cobrar. */
export function mensajeDeMontos(cliente: Pick<Cliente, 'nombre' | 'tipo'> | null, d: DatosEstimado): string {
  const m = d.elegidos;
  const mensual = (x: number) => {
    const { porcentaje, enPesos } = comoSePide(x, d);
    return porcentaje ? `${porcentaje} del sueldo, hoy ${enPesos} por mes` : `${enPesos} por mes`;
  };
  const lineas = [
    m.cuota && `• Cuota de alimentos: ${mensual(m.cuota)}.`,
    m.provisorios && `• Mientras dure el juicio: ${mensual(m.provisorios)}.`,
    m.reembolso && `• Reembolso de lo que ya gastaste: ${pesos(m.reembolso)}.`,
    m.compensacion && `• Compensación económica: ${pesos(m.compensacion)}.`,
  ].filter(Boolean);
  return [
    `${saludo(cliente)} Te cuento qué montos pensamos pedir:`,
    lineas.join('\n'),
    'Son los montos que vamos a pedir, no lo que vas a cobrar. Lo decide el juez según la prueba y puede ser menos.',
    `¿Estás de acuerdo?${m.cuota || m.reembolso ? ' Si tenés más comprobantes de gastos, mandámelos.' : ''}`,
  ].join('\n\n');
}

// --- La constancia del aviso ------------------------------------------------------------

export type MedioDeAviso = 'persona' | 'telefono' | 'whatsapp' | 'otro';
const POR_MEDIO: Record<MedioDeAviso, string> = { persona: 'en persona', telefono: 'por teléfono', whatsapp: 'por WhatsApp', otro: 'por otro medio' };
const ACUERDO = { si: ' Estuvo de acuerdo.', no: ' No estuvo de acuerdo.', piensa: ' Lo va a pensar.' };
const NOMBRE: Record<Monto, string> = { cuota: 'cuota', provisorios: 'provisorios', reembolso: 'reembolso', compensacion: 'compensación económica' };

/** De qué montos fue el aviso: si después cambian, se sabe que el cliente conoce los anteriores. */
export const claveDeMontos = (m: Elegidos) => `montos-${MONTOS.map((k) => Math.round(m[k] ?? 0)).join('-')}`;

/** Lo que queda en las actuaciones del caso cuando se lo avisó sin la app. */
export function constanciaDeAviso(m: Elegidos, medio: MedioDeAviso, fecha: string, acuerdo: keyof typeof ACUERDO | null): string {
  const montos = MONTOS.flatMap((k) => (m[k] ? `${NOMBRE[k]}, ${pesos(m[k])}` : [])).join('; ');
  return `El ${formatoCorto(fecha)} le avisaste ${POR_MEDIO[medio]} los montos que se van a pedir: ${montos}.${acuerdo ? ACUERDO[acuerdo] : ''}`;
}
