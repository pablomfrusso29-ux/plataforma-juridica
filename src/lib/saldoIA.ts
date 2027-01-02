// El contador de créditos de IA: cuánto gastó cada llamada, qué queda y cuánto
// va a gastar, más o menos, el próximo trabajo.
//
// Los planes, los paquetes y el vencimiento son una PROPUESTA: Pablo todavía no
// los decidió, y no hay cobro conectado.

/** Un crédito, al costo de la IA. En pesos, unos $300 a dólar tarjeta (31/12/2026). */
export const USD_POR_CREDITO = 0.14;

/** Desde cuándo se cuenta: lo gastado antes, mientras se armaba la app, no descuenta. */
export const INICIO_CONTADOR = '2026-12-31T01:00:00Z';

export type UsoIA = {
  created_at: string;
  tipo: string;
  /** Minutos, si es audio. */
  cantidad: number;
  modelo: string | null;
  tokens_entrada: number | null;
  tokens_salida: number | null;
  busquedas_web: number | null;
};

/** Dólares por millón de tokens de entrada y de salida. Los mismos precios que la cuenta del README. */
function precioDe(modelo: string, largo: boolean): [number, number] {
  if (modelo.includes('haiku')) return largo ? [0.5, 2.5] : [0.1, 0.5];
  if (modelo.includes('sonnet')) return [2, 10];
  return [4, 20];
}

/** Deepgram Nova-3, audio grabado en un idioma: dólares por minuto. */
const USD_POR_MINUTO = 0.0043;

/**
 * Lo que costó, en dólares. Para un grupo de pedidos hay que decir si cada uno
 * pasó los 100.000 tokens de entrada: el total no lo dice.
 */
export function dolaresDe(u: Omit<UsoIA, 'created_at'>, largo = (u.tokens_entrada ?? 0) > 100_000): number {
  if (u.tipo === 'audio') return Number(u.cantidad) * USD_POR_MINUTO;
  const [pe, ps] = precioDe(u.modelo ?? '', largo);
  return ((u.tokens_entrada ?? 0) * pe + (u.tokens_salida ?? 0) * ps) / 1e6 + (u.busquedas_web ?? 0) * 0.01;
}

export const creditosDe = (u: UsoIA): number => dolaresDe(u) / USD_POR_CREDITO;

// --- Planes y paquetes (propuesta) ---------------------------------------------------

export type IdPlan = 'base' | 'profesional' | 'chico' | 'mediano' | 'grande';
export const PLANES: { id: IdPlan; nombre: string; creditos: number }[] = [
  { id: 'base', nombre: 'Base', creditos: 0 },
  { id: 'profesional', nombre: 'Profesional', creditos: 50 },
  { id: 'chico', nombre: 'Estudio chico', creditos: 105 },
  { id: 'mediano', nombre: 'Estudio mediano', creditos: 280 },
  { id: 'grande', nombre: 'Estudio grande', creditos: 650 },
];
export const planDe = (id: IdPlan) => PLANES.find((p) => p.id === id) ?? PLANES[1];

export type Paquete = { creditos: number; precio: number };
export const PAQUETES: Paquete[] = [
  { creditos: 10, precio: 5_500 },
  { creditos: 20, precio: 10_000 },
  { creditos: 50, precio: 24_900 },
  { creditos: 100, precio: 47_900 },
];

// --- Saldo ---------------------------------------------------------------------------

export type Compra = { fecha: string; creditos: number };
export type Saldo = {
  /** Lo que queda en total. */
  queda: number;
  delPlan: number;
  comprados: number;
  /** Lo gastado en el mes en curso. */
  usado: number;
  cupo: number;
};

/** El mes calendario de Argentina (UTC-3 todo el año). */
const mesDe = (instante: string) => new Date(Date.parse(instante) - 3 * 3_600_000).toISOString().slice(0, 7);

/**
 * Los del plan se renuevan cada mes y no se acumulan. Los comprados se usan
 * después y pasan al mes siguiente.
 */
