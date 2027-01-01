// Lógica del Tablero de análisis: arma lo que muestra cada sección a partir
// de lo que guardó el servidor. Sin React ni Supabase, para poder probarla.

import { defensasDelCaso } from '../../supabase/functions/_shared/defensas';
import { fueLeida, SIN_LEER } from '../../supabase/functions/_shared/fuente-leida';
import { leerReclamos } from '../../supabase/functions/_shared/reclamos';
import { argumentosParaInforme, contraargumentosPorTraer } from './argumentos';
import { buscarEscrito, escritoPorCamino, type Escrito } from './escritos/catalogo';
import { lineaDeFondo, plazosDeFondoDe, sinReglasInternas } from './plazo-de-fondo';
import { plazoCortoPorConfirmar, plazoDelProblema } from './plazo-problema';
import { NOMBRE_TIPO_DIAS, verboPlazo, type ReglaRegimen } from './plazos';
import { COMO_SE_COMBINAN } from './reclamos';
import { estadoDeFaltaSaber } from './respuestas';
import { fechaDelEncabezado, fechasProcesales, loQueSigue, NOMBRE_CUANDO, ordenarQueHacer, pasosEnOrden } from './que-hacer';
import {
  CLASES_FUENTE,
  NOMBRE_CAMINO,
  NOMBRE_FUERZA,
  NOMBRE_ORIGEN,
  NOMBRE_POSICION,
  type Argumento,
  type ClaseFuente,
  type Consulta,
  type EstadoTablero,
  type FuenteProblema,
  type Problema,
  type RespuestaProblema,
} from './tipos';

export { plazoCortoPorConfirmar, plazoDelProblema };

export const LEYENDA_IA = 'Análisis orientativo generado con IA; verificá las fuentes antes de usarlo.';

export const SIN_FUENTE = 'Sin fuente encontrada.';

// --- Secciones y estados de carga --------------------------------------------

export type Seccion =
  | 'hechos'
  | 'voces'
  | 'Normativa'
  | 'Precedentes'
  | 'Fallos'
  | 'Doctrina'
  | 'contraargumentos'
  | 'estrategia'
  | 'plazos';

export const SECCIONES: { id: Seccion; titulo: string }[] = [
  { id: 'hechos', titulo: '1. Hechos y preguntas al cliente' },
  { id: 'voces', titulo: '2. Voces' },
  { id: 'Normativa', titulo: '3. Normativa' },
  { id: 'Precedentes', titulo: '4. Precedentes' },
  { id: 'Fallos', titulo: '5. Fallos' },
  { id: 'Doctrina', titulo: '6. Doctrina' },
  { id: 'contraargumentos', titulo: '7. Contraargumentos y respuesta' },
  { id: 'estrategia', titulo: '8. Estrategia y escritos' },
  { id: 'plazos', titulo: '9. Plazos y documentos a pedir' },
];

const ORDEN_ETAPA: Record<Exclude<EstadoTablero, null | 'error'>, number> = {
  voces: 1,
  biblioteca: 2,
  web: 3,
  armando: 4,
  estrategia: 5,
  listo: 6,
};

const MENSAJE_CARGA: Record<Seccion, string> = {
  hechos: 'Ordenando los hechos…',
  voces: 'Eligiendo voces del tesauro…',
  Normativa: 'Buscando normativa…',
  Precedentes: 'Buscando precedentes…',
  Fallos: 'Buscando fallos…',
  Doctrina: 'Buscando doctrina…',
  contraargumentos: 'Pensando contraargumentos…',
  estrategia: 'Armando la estrategia…',
  plazos: 'Calculando plazos…',
};

export type EstadoSeccion =
  | { tipo: 'lista' }
  | { tipo: 'cargando'; mensaje: string }
  | { tipo: 'pendiente' }
  | { tipo: 'error'; mensaje: string };

/** Si el análisis de la consulta quedó en curso más de esto, se considera cortado (igual que en el servidor). */
export const MINUTOS_REINTENTO = 10;

/** Cada paso del tablero dura menos que esto; si lo pasa, se cortó (igual que en el servidor). */
export const SEGUNDOS_POR_PASO = 420;

export function tableroTrabado(p: Pick<Problema, 'tablero_estado' | 'tablero_iniciado_at'>, ahora: number): boolean {
  return (
    !!p.tablero_estado &&
    p.tablero_estado !== 'listo' &&
    p.tablero_estado !== 'error' &&
    !!p.tablero_iniciado_at &&
    ahora - new Date(p.tablero_iniciado_at).getTime() > SEGUNDOS_POR_PASO * 1000
  );
}

