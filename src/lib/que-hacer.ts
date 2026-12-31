// «Qué hacer» del tablero: qué paso va destacado arriba y en qué grupo queda
// cada uno. El análisis dice para cuándo es cada paso; las fechas las calcula
// el motor de plazos con su norma y, si están encima, mandan sobre el análisis.
import { calcularPlazo, NOMBRE_TIPO_DIAS, type TipoDias } from './plazos';
import { pasosDeEstrategia, type PasoEstrategia } from './redaccion';
import { plazoCortoPorConfirmar, plazoDelProblema } from './plazo-problema';
import type { Cuando, OpcionDePaso, Problema } from './tipos';

/** Una fecha límite, con de dónde sale. */
export type FechaLimite = {
  fecha: string;
  vencida: boolean;
  origen: string;
  /** Falta controlarla con la notificación o con la oficina. */
  porConfirmar: boolean;
  /** Para agendarla como vencimiento calculado; null si no la fija una norma. */
  regla: { dias: number; tipoDias: TipoDias; norma: string } | null;
};

type ConPlazo = Pick<Problema, 'plazo_sugerido'>;

/**
 * Las fechas que corren para el cliente: la de la norma y, si es otra, la que
 * indicó la notificación. Primero las que todavía no vencieron.
 */
export function fechasLimite(p: ConPlazo, hoy: string): FechaLimite[] {
  const pl = plazoDelProblema(p);
  // Lo que tiene que resolver la Administración no es un vencimiento del abogado.
  if (!pl?.resultado || pl.regla.obligado) return [];
  const { regla, regimen, resultado } = pl;
  const corto = plazoCortoPorConfirmar(p);
  const fechas: FechaLimite[] = [
    {
      fecha: resultado.vencimiento,
      vencida: resultado.vencimiento < hoy,
      origen: `${regla.dias} ${NOMBRE_TIPO_DIAS[regla.tipoDias]}, según la norma: ${regla.fuente.norma}.${corto ? ' Vale solo si la notificación no indicó los recursos.' : ''}`,
      porConfirmar: !!corto,
      regla: { dias: regla.dias, tipoDias: regla.tipoDias, norma: regla.fuente.norma },
    },
  ];
  if (corto) {
    fechas.push({
      fecha: corto.vencimiento,
      vencida: corto.vencimiento < hoy,
      origen: `${corto.regla.dias} ${NOMBRE_TIPO_DIAS[corto.regla.tipoDias]}, si la notificación indicó los recursos: ${corto.regla.fuente.norma}. Por confirmar con la cédula.`,
      porConfirmar: true,
      regla: { dias: corto.regla.dias, tipoDias: corto.regla.tipoDias, norma: corto.regla.fuente.norma },
    });
  }
  const dias = p.plazo_sugerido?.dias_informados;
  if (dias && Number.isInteger(dias) && dias > 0 && dias <= 365 && dias !== regla.dias && dias !== corto?.regla.dias) {
    const { vencimiento } = calcularPlazo({ notificacion: resultado.notificacion, dias, regimen, tipoDias: regla.tipoDias });
    fechas.push({
      fecha: vencimiento,
      vencida: vencimiento < hoy,
      origen: `${dias} días, según la notificación, contados como hábiles. Por confirmar con la oficina.`,
      porConfirmar: true,
      regla: null,
    });
  }
  return fechas.sort((a, b) => Number(a.vencida) - Number(b.vencida) || a.fecha.localeCompare(b.fecha));
}

/** La fecha que manda entre varios problemas: la más próxima sin vencer o, si no queda ninguna, la última que venció. */
export function fechaDelEncabezado(problemas: Problema[], hoy: string): FechaLimite | null {
  const todas = problemas.filter((p) => p.estado !== 'descartado').flatMap((p) => fechasLimite(p, hoy));
  const vivas = todas.filter((f) => !f.vencida).sort((a, b) => a.fecha.localeCompare(b.fecha));
  return vivas[0] ?? todas.sort((a, b) => b.fecha.localeCompare(a.fecha))[0] ?? null;
}

/** Desde cuántos días antes del vencimiento el paso que lo cumple pasa a «Hacer ya». */
export const DIAS_URGENTE = 5;

