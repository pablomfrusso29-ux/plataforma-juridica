// La pantalla de clientes: qué es lo próximo de cada caso y a quién atender primero.
import { cuantoFalta } from './caso';
import { diasEntre, fechaDeInstante, formatoLargo } from './fechas';
import type { Caso, Cliente, Consulta, EtapaCaso, Expediente, Movimiento, Problema, Tarea, Vencimiento } from './tipos';

/** Un caso con lo justo para saber qué sigue y cuándo se movió por última vez. */
export type CasoDeLista = Pick<Caso, 'id' | 'titulo' | 'etapa' | 'tipo' | 'paso' | 'pasos_hechos' | 'fecha_inicio' | 'materia' | 'contraparte' | 'resultado' | 'fecha_cierre'> & {
  expedientes: (Pick<Expediente, 'id' | 'numero' | 'caratula'> & { movimientos: Pick<Movimiento, 'fecha' | 'titulo'>[] })[];
  /** Solo los que no están cumplidos. */
  vencimientos: Pick<Vencimiento, 'titulo' | 'fecha' | 'norma'>[];
  /** Solo las que no están hechas. */
  tareas: Pick<Tarea, 'titulo' | 'fecha' | 'created_at'>[];
  notas: { created_at: string }[];
  entrevistas: { titulo: string; fecha_entrevista: string }[];
};

export type ConsultaDeLista = Pick<Consulta, 'id' | 'titulo' | 'fecha' | 'analisis_estado'> & { problemas: Pick<Problema, 'id' | 'estado'>[] };

export type ClienteDeLista = Cliente & { casos: CasoDeLista[]; consultas: ConsultaDeLista[] };

export type Grupo = 'vence' | 'hacer' | 'espera' | 'nada';

export const GRUPOS: { id: Grupo; titulo: string }[] = [
  { id: 'vence', titulo: 'Con algo por vencer' },
  { id: 'hacer', titulo: 'Con algo para hacer' },
  { id: 'espera', titulo: 'Esperan una respuesta' },
  { id: 'nada', titulo: 'Sin nada pendiente' },
];

/** Lo próximo de un caso o de un cliente. */
export type Proximo = {
  grupo: Grupo;
  titulo: string;
  /** Día del vencimiento o de la tarea con fecha. */
  fecha: string | null;
  /** Cuándo, en palabras: "Vence hoy", "Esperando hace 13 días". */
  cuando: string;
  /** Vence hoy o ya venció. */
  urgente: boolean;
  /** Días corridos desde el último movimiento (en `espera` y `nada`). */
  dias: number | null;
  norma: string | null;
};

export type Suceso = { fecha: string; titulo: string; caso: string };

/** Etapas en las que, si no hay nada por hacer, le toca moverse a otro. */
const DEPENDE_DE_OTRO: EtapaCaso[] = ['intimacion', 'negociacion', 'mediacion'];

/** Lo que pasó en el caso, de lo más nuevo a lo más viejo. Siempre trae al menos el inicio. */
export function sucesosDelCaso(k: CasoDeLista): Suceso[] {
  const filas = [
    ...k.expedientes.flatMap((e) => e.movimientos.map((m) => ({ fecha: m.fecha, titulo: m.titulo }))),
    ...k.entrevistas.map((e) => ({ fecha: e.fecha_entrevista, titulo: e.titulo })),
    ...k.notas.map((n) => ({ fecha: fechaDeInstante(n.created_at), titulo: 'Nota' })),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha));
  return [...filas, { fecha: k.fecha_inicio, titulo: 'Se abrió el caso' }]
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .map((s) => ({ ...s, caso: k.titulo }));
}

export function proximoDelCaso(k: CasoDeLista, hoy: string): Proximo {
  const conFecha = [
    ...k.vencimientos.map((v) => ({ titulo: v.titulo, fecha: v.fecha, norma: v.norma })),
    ...k.tareas.flatMap((t) => (t.fecha ? [{ titulo: t.titulo, fecha: t.fecha, norma: null }] : [])),
  ].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const v = conFecha[0];
  if (v) return { grupo: 'vence', ...v, cuando: cuandoVence(hoy, v.fecha), urgente: v.fecha <= hoy, dias: null };

  const sinFecha = { fecha: null, urgente: false, norma: null };
  const tarea = [...k.tareas].sort((a, b) => a.created_at.localeCompare(b.created_at))[0];
  if (tarea) return { grupo: 'hacer', titulo: tarea.titulo, cuando: 'Tarea sin fecha', dias: null, ...sinFecha };

  // Una fecha de movimiento futura (una audiencia ya cargada) no resta días.
  const dias = Math.max(0, diasEntre(sucesosDelCaso(k)[0].fecha, hoy));
  if (DEPENDE_DE_OTRO.includes(k.etapa)) {
    return { grupo: 'espera', titulo: 'Esperar una respuesta', cuando: hace(dias, 'Esperando'), dias, ...sinFecha };
  }
  return { grupo: 'nada', titulo: 'Sin tareas ni vencimientos', cuando: hace(dias, 'Sin movimientos'), dias, ...sinFecha };
}

