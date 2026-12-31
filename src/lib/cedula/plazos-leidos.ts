// Los plazos que fija un mismo acto: lo que leyó la IA, controlado, y cómo se
// agenda cada uno. Sin IA ni Supabase. Nada se agenda sin que el abogado lo
// confirme, y un plazo que no se entendió se muestra igual y hay que resolverlo.
import type { PlazoIA } from '../../../supabase/functions/_shared/plazos-leidos';

import { aISO, desdeISO } from '../plazos/fechas';
import { calcularPlazo, NOMBRE_TIPO_DIAS, proximoDiaHabil, type ResultadoPlazo, type TipoDias } from '../plazos';
import { buscarPlazo, normaDelRegimen, type Regimen, type ReglaRegimen } from '../plazos/regimenes';
import { normalizar } from '../tesauro';
import type { RolParte } from '../tipos';

export type Obligado = 'actora' | 'demandada' | 'tercero' | 'tribunal' | 'todas';
/** Quién lo cumple, visto desde el estudio. */
export type ParteDelPlazo = 'mia' | 'contraria' | 'otro';

export type PlazoLeido = {
  id: string;
  texto: string;
  queHacer: string;
  /** Null si es una fecha, está en horas o en meses, o no se entendió. */
  dias: number | null;
  corridos: boolean;
  /** Cómo lo dice, si no se puede contar en días: «48 horas». */
  comoLoDice: string | null;
  /** El día que fija el acto: una audiencia o una fecha límite. */
  fecha: string | null;
  obligado: Obligado | null;
  quien: string;
  normaCitada: string;
  /** Corre desde la notificación que se está cargando. */
  desdeEsta: boolean;
  /** Si corre desde otro acto, cuál es. */
  desdeQue: string;
  reglaId: string | null;
};

const txt = (v: unknown, max = 600) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const OBLIGADOS: Obligado[] = ['actora', 'demandada', 'tercero', 'tribunal', 'todas'];
const MAX_PLAZOS = 20;

function fechaValida(v: string): string | null {
  return /^\d{4}-\d{2}-\d{2}$/.test(v) && aISO(desdeISO(v)) === v ? v : null;
}

/** Lo que devolvió la IA. Lo que no cierra queda vacío, para que se complete; el plazo no se descarta. */
export function leerPlazos(ia: PlazoIA[] | undefined): PlazoLeido[] {
  if (!Array.isArray(ia)) return [];
  return ia.slice(0, MAX_PLAZOS).map((p, i) => {
    const n = Number.isInteger(p.dias) && p.dias >= 1 && p.dias <= 365 ? p.dias : null;
    const enDias = p.unidad === 'dias' || p.unidad === 'dias_corridos';
    const otroActo = p.corre_desde !== 'esta_notificacion';
    return {
      id: String(i),
      texto: txt(p.texto),
      queHacer: txt(p.que_hacer, 160).replace(/\.$/, ''),
      dias: enDias ? n : null,
      corridos: p.unidad === 'dias_corridos',
      comoLoDice: n && (p.unidad === 'horas' || p.unidad === 'meses') ? `${n} ${p.unidad}` : null,
      fecha: p.unidad === 'fecha' ? fechaValida(txt(p.fecha)) : null,
      obligado: OBLIGADOS.find((o) => o === p.obligado) ?? null,
      quien: txt(p.quien, 120),
      normaCitada: txt(p.norma_citada, 120),
      desdeEsta: !otroActo,
      desdeQue: otroActo ? txt(p.corre_desde_texto, 160).replace(/\.$/, '') : '',
      reglaId: buscarPlazo(txt(p.regla_id)) ? txt(p.regla_id) : null,
    };
  });
}

// --- Los que no están en la lista ----------------------------------------------