export function calcularSaldo(d: { usos: UsoIA[]; compras: Compra[]; cupo: number; desde: string; ahora: string }): Saldo {
  const inicio = Date.parse(d.desde);
  const hechos = [
    ...d.usos.map((u) => ({ fecha: u.created_at, cambio: -creditosDe(u) })),
    ...d.compras.map((c) => ({ fecha: c.fecha, cambio: c.creditos })),
  ]
    .filter((h) => Date.parse(h.fecha) >= inicio)
    .sort((a, b) => Date.parse(a.fecha) - Date.parse(b.fecha));

  let mes = mesDe(d.desde);
  let delPlan = d.cupo;
  let comprados = 0;
  let usado = 0;
  const pasarA = (m: string) => {
    if (m <= mes) return;
    mes = m;
    delPlan = d.cupo;
    usado = 0;
  };
  for (const h of hechos) {
    pasarA(mesDe(h.fecha));
    if (h.cambio > 0) {
      comprados += h.cambio;
      continue;
    }
    const gasto = -h.cambio;
    usado += gasto;
    const dePlan = Math.min(delPlan, gasto);
    delPlan -= dePlan;
    comprados = Math.max(0, comprados - (gasto - dePlan));
  }
  pasarA(mesDe(d.ahora));
  return { queda: delPlan + comprados, delPlan, comprados, usado, cupo: d.cupo };
}

/** Lo que se muestra: enteros, para abajo, para no prometer de más. */
export const enteros = (n: number) => Math.floor(n + 1e-9);

export type Nivel = 'bien' | 'pocos' | 'nada';
/** Pocos: menos de la quinta parte del plan, o 5 créditos si el plan trae menos. */
export function nivelDe(s: Pick<Saldo, 'queda' | 'cupo'>): Nivel {
  if (enteros(s.queda) <= 0) return 'nada';
  return s.queda <= Math.max(5, s.cupo * 0.2) ? 'pocos' : 'bien';
}

// --- Cuánto gasta cada trabajo -------------------------------------------------------
// Aproximado, en créditos. Sale de los costos medidos con Sonnet el 30 y 31/12/2026,
// casi siempre una corrida de cada uno. `sinMedir`: es una suposición.

export type Gasto = { nombre: string; creditos: number; sinMedir?: boolean };

const sinTildes = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const esFamilia = (materia: string | null | undefined) => /famil|alimento|divorcio|cuidado personal/.test(sinTildes(materia ?? ''));

/** Leer lo que hay y sacar los hechos y los problemas. Los papeles escaneados suman. */
export const gastoDeDatos = (papeles: number): Gasto => ({ nombre: papeles ? 'Leer los papeles y el relato' : 'Leer el relato', creditos: papeles ? 2 : 1 });

/** Los casos de familia salen más livianos que los demás. */
export function gastoDeAnalisis(materias: (string | null | undefined)[]): Gasto {
  return {
    nombre: materias.length > 1 ? `Analizar ${materias.length} problemas` : 'Analizar el caso',
    creditos: materias.reduce<number>((n, m) => n + (esFamilia(m) ? 3 : 5), 0),
  };
}

const ESCRITOS: Record<string, { creditos: number; sinMedir?: boolean }> = {
  nota: { creditos: 2 },
  demanda: { creditos: 2 },
  'contestacion-demanda': { creditos: 4 },
  'pronto-despacho': { creditos: 2, sinMedir: true },
  'pedido-suspension': { creditos: 2, sinMedir: true },
  providencia: { creditos: 2, sinMedir: true },
  'recurso-reconsideracion': { creditos: 8, sinMedir: true },
  'recurso-jerarquico': { creditos: 8, sinMedir: true },
  'recurso-revision': { creditos: 8, sinMedir: true },
  'apelacion-sancion': { creditos: 8, sinMedir: true },
  impugnacion: { creditos: 8, sinMedir: true },
};

export function gastoDeEscrito(tipo: string, titulo: string, materia: string | null | undefined, cuantos = 1): Gasto {
  const uno = gastoDeUnEscrito(tipo, titulo, materia);
  return cuantos > 1 ? { ...uno, nombre: `${uno.nombre} (son ${cuantos})`, creditos: uno.creditos * cuantos } : uno;
}