export function tableroEnCurso(p: Pick<Problema, 'tablero_estado' | 'tablero_iniciado_at'>, ahora: number): boolean {
  return !!p.tablero_estado && p.tablero_estado !== 'listo' && p.tablero_estado !== 'error' && !tableroTrabado(p, ahora);
}

/** Por qué no se completó el tablero, o null si sigue o terminó bien. */
export function errorDelTablero(
  p: Pick<Problema, 'tablero_estado' | 'tablero_error' | 'tablero_iniciado_at'>,
  ahora: number,
): string | null {
  if (p.tablero_estado === 'error') return p.tablero_error ?? 'No se pudo completar el análisis.';
  if (tableroTrabado(p, ahora)) return 'El análisis se cortó antes de terminar.';
  return null;
}

export type AvanceTablero = { paso: number; total: number; texto: string; falta: string; fraccion: number };

/** Los cuatro pasos del servidor, con lo que suele tardar cada uno en segundos. */
const PASOS_DEL_ARMADO: { etapas: EstadoTablero[]; texto: string; segundos: number }[] = [
  { etapas: ['voces', 'biblioteca'], texto: 'eligiendo voces y buscando en la Biblioteca', segundos: 10 },
  { etapas: ['web'], texto: 'eligiendo normas, dictámenes y fallos', segundos: 35 },
  { etapas: ['armando'], texto: 'sumando lo encontrado en sitios oficiales', segundos: 15 },
  { etapas: ['estrategia'], texto: 'armando la estrategia y calculando plazos', segundos: 25 },
];

/** En qué paso va el armado y cuánto falta más o menos, o null si no está en curso. */
export function avanceDelTablero(p: Pick<Problema, 'tablero_estado' | 'tablero_iniciado_at'>, ahora: number): AvanceTablero | null {
  if (!tableroEnCurso(p, ahora)) return null;
  const i = PASOS_DEL_ARMADO.findIndex((x) => x.etapas.includes(p.tablero_estado));
  if (i < 0) return null;
  const total = PASOS_DEL_ARMADO.reduce((a, x) => a + x.segundos, 0);
  const hechos = PASOS_DEL_ARMADO.slice(0, i).reduce((a, x) => a + x.segundos, 0);
  const paso = PASOS_DEL_ARMADO[i];
  // La hora de inicio se renueva en cada paso.
  const lleva = p.tablero_iniciado_at ? Math.max(0, (ahora - new Date(p.tablero_iniciado_at).getTime()) / 1000) : 0;
  const pasado = lleva > paso.segundos * 1.5;
  const resto = total - hechos - Math.min(lleva, paso.segundos);
  return {
    paso: i + 1,
    total: PASOS_DEL_ARMADO.length,
    texto: paso.texto,
    falta: pasado
      ? 'Este paso está tardando más de lo habitual, pero sigue en marcha.'
      : resto > 75
        ? 'Falta alrededor de un minuto y medio.'
        : resto > 40
          ? 'Falta alrededor de un minuto.'
          : 'Falta menos de un minuto.',
    fraccion: (hechos + Math.min(lleva, paso.segundos * 0.95)) / total,
  };
}

const SECCIONES_DE_FUENTES: readonly Seccion[] = ['Normativa', 'Precedentes', 'Fallos', 'Doctrina'];

/**
 * Qué muestra una sección según la etapa del armado: los hechos salen del
 * análisis de la consulta; las voces, después de la primera etapa; lo demás,
 * cuando el tablero está listo. Mientras tanto, un mensaje por sección.
 */