function apremia(fechas: FechaLimite[], hoy: string): boolean {
  const limite = Date.parse(`${hoy}T00:00:00Z`) + DIAS_URGENTE * 86_400_000;
  return fechas.some((f) => Date.parse(`${f.fecha}T00:00:00Z`) <= limite);
}

export type PasoAMostrar = PasoEstrategia & {
  /** La opción que eligió el abogado, si el paso era una decisión. */
  elegida: OpcionDePaso | null;
};

export type GrupoDePasos = { id: Cuando; titulo: string; nota: string; pasos: PasoAMostrar[] };

export type QueHacer = {
  /** El paso que va destacado arriba, si hay algo para hacer ya. */
  primero: PasoAMostrar | null;
  grupos: GrupoDePasos[];
  /** Tableros armados antes de este cambio: la lista de siempre, sin grupos. */
  sinOrden: PasoAMostrar[];
};

function pasosVisibles(p: Pick<Problema, 'estrategia' | 'decisiones'>): PasoAMostrar[] {
  const pasos = pasosDeEstrategia(p.estrategia).map((x) => ({
    ...x,
    elegida: x.opciones.find((y) => y.titulo === p.decisiones?.[x.paso]) ?? null,
  }));
  // Elegida una opción, los pasos de las otras dejan de mostrarse.
  const descartadas = new Set(
    pasos.flatMap((x) => (x.elegida ? x.opciones.filter((y) => y !== x.elegida).map((y) => y.titulo) : [])),
  );
  return pasos.filter((x) => !x.solo_con || !descartadas.has(x.solo_con));
}

export function ordenarQueHacer(p: Pick<Problema, 'estrategia' | 'decisiones' | 'plazo_sugerido'>, hoy: string): QueHacer {
  const pasos = pasosVisibles(p);
  if (!pasos.some((x) => x.cuando)) return { primero: null, grupos: [], sinOrden: pasos };
  const urgePlazo = apremia(fechasLimite(p, hoy), hoy);
  const cuando = (x: PasoAMostrar): Cuando => (x.vence && urgePlazo ? 'ya' : (x.cuando ?? 'proximos'));
  const ya = pasos.filter((x) => cuando(x) === 'ya');
  const primero = ya.find((x) => x.vence) ?? ya[0] ?? null;
  const grupos: GrupoDePasos[] = [
    { id: 'ya', titulo: 'También para hacer ya', nota: 'Va junto con lo anterior', pasos: ya.filter((x) => x !== primero) },
    { id: 'proximos', titulo: 'Próximos días', nota: 'Conviene hacerlo pronto', pasos: pasos.filter((x) => cuando(x) === 'proximos') },
    { id: 'despues', titulo: 'Decidir después', nota: 'Depende de lo que pase antes', pasos: pasos.filter((x) => cuando(x) === 'despues') },
  ];
  return { primero, grupos: grupos.filter((g) => g.pasos.length > 0), sinOrden: [] };
}

/** Todos los pasos en el orden en que se muestran, con para cuándo es cada uno. */
export function pasosEnOrden(q: QueHacer): { paso: PasoAMostrar; cuando: Cuando | null }[] {
  return [
    ...(q.primero ? [{ paso: q.primero, cuando: 'ya' as const }] : []),
    ...q.grupos.flatMap((g) => g.pasos.map((paso) => ({ paso, cuando: g.id }))),
    ...q.sinOrden.map((paso) => ({ paso, cuando: null })),
  ];
}

export const NOMBRE_CUANDO: Record<Cuando, string> = {
  ya: 'Hacer ya',
  proximos: 'Próximos días',
  despues: 'Decidir después',
};

/** Lo que hay que hacer en el paso: si era una decisión ya tomada, lo de la opción elegida. */
export function loQueSigue(x: PasoAMostrar): { paso: string; detalle: string | null; pasos: string[]; escrito: string | null } {
  return x.elegida ? { paso: x.elegida.paso, detalle: x.elegida.detalle || null, pasos: x.elegida.pasos, escrito: x.elegida.escrito } : { ...x, pasos: [] };
}

/**
 * El escrito que toca redactar ahora, con el paso que lo pide: el primero de
 * «Qué hacer» que termina en uno. Null si antes hay que elegir entre opciones.
 */