function gastoDeUnEscrito(tipo: string, titulo: string, materia: string | null | undefined): Gasto {
  const nombre = `Redactar: ${titulo.charAt(0).toLowerCase()}${titulo.slice(1)}`;
  // La de alimentos gastó 1; el telegrama laboral, 2.
  if (tipo === 'carta-documento') return { nombre, creditos: esFamilia(materia) ? 1 : 2 };
  return { nombre, ...(ESCRITOS[tipo] ?? { creditos: 4, sinMedir: true }) };
}

export const GASTOS = {
  // Cada foto gastó 0,08; un PDF con texto, casi nada. Alcanza para unas diez hojas.
  loQueMando: { nombre: 'Leer lo que te mandó', creditos: 1 },
  // Uno de dos o tres hojas gastó 0,9; uno de treinta cláusulas, 2.
  contrato: { nombre: 'Revisar el contrato', creditos: 2 },
  cuadro: { nombre: 'Armar el cuadro de la demanda', creditos: 2 },
  recursoSimple: { nombre: 'Redactar el escrito', creditos: 1 },
  // Entre 0,5 y 0,9 en los ocho usos del 30/12/2026.
  conclusion: { nombre: 'Actualizar la conclusión', creditos: 1 },
  // El primer mensaje: 1,1 en un escrito, 0,7 en el análisis y 0,6 en un punto marcado. Los que siguen enseguida, 0,2.
  dialogo: { nombre: 'Hablar con la IA', creditos: 1 },
  // Por escrito. El 1/1/2027, con IA real y dos demandas de familia: 1,4 y 1,5.
  ajuste: { nombre: 'Ajustar el escrito a tus datos', creditos: 1.5 },
  // El 1/1/2027, con IA real: 1,4 una demanda de familia que fue a buscar leyes y fallos, 0,5 una corta y 0,3 una carta documento.
  lecturaCritica: { nombre: 'Hacer la lectura crítica', creditos: 2 },
  cedula: { nombre: 'Leer la cédula', creditos: 1 },
  movimiento: { nombre: 'Leer el PDF del expediente', creditos: 1 },
  proveido: { nombre: 'Leer el proveído', creditos: 1, sinMedir: true },
  // Lo lee Haiku: el número es una suposición.
  fuente: { nombre: 'Leer el PDF del fallo o de la norma', creditos: 1, sinMedir: true },
  audio: { nombre: 'Pasar el audio a texto', creditos: 1 },
  audioConResumen: { nombre: 'Pasar el audio a texto y resumirlo', creditos: 2 },
  resumen: { nombre: 'Resumir la entrevista', creditos: 1 },
} satisfies Record<string, Gasto>;

/**
 * Si hay que avisar antes de empezar. Siempre que no alcance o queden pocos. Con
 * saldo de sobra, solo en lo que gasta más de un crédito y si no pidió que no.
 */
export function hayQueAvisar(s: Saldo, g: Gasto, soloSiQuedanPocos: boolean): boolean {
  if (s.queda < g.creditos || nivelDe(s) !== 'bien' || nivelDe({ ...s, queda: s.queda - g.creditos }) !== 'bien') return true;
  return g.creditos > 1 && !soloSiQuedanPocos;
}

export const cuantos = (n: number) => (n === 1 ? '1 crédito' : `${n.toLocaleString('es-AR')} créditos`);

/** Para qué alcanza un paquete, en trabajos: un caso analizado con papeles gasta 7 y una contestación, 4. */
export function alcanzaPara(creditos: number): string {
  const veces = (n: number, uno: string, varios: string) => (n === 1 ? `1 ${uno}` : `${n} ${varios}`);
  return `Alcanza para analizar ${veces(Math.floor(creditos / 7), 'caso', 'casos')} con papeles o redactar ${veces(Math.floor(creditos / 4), 'contestación', 'contestaciones')}.`;
}