export function estadoSeccion(
  p: Pick<Problema, 'tablero_estado' | 'tablero_error' | 'tablero_iniciado_at'>,
  seccion: Seccion,
  ahora: number,
  /** Lo que ya quedó guardado se muestra aunque el armado se haya cortado. */
  guardado = false,
): EstadoSeccion {
  if (seccion === 'hechos') return { tipo: 'lista' };
  const e = p.tablero_estado;
  if (e === 'listo') return { tipo: 'lista' };
  // Sin análisis todavía: se ve lo que eligió el abogado y los plazos que salieron del relato.
  if (!e) return guardado || seccion === 'plazos' ? { tipo: 'lista' } : { tipo: 'pendiente' };
  if (e === 'error' || tableroTrabado(p, ahora)) {
    return guardado ? { tipo: 'lista' } : { tipo: 'error', mensaje: 'Este apartado no se completó.' };
  }
  if (seccion === 'voces' && ORDEN_ETAPA[e] > ORDEN_ETAPA.voces) return { tipo: 'lista' };
  if (SECCIONES_DE_FUENTES.includes(seccion)) {
    if (ORDEN_ETAPA[e] > ORDEN_ETAPA.armando) return { tipo: 'lista' };
    // Las de la Biblioteca quedan guardadas mientras sigue la búsqueda web: se muestran apenas están.
    if (guardado && ORDEN_ETAPA[e] >= ORDEN_ETAPA.web) return { tipo: 'lista' };
  }
  let mensaje = MENSAJE_CARGA[seccion];
  // Los fallos salen solo de la base propia: nunca de la web.
  if (seccion === 'Fallos') mensaje = `${mensaje.replace('…', '')} en la base propia…`;
  if ((seccion === 'Precedentes' || seccion === 'Normativa') && e === 'web') {
    mensaje = `${mensaje.replace('…', '')} en la Biblioteca y en sitios oficiales…`;
  }
  if ((seccion === 'Normativa' || seccion === 'Doctrina') && e === 'biblioteca') {
    mensaje = `${mensaje.replace('…', '')} en la Biblioteca…`;
  }
  return { tipo: 'cargando', mensaje };
}

// --- Apartados de la pantalla ---------------------------------------------------

export type Apartado = 'hacer' | 'saber' | 'fuentes' | 'argumentos' | 'contra' | 'hechos' | 'plazos' | 'falta';

/** El menú del tablero, en orden: primero qué hacer y con qué respaldo. */
export const APARTADOS: { id: Apartado; titulo: string }[] = [
  { id: 'hacer', titulo: 'Qué hacer' },
  { id: 'saber', titulo: 'Falta saber' },
  { id: 'fuentes', titulo: 'Fuentes' },
  { id: 'argumentos', titulo: 'Argumentos' },
  { id: 'contra', titulo: 'Contraargumentos' },
  { id: 'hechos', titulo: 'Hechos' },
  { id: 'plazos', titulo: 'Plazos y documentos' },
  { id: 'falta', titulo: 'Puntos sin fuente' },
];

/** Cuántos ítems tiene cada apartado, para el menú; null si no lleva número. */
export function cuentaDeApartado(a: Apartado, p: Problema, fuentes: FuenteProblema[], hoy: string, argumentos = 0, pendientes = 0): number | null {
  let n = 0;
  if (a === 'hacer') n = pasosEnOrden(ordenarQueHacer(p, hoy)).length;
  else if (a === 'fuentes') n = CLASES_FUENTE.reduce((t, c) => t + agruparPorClase(fuentes)[c].visibles.length, 0);
  else if (a === 'argumentos') n = argumentos;
  else if (a === 'saber') n = pendientes;
  else if (a === 'contra') n = p.contraargumentos.length;
  else if (a === 'falta') n = p.tablero_estado === 'listo' ? huecosDelTablero(p).length : 0;
  return n || null;
}

/** Los huecos, uno por renglón: el servidor los junta en un texto con «Sin fuente encontrada: …». */
export function huecosDelTablero(p: Pick<Problema, 'tablero_huecos'>): string[] {
  return (p.tablero_huecos ?? '')
    .split(/\n+|(?<=\.)\s+(?=Sin fuente encontrada)/)
    .map((x) => x.replace(/^\s*[-•*]\s*/, '').trim())
    .filter(Boolean);
}

// --- Fuentes -------------------------------------------------------------------

/** Por qué aplica. De una que la IA no leyó no se puede decir, aunque el análisis viejo lo diga. */
export const porQueAplica = (f: Pick<FuenteProblema, 'por_que' | 'texto' | 'regla' | 'pasaje'>): string => (fueLeida(f) ? f.por_que : SIN_LEER);

/** Ninguna cita sin enlace real o sin registro en la Biblioteca. */
export function tieneRespaldo(f: Pick<FuenteProblema, 'url' | 'fuente_id'>): boolean {
  return !!f.url || !!f.fuente_id;
}

function compararFecha(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  return a < b ? 1 : -1;
}

/** El aviso lo escribe el servidor al final de «por qué aplica» (ver candidatasDeFallos). */
const deOtraProvincia = (f: FuenteProblema) => f.clase === 'Fallos' && /Es un fallo de [^.:]+: orienta, no obliga\./.test(f.por_que ?? '');