export function escritoQueSigue(
  p: Pick<Problema, 'estrategia' | 'decisiones' | 'plazo_sugerido'>,
  hoy: string,
): { escrito: string; paso: string } | null {
  for (const { paso: x } of pasosEnOrden(ordenarQueHacer(p, hoy))) {
    if (x.opciones.length > 0 && !x.elegida) return null;
    const { escrito, paso } = loQueSigue(x);
    if (escrito) return { escrito, paso };
  }
  return null;
}

export type ParaAgendar = {
  titulo: string;
  fecha: string;
  calculado: { plazo_dias: number; tipo_dias: TipoDias; norma: string } | null;
};

/** Va al final del título de lo que se agendó solo, si falta controlar la fecha. */
export const POR_CONFIRMAR = ' (plazo por confirmar)';

/** El título del vencimiento, sin la aclaración de que falta confirmarlo. */
export function tituloSinAclaracion(titulo: string): string {
  return titulo.endsWith(POR_CONFIRMAR) ? titulo.slice(0, -POR_CONFIRMAR.length) : titulo;
}

/** Si el paso ya está en «Tareas y plazos», a mano o solo, aunque después se haya elegido una opción. */
export function yaAgendado(titulos: string[], x: PasoAMostrar): boolean {
  return titulos.some((t) => [x.paso, loQueSigue(x).paso].includes(tituloSinAclaracion(t)));
}

/** Un vencimiento que el caso ya tiene. */
export type Agendado = { titulo: string; fecha: string; plazo_dias: number | null };

/**
 * El vencimiento que se agenda solo al aceptar el problema: la próxima fecha
 * límite, con el paso que la cumple. Null si no hay ninguna por venir;
 * «ya-esta» si ya lo agendó el abogado o la cédula: el mismo paso, o los
 * mismos días que vencen en la misma fecha aunque el título sea otro.
 */
export function plazoParaAgendar(
  p: Pick<Problema, 'titulo' | 'estrategia' | 'decisiones' | 'plazo_sugerido'>,
  agendados: Agendado[],
  hoy: string,
): ParaAgendar | 'ya-esta' | null {
  const limite = fechasLimite(p, hoy).find((f) => !f.vencida);
  if (!limite) return null;
  const x = pasosVisibles(p).find((y) => y.vence);
  if (x && yaAgendado(agendados.map((v) => v.titulo), x)) return 'ya-esta';
  const { regla } = limite;
  if (regla && agendados.some((v) => v.fecha === limite.fecha && v.plazo_dias === regla.dias)) return 'ya-esta';
  return {
    titulo: `${x ? loQueSigue(x).paso : `Vence el plazo: ${p.titulo}`}${limite.porConfirmar ? POR_CONFIRMAR : ''}`,
    fecha: limite.fecha,
    calculado: regla ? { plazo_dias: regla.dias, tipo_dias: regla.tipoDias, norma: regla.norma } : null,
  };
}

/**
 * Lo que se guarda al pasar un paso a «Tareas y plazos». Con una fecha límite
 * por venir, el paso vence ese día. Si ya vencieron todas, el que cumple el
 * plazo queda con la última que venció, la misma del encabezado: nunca con la
 * de hoy, que taparía el vencimiento. Sin fecha que corresponda devuelve
 * `fecha: null` y va como tarea. Lleva la norma solo el paso que cumple el plazo.
 */
export function paraAgendar(x: PasoAMostrar, p: ConPlazo, hoy: string): ParaAgendar | { titulo: string; fecha: null } {
  const fechas = fechasLimite(p, hoy);
  const f = fechas.find((y) => !y.vencida) ?? (x.vence ? fechas.at(-1) : undefined);
  const titulo = loQueSigue(x).paso;
  if (!f) return { titulo, fecha: null };
  if (!x.vence) return { titulo, fecha: f.fecha, calculado: null };
  return {
    titulo: `${titulo}${f.porConfirmar ? POR_CONFIRMAR : ''}`,
    fecha: f.fecha,
    calculado: f.regla ? { plazo_dias: f.regla.dias, tipo_dias: f.regla.tipoDias, norma: f.regla.norma } : null,
  };
}
