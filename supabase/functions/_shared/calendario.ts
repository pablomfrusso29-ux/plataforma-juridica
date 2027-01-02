/**
 * Calendario de días inhábiles: feriados nacionales para todos y, por
 * jurisdicción, feriados provinciales y ferias judiciales. Sin jurisdicción se
 * usa Tierra del Fuego. Los datos de las demás están en `calendarios-otras.ts`.
 *
 * Cada día y cada feria lleva la norma que lo funda y un enlace a la fuente.
 * Lo que todavía no está definido o no pudimos verificar NO se inventa: el
 * motor lo informa como aviso (ver `avisosDeCobertura`).
 *
 * Para actualizar: sumar cada año los días con fines turísticos (art. 7 Ley
 * 27.399), los traslados de feriados que caigan en fin de semana (Decreto
 * 614/2025) y las ferias judiciales que fije cada superior tribunal.
 */

import { diasDeOtraJurisdiccion, feriasDeOtraJurisdiccion } from './calendarios-otras.ts';
import { diaSemana, domingoDePascua, fecha, sumar } from './calendario-fechas.ts';

/** Las de `expedientes.jurisdiccion`, sin «otra»: igual que en src/lib/plazos/jurisdicciones.ts. */
export type JurisdiccionConPlazos = 'tdf' | 'nacion' | 'caba' | 'pba' | 'cordoba' | 'mendoza';

export type Fuente = {
  /** Cita corta de la norma, p. ej. "Ley 27.399, art. 1". */
  norma: string;
  url: string;
  /** false cuando el enlace no es el texto oficial (falta cotejarlo). */
  oficial: boolean;
};

export type DiaEspecial = {
  fecha: string;
  nombre: string;
  /**
   * feriado: inhábil para plazos judiciales y administrativos.
   * no_laborable: no se cuenta como inhábil (criterio prudente) pero se avisa,
   * porque el Superior Tribunal o la Administración pueden declararlo inhábil.
   */
  tipo: 'feriado' | 'no_laborable';
  /** judicial: lo declaró solo la justicia; no rige para plazos administrativos. */
  alcance: 'nacional' | 'provincial' | 'judicial';
  fuente: Fuente;
  /** La fecha original, si la ley lo pasó a un lunes. */
  trasladado_de?: string;
};

export type Feria = {
  desde: string;
  hasta: string;
  nombre: string;
  fuente: Fuente;
  /** Lo que el abogado tiene que controlar si la feria cae dentro del plazo. */
  aviso?: string;
};

export const FUENTES = {
  ley27399: {
    norma: 'Ley 27.399 (feriados nacionales)',
    url: 'https://www.argentina.gob.ar/normativa/nacional/ley-27399-281835/texto',
    oficial: true,
  },
  decreto614: {
    norma: 'Decreto 614/2025',
    url: 'https://www.argentina.gob.ar/normativa/nacional/norma-416911/texto',
    oficial: true,
  },
  resJgm164: {
    norma: 'Resolución JGM 164/2025',
    url: 'https://www.argentina.gob.ar/normativa/nacional/norma-421799/texto',
    oficial: true,
  },
  decreto1103: {
    norma: 'Decreto 1103/2026',
    url: 'https://www.boletinoficial.gob.ar/detalleAviso/primera/348022/20260928',
    oficial: true,
  },
  ley7tdf: {
    norma: 'Ley provincial 7 (TDF), art. 2',
    url: 'https://www.justierradelfuego.gov.ar/wp-content/uploads/2022/10/LEYP007.pdf',
    oficial: true,
  },
  acordada148: {
    norma: 'Acordada STJ TDF 148/2026',
    url: 'https://colegioabogadosrg.org.ar/contenido/novedades-feria-judicial-de-verano-2026-2027',
    oficial: false,
  },
  // El período lo publicó la prensa local; no encontramos la acordada en el sitio del Poder Judicial.
  invierno2026: {
    norma: 'Feria de invierno 2026 del Poder Judicial de TDF (según El Diario TDF; falta cotejar la acordada)',
    url: 'https://eldiariotdf.com.ar/blog/el-poder-judicial-retoma-su-actividad-habitual-tras-la-feria-de-invierno',
    oficial: false,
  },
} satisfies Record<string, Fuente>;

/** Primer año con el calendario cargado y revisado. */
export const ANIO_INICIAL = 2026;

/** Días no laborables con fines turísticos (art. 7 Ley 27.399), por año. */
const TURISTICOS: Record<number, { fechas: string[]; fuente: Fuente }> = {
  2026: { fechas: ['2026-03-23', '2026-07-10', '2026-12-07'], fuente: FUENTES.resJgm164 },
};

/** Feriados nacionales por única vez. */
const EXTRAORDINARIOS: { fecha: string; nombre: string; fuente: Fuente }[] = [
  {
    fecha: '2026-11-09',
    nombre: 'Visita del Papa León XIV',
    fuente: { ...FUENTES.decreto1103, norma: `${FUENTES.decreto1103.norma}, art. 2` },
  },
];

