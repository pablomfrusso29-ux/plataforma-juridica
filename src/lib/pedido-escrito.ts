// Lo que se le pide a la IA al redactar. El abogado ya validó los problemas y
// eligió el camino: acá se suman las pautas de calidad del estudio, lo que va a
// decir la otra parte y, si el tema tiene un escrito por bloques, sus puntos.
// El servidor guarda hasta 2000 caracteres y sigue mandando sobre las citas.
import { BLOQUES as ALIMENTOS, esDeAlimentos } from './escritos/demanda-alimentos';
import { BLOQUES as CUIDADO, esDeCuidado } from './escritos/demanda-cuidado';
import { BLOQUES as DIVORCIO, esDeDivorcio } from './escritos/demanda-divorcio';
import { COMO_SIEMPRE, dejaReclamosAfuera, lineasDeEleccion, type Eleccion } from './como-se-hace';
import { formatoCorto } from './fechas';
import type { EscritoProblema, FuenteProblema, Problema } from './tipos';

export const LARGO_INDICACIONES = 2000;

const CONTRARIAS = 'Los fallos, dictámenes y doctrina marcados en_contra no los cites ni los nombres: el abogado los ve aparte. Una norma en contra sí se contesta.';
/** Al defenderse se contesta lo que invocó la otra parte. Lo que no invocó, se le avisa al abogado y no se le regala. */
const CONTRARIAS_DEFENSA =
  'Los fallos, dictámenes y doctrina marcados en_contra no los cites ni los nombres: el abogado los ve aparte. Una norma en contra se contesta solo si la otra parte la invoca; si no, va en faltantes.';
/** Lo que firma la administración pesa las dos posiciones: ahí lo contrario se cita. */
const CONTRARIAS_ADMINISTRACION = 'Si una fuente es contraria, citala y explicá por qué se aplica o no.';
const DE_LA_ADMINISTRACION = ['dictamen-juridico', 'proyecto-resolucion', 'providencia'];

const EN_PUNTOS = 'Desarrollá cada argumento en su propio punto, en prosa corrida y sin rótulos: la regla, el hecho que la activa y la consecuencia.';
const CUIDADOS = [
  'Cuidá la competencia, el plazo y la vía. Sumá la prueba de cada hecho, las costas y la reserva del caso federal si es judicial.',
  'Un dato que falta lleva la misma marca en todos lados.',
  'No des por domicilio electrónico un correo personal. Usá el género que surge de los hechos.',
];

const TODO = 'Reclamá todo en este único escrito, sin dejar afuera ningún rubro que surja de los hechos (en lo laboral, también las horas que exceden la jornada legal si los horarios lo muestran).';
/** Cuando el escrito lleva solo algunos de los reclamos del caso. */
const TODO_LO_SUYO = 'De los reclamos que van, no dejes afuera ningún rubro que surja de los hechos.';

const PAUTAS = [
  TODO,
  EN_PUNTOS,
  'Si corresponde al caso, sumá falta de motivación y desproporción de la decisión.',
  CONTRARIAS,
  ...CUIDADOS,
];

const PAUTAS_DEFENSA = [
  'Contestá todo lo que pide la demanda, rubro por rubro, sin nombrar rubros ni derechos que la otra parte no reclamó.',
  EN_PUNTOS,
  CONTRARIAS_DEFENSA,
  ...CUIDADOS,
];

function pautasPara(tipo: string): string[] {
  if (tipo === 'contestacion-demanda') return PAUTAS_DEFENSA;
  return DE_LA_ADMINISTRACION.includes(tipo) ? PAUTAS.map((x) => (x === CONTRARIAS ? CONTRARIAS_ADMINISTRACION : x)) : PAUTAS;
}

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

/** Los fallos y opiniones en contra, para avisarle al abogado sin ponerlos en el escrito. */
export const enContraParaAvisar = <F extends Pick<FuenteProblema, 'clase' | 'posicion' | 'decision'>>(fuentes: F[], tipo: string): F[] =>
  DE_LA_ADMINISTRACION.includes(tipo) ? [] : fuentes.filter((f) => f.posicion === 'en_contra' && f.decision !== 'descartada' && f.clase !== 'Normativa');

export function indicacionesDelEscrito(
  p: Pick<Problema, 'titulo' | 'materia' | 'contraargumentos'>,
  tipo: string,
  /** Lo que eligió y pidió el abogado para este escrito: va primero y nunca se corta por lo demás. */
  eleccion: Eleccion = COMO_SIEMPRE,
  /** Los escritos del problema: lo ya presentado se cuenta como un hecho. Va el título y la fecha, no el texto, que tiene datos personales. */
  escritos: Pick<EscritoProblema, 'titulo' | 'presentado_el'>[] = [],
): string {
  const partes: string[] = [];
  const lugar = () => LARGO_INDICACIONES - partes.join('\n').length - 1;
  partes.push(...lineasDeEleccion(eleccion, tipo));
  const yaSalieron = escritos.filter((e) => e.presentado_el).slice(0, 2);
  if (yaSalieron.length)
    partes.push(`Ya se presentó o envió, contalo como un hecho con su fecha: ${yaSalieron.map((e) => `«${corto(e.titulo, 180)}», el ${formatoCorto(e.presentado_el)}`).join('; ')}. No afirmes que se recibió ni qué contestaron si no surge de los hechos.`);
  const parcial = dejaReclamosAfuera(eleccion, tipo);
  partes.push(...hasta(pautasPara(tipo).map((x) => (parcial && x === TODO ? TODO_LO_SUYO : x)), lugar()));
  const contra = p.contraargumentos.slice(0, 2).map((c) => `Anticipá y contestá, sin exagerarlo: ${corto(c.argumento, 160)} Respuesta: ${corto(c.respuesta ?? '', 260)}`);
  partes.push(...hasta(contra, lugar()));
  // Los puntos del tema salen de lo que va en este escrito, no de todo el caso.
  const deQue = parcial ? { titulo: eleccion.reclamos!.van.join(', '), materia: null } : p;
  const tema = tipo === 'demanda' ? TEMAS.find((t) => t.corresponde(deQue)) : undefined;
  if (tema && lugar() > 200) {
    const inicio = 'Puntos habituales de este tema (solo los que surjan de los hechos): ';
    const van = hasta(tema.bloques.map((b) => `${b.titulo};`), lugar() - inicio.length);
    if (van.length) partes.push(inicio + van.join(' '));
  }
  return partes.join('\n');
}
