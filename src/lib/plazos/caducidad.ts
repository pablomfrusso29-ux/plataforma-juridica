/**
 * Caducidad de instancia por inactividad. Acá están el cálculo y las reglas de
 * Tierra del Fuego (Ley 147, arts. 326 a 334, cotejados el 25/12/2026 con la
 * edición digital de la Legislatura); las demás, en caducidad-provincias.ts.
 *
 * El plazo corre desde el último acto que impulsó el proceso, sigue en los días
 * inhábiles y no cuenta el tiempo de suspensión ni, según el código, las ferias. Qué movimiento impulsa lo decide el abogado: la app
 * no lo supone, y mientras haya movimientos sin confirmar lo dice.
 */

import { diasEntre } from '../fechas';
import { AVISO_SUSPENSION, EN_EJECUCION_SALVO_AJENOS, pausaProvincial, reglaProvincial, TEXTOS, topeDePrueba, type TextosCaducidad } from './caducidad-provincias';
import { feriaJudicial, feriasSinCargar, type Fuente } from './calendario';
import { aISO, desdeISO, fechaLarga, sumar } from './fechas';
import type { JurisdiccionConPlazos } from './jurisdicciones';
import { esDiaHabil, proximoDiaHabil } from './motor';

export type TipoProceso =
  | 'ordinario'
  | 'sumario'
  | 'sumarisimo'
  | 'ejecutivo'
  | 'ejecucion_especial'
  | 'ejecucion_fiscal'
  | 'ejecucion_sentencia'
  | 'laboral'
  | 'voluntario'
  | 'contencioso'
  | 'contencioso_sumario'
  | 'amparo';

/** Qué se está tramitando: el recurso y los incidentes tienen plazo propio. */
export type Instancia = 'primera' | 'recurso' | 'incidente' | 'incidente_caducidad';

export type Promotor = 'cliente' | 'contraria';

export type MotivoPausa = 'suspension' | 'tribunal' | 'sentencia' | 'mediacion';

export const NOMBRE_TIPO_PROCESO: Record<TipoProceso, string> = {
  ordinario: 'Ordinario',
  sumario: 'Sumario',
  sumarisimo: 'Sumarísimo (incluye alimentos)',
  ejecutivo: 'Ejecutivo',
  ejecucion_especial: 'Ejecución especial (hipotecaria, prendaria…)',
  ejecucion_fiscal: 'Ejecución fiscal provincial',
  ejecucion_sentencia: 'Ejecución de sentencia',
  laboral: 'Laboral',
  voluntario: 'Sucesorio o voluntario',
  contencioso: 'Contencioso administrativo',
  contencioso_sumario: 'Contencioso administrativo sumario',
  amparo: 'Amparo',
};

export const NOMBRE_INSTANCIA: Record<Instancia, string> = {
  primera: 'El juicio principal',
  recurso: 'Un recurso (segunda o tercera instancia)',
  incidente: 'Un incidente',
  incidente_caducidad: 'Un incidente de caducidad',
};

export const NOMBRE_PAUSA: Record<MotivoPausa, string> = {
  suspension: 'Suspendido por acuerdo o por el juez',
  tribunal: 'Espera una resolución o un trámite del Tribunal',
  sentencia: 'Autos para sentencia',
  mediacion: 'Derivado a mediación',
};

/** Edición digital de la Ley 147, abierta en la página del artículo. */
function ley147(articulo: string, pagina = 46): Fuente {
  return {
    norma: `Ley 147 (TDF), ${articulo}`,
    url: `https://www.legistdf.gob.ar/lp/leyes/Ediciones%20Digitales/147%20Final.pdf#page=${pagina}`,
    oficial: true,
  };
}

const PAUSAS_TDF: Record<MotivoPausa, Fuente> = {
  suspension: ley147('art. 327.2'),
  tribunal: ley147('art. 329.3'),
  sentencia: ley147('art. 329.4'),
  mediacion: ley147('art. 329.6'),
};

/** De dónde sale que ese tiempo no se cuenta; nulo si el código no lo prevé. */
export const fuenteDePausa = (motivo: MotivoPausa, j: JurisdiccionConPlazos = 'tdf'): Fuente | null =>
  j === 'tdf' ? PAUSAS_TDF[motivo] : pausaProvincial(j, motivo);

