// El camino corto de un caso: una sola tarea por pantalla, desde lo que contó el
// cliente hasta los escritos. Acá se decide qué pantalla toca según cómo está el
// caso; nada se guarda. Todo lo demás está en «Todo el caso» (los cinco pasos).
import { claseDe, separarPreguntas } from '../../supabase/functions/_shared/preguntas';

import { preguntasDecisivas } from './clases-preguntas';
import { esPreguntaDeGastos } from './gastos-del-hijo';
import type { EstadoFaltaSaber } from './respuestas';
import type { Problema } from './tipos';

export type Pantalla = { id: string; tipo: 'relato' | 'entendi' | 'gana' | 'gasta' | 'pregunta' | 'analizando' | 'montos' | 'plan' | 'listo'; pregunta?: string; hecha: boolean };

export const ETAPAS = ['Contar', 'Decidir', 'Bajar'] as const;
export const etapaDe = (t: Pantalla['tipo']): number => (t === 'relato' || t === 'entendi' ? 0 : t === 'listo' ? 2 : 1);

/** Más que esto cansa: el resto queda en «Todo el caso» y en el mensaje al cliente. */
const MAXIMO_PREGUNTAS = 3;

const llano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Si la pregunta es solo cuánto gana la otra parte: se contesta con un número y sirve para la cuota. */
export function preguntaLoQueGana(pregunta: string, contraparte: string | null | undefined): boolean {
  const t = llano(pregunta);
  if (!/^¿?\s*(cuanto (gana|cobra)|cuales? (es|son) (el|los) (ingresos?|sueldo))\b/.test(t) || /\b(y|o|ademas|desde|cuando)\b/.test(t)) return false;
  const nombre = llano(contraparte ?? '').split(/\s+/)[0];
  return /\b(papa|mama|padre|madre|otra parte|demandad[oa]|ex|el|ella) *\??$|\b(papa|mama|padre|madre|otra parte|demandad[oa]|progenitora?)\b/.test(t) || (nombre.length > 2 && t.includes(nombre));
}

/**
 * Qué se pregunta en el camino corto, de a una: las que pueden cambiar la decisión
 * y las claves. Las que ya se vieron quedan en su lugar, para poder volver.
 */
export function preguntasDelCamino(
  p: Pick<Problema, 'preguntas' | 'clases_preguntas' | 'contraparte'>,
  estado: Pick<EstadoFaltaSaber, 'pendientes' | 'respondidas'>,
  vistas: string[],
  conPlata: boolean,
): { pregunta: string; hecha: boolean }[] {
  const conNumero = (q: string) => conPlata && (esPreguntaDeGastos(q) || preguntaLoQueGana(q, p.contraparte));
  const pendiente = (q: string) => estado.pendientes.includes(q) && !vistas.includes(q) && !conNumero(q);
  const decisivas = preguntasDecisivas(p, estado).map((d) => d.pregunta).filter(pendiente);
  const claves = separarPreguntas(p.preguntas).filter((q) => {
    const c = claseDe(p.clases_preguntas ?? [], q);
    // Sin clase todavía no se sabe cuánto importa: se pregunta, hasta el máximo.
    return pendiente(q) && !decisivas.includes(q) && (!c || (c.clave && c.quien !== 'papel'));
  });
  // Al volver a entrar al caso no queda ninguna vista, pero las contestadas cuentan igual.
  const contestadas = estado.respondidas.filter((x) => !vistas.includes(x.pregunta)).length;
  const nuevas = [...decisivas, ...claves.slice(0, Math.max(0, MAXIMO_PREGUNTAS - vistas.length - contestadas - decisivas.length))];
  return [...vistas.map((pregunta) => ({ pregunta, hecha: true })), ...nuevas.map((pregunta) => ({ pregunta, hecha: false }))];
}

export type Situacion = {
  hayProblemas: boolean;
  /** Validado y con el análisis pedido. */
  confirmado: boolean;
  /** Los números de la cuota: null si el caso no lleva. */
  gana: { hecha: boolean } | null;
  gasta: { hecha: boolean } | null;
  preguntas: { pregunta: string; hecha: boolean }[];
  /** El análisis terminó. */
  listo: boolean;
  /** `sinAnalisis`: se pueden elegir antes de que termine el análisis. */
  montos: { hecha: boolean; sinAnalisis: boolean } | null;
  hayEscritos: boolean;
};

