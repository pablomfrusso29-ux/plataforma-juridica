/**
 * Calendario de días inhábiles para Tierra del Fuego.
 *
 * Cada día y cada feria lleva la norma que lo funda y un enlace a la fuente.
 * Lo que todavía no está definido o no pudimos verificar NO se inventa: el
 * motor lo informa como aviso (ver `avisosDeCobertura`).
 *
 * Para actualizar: sumar cada año los días con fines turísticos (art. 7 Ley
 * 27.399), los traslados de feriados que caigan en fin de semana (Decreto
 * 614/2025) y las ferias judiciales que fije el Superior Tribunal de Justicia.
 */

import { diaSemana, domingoDePascua, fecha, sumar } from './fechas';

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
  alcance: 'nacional' | 'provincial';
  fuente: Fuente;
};

export type Feria = {
  desde: string;
  hasta: string;
  nombre: string;
  fuente: Fuente;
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
} satisfies Record<string, Fuente>;

/** Primer año con el calendario cargado y revisado. */
export const ANIO_INICIAL = 2026;

/** Días no laborables con fines turísticos (art. 7 Ley 27.399), por año. */
const TURISTICOS: Record<number, { fechas: string[]; fuente: Fuente }> = {
  2026: { fechas: ['2026-03-23', '2026-07-10', '2026-12-07'], fuente: FUENTES.resJgm164 },
};

/**
 * Traslados decididos por la Jefatura de Gabinete para feriados trasladables
 * que caen sábado o domingo (Decreto 614/2025, art. 1). Clave: fecha original.
 */
const TRASLADOS_FIN_DE_SEMANA: Record<string, { fecha: string; fuente: Fuente }> = {};

/** Ferias judiciales del Poder Judicial de Tierra del Fuego. */
export const FERIAS_JUDICIALES: Feria[] = [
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

const cache = new Map<number, CalendarioAnual>();

export function calendarioAnual(a: number): CalendarioAnual {
  const guardado = cache.get(a);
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

  // Provinciales.
  dias.push({
    fecha: fecha(a, 6, 1),
    nombre: 'Día de la Provincia de Tierra del Fuego',
    tipo: 'feriado',
    alcance: 'provincial',
    fuente: FUENTES.ley7tdf,
  });

  const resultado = { dias, trasladosPendientes, turisticosDefinidos: !!turisticos };
  cache.set(a, resultado);
  return resultado;
}

/** Días especiales de una fecha (puede haber más de uno, p. ej. 2/4 y Jueves Santo). */
export function diasEspeciales(f: string): DiaEspecial[] {
  return calendarioAnual(Number(f.slice(0, 4))).dias.filter((d) => d.fecha === f);
}

export function feriaJudicial(f: string): Feria | undefined {
  return FERIAS_JUDICIALES.find((x) => f >= x.desde && f <= x.hasta);
}

/**
 * Avisos sobre datos que faltan en el tramo [desde, hasta]: ferias judiciales
 * sin cargar, días turísticos aún no fijados y traslados pendientes.
 */
export function avisosDeCobertura(desde: string, hasta: string, judicial: boolean): string[] {
  const avisos: string[] = [];
  const a0 = Number(desde.slice(0, 4));
  const a1 = Number(hasta.slice(0, 4));

  if (desde < `${ANIO_INICIAL}-01-01`) {
    avisos.push(`El calendario está cargado desde ${ANIO_INICIAL}. Antes de esa fecha pueden faltar días inhábiles.`);
  }

  for (let a = a0; a <= a1; a++) {
    const cal = calendarioAnual(a);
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

    if (judicial) {
      // Feria de invierno: se fija cada año, habitualmente en julio.
      const julioIni = `${a}-07-01`;
      const julioFin = `${a}-07-31`;
      const tocaJulio = desde <= julioFin && hasta >= julioIni;
      const invierno = FERIAS_JUDICIALES.some((f) => f.desde <= julioFin && f.hasta >= julioIni);
      if (tocaJulio && !invierno) {
        avisos.push(
          `Falta cargar la feria judicial de invierno de ${a}. Si cae dentro del plazo, el vencimiento es posterior al calculado.`,
        );
      }
      // Feria de verano: diciembre de a / enero de a+1.
      const verIni = `${a}-12-01`;
      const verFin = `${a + 1}-02-15`;
      const tocaVerano = desde <= verFin && hasta >= verIni;
      const verano = FERIAS_JUDICIALES.some((f) => f.desde <= verFin && f.hasta >= verIni);
      if (tocaVerano && !verano) {
        avisos.push(
          `Falta cargar la feria judicial de verano ${a}/${a + 1}. Si cae dentro del plazo, el vencimiento es posterior al calculado.`,
        );
      }
    }
  }
  // Feria de verano que empezó el año anterior al tramo.
  if (judicial) {
    const a = a0 - 1;
    const verIni = `${a}-12-01`;
    const verFin = `${a + 1}-02-15`;
    if (desde <= verFin && hasta >= verIni && !FERIAS_JUDICIALES.some((f) => f.desde <= verFin && f.hasta >= verIni)) {
      avisos.push(
        `Falta cargar la feria judicial de verano ${a}/${a + 1}. Si cae dentro del plazo, el vencimiento es posterior al calculado.`,
      );
    }
  }
  return avisos;
}