export { AVISO_SUSPENSION, topeDePrueba };

export const FUENTES_CADUCIDAD = {
  computo: ley147('art. 327'),
  oportunidad: ley147('art. 331.1'),
  deOficio: ley147('art. 332', 47),
  /** Texto de SAIJ (Ministerio de Justicia), leído el 25/12/2026. */
  amparo: {
    norma: 'Ley 1496 (TDF), art. 19',
    url: 'https://www.argentina.gob.ar/normativa/provincial/ley-1496-123456789-0abc-defg-694-1000vvorpyel/actualizacion',
    oficial: true,
  },
  ejecucionFiscal: {
    norma: 'Ley 1075 (TDF), art. 134',
    url: 'https://www.argentina.gob.ar/normativa/provincial/ley-1075-123456789-0abc-defg-175-1000vvorpyel/actualizacion',
    oficial: true,
  },
} satisfies Record<string, Fuente>;

export type ReglaCaducidad =
  | { corre: true; cantidad: number; unidad: 'meses' | 'dias'; plazo: string; fuente: Fuente; notas?: string[] }
  | { corre: false; motivo: string; fuente: Fuente }
  /** El texto leído no alcanza para dar un plazo: no se calcula. */
  | { corre: 'confirmar'; motivo: string; fuente: Fuente | null };

export function reglaDeCaducidad(tipo: TipoProceso, instancia: Instancia, jurisdiccion: JurisdiccionConPlazos = 'tdf'): ReglaCaducidad {
  if (jurisdiccion !== 'tdf') return reglaProvincial(jurisdiccion, tipo, instancia);
  const meses = (cantidad: number, plazo: string, articulo: string): ReglaCaducidad => ({
    corre: true,
    cantidad,
    unidad: 'meses',
    plazo,
    // La Ley 133 remite al Código Procesal en materia de perención.
    fuente: tipo.startsWith('contencioso')
      ? { ...ley147(articulo), norma: `Ley 147 (TDF), ${articulo}, aplicable por art. 66 Ley 133` }
      : ley147(articulo),
  });

  if (tipo === 'laboral') return { corre: false, motivo: 'En el juicio laboral no hay caducidad.', fuente: ley147('art. 329.5') };
  if (tipo === 'ejecucion_fiscal') {
    return { corre: false, motivo: 'En la ejecución fiscal provincial no hay caducidad.', fuente: FUENTES_CADUCIDAD.ejecucionFiscal };
  }
  if (tipo === 'amparo') return { corre: true, cantidad: 30, unidad: 'dias', plazo: '30 días', fuente: FUENTES_CADUCIDAD.amparo };

  if (instancia === 'incidente_caducidad') return meses(1, 'un mes', 'art. 326.4');
  if (instancia === 'incidente') return meses(3, 'tres meses', 'art. 326.2');
  // Las dos excepciones que siguen no alcanzan a sus incidentes.
  if (tipo === 'ejecucion_sentencia') {
    return { corre: false, motivo: EN_EJECUCION_SALVO_AJENOS, fuente: ley147('art. 329.1') };
  }
  if (tipo === 'voluntario') {
    return { corre: false, motivo: 'En los procesos sucesorios y voluntarios no hay caducidad.', fuente: ley147('art. 329.2') };
  }
  if (instancia === 'recurso') return meses(3, 'tres meses', 'art. 326.2');
  return tipo === 'ordinario' || tipo === 'contencioso' ? meses(6, 'seis meses', 'art. 326.1') : meses(3, 'tres meses', 'art. 326.2');
}

export type MovimientoCaducidad = { id: string; fecha: string; titulo: string; impulsa: boolean | null };

/** `hasta` es el día en que se reanudó; null si sigue en pausa. */
export type Pausa = { id: string; motivo: MotivoPausa; desde: string; hasta: string | null };