/**
 * Orden de cada clase: Normativa por jerarquía; Precedentes y Fallos por
 * fecha, lo más reciente arriba; Doctrina por obra. En los Fallos van primero
 * los que no son de otra provincia, que solo orientan.
 */
export function ordenarFuentes(fuentes: FuenteProblema[], clase: ClaseFuente): FuenteProblema[] {
  const lista = [...fuentes];
  if (clase === 'Normativa') {
    lista.sort((a, b) => (a.jerarquia ?? 99) - (b.jerarquia ?? 99) || a.orden - b.orden);
  } else if (clase === 'Precedentes' || clase === 'Fallos') {
    lista.sort((a, b) => Number(deOtraProvincia(a)) - Number(deOtraProvincia(b)) || compararFecha(a.fecha, b.fecha) || a.orden - b.orden);
  } else {
    lista.sort((a, b) => a.titulo.localeCompare(b.titulo, 'es') || a.orden - b.orden);
  }
  return lista;
}

/** El abogado ya trabajó con ella: no se pierde al recortar la lista. */
function trabajada(f: FuenteProblema): boolean {
  return f.decision === 'aceptada' || !!f.cotejada_el || !!f.en_argumento;
}

export type GrupoFuentes = { visibles: FuenteProblema[]; descartadas: FuenteProblema[] };

/** Cuántas se muestran por clase: las que elige el servidor (12 normas) más las 8 que puede sumar la estrategia. */
export const MAXIMO_POR_CLASE: Record<ClaseFuente, number> = { Normativa: 20, Precedentes: 5, Fallos: 15, Doctrina: 5 };

/** Agrupa las fuentes de un problema por clase, sin las que no tienen respaldo. */
export function agruparPorClase(fuentes: FuenteProblema[], maximos = MAXIMO_POR_CLASE): Record<ClaseFuente, GrupoFuentes> {
  const salida = {} as Record<ClaseFuente, GrupoFuentes>;
  for (const clase of CLASES_FUENTE) {
    const de = fuentes.filter((f) => f.clase === clase && tieneRespaldo(f));
    const ordenadas = ordenarFuentes(
      de.filter((f) => f.decision !== 'descartada'),
      clase,
    );
    // Las aceptadas primero. Las cotejadas y las de un argumento quedan en su lugar, para que
    // la lista no se mueva al marcarlas, pero tampoco se recortan.
    ordenadas.sort((a, b) => Number(b.decision === 'aceptada') - Number(a.decision === 'aceptada'));
    let lugares = maximos[clase] - ordenadas.filter(trabajada).length;
    salida[clase] = {
      visibles: ordenadas.filter((f) => trabajada(f) || lugares-- > 0),
      descartadas: de.filter((f) => f.decision === 'descartada'),
    };
  }
  return salida;
}

/** Órgano · fecha, para la línea de debajo del título. */
export function organoYFecha(f: Pick<FuenteProblema, 'organo' | 'fecha'>): string | null {
  const fecha = f.fecha ? fechaDDMMAAAA(f.fecha) : null;
  const partes = [f.organo, fecha].filter(Boolean);
  return partes.length ? partes.join(' · ') : null;
}

export function fechaDDMMAAAA(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split('-');
  return a && m && d ? `${d}/${m}/${a}` : iso;
}

/** Cita para pegar en un escrito, con su enlace o la leyenda «Sin enlace público». */
export function citaParaCopiar(f: Pick<FuenteProblema, 'cita' | 'fecha' | 'url' | 'enlace_publico'>): string {
  let cita = f.cita.trim().replace(/\.$/, '');
  if (f.fecha && !cita.includes(fechaDDMMAAAA(f.fecha))) cita += `, ${fechaDDMMAAAA(f.fecha)}`;
  return f.url && f.enlace_publico ? `${cita}. Disponible en: ${f.url}` : `${cita}. Sin enlace público.`;
}

/**
 * Ruta de la Ficha de fuente: normas en biblioteca/norma/[id]; artículos y
 * reglamentación, en la ficha de su norma; referencias (fallos, plenarias,
 * dictámenes, doctrina) en biblioteca/referencia/[id]; el CCyC en
 * biblioteca/ccyc/[articulo]; la biblioteca personal en biblioteca/mias/[id].
 * Los resultados web no tienen ficha: se abre el enlace.
 */