/**
 * Traslados decididos por la Jefatura de Gabinete para feriados trasladables
 * que caen sábado o domingo (Decreto 614/2025, art. 1). Clave: fecha original.
 */
const TRASLADOS_FIN_DE_SEMANA: Record<string, { fecha: string; fuente: Fuente }> = {};

/** Ferias judiciales del Poder Judicial de Tierra del Fuego. */
export const FERIAS_JUDICIALES: Feria[] = [
  {
    desde: '2026-07-13',
    hasta: '2026-07-24',
    nombre: 'Feria judicial de invierno 2026',
    fuente: FUENTES.invierno2026,
  },
  {
    desde: '2026-12-17',
    hasta: '2027-01-31',
    nombre: 'Feria judicial de verano 2026/2027',
    fuente: FUENTES.acordada148,
  },
];

function art(n: string, f: Fuente = FUENTES.ley27399): Fuente {
  return { ...f, norma: `${f.norma.replace(/ \(.*\)$/, '')}, art. ${n}` };
}

/** Regla del art. 6 de la Ley 27.399 para feriados trasladables. */
function trasladar(original: string): { fecha: string | null; candidatos?: string[] } {
  const d = diaSemana(original);
  if (d === 1) return { fecha: original };
  if (d === 2 || d === 3) return { fecha: sumar(original, -(d - 1)) }; // lunes anterior
  if (d === 4 || d === 5) return { fecha: sumar(original, 8 - d) }; // lunes siguiente
  const decidido = TRASLADOS_FIN_DE_SEMANA[original];
  if (decidido) return { fecha: decidido.fecha };
  // Sábado o domingo: lo decide la Jefatura de Gabinete (lunes posterior o viernes anterior).
  const viernes = sumar(original, d === 6 ? -1 : -2);
  const lunes = sumar(original, d === 6 ? 2 : 1);
  return { fecha: null, candidatos: [viernes, lunes] };
}

export type TrasladoPendiente = { nombre: string; original: string; candidatos: string[]; fuente: Fuente };

export type CalendarioAnual = {
  dias: DiaEspecial[];
  trasladosPendientes: TrasladoPendiente[];
  turisticosDefinidos: boolean;
};

const cache = new Map<string, CalendarioAnual>();

export function calendarioAnual(a: number, jurisdiccion: JurisdiccionConPlazos = 'tdf'): CalendarioAnual {
  const clave = `${jurisdiccion}-${a}`;
  const guardado = cache.get(clave);
  if (guardado) return guardado;

  const dias: DiaEspecial[] = [];
  const nac = (f: string, nombre: string, tipo: DiaEspecial['tipo'] = 'feriado', fuente = art('1')) =>
    dias.push({ fecha: f, nombre, tipo, alcance: 'nacional', fuente });

  const pascua = domingoDePascua(a);

  // Ley 27.399, art. 1: feriados inamovibles.
  nac(fecha(a, 1, 1), 'Año Nuevo');
  nac(sumar(pascua, -48), 'Carnaval');
  nac(sumar(pascua, -47), 'Carnaval');
  nac(fecha(a, 3, 24), 'Día Nacional de la Memoria por la Verdad y la Justicia');
  nac(sumar(pascua, -2), 'Viernes Santo');
  nac(fecha(a, 4, 2), 'Día del Veterano y de los Caídos en la Guerra de Malvinas');
  nac(fecha(a, 5, 1), 'Día del Trabajador');
  nac(fecha(a, 5, 25), 'Día de la Revolución de Mayo');
  nac(fecha(a, 6, 20), 'Paso a la Inmortalidad del General Manuel Belgrano');
  nac(fecha(a, 7, 9), 'Día de la Independencia');
  nac(fecha(a, 12, 8), 'Inmaculada Concepción de María');
  nac(fecha(a, 12, 25), 'Navidad');

  for (const e of EXTRAORDINARIOS) {
    if (e.fecha.startsWith(`${a}-`)) nac(e.fecha, e.nombre, 'feriado', e.fuente);
  }

  // Ley 27.399, art. 1: día no laborable.
  nac(sumar(pascua, -3), 'Jueves Santo', 'no_laborable');

  // Ley 27.399, arts. 1 y 6: feriados trasladables.
  const trasladables: [string, string][] = [
    [fecha(a, 6, 17), 'Paso a la Inmortalidad del General Martín Miguel de Güemes'],
    [fecha(a, 8, 17), 'Paso a la Inmortalidad del General José de San Martín'],
    [fecha(a, 10, 12), 'Día del Respeto a la Diversidad Cultural'],
    [fecha(a, 11, 20), 'Día de la Soberanía Nacional'],
  ];
  const trasladosPendientes: TrasladoPendiente[] = [];
  for (const [original, nombre] of trasladables) {
    const t = trasladar(original);
    if (t.fecha) {
      const decidido = TRASLADOS_FIN_DE_SEMANA[original];
      nac(t.fecha, nombre, 'feriado', decidido ? decidido.fuente : art(t.fecha === original ? '1' : '1 y 6'));
      if (t.fecha !== original) dias[dias.length - 1].trasladado_de = original;
    } else {
      // Queda en su fecha (sábado o domingo, ya inhábil) hasta que se decida el traslado.
      nac(original, nombre);
      trasladosPendientes.push({ nombre, original, candidatos: t.candidatos!, fuente: FUENTES.decreto614 });
    }
  }

  // Días con fines turísticos (art. 7 Ley 27.399).
  const turisticos = TURISTICOS[a];
  for (const f of turisticos?.fechas ?? []) {
    nac(f, 'Día no laborable con fines turísticos', 'no_laborable', turisticos!.fuente);
  }

  // Provinciales y judiciales.
  if (jurisdiccion === 'tdf') {
    dias.push({
      fecha: fecha(a, 6, 1),
      nombre: 'Día de la Provincia de Tierra del Fuego',
      tipo: 'feriado',
      alcance: 'provincial',
      fuente: FUENTES.ley7tdf,
    });
  } else {
    dias.push(...diasDeOtraJurisdiccion(jurisdiccion, a));
  }

  const resultado = { dias, trasladosPendientes, turisticosDefinidos: !!turisticos };
  cache.set(clave, resultado);
  return resultado;
}