export type DatosCaducidad = {
  /** Tierra del Fuego, si falta. */
  jurisdiccion?: JurisdiccionConPlazos;
  /** Cuándo se admitió la prueba o se declaró de puro derecho. Solo cuenta donde es un tope (topeDePrueba). */
  prueba_admitida_el?: string | null;
  tipo_proceso: TipoProceso | null;
  /** El abogado confirmó que se ejecuta una sentencia, diga lo que diga la carátula. */
  ejecucion_sentencia?: boolean;
  instancia: Instancia;
  promovio: Promotor | null;
  rol_cliente: string | null;
  fecha_inicio: string | null;
  /** Si vino de una planilla. */
  importacion_id?: string | null;
  movimientos: MovimientoCaducidad[];
  pausas: Pausa[];
};

/** El proceso que manda para la caducidad: lo que confirmó el abogado vale más que el tipo cargado. */
export const procesoParaCaducidad = (d: Pick<DatosCaducidad, 'tipo_proceso' | 'ejecucion_sentencia'>): TipoProceso | null =>
  d.ejecucion_sentencia ? 'ejecucion_sentencia' : d.tipo_proceso;

/**
 * La regla que se aplicaría si fuera una ejecución de sentencia, para preguntarlo
 * en la ficha. Nula si no hay nada que preguntar: falta el tipo, ya se confirmó,
 * la norma ya excluye la caducidad o no la excluye en lo que se tramita (incidentes).
 */
export function siFueraEjecucion(d: DatosCaducidad, estado: EstadoCaducidad): { motivo: string; fuente: Fuente } | null {
  const tipo = procesoParaCaducidad(d);
  if (!tipo || tipo === 'ejecucion_sentencia' || estado.clase === 'no_corre') return null;
  const regla = reglaDeCaducidad('ejecucion_sentencia', d.instancia, d.jurisdiccion);
  return regla.corre === false ? { motivo: regla.motivo, fuente: regla.fuente } : null;
}

/** Quién promovió la instancia, que es quien la tiene que impulsar. En un recurso o incidente no surge del rol. */
export function promotor(d: Pick<DatosCaducidad, 'promovio' | 'instancia' | 'rol_cliente'>): Promotor | null {
  if (d.promovio) return d.promovio;
  if (d.instancia !== 'primera') return null;
  if (d.rol_cliente === 'actora') return 'cliente';
  if (d.rol_cliente === 'demandada') return 'contraria';
  return null;
}

/** De fecha a fecha; si el mes no tiene ese día, el último (CCyC, art. 6). */
export function sumarMeses(iso: string, meses: number): string {
  const [a, m, d] = iso.split('-').map(Number);
  const ultimo = new Date(Date.UTC(a, m - 1 + meses + 1, 0));
  return aISO(new Date(Date.UTC(ultimo.getUTCFullYear(), ultimo.getUTCMonth(), Math.min(d, ultimo.getUTCDate()))));
}

type ReglaQueCorre = Extract<ReglaCaducidad, { corre: true }>;

/** Los días que el código manda no contar. */
function esFeriaDescontada(d: string, regla: ReglaQueCorre, j: JurisdiccionConPlazos): boolean {
  if (j === 'mendoza') return false; // Días corridos (Ley 9001, art. 79.III).
  // Solo enero, y no en el plazo de un año (Ley 8465, art. 340).
  if (j === 'cordoba') return d.slice(5, 7) === '01' && (regla.unidad === 'dias' || regla.cantidad <= 6);
  return Boolean(feriaJudicial(d, j));
}

type Cuenta = { vencimiento: string; ferias: number; pausas: number };

function contar(inicio: string, regla: ReglaQueCorre, pausas: Pausa[], j: JurisdiccionConPlazos): Cuenta {
  const base = regla.unidad === 'meses' ? sumarMeses(inicio, regla.cantidad) : sumar(inicio, regla.cantidad);
  let fin = base;
  let ferias = 0;
  let enPausa = 0;
  // Cada día descontado corre el vencimiento, y ese corrimiento puede entrar en otra feria.
  for (let d = sumar(inicio, 1); d <= fin; d = sumar(d, 1)) {
    if (esFeriaDescontada(d, regla, j)) ferias++;
    else if (pausas.some((p) => p.hasta && d >= p.desde && d < p.hasta)) enPausa++;
    else continue;
    fin = sumar(fin, 1);
  }
  return { vencimiento: fin, ferias, pausas: enPausa };
}