export function rutaFicha(
  f: Pick<FuenteProblema, 'origen' | 'fuente_tipo' | 'fuente_id'> & { norma_id?: string | null },
): string | null {
  if (!f.fuente_id) return null;
  const id = encodeURIComponent(f.fuente_id);
  if (f.origen === 'ccyc' || f.fuente_tipo === 'ccyc') return `/biblioteca/ccyc/${id}`;
  if (f.origen === 'propia') return `/biblioteca/mias/${id}`;
  if (f.origen !== 'biblioteca') return null;
  if (f.fuente_tipo === 'norma') return `/biblioteca/norma/${id}`;
  if (f.fuente_tipo === 'referencia') return `/biblioteca/referencia/${id}`;
  if ((f.fuente_tipo === 'articulo' || f.fuente_tipo === 'reglamentacion') && f.norma_id) {
    return `/biblioteca/norma/${encodeURIComponent(f.norma_id)}`;
  }
  // Los de la tabla «fallos» (juris-…) no tienen una ficha que puedan ver todas las cuentas.
  if (f.fuente_tipo === 'fallo' && /^(nac|tdf|ba|caba|mza|cba)-/.test(f.fuente_id)) return `/biblioteca/fallos/${id}`;
  return null;
}

export function rutaVoz(vozId: number): string {
  return `/biblioteca/voz/${vozId}`;
}

// --- Plazos y semáforo ------------------------------------------------------------

/** La advertencia para mostrar al lado del vencimiento largo. */
export function avisoPlazoCorto(c: { regla: ReglaRegimen; vencimiento: string }, hoy: string): string {
  const cuando = `${c.vencimiento < hoy ? 'venció' : 'vence'} el ${fechaDDMMAAAA(c.vencimiento)}`;
  return `Por confirmar con la cédula: si indicó los recursos, el plazo es de ${c.regla.dias} días y ${cuando} (${c.regla.fuente.norma}).`;
}

export function descripcionRegla(r: ReglaRegimen): string {
  const base = `${r.titulo}: ${r.dias} ${NOMBRE_TIPO_DIAS[r.tipoDias]} desde ${r.desde} (${r.fuente.norma}).`;
  return r.alCumplirse ? `${base} Al cumplirse: ${r.alCumplirse}` : base;
}

export type Vencimiento = { problemaId: string; titulo: string; fecha: string; regla: Pick<ReglaRegimen, 'fuente'> };

/** El vencimiento calculado más próximo de los problemas que siguen en juego. */
export function proximoVencimiento(problemas: Problema[], hoy: string): Vencimiento | null {
  let mejor: Vencimiento | null = null;
  for (const p of problemas) {
    if (p.estado === 'descartado') continue;
    for (const f of plazosDeFondoDe(p)) {
      const proximo = f.corre_para === 'cliente' ? f.vencimientos.find((v) => v.vence >= hoy)?.vence : undefined;
      if (proximo && (!mejor || proximo < mejor.fecha)) mejor = { problemaId: p.id, titulo: p.titulo, fecha: proximo, regla: f.regla };
    }
    const pl = plazoDelProblema(p);
    const fecha = pl?.resultado?.vencimiento;
    // Lo que tiene que resolver la Administración no es un vencimiento del abogado.
    if (!pl || pl.regla.obligado || !fecha || fecha < hoy) continue;
    if (!mejor || fecha < mejor.fecha) mejor = { problemaId: p.id, titulo: p.titulo, fecha, regla: pl.regla };
  }
  return mejor;
}

export type Semaforo = 'rojo' | 'amarillo' | 'verde';

function diasCorridos(desde: string, hasta: string): number {
  return Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86_400_000);
}

/**
 * Rojo: algún problema urgente o un vencimiento en 5 días o menos.
 * Amarillo: urgencia media, vencimiento en 15 días o menos, o un plazo más corto
 * por confirmar con la cédula. Verde: el resto. Si el plazo de la norma ya venció,
 * cuenta el que indicó la notificación, y si también venció, es rojo. También si un
 * plazo de fondo venció contado desde la fecha más prudente.
 */