/** Días especiales de una fecha (puede haber más de uno, p. ej. 2/4 y Jueves Santo). */
export function diasEspeciales(f: string, jurisdiccion: JurisdiccionConPlazos = 'tdf'): DiaEspecial[] {
  return calendarioAnual(Number(f.slice(0, 4)), jurisdiccion).dias.filter((d) => d.fecha === f);
}

/** Ferias de una jurisdicción que tocan el año: las que fija la ley todos los años y las cargadas. */
export function feriasDelAnio(a: number, jurisdiccion: JurisdiccionConPlazos): Feria[] {
  return jurisdiccion === 'tdf' ? FERIAS_JUDICIALES : feriasDeOtraJurisdiccion(jurisdiccion, a);
}

export function feriaJudicial(f: string, jurisdiccion: JurisdiccionConPlazos = 'tdf'): Feria | undefined {
  return feriasDelAnio(Number(f.slice(0, 4)), jurisdiccion).find((x) => f >= x.desde && f <= x.hasta);
}

/**
 * Avisos sobre datos que faltan en el tramo [desde, hasta]: ferias judiciales
 * sin cargar, días turísticos aún no fijados y traslados pendientes.
 */
export function avisosDeCobertura(
  desde: string,
  hasta: string,
  judicial: boolean,
  jurisdiccion: JurisdiccionConPlazos = 'tdf',
): string[] {
  const avisos: string[] = [];
  const a0 = Number(desde.slice(0, 4));
  const a1 = Number(hasta.slice(0, 4));

  if (desde < `${ANIO_INICIAL}-01-01`) {
    avisos.push(`El calendario está cargado desde ${ANIO_INICIAL}. Antes de esa fecha pueden faltar días inhábiles.`);
  }

  for (let a = a0; a <= a1; a++) {
    const cal = calendarioAnual(a, jurisdiccion);
    if (!cal.turisticosDefinidos) {
      avisos.push(
        `Todavía no están cargados los días no laborables con fines turísticos de ${a} (art. 7 Ley 27.399). Revisá si alguno cae dentro del plazo.`,
      );
    }
    for (const t of cal.trasladosPendientes) {
      if (t.candidatos.some((c) => c >= desde && c <= hasta)) {
        avisos.push(
          `${t.nombre} (${t.original}) cae en fin de semana y la Jefatura de Gabinete puede trasladarlo al ${t.candidatos.join(' o al ')} (Decreto 614/2025). Si se traslada dentro del plazo, el vencimiento se corre un día.`,
        );
      }
    }
  }
  if (judicial) avisos.push(...feriasSinCargar(desde, hasta, jurisdiccion));
  return avisos;
}

/** Avisa qué ferias judiciales del tramo [desde, hasta] todavía no están cargadas. */
export function feriasSinCargar(desde: string, hasta: string, jurisdiccion: JurisdiccionConPlazos = 'tdf'): string[] {
  const avisos: string[] = [];
  const revisar = (nombre: string, ini: string, fin: string) => {
    if (desde <= fin && hasta >= ini && !feriasDelAnio(Number(ini.slice(0, 4)), jurisdiccion).some((f) => f.desde <= fin && f.hasta >= ini)) {
      avisos.push(`Falta cargar la feria judicial de ${nombre}. Si cae dentro del plazo, el vencimiento es posterior al calculado.`);
    }
  };
  // La de verano puede haber empezado el año anterior al tramo.
  for (let a = Number(desde.slice(0, 4)) - 1; a <= Number(hasta.slice(0, 4)); a++) {
    // Se fijan cada año: la de invierno, habitualmente en julio.
    revisar(`invierno de ${a}`, `${a}-07-01`, `${a}-07-31`);
    // Donde la ley ya fija enero, no hay nada que cargar.
    if (jurisdiccion === 'tdf') revisar(`verano ${a}/${a + 1}`, `${a}-12-01`, `${a + 1}-02-15`);
  }
  return avisos;
}