/** Sin título si es la demanda. */
type Impulso = { fecha: string; titulo: string | null };

export type EstadoCaducidad =
  | { clase: 'no_corre'; motivo: string; fuente: Fuente }
  /** No hay norma leída que dé el plazo: la app no lo controla. */
  | { clase: 'confirmar'; motivo: string; fuente: Fuente | null }
  /** Falta un dato para calcular: el tipo de proceso, quién impulsa o desde cuándo. */
  | { clase: 'falta'; que: 'tipo' | 'promotor' | 'inicio'; sinConfirmar: MovimientoCaducidad[] }
  | { clase: 'en_pausa'; pausa: Pausa }
  | {
      clase: 'corre';
      jurisdiccion: JurisdiccionConPlazos;
      /** Lo que le toca al cliente: mover el proceso o pedir la caducidad. */
      lado: 'impulsar' | 'pedir';
      plazo: string;
      fuente: Fuente;
      /** El último impulso. */
      desde: Impulso;
      vencimiento: string;
      /** Último día hábil para impulsar sin pasarse del vencimiento. */
      ultimoHabil: string;
      /** Primer día hábil después del vencimiento. */
      pedirDesde: string;
      vencida: boolean;
      descontados: { ferias: number; pausas: number };
      /** Movimientos posteriores al último impulso que nadie confirmó. */
      sinConfirmar: MovimientoCaducidad[];
      /** El plazo ya se había cumplido antes del último impulso. */
      anterior: { desde: Impulso; vencimiento: string; actuacion: string } | null;
      avisos: string[];
      /** Particularidades de esa norma que la app no puede saber si se dan. */
      notas: string[];
    };

export type Corre = Extract<EstadoCaducidad, { clase: 'corre' }>;