const NUMEROS: Record<string, number> = {
  un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, doce: 12, quince: 15, dieciocho: 18,
  veinte: 20, veinticuatro: 24, treinta: 30, cuarenta: 40, 'cuarenta y ocho': 48, sesenta: 60, setenta: 70, noventa: 90,
};
const EN_LETRAS = Object.keys(NUMEROS).sort((a, b) => b.length - a.length).join('|');
// «tres (3) días», «48 horas». «A los 3 días del mes de…» es una fecha.
const MENCION = new RegExp(`(?<![a-z0-9/.-])(${EN_LETRAS}|\\d{1,3})\\s*(?:\\(\\s*(${EN_LETRAS}|\\d{1,3})\\s*\\)\\s*)?(dias?|horas?|hs)\\b(?!\\s+del\\s+mes)`, 'g');

const limpio = (t: string) => t.normalize('NFC').replace(/["“”«»]/g, '').replace(/\s+/g, ' ').trim();
const plano = (t: string) => normalizar(limpio(t));
const valor = (v: string) => NUMEROS[v] ?? Number(v);

// El punto de «art.» o «inc.» no termina la oración.
const FIN_DE_ORACION = /(?<!\b(?:arts?|incs?|ap|dra?|sra?|nro|exptes?|cod))\. /g;

/** Los plazos que nombra un texto, con las palabras que los rodean. */
export function plazosNombrados(texto: string): { n: number; enDias: boolean; frase: string }[] {
  const original = limpio(texto);
  const t = normalizar(original);
  // Sin acentos mide lo mismo, así que la frase se copia del original.
  const visible = t.length === original.length ? original : t;
  return [...t.matchAll(MENCION)].map((m) => {
    const fin = m.index + m[0].length;
    const puntos = [...t.matchAll(FIN_DE_ORACION)].map((x) => x.index);
    const desde = Math.max((puntos.findLast((x) => x < m.index) ?? -1) + 1, m.index - 160, 0);
    const punto = puntos.find((x) => x >= fin) ?? -1;
    const hasta = Math.min(punto < 0 ? t.length : punto + 1, fin + 100);
    return { n: valor(/^\d/.test(m[2] ?? '') ? m[2] : m[1]), enDias: m[3].startsWith('dia'), frase: visible.slice(desde, hasta).trim() };
  });
}

/**
 * Suma los plazos que el texto nombra y la IA no puso en la lista. Pueden no ser
 * uno más (una norma transcripta, por ejemplo): por eso se muestran para revisar.
 * `completo`: es el texto entero, y cada mención cuenta una vez. Si son
 * resúmenes de la cédula, la misma mención puede repetirse.
 */
export function conLosQueFaltan(leidos: PlazoLeido[], textos: string[], completo = false): PlazoLeido[] {
  let resto = limpio(textos.filter(Boolean).map((t) => (/[.;:]\s*$/.test(t) ? t : `${t}.`)).join('\n'));
  const sinUbicar: number[] = [];
  for (const p of leidos) {
    const cita = plano(p.texto);
    const i = completo && cita ? normalizar(resto).indexOf(cita) : -1;
    if (i >= 0) resto = `${resto.slice(0, i)} ${resto.slice(i + cita.length)}`;
    else sinUbicar.push(...(p.dias ? [p.dias] : []), ...plazosNombrados(p.texto).map((x) => x.n), ...(p.comoLoDice ? [parseInt(p.comoLoDice, 10)] : []));
  }
  const vistos = new Set<string>();
  const nuevos: PlazoLeido[] = [];
  for (const m of plazosNombrados(resto)) {
    const i = sinUbicar.indexOf(m.n);
    if (i >= 0) {
      if (completo) sinUbicar.splice(i, 1);
      continue;
    }
    const clave = `${m.n} ${m.enDias}`;
    if (!completo && vistos.has(clave)) continue;
    vistos.add(clave);
    nuevos.push({
      id: `falta-${nuevos.length}`, texto: m.frase, queHacer: '', dias: m.enDias ? m.n : null, corridos: false, comoLoDice: m.enDias ? null : `${m.n} horas`, fecha: null,
      obligado: null, quien: '', normaCitada: '', desdeEsta: true, desdeQue: '', reglaId: null,
    });
  }
  // Una versión anterior del servidor no manda la lista: con un solo plazo no hay nada que revisar.
  return leidos.length || nuevos.length > 1 ? [...leidos, ...nuevos] : [];
}

/** El que la app encontró por su cuenta, y puede no ser otro plazo. */
export const esDeControl = (p: PlazoLeido) => p.id.startsWith('falta-');

// --- Cómo se agenda ------------------------------------------------------------

/** Lo que completa o corrige el abogado. Las fechas, en ISO. */
export type RespuestaPlazo = {
  queHacer: string;
  parte: ParteDelPlazo | null;
  dias: number | null;
  /** Desde cuándo corre, si no es desde esta notificación. */
  desde: string | null;
  /** El día que vence, si no se cuenta en días. */
  fecha: string | null;
  /** «despues»: todavía no se sabe desde cuándo corre, y queda como tarea averiguarlo. */
  decision: 'agendar' | 'despues' | 'no' | null;
};

/** De quién es, si el papel del cliente en el juicio alcanza para saberlo. */
export function parteDe(p: Pick<PlazoLeido, 'obligado'>, rol: RolParte | null): ParteDelPlazo | null {
  if (p.obligado === 'todas') return 'mia';
  if (p.obligado === 'tribunal') return 'otro';
  if (p.obligado === 'tercero') return rol === 'tercero' ? null : rol ? 'otro' : null;
  if (!p.obligado || (rol !== 'actora' && rol !== 'demandada')) return null;
  return p.obligado === rol ? 'mia' : 'contraria';
}

export type PlazoAgendable = {
  id: string;
  /** Con quién lo cumple, si no es la parte del abogado. */
  titulo: string;
  fecha: string;
  parte: ParteDelPlazo;
  plazo_dias: number | null;
  tipo_dias: TipoDias | null;
  norma: string | null;
  cuenta: string;
  /** Desde qué día se contó. */
  desde: string | null;
  resultado: ResultadoPlazo | null;
  regla: ReglaRegimen | null;
  avisos: string[];
};

const tituloDe = (que: string, parte: ParteDelPlazo, quien: string) =>
  (parte === 'mia' ? que : `${que} (lo cumple ${quien || (parte === 'contraria' ? 'la contraria' : 'otro')})`).slice(0, 200);

/** Cuándo vence, qué tarea queda o qué falta para saberlo. Null: no se agenda. */
export function resolverPlazo(
  p: PlazoLeido,
  r: RespuestaPlazo,
  c: { regimen: Regimen | null; notificacion: string | null; hoy: string },
): { falta: string } | { tarea: string } | { plazo: PlazoAgendable } | null {
  const que = r.queHacer.trim();
  const nombre = que ? `«${que}»` : 'el plazo sin nombre';
  if (r.decision === 'no') return null;
  if (!r.decision) return { falta: `Confirmá ${nombre}.` };
  if (!que) return { falta: 'Escribí qué hay que hacer en el plazo sin nombre, o marcá que no va.' };
  if (r.decision === 'despues') return { tarea: `Averiguar desde cuándo corre: ${que}${r.dias ? ` (${r.dias} días)` : ''}`.slice(0, 200) };
  if (!r.parte) return { falta: `Decí quién cumple ${nombre}.` };
  const titulo = tituloDe(que, r.parte, p.quien);

  if (r.dias === null) {
    if (!r.fecha) return { falta: `Escribí los días o el día en que vence ${nombre}.` };
    return {
      plazo: { id: p.id, titulo, fecha: r.fecha, parte: r.parte, plazo_dias: null, tipo_dias: null, norma: null, cuenta: p.fecha === r.fecha ? 'Fecha que fija el tribunal.' : 'Fecha que pusiste vos.', desde: null, resultado: null, regla: null, avisos: [] },
    };
  }
  if (!Number.isInteger(r.dias) || r.dias < 1 || r.dias > 365) return { falta: `Los días de ${nombre} tienen que ser un número entre 1 y 365.` };
  if (!c.regimen) return { falta: `La app no tiene los plazos de esa provincia: poné el día en que vence ${nombre}.` };
  // El plazo cargado vale solo si es de esa justicia.
  const hallada = p.reglaId ? buscarPlazo(p.reglaId) : null;
  const regla = hallada && hallada.regimen.jurisdiccion === c.regimen.jurisdiccion ? hallada.regla : null;
  if (regla?.desde.startsWith('que se dicta') && !r.desde) return { falta: `${nombre[0].toUpperCase()}${nombre.slice(1)} corre desde que se dictó la resolución: poné ese día.` };
  const desde = r.desde ?? (p.desdeEsta ? c.notificacion : null);
  if (!desde) return { falta: p.desdeEsta ? 'Poné la fecha de notificación.' : `Poné desde cuándo corre ${nombre}.` };
  if (desde > c.hoy && !(p.desdeEsta && !r.desde)) return { falta: `El día desde el que corre ${nombre} no puede ser posterior a hoy.` };

  const regimen = regla ? hallada!.regimen : c.regimen;
  const tipoDias: TipoDias = p.corridos ? 'corridos' : (regla?.tipoDias ?? regimen.tipoDias);
  const resultado = calcularPlazo({ notificacion: desde, dias: r.dias, regimen, tipoDias });
  const deLaNorma = regla?.dias === r.dias && !p.corridos;
  return {
    plazo: {
      id: p.id,
      titulo,
      fecha: resultado.vencimiento,
      parte: r.parte,
      plazo_dias: r.dias,
      tipo_dias: tipoDias,
      norma: deLaNorma ? normaDelRegimen(regimen, regla) : `Plazo que fija el tribunal${p.normaCitada ? `, que cita: ${p.normaCitada}` : ''}. Cómputo: ${regimen.computo.norma}`,
      cuenta: `${r.dias} ${NOMBRE_TIPO_DIAS[tipoDias]}.`,
      desde,
      resultado,
      regla: deLaNorma ? regla : null,
      avisos: [
        ...(regla && !deLaNorma ? [`Se contaron ${r.dias} días. La norma da ${regla.dias} (${regla.fuente.norma}).`] : []),
        ...(deLaNorma && regla?.nota ? [regla.nota] : []),
      ],
    },
  };
}

/** El que vence antes, primero. */
export const enOrden = (l: PlazoAgendable[]) => [...l].sort((a, b) => a.fecha.localeCompare(b.fecha));

/** Para confirmar: primero los más cortos. No cambia mientras se completan las fechas. */
export const paraConfirmar = (l: PlazoLeido[]) =>
  [...l].sort((a, b) => Number(esDeControl(a)) - Number(esDeControl(b)) || (a.dias ?? 0) - (b.dias ?? 0));

/** En el contencioso de Tierra del Fuego, el plazo para contestar no empieza con el pedido de los expedientes. */
export const AVISO_TODAVIA_NO_CONTESTA =
  'Acá todavía no corre el plazo para contestar la demanda. El tribunal primero pide los expedientes administrativos y decide si admite el proceso; recién ahí da el traslado, por 30 días en el ordinario (Ley 133, arts. 29, 30 y 33).';
export const todaviaNoContesta = (l: PlazoLeido[]) =>
  l.some((p) => p.reglaId === 'ca-expedientes-administrativos') && !l.some((p) => p.reglaId?.startsWith('ca-contestacion'));

/** El próximo día de semana que no es feriado, sin pasarse del vencimiento. */
export function manana(hoy: string, tope: string | null, regimen: Regimen | null): string {
  const d = proximoDiaHabil(hoy, 'habiles_administrativos', regimen?.jurisdiccion);
  return tope && tope < d ? (tope < hoy ? hoy : tope) : d;
}
