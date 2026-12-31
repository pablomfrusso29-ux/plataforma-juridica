// Desde cuándo corre una notificación electrónica, según la regla de cada
// justicia. Sin IA: el abogado dice qué día quedó disponible y la app cuenta.
import { esDiaHabil, fechaLarga, sumar, type JurisdiccionConPlazos } from '../plazos';

/** Qué es la fecha que se cargó: el día en que quedó disponible o el día en que ya se tiene por notificada. */
export type QueFecha = 'disponible' | 'notificada';

type ReglaElectronica = {
  norma: string;
  /** Con «mismo día», disponible y notificada son la misma fecha: no se pregunta cuál es. */
  mismoDia: boolean;
  cuando: (disponible: string) => string;
  regla: string;
};

const habil = (d: string, j: JurisdiccionConPlazos) => esDiaHabil(d, 'habiles_judiciales', j);

/** El primer martes o viernes posterior o, si es inhábil, el siguiente día hábil. */
function martesOViernes(disponible: string): string {
  let d = sumar(disponible, 1);
  while (![2, 5].includes(new Date(`${d}T00:00:00Z`).getUTCDay())) d = sumar(d, 1);
  while (!habil(d, 'pba')) d = sumar(d, 1);
  return d;
}

function tercerDiaHabil(disponible: string): string {
  let d = disponible;
  for (let n = 0; n < 3; ) {
    d = sumar(d, 1);
    if (habil(d, 'cordoba')) n++;
  }
  return d;
}

/** Leídas el 31/12/2026; la de Tierra del Fuego, del PDF de la acordada. La que no está (la justicia de la Ciudad) solo lleva un aviso. */
const REGLAS: Partial<Record<JurisdiccionConPlazos, ReglaElectronica>> = {
  tdf: {
    norma: 'Acordada STJ Tierra del Fuego 27/2020, Anexo I, art. 21',
    mismoDia: true,
    cuando: (d) => d,
    regla: 'se tiene por notificada cuando queda disponible en Kayén, aunque no la hayas abierto',
  },
  nacion: {
    norma: 'Acordada CSJN 31/2011',
    mismoDia: true,
    cuando: (d) => d,
    regla: 'se tiene por notificada cuando queda disponible en la cuenta de destino',
  },
  mendoza: {
    norma: 'Acordada SCJ Mendoza 21.149, Anexo I, punto 3',
    mismoDia: true,
    cuando: (d) => d,
    regla: 'se tiene por notificada el día en que queda disponible en el sistema',
  },
  pba: {
    norma: 'Acuerdo SCBA 4013, Anexo I, art. 13',
    mismoDia: false,
    cuando: martesOViernes,
    regla: 'se tiene por notificada el martes o viernes siguiente al día en que quedó disponible, o el día hábil que sigue',
  },
  cordoba: {
    norma: 'Acuerdo Reglamentario TSJ 1103',
    mismoDia: false,
    cuando: tercerDiaHabil,
    regla: 'se tiene por notificada cuando pasan tres días hábiles desde que quedó disponible',
  },
};

/** Lo que cambia la fecha y hay que mirar en cada caso. */
const CUIDADO: Partial<Record<JurisdiccionConPlazos, string>> = {
  tdf: 'Esa acordada no se aplica a los concursos y quiebras ni a los recursos del art. 38 de la Ley 962 (sanciones de Defensa del Consumidor), art. 10 de la Ley 90, art. 15 de la Ley 798, art. 142 de la Ley 887 y sus concordantes (punto 1.º). Si es uno de esos, verificá desde cuándo corre.',
  pba: 'Si la providencia dice que es urgente, vale el día en que quedó disponible: elegí «Ya es la de notificación».',
  cordoba: 'Si antes retiraste el expediente o te diste por notificado, el plazo corre desde ese día: elegí «Ya es la de notificación» y poné esa fecha.',
};

/** La Acordada 27/2020 deja afuera los concursos y quiebras (punto 1.º): ahí no se afirma nada. */
const SIN_REGLA_TDF = /\b(concurso (preventivo|especial|civil|comercial)|quiebra)\b/i;
export const AVISO_CONCURSO =
  'Notificación electrónica: la Acordada STJ Tierra del Fuego 27/2020 no se aplica a los concursos y quiebras (punto 1.º). Verificá desde cuándo corre antes de tomar esta fecha.';

/** La app sabe cuándo se tiene por hecha la notificación electrónica en esa justicia. */
export const tieneReglaElectronica = (j: JurisdiccionConPlazos): boolean => !!REGLAS[j];

/** Hay que preguntar qué es la fecha: en esa justicia no da lo mismo. */
export const preguntaQueFecha = (j: JurisdiccionConPlazos): boolean => REGLAS[j]?.mismoDia === false;

/** Desde qué día corre el plazo, o qué falta para saberlo. `aviso` explica la cuenta. */
export function desdeCuandoCorre(e: {
  jurisdiccion: JurisdiccionConPlazos;
  fecha: string | null;
  electronica: boolean;
  queFecha: QueFecha | null;
  hoy: string;
  caratula?: string;
}): { falta: string } | { fecha: string; avisos: string[] } {
  if (!e.fecha) return { falta: 'Escribí la fecha de notificación como dd/mm/aaaa.' };
  const r = e.electronica ? REGLAS[e.jurisdiccion] : undefined;
  if (r && !r.mismoDia && !e.queFecha) return { falta: 'Decí si esa fecha es la del día en que quedó disponible o la de notificación.' };
  const calcula = !!r && (r.mismoDia || e.queFecha === 'disponible');
  // En Buenos Aires y Córdoba la notificación se puede cumplir unos días después de hoy.
  if (e.fecha > e.hoy && !(r && !r.mismoDia && e.queFecha === 'notificada')) return { falta: 'La fecha no puede ser posterior a hoy.' };
  if (r && e.jurisdiccion === 'tdf' && SIN_REGLA_TDF.test(e.caratula ?? '')) return { fecha: e.fecha, avisos: [AVISO_CONCURSO] };
  if (!calcula) return { fecha: e.fecha, avisos: [] };
  const fecha = r.cuando(e.fecha);
  return {
    fecha,
    avisos: [`Notificación electrónica: ${r.regla} (${r.norma}). Se contó desde el ${fechaLarga(fecha)}.`, ...(CUIDADO[e.jurisdiccion] ? [CUIDADO[e.jurisdiccion]!] : [])],
  };
}

/** Los avisos del régimen que piden calcular a mano lo que acá ya se resolvió. */
export const sinAvisoElectronico = (avisos: string[]) => avisos.filter((a) => !/^Si la notificación fue (electrónica|por cédula electrónica)/.test(a));

/** El plazo que menciona la cédula, en días: «cinco (5) días» → 5. Null si no se entiende o hay más de uno. */
export function diasEscritos(texto: string): number | null {
  const NUMEROS: Record<string, number> = {
    un: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, doce: 12, quince: 15,
    dieciocho: 18, veinte: 20, treinta: 30, cuarenta: 40, sesenta: 60, noventa: 90,
  };
  const hallados = [...texto.toLowerCase().matchAll(/(\d+|[a-zé]+)\s*(?:\((\d+|[a-zé]+)\))?\s*d[ií]as?\b/g)].flatMap((m) =>
    [m[1], m[2]].flatMap((x) => (x ? [/^\d+$/.test(x) ? Number(x) : NUMEROS[x]] : [])).filter((n) => n !== undefined),
  );
  const distintos = [...new Set(hallados)];
  return distintos.length === 1 ? distintos[0] : null;
}