export function semaforo(problemas: Problema[], hoy: string): Semaforo {
  const activos = problemas.filter((p) => p.estado !== 'descartado');
  const v = proximoVencimiento(activos, hoy);
  const otra = v ? null : fechaDelEncabezado(activos, hoy);
  const fecha = v?.fecha ?? otra?.fecha;
  const dias = fecha ? diasCorridos(hoy, fecha) : null;
  const fondoVencido = activos.some((p) => plazosDeFondoDe(p).some((f) => f.corre_para === 'cliente' && f.vencimientos.some((x) => x.vence < hoy)));
  if (fondoVencido || activos.some((p) => p.urgencia === 'alta') || (dias !== null && dias <= 5)) return 'rojo';
  if (activos.some((p) => p.urgencia === 'media' || plazoCortoPorConfirmar(p)) || (dias !== null && dias <= 15)) return 'amarillo';
  return 'verde';
}

export const NOMBRE_SEMAFORO: Record<Semaforo, string> = {
  rojo: 'Urgente',
  amarillo: 'Atención',
  verde: 'Sin urgencia',
};

/** El resumen en hasta tres líneas para el encabezado. */
export function resumenCorto(texto: string | null, lineas = 3): string[] {
  if (!texto?.trim()) return [];
  const oraciones = texto
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡])/);
  return oraciones.slice(0, lineas);
}

/** Separa un texto en ítems (por líneas, guiones o signos de pregunta). */
export function enItems(texto: string | null): string[] {
  if (!texto?.trim()) return [];
  const porLinea = texto
    .split(/\n+/)
    .map((l) => l.replace(/^\s*[-•*\d.)]+\s*/, '').trim())
    .filter(Boolean);
  if (porLinea.length > 1) return porLinea;
  const preguntas = texto.match(/¿[^?]+\?/g);
  if (preguntas && preguntas.length > 1) return preguntas.map((x) => x.trim());
  return [texto.trim()];
}

// --- Escrito sugerido ---------------------------------------------------------------

export function escritoDelProblema(p: Pick<Problema, 'escrito_sugerido' | 'camino'>): Escrito | undefined {
  return buscarEscrito(p.escrito_sugerido) ?? escritoPorCamino(p.camino);
}

/** Fuentes que se vuelcan al escrito: las aceptadas, o si no hay, las que no se descartaron. */
export function fuentesParaEscrito(fuentes: FuenteProblema[]): FuenteProblema[] {
  const conRespaldo = fuentes.filter((f) => tieneRespaldo(f) && fueLeida(f));
  const aceptadas = conRespaldo.filter((f) => f.decision === 'aceptada');
  const base = aceptadas.length ? aceptadas : conRespaldo.filter((f) => f.decision !== 'descartada' && f.posicion !== 'en_contra');
  return CLASES_FUENTE.flatMap((c) => ordenarFuentes(base.filter((f) => f.clase === c), c));
}

export function armarEscrito(
  e: Escrito,
  p: Pick<Problema, 'hechos' | 'pretension' | 'contraparte'>,
  fuentes: FuenteProblema[],
  hoy: string,
): string {
  const usadas = fuentesParaEscrito(fuentes);
  const fundamentos = usadas.length
    ? usadas.map((f) => `${f.por_que} (${citaParaCopiar(f)})`).join('\n')
    : '[Sin fuente encontrada: completar con normas y fallos verificados]';
  return e.armar({
    fecha: fechaDDMMAAAA(hoy),
    contraparte: p.contraparte ?? null,
    hechos: p.hechos,
    pretension: p.pretension,
    fundamentos,
    citas: usadas.map((f) => citaParaCopiar(f)).join('\n'),
  });
}

// --- Informe --------------------------------------------------------------------------

/**
 * Texto del informe, con títulos marcados con # para exportar a PDF y Word.
 * Se arma con todo el tablero; el abogado lo puede editar antes de enviarlo.
 */