function cuandoVence(hoy: string, fecha: string) {
  const falta = cuantoFalta(hoy, fecha);
  return fecha <= hoy ? falta : `${falta}, ${formatoLargo(fecha).toLowerCase()}`;
}

function hace(dias: number, que: string) {
  if (dias === 0) return `${que} desde hoy`;
  return `${que} hace ${dias} ${dias === 1 ? 'día' : 'días'}`;
}

/** Orden por urgencia: grupo, fecha más cercana y, sin fecha, lo que lleva más tiempo quieto. */
export function compararProximos(a: Proximo, b: Proximo): number {
  const orden = (p: Proximo) => GRUPOS.findIndex((g) => g.id === p.grupo);
  return orden(a) - orden(b) || (a.fecha ?? '').localeCompare(b.fecha ?? '') || (b.dias ?? 0) - (a.dias ?? 0);
}

export type CasoConProximo = { caso: CasoDeLista; proximo: Proximo; ultimo: Suceso };

/** Los casos abiertos, con lo más urgente primero. */
export function casosPorUrgencia(casos: CasoDeLista[], hoy: string): CasoConProximo[] {
  return casos
    .filter((k) => k.etapa !== 'cerrado')
    .map((caso) => ({ caso, proximo: proximoDelCaso(caso, hoy), ultimo: sucesosDelCaso(caso)[0] }))
    .sort((a, b) => compararProximos(a.proximo, b.proximo) || a.caso.titulo.localeCompare(b.caso.titulo));
}

export type ClienteConProximo = {
  cliente: ClienteDeLista;
  proximo: Proximo;
  /** El caso o la consulta de donde sale lo próximo, y cuántos casos abiertos más hay. */
  detalle: string;
};

export function proximoDelCliente(cliente: ClienteDeLista, hoy: string): ClienteConProximo {
  const casos = casosPorUrgencia(cliente.casos, hoy);
  const primero = casos[0];
  const sinFecha = { fecha: null, urgente: false, dias: null, norma: null };

  // Problemas que propuso el análisis y todavía nadie aceptó ni descartó.
  const consulta = cliente.consultas.find((q) => q.problemas.some((p) => p.estado === 'propuesto'));
  if (consulta && primero?.proximo.grupo !== 'vence' && primero?.proximo.grupo !== 'hacer') {
    const n = consulta.problemas.filter((p) => p.estado === 'propuesto').length;
    return {
      cliente,
      proximo: { grupo: 'hacer', titulo: `Decidir ${n === 1 ? 'un problema' : `${n} problemas`} de la consulta`, cuando: 'Por decidir', ...sinFecha },
      detalle: consulta.titulo,
    };
  }
  if (!primero) {
    return { cliente, proximo: { grupo: 'nada', titulo: 'Sin casos abiertos', cuando: 'Sin casos abiertos', ...sinFecha }, detalle: '' };
  }
  const resto = casos.length - 1;
  return { cliente, proximo: primero.proximo, detalle: primero.caso.titulo + (resto > 0 ? ` y ${resto} más` : '') };
}

/** Los clientes repartidos en grupos, sin los grupos vacíos. */
export function agruparClientes(clientes: ClienteDeLista[], hoy: string) {
  const filas = clientes
    .map((c) => proximoDelCliente(c, hoy))
    .sort((a, b) => compararProximos(a.proximo, b.proximo) || a.cliente.nombre.localeCompare(b.cliente.nombre));
  return GRUPOS.map((g) => ({ ...g, filas: filas.filter((f) => f.proximo.grupo === g.id) })).filter((g) => g.filas.length > 0);
}

export function coincideCliente(c: ClienteDeLista, busqueda: string): boolean {
  const q = normalizar(busqueda);
  if (!q) return true;
  const textos = [
    c.nombre,
    c.documento ?? '',
    c.contacto ?? '',
    ...c.casos.flatMap((k) => [k.titulo, ...k.expedientes.flatMap((e) => [e.numero ?? '', e.caratula])]),
  ];
  return textos.some((t) => normalizar(t).includes(q));
}

function normalizar(s: string) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}