/** Las pantallas del caso, en orden. Las que dependen del análisis aparecen recién con él. */
export function pantallasDelCamino(s: Situacion): Pantalla[] {
  const contar: Pantalla[] = [
    { id: 'relato', tipo: 'relato', hecha: s.hayProblemas },
    ...(s.hayProblemas ? [{ id: 'entendi', tipo: 'entendi' as const, hecha: s.confirmado }] : []),
  ];
  if (!s.hayProblemas || !s.confirmado) return contar;
  const ya = s.hayEscritos;
  const montos: Pantalla[] = s.montos ? [{ id: 'montos', tipo: 'montos', hecha: ya || s.montos.hecha }] : [];
  return [
    ...contar,
    ...(s.gana ? [{ id: 'gana', tipo: 'gana' as const, hecha: ya || s.gana.hecha }] : []),
    ...(s.gasta ? [{ id: 'gasta', tipo: 'gasta' as const, hecha: ya || s.gasta.hecha }] : []),
    ...s.preguntas.map((x) => ({ id: `pregunta:${x.pregunta}`, tipo: 'pregunta' as const, pregunta: x.pregunta, hecha: ya || x.hecha })),
    ...(s.montos?.sinAnalisis ? montos : []),
    ...(s.listo ? [] : [{ id: 'analizando', tipo: 'analizando' as const, hecha: false }]),
    ...(s.listo && !s.montos?.sinAnalisis ? montos : []),
    ...(s.listo ? [{ id: 'plan', tipo: 'plan' as const, hecha: ya }] : []),
    ...(ya ? [{ id: 'listo', tipo: 'listo' as const, hecha: false }] : []),
  ];
}

/** La que eligió el abogado al volver o, si no, la primera sin hacer. */
export const pantallaActual = (pantallas: Pantalla[], elegida: string | null): Pantalla =>
  pantallas.find((x) => x.id === elegida) ?? pantallas.find((x) => !x.hecha) ?? pantallas[pantallas.length - 1];

/** «Pregunta 2 de 3», contando también las de plata. */
export function lugarDeLaPregunta(pantallas: Pantalla[], id: string): string | null {
  const todas = pantallas.filter((x) => x.tipo === 'gana' || x.tipo === 'gasta' || x.tipo === 'pregunta');
  const i = todas.findIndex((x) => x.id === id);
  return i < 0 || todas.length < 2 ? null : `Pregunta ${i + 1} de ${todas.length}`;
}

/** Si el relato ya trae plata, conviene que la IA la lea antes de preguntarla. */
export const hablaDePlata = (relato: string): boolean => /\b(gana|cobra|sueldo|ingresos?|gast\w+)\b[^.\n]{0,80}(\d{3}|\d+ (mil|millon))/.test(llano(relato));

/** «8000000» → «8.000.000», mientras se escribe. */
export const conPuntos = (t: string): string => {
  const d = t.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 12);
  return d.replace(/\B(?=(\d{3})+$)/g, '.');
};

/** «el hijo», «la hija» o «los hijos», según lo que dice el caso. */
export function comoDecirHijos(p: Pick<Problema, 'titulo' | 'hechos'> | null | undefined): 'el hijo' | 'la hija' | 'los hijos' {
  const t = llano(`${p?.titulo ?? ''} ${p?.hechos ?? ''}`);
  if (/\b(hijos|hijas)\b/.test(t)) return 'los hijos';
  const hijo = /\bhijo\b/.test(t);
  const hija = /\bhija\b/.test(t);
  return hijo === hija ? 'los hijos' : hijo ? 'el hijo' : 'la hija';
}

/** Junta nombres en una frase: «Alimentos, uso de la vivienda y reembolso». */
export function enFrase(nombres: string[]): string {
  const xs = nombres.map((n, i) => (i && /^.[a-záéíóú]/.test(n) ? n.charAt(0).toLowerCase() + n.slice(1) : n));
  return xs.length < 2 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`;
}

export type PasoDelEscrito = 'completar' | 'ajustando' | 'ajustar' | 'decidir' | 'bajar';

/**
 * Qué toca con los escritos ya redactados, de a una cosa. Primero lo que la IA ya
 * propuso, porque es sobre el texto de ahora; después lo que falta, y al final bajar.
 */
export function pasoDelEscrito(s: { ajustando: boolean; porDecidir: number; faltan: string[]; porAjustar: number }, dejado: { directo: boolean; sinDato: string[]; sinAjustar: boolean }): PasoDelEscrito {
  if (dejado.directo) return 'bajar';
  if (s.ajustando) return 'ajustando';
  if (s.porDecidir > 0) return 'decidir';
  if (s.faltan.some((x) => !dejado.sinDato.includes(x))) return 'completar';
  if (s.porAjustar > 0 && !dejado.sinAjustar) return 'ajustar';
  return 'bajar';
}