export function calcularCaducidad(d: DatosCaducidad, hoy: string): EstadoCaducidad {
  const tipo = procesoParaCaducidad(d);
  if (!tipo) return { clase: 'falta', que: 'tipo', sinConfirmar: [] };
  const j = d.jurisdiccion ?? 'tdf';
  const regla = reglaDeCaducidad(tipo, d.instancia, j);
  if (regla.corre === 'confirmar') return { clase: 'confirmar', motivo: regla.motivo, fuente: regla.fuente };
  if (!regla.corre) return { clase: 'no_corre', motivo: regla.motivo, fuente: regla.fuente };

  const tope = topeDePrueba(j, tipo, d.instancia);
  if (tope && d.prueba_admitida_el && d.prueba_admitida_el <= hoy) {
    return { clase: 'no_corre', motivo: 'Ya se admitió la prueba o se declaró de puro derecho: la primera instancia no caduca.', fuente: tope };
  }

  // Una audiencia ya fijada para más adelante todavía no impulsó nada.
  const pasados = d.movimientos.filter((m) => m.fecha <= hoy).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const impulsos: Impulso[] = pasados.filter((m) => m.impulsa === true);
  // La instancia se abre con la demanda (art. 326.5); la fecha de inicio no sirve para un recurso o un incidente.
  // De un juicio importado no se sabe qué pasó desde la demanda: sin un impulso confirmado falta el dato.
  const inicio = d.importacion_id && !impulsos.length ? null : d.fecha_inicio;
  if (d.instancia === 'primera' && inicio && inicio <= hoy && !impulsos.some((m) => m.fecha <= inicio)) {
    impulsos.unshift({ fecha: inicio, titulo: null });
  }
  const desde = impulsos.at(-1);
  const sinConfirmar = pasados.filter((m) => m.impulsa === null && (!desde || m.fecha >= desde.fecha)).reverse();

  const quien = promotor(d);
  if (!quien) return { clase: 'falta', que: 'promotor', sinConfirmar: [] };
  if (!desde) return { clase: 'falta', que: 'inicio', sinConfirmar };

  const pausas = d.pausas.filter((p) => fuenteDePausa(p.motivo, j));
  const cuenta = contar(desde.fecha, regla, pausas, j);
  const abierta = pausas.filter((p) => !p.hasta && p.desde <= hoy).sort((a, b) => a.desde.localeCompare(b.desde))[0];
  // Una pausa que empezó con el plazo ya cumplido no lo borra.
  if (abierta && abierta.desde <= cuenta.vencimiento) return { clase: 'en_pausa', pausa: abierta };

  const { vencimiento } = cuenta;
  let ultimoHabil = vencimiento;
  while (ultimoHabil > desde.fecha && !esDiaHabil(ultimoHabil, 'habiles_judiciales', j)) ultimoHabil = sumar(ultimoHabil, -1);

  const previo = impulsos.filter((m) => m.fecha < desde.fecha).at(-1);
  const vencimientoPrevio = previo ? contar(previo.fecha, regla, pausas, j).vencimiento : null;

  // En Córdoba y Mendoza el cálculo no depende de las ferias que se cargan cada año.
  const conFerias = j !== 'cordoba' && j !== 'mendoza';
  const avisos = conFerias ? feriasSinCargar(desde.fecha, vencimiento, j) : [];
  if (conFerias && desdeISO(desde.fecha) < desdeISO('2026-01-01')) {
    avisos.push('El calendario de ferias está cargado desde 2026. Si hubo una feria anterior dentro del plazo, el vencimiento es posterior al calculado.');
  }

  return {
    clase: 'corre',
    jurisdiccion: j,
    lado: quien === 'cliente' ? 'impulsar' : 'pedir',
    plazo: regla.plazo,
    fuente: regla.fuente,
    desde: { fecha: desde.fecha, titulo: desde.titulo },
    vencimiento,
    ultimoHabil,
    pedirDesde: proximoDiaHabil(vencimiento, 'habiles_judiciales', j),
    vencida: hoy > vencimiento,
    descontados: { ferias: cuenta.ferias, pausas: cuenta.pausas },
    sinConfirmar,
    anterior:
      previo && vencimientoPrevio && vencimientoPrevio < desde.fecha
        ? { desde: { fecha: previo.fecha, titulo: previo.titulo }, vencimiento: vencimientoPrevio, actuacion: desde.fecha }
        : null,
    avisos,
    notas: tope ? ['Solo puede caducar hasta que se admita la prueba o se declare de puro derecho. Cuando pase, anotalo acá.', ...(regla.notas ?? [])] : (regla.notas ?? []),
  };
}

/** Si el plazo sale del código procesal y no de una ley especial (amparo, contencioso, laboral). */
const esDelCodigo = (f: Fuente) => /^(Ley 147 |CPCC|Ley 189 |Ley 8465 |Ley 9001 )/.test(f.norma);

/** Los textos de cada código. Con una ley especial no se citan artículos del código, que no son los suyos. */
export function textosDeCaducidad({ jurisdiccion, fuente }: Pick<Corre, 'jurisdiccion' | 'fuente'>): TextosCaducidad {
  const t = TEXTOS[jurisdiccion];
  if (esDelCodigo(fuente)) return t;
  return {
    ...t,
    declaracion: soloAPedido(jurisdiccion) ? 'Solo se declara a pedido de parte.' : 'También puede declararse de oficio.',
    pedido: 'Pedila antes de que el juicio vuelva a moverse.',
    tardia: 'Revisá si todavía podés pedir la caducidad.',
    prescripcion: null,
    feria: t.feria.replace(/ \(art[^)]*\)/, ''),
  };
}

/** El artículo del plazo con los del cómputo y el pedido. Las leyes especiales se citan solas. */
function normaParaEscrito({ fuente, jurisdiccion }: Corre): string {
  const { acompanan } = TEXTOS[jurisdiccion];
  if (jurisdiccion === 'tdf') return fuente.norma.replace(/art\. (326\.\d)/, `arts. $1, ${acompanan}`);
  return esDelCodigo(fuente) ? `${fuente.norma}, y ${/ y /.test(acompanan) ? 'arts.' : 'art.'} ${acompanan}` : fuente.norma;
}

