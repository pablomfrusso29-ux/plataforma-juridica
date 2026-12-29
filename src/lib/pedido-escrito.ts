// Lo que se le pide a la IA al redactar. El abogado ya validó los problemas y
// eligió el camino: acá se suman las pautas de calidad del estudio, lo que va a
// decir la otra parte y, si el tema tiene un escrito por bloques, sus puntos.
// El servidor guarda hasta 2000 caracteres y sigue mandando sobre las citas.
import { BLOQUES as ALIMENTOS, esDeAlimentos } from './escritos/demanda-alimentos';
import { BLOQUES as CUIDADO, esDeCuidado } from './escritos/demanda-cuidado';
import { BLOQUES as DIVORCIO, esDeDivorcio } from './escritos/demanda-divorcio';
import type { Problema } from './tipos';

export const LARGO_INDICACIONES = 2000;

const PAUTAS = [
  'Reclamá todo en este único escrito, sin dejar afuera ningún rubro que surja de los hechos (en lo laboral, también las horas que exceden la jornada legal si los horarios lo muestran).',
  'Desarrollá cada argumento en su propio punto: la regla, el hecho del caso que la activa y la consecuencia.',
  'Si corresponde al caso, incluí también falta de motivación y desproporción de la decisión que se ataca.',
  'Si una fuente es contraria, citala y distinguila; no la ocultes.',
  'Cuidá la competencia, el plazo y la vía. Sumá la prueba de cada hecho, las costas y la reserva del caso federal si es judicial.',
  'Un dato que falta se marca una sola vez, la primera; después referite a él sin repetir la marca.',
  'No des por domicilio electrónico un correo personal. Usá el género que surge de los hechos.',
];

const TEMAS = [
  { corresponde: esDeAlimentos, bloques: ALIMENTOS },
  { corresponde: esDeCuidado, bloques: CUIDADO },
  { corresponde: esDeDivorcio, bloques: DIVORCIO },
];

const corto = (t: string, n: number) => {
  const x = t.trim().replace(/\s+/g, ' ');
  return x.length > n ? `${x.slice(0, n).replace(/\s\S*$/, '')}…` : x;
};

/** Suma las líneas enteras que entran; la que no entra se deja afuera. */
function hasta(lineas: string[], lugar: number): string[] {
  const van: string[] = [];
  let largo = 0;
  for (const l of lineas) {
    if (largo + l.length + 1 > lugar) break;
    van.push(l);
    largo += l.length + 1;
  }
  return van;
}

export function indicacionesDelEscrito(
  p: Pick<Problema, 'titulo' | 'materia' | 'contraargumentos'>,
  tipo: string,
  /** Lo que pidió el abogado para este escrito: va primero y nunca se corta por lo demás. */
  propias = '',
): string {
  const partes: string[] = [];
  const lugar = () => LARGO_INDICACIONES - partes.join('\n').length - 1;
  if (propias.trim()) partes.push(corto(propias, 700));
  partes.push(...hasta(PAUTAS, lugar()));
  const contra = p.contraargumentos.slice(0, 2).map((c) => `Anticipá y contestá, sin exagerarlo: ${corto(c.argumento, 160)} Respuesta: ${corto(c.respuesta ?? '', 260)}`);
  partes.push(...hasta(contra, lugar()));
  const tema = tipo === 'demanda' ? TEMAS.find((t) => t.corresponde(p)) : undefined;
  if (tema && lugar() > 200) {
    const inicio = 'Puntos habituales de este tema (solo los que surjan de los hechos): ';
    const van = hasta(tema.bloques.map((b) => `${b.titulo};`), lugar() - inicio.length);
    if (van.length) partes.push(inicio + van.join(' '));
  }
  return partes.join('\n');
}