export function armarInforme(args: {
  consulta: Pick<Consulta, 'titulo' | 'fecha' | 'analisis_resumen'>;
  problemas: Problema[];
  fuentes: FuenteProblema[];
  voces: Record<string, string[]>;
  respuestas?: RespuestaProblema[] | null;
  argumentos?: Argumento[] | null;
  hoy: string;
}): string {
  const { consulta, problemas, fuentes, voces, respuestas, argumentos, hoy } = args;
  const l: string[] = [];
  l.push(`# Informe de análisis: ${consulta.titulo}`);
  l.push(`Fecha de la consulta: ${fechaDDMMAAAA(consulta.fecha)} · Informe: ${fechaDDMMAAAA(hoy)}`);
  l.push(LEYENDA_IA);
  if (consulta.analisis_resumen) {
    l.push('## Resumen');
    l.push(consulta.analisis_resumen.trim());
  }
  const v = proximoVencimiento(problemas, hoy);
  if (v) {
    l.push(`Próximo vencimiento calculado: ${fechaDDMMAAAA(v.fecha)} (${v.titulo}; ${v.regla.fuente.norma}).`);
    const corto = plazoCortoPorConfirmar(problemas.find((p) => p.id === v.problemaId) ?? { plazo_sugerido: null });
    if (corto) l.push(avisoPlazoCorto(corto, hoy));
  }

  problemas
    .filter((p) => p.estado !== 'descartado')
    .forEach((p, i) => {
      l.push(`## ${i + 1}. ${p.titulo}`);
      l.push(`Camino sugerido: ${NOMBRE_CAMINO[p.camino]}. Urgencia: ${p.urgencia}.`);
      if (p.hechos) {
        l.push('### Hechos relevantes');
        l.push(p.hechos.trim());
      }
      if (p.pretension) l.push(`Pretensión: ${p.pretension.trim()}`);
      const s = respuestas ? estadoDeFaltaSaber(p, respuestas) : null;
      const averiguado = s ? [...s.respondidas.flatMap((x) => x.respuesta ?? []), ...s.sueltas].filter((r) => !r.sin_dato) : [];
      if (averiguado.length) {
        l.push('### Datos averiguados');
        averiguado.forEach((r) => l.push(`- ${r.pregunta ? `${r.pregunta} ` : ''}${r.respuesta} (${NOMBRE_ORIGEN[r.origen!]})`));
      }
      const preguntas = s?.pendientes ?? enItems(p.preguntas);
      if (preguntas.length) {
        l.push('### Preguntas pendientes al cliente');
        preguntas.forEach((q) => l.push(`- ${q}`));
      }
      const vs = voces[p.id] ?? [];
      if (vs.length) l.push(`Voces: ${vs.join(' · ')}`);

      const grupos = agruparPorClase(fuentes.filter((f) => f.problema_id === p.id));
      for (const clase of CLASES_FUENTE) {
        l.push(`### ${clase}`);
        const g = grupos[clase].visibles;
        if (!g.length) {
          l.push(SIN_FUENTE);
          continue;
        }
        for (const f of g) {
          l.push(
            `- ${f.titulo} [${NOMBRE_POSICION[f.posicion]} · ${NOMBRE_FUERZA[f.fuerza]}]. ${porQueAplica(f)} Cita: ${citaParaCopiar(f)}`,
          );
        }
      }
      const suyos = (argumentos ?? []).filter((a) => a.problema_id === p.id);
      if (suyos.length) {
        l.push('### Argumentos');
        l.push(...argumentosParaInforme(suyos, fuentes));
      }
      // Los que el abogado ya llevó a sus argumentos no se repiten.
      const contra = contraargumentosPorTraer(p, suyos);
      if (contra.length) {
        l.push('### Contraargumentos y respuesta');
        contra.forEach((c) => l.push(`- ${c.objecion} Respuesta: ${c.respuesta}`));
      }
      const pasos = pasosEnOrden(ordenarQueHacer(p, hoy));
      if (pasos.length || p.por_que_camino) {
        l.push('### Estrategia');
        if (p.por_que_camino) l.push(p.por_que_camino.trim());
        const reclamos = leerReclamos(p.reclamos);
        reclamos?.lista.forEach((r) => l.push(`- ${[`${r.nombre}.`, r.conviene, r.plazo].filter(Boolean).join(' ')}`));
        if (reclamos) COMO_SE_COMBINAN.forEach(([k, nombre]) => reclamos[k] && l.push(`- ${nombre}: ${reclamos[k]}`));
        pasos.forEach(({ paso: x, cuando }, j) => {
          const sigue = loQueSigue(x);
          const opciones = x.elegida ? [] : x.opciones.map((o) => `«${o.titulo}»${o.requiere ? ` (${o.requiere})` : ''}`);
          l.push(
            `- ${j + 1}. ${[
              `${cuando ? `${NOMBRE_CUANDO[cuando]}: ` : ''}${x.reclamos.length ? `(${x.reclamos.join(', ')}) ` : ''}${sigue.paso}${sigue.detalle || opciones.length ? '.' : ''}`.replace(/\.\.$/, '.'),
              sigue.detalle,
              opciones.length ? `Opciones: ${opciones.join('; ')}.` : '',
            ]
              .filter(Boolean)
              .join(' ')}`,
          );
        });
      }
      const defensas = defensasDelCaso(p.estrategia, p.decisiones).filter((d) => !d.sacada);
      if (defensas.length) {
        l.push('### Defensas, en orden');
        defensas.forEach((d, j) => l.push(`- ${j + 1}. ${d.rol === 'principal' ? 'Principal: ' : d.rol === 'subsidiaria' ? 'En subsidio: ' : ''}${d.titulo}. ${d.sostiene}${d.por_decidir ? ` Admite deber algo: falta decidir si se plantea.` : ''}`));
      }
      if (p.riesgos.length) {
        l.push('### Riesgos');
        p.riesgos.forEach((x) => l.push(`- ${x}`));
      }
      l.push('### Plazos y documentos');
      const pl = plazoDelProblema(p);
      if (pl?.resultado) {
        l.push(`- ${verboPlazo(pl.regla)} el ${fechaDDMMAAAA(pl.resultado.vencimiento)}: ${descripcionRegla(pl.regla)}`);
        const corto = plazoCortoPorConfirmar(p);
        if (corto) l.push(`- ${avisoPlazoCorto(corto, hoy)}`);
        const informada = fechasProcesales(p, hoy).find((f) => !f.regla);
        if (informada) l.push(`- ${informada.vencida ? 'Venció' : 'Vence'} el ${fechaDDMMAAAA(informada.fecha)}: ${informada.origen}`);
      } else if (pl) {
        l.push(`- ${descripcionRegla(pl.regla)} Falta la fecha de notificación para calcular el vencimiento.`);
      }
      const fondo = plazosDeFondoDe(p);
      fondo.forEach((f) => l.push(`- ${lineaDeFondo(f, hoy)}`));
      const motivo = sinReglasInternas(p.plazo_sugerido?.motivo);
      if (motivo) l.push(`- ${motivo}`);
      else if (p.plazos && !fondo.length) l.push(`- ${p.plazos.trim()}`);
      enItems(p.documentos).forEach((d) => l.push(`- Pedir: ${d}`));
      if (p.tablero_huecos) {
        l.push('### Lo que falta');
        enItems(p.tablero_huecos).forEach((h) => l.push(`- ${h}`));
      }
    });
  l.push('');
  l.push(LEYENDA_IA);
  return l.join('\n\n');
}