/** Los campos del cálculo que usan los escritos (src/lib/escritos/modelos.ts). */
export function valoresParaEscrito(e: Corre): Record<string, string> {
  // Si la otra parte se movió tarde, el plazo que se invoca es el que ya se había cumplido.
  const cumplido = e.vencida ? e : e.anterior;
  const { desde } = cumplido ?? e;
  const del = (iso: string) => fechaLarga(iso).replace(/^\S+ /, '');
  return {
    ultimo_impulso: `${desde.titulo ? `«${desde.titulo}»` : 'la demanda'}, del ${del(desde.fecha)}`,
    plazo_caducidad: e.plazo,
    vencimiento_caducidad: cumplido ? del(cumplido.vencimiento) : '',
    norma_caducidad: normaParaEscrito(e),
  };
}

/** Con cuántos días de anticipación se avisa. Es un criterio de la app, no sale de la norma. */
export const DIAS_DE_AVISO = [60, 30, 10];
/** Cuántos días se destaca que la otra parte se movió con el plazo ya cumplido. También es un criterio de la app. */
const DIAS_ACTUACION_TARDIA = 10;

export type Alerta = {
  lado: Corre['lado'];
  titulo: string;
  cuando: string;
  detalle: string;
  /** Día que se destaca en la lista. */
  fecha: string;
  urgente: boolean;
};

/** Córdoba (Ley 8465, art. 339) y Mendoza (Ley 9001, art. 79.IV). */
const soloAPedido = (j: JurisdiccionConPlazos) => j === 'cordoba' || j === 'mendoza';

const diaYMes = (iso: string) => iso.split('-').reverse().slice(0, 2).join('/');
const dia = (iso: string) => fechaLarga(iso).replace(/ de \d{4}$/, '');

/** Lo que hay que avisar hoy, o null si todavía falta o no corresponde. */
export function alertaDeCaducidad(e: EstadoCaducidad, hoy: string): Alerta | null {
  if (e.clase !== 'corre') return null;

  if (e.lado === 'impulsar') {
    if (e.vencida) {
      return {
        lado: e.lado,
        titulo: 'Mové el expediente',
        cuando: 'Plazo cumplido',
        detalle: `El plazo de caducidad se cumplió el ${dia(e.vencimiento)}. La otra parte puede pedirla${soloAPedido(e.jurisdiccion) ? '' : ', y también puede declararse de oficio'}.`,
        fecha: e.vencimiento,
        urgente: true,
      };
    }
    const faltan = Math.max(0, diasEntre(hoy, e.ultimoHabil));
    if (faltan > DIAS_DE_AVISO[0]) return null;
    return {
      lado: e.lado,
      titulo: 'Mové el expediente',
      cuando: faltan === 0 ? 'Último día' : faltan === 1 ? 'Queda 1 día' : `Quedan ${faltan} días`,
      detalle: `Si nadie lo impulsa hasta el ${dia(e.ultimoHabil)}, pueden pedir la caducidad.`,
      fecha: e.ultimoHabil,
      urgente: faltan <= DIAS_DE_AVISO[DIAS_DE_AVISO.length - 1],
    };
  }

  if (hoy >= e.pedirDesde) {
    const dudas = e.sinConfirmar.length > 0;
    return {
      lado: e.lado,
      titulo: dudas ? 'Revisá si ya podés pedir la caducidad' : 'Ya podés pedir la caducidad',
      cuando: `Se cumplió el ${diaYMes(e.vencimiento)}`,
      detalle: dudas
        ? 'Falta confirmar si un movimiento posterior impulsó el proceso.'
        : textosDeCaducidad(e).pedido,
      fecha: e.vencimiento,
      urgente: true,
    };
  }
  if (e.anterior && diasEntre(e.anterior.actuacion, hoy) <= DIAS_ACTUACION_TARDIA) {
    return {
      lado: e.lado,
      titulo: 'Se movió con el plazo ya cumplido',
      cuando: `Se había cumplido el ${diaYMes(e.anterior.vencimiento)}`,
      detalle: `Hubo una actuación el ${dia(e.anterior.actuacion)}. ${textosDeCaducidad(e).tardia}`,
      fecha: e.anterior.actuacion,
      urgente: true,
    };
  }
  return null;
}