function escaparHtml(t: string): string {
  return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Pasa el texto del informe (con # y -) a HTML para imprimir o abrir en Word. */
export function informeAHtml(texto: string, titulo = 'Informe'): string {
  const bloques = texto.split(/\n{2,}|\n(?=[-#])/);
  const cuerpo: string[] = [];
  let enLista = false;
  for (const crudo of bloques) {
    const b = crudo.trim();
    if (!b) continue;
    const esItem = b.startsWith('- ');
    if (esItem && !enLista) {
      cuerpo.push('<ul>');
      enLista = true;
    }
    if (!esItem && enLista) {
      cuerpo.push('</ul>');
      enLista = false;
    }
    const enlaces = (s: string) =>
      escaparHtml(s).replace(/(https?:\/\/[^\s<]+[^\s<.,;)])/g, '<a href="$1">$1</a>');
    if (b.startsWith('### ')) cuerpo.push(`<h3>${enlaces(b.slice(4))}</h3>`);
    else if (b.startsWith('## ')) cuerpo.push(`<h2>${enlaces(b.slice(3))}</h2>`);
    else if (b.startsWith('# ')) cuerpo.push(`<h1>${enlaces(b.slice(2))}</h1>`);
    else if (esItem) cuerpo.push(`<li>${enlaces(b.slice(2))}</li>`);
    else cuerpo.push(`<p>${enlaces(b).replace(/\n/g, '<br>')}</p>`);
  }
  if (enLista) cuerpo.push('</ul>');
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${escaparHtml(titulo)}</title>
<style>
body{font-family:Georgia,'Times New Roman',serif;color:#1A1A1A;max-width:760px;margin:32px auto;padding:0 24px;line-height:1.5;font-size:12pt}
h1{font-size:20pt;margin:0 0 8px}h2{font-size:15pt;margin:24px 0 6px;border-bottom:1px solid #CFCAC2;padding-bottom:4px}
h3{font-size:12pt;margin:14px 0 4px;color:#7D1D2C}p{margin:6px 0}ul{margin:4px 0 8px 20px;padding:0}li{margin:3px 0}
a{color:#7D1D2C;word-break:break-all}
</style></head><body>${cuerpo.join('\n')}</body></html>`;
}
