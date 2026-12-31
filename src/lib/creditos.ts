// Intereses y actualización de créditos laborales. La cuenta la hace la app con
// los índices del Banco Central (nunca la IA), y cada resultado dice con qué
// norma y hasta qué fecha está hecho. Dos regímenes de la Ley 27.802:
//   - LCT, art. 276 (texto del art. 54): inflación más 3% anual.
//   - art. 55, para los juicios que ya estaban en trámite el 6/3/2026: tasa pasiva
//     del Banco Central, con un techo (inflación más 3%) y un piso (67% del techo).
// Las fórmulas son las de las notas aclaratorias de la calculadora oficial del
// Banco Central: la inflación se mide con el CER, que es diario y sale del IPC, y
// el 3% va compuesto por día. Lo que está discutido se avisa.
import { diasEntre, formatoCorto, sumarDias } from './fechas';
import { centavos, REFORMA } from './liquidacion';

/** cer: inflación. pasiva55: la tasa del art. 55. pasiva: la del Comunicado 14.290, para Córdoba. */
export type Serie = 'cer' | 'pasiva55' | 'pasiva';
export type Valor = { fecha: string; valor: number };
/** El valor de ese día, o el último anterior. Null si todavía no se cargó o no existe. */
export type Buscar = (serie: Serie, fecha: string) => Valor | null;
export type Regimen = 'art276' | 'art55';

export const NORMA_REGIMEN: Record<Regimen, string> = {
  art276: 'LCT, art. 276, texto de la Ley 27.802',
  art55: 'Ley 27.802, art. 55',
};

export type Enlace = { texto: string; url: string };
export const CALCULADORA_BCRA: Enlace = {
  texto: 'Controlarlo en la calculadora del Banco Central',
  url: 'https://www.bcra.gob.ar/calculadora-intereses-creditos-laborales-judicializados/',
};

/**
 * Null si no se puede saber: falta la fecha en que empezó el juicio. Una deuda
 * posterior a la ley no puede venir de un juicio anterior.
 */
export function regimenDe(debida: string, inicioJuicio: string): Regimen | null {
  if (debida >= REFORMA) return 'art276';
  if (!inicioJuicio) return null;
  return inicioJuicio < REFORMA ? 'art55' : 'art276';
}

/**
 * Primer día de mora de lo que se debe desde `debida`: pasados los cuatro días
 * hábiles para pagar (LCT, arts. 128, 137, 149 y 255 bis). No descuenta feriados.
 */
export function primerDiaDeMora(debida: string): string {
  let f = debida;
  for (let habiles = 0; habiles < 4; ) {
    f = sumarDias(f, 1);
    const dia = new Date(`${f}T00:00:00Z`).getUTCDay();
    if (dia !== 0 && dia !== 6) habiles++;
  }
  return sumarDias(f, 1);
}

export type Actualizacion = {
  total: number;
  /** Hasta qué día hay índices: no siempre es hoy. */
  hasta: string;
  regla: string;
  /** Lo que da cada criterio, para poder controlarlo. */
  detalle: { nombre: string; monto: number }[];
};

/** Tasa «Seren» del Tribunal Superior de Córdoba: la pasiva más un fijo mensual. */
const SEREN_CAMBIO = '2023-01-01';

type Cuenta = { capital: number; inicio: string; hoy: string; regimen: Regimen; jurisdiccion: string };

/** Los índices que usa cada cuenta. */
const seriesDe = (regimen: Regimen, cordobaAntes: boolean): Serie[] => (regimen === 'art276' ? ['cer'] : cordobaAntes ? ['cer', 'pasiva55', 'pasiva'] : ['cer', 'pasiva55']);

/** Null si falta algún índice; `buscar` anota cuáles. */
export function actualizar({ capital, inicio, hoy, regimen, jurisdiccion }: Cuenta, buscar: Buscar): Actualizacion | null {
  const cordoba = regimen === 'art55' && jurisdiccion === 'cordoba' && inicio < REFORMA;
  const ultimos = seriesDe(regimen, cordoba).map((s) => buscar(s, hoy));
  if (ultimos.some((x) => !x)) return null;
  const hasta = ultimos.map((x) => x!.fecha).sort()[0];
  if (inicio > hasta) return { total: capital, hasta, regla: 'Todavía no hay mora', detalle: [] };

  /** Cuánto creció un índice entre dos días, los dos incluidos: se toma el valor del día anterior al primero. */
  const crece = (serie: Serie, desde: string, fin: string, base = 0): number | null => {
    const dia0 = sumarDias(desde, -1);
    const a = buscar(serie, dia0);
    const b = buscar(serie, fin);
    // Si el índice no llega tan atrás o le falta el día, no se reemplaza por otro.
    if (!a || !b || a.fecha !== dia0 || b.fecha !== fin) return null;
    return (base + b.valor) / (base + a.valor);
  };
  const inflacionMas3 = (desde: string) => {
    const cer = crece('cer', desde, hasta);
    return cer === null ? null : capital * cer * 1.03 ** (diasEntre(sumarDias(desde, -1), hasta) / 365);
  };
  /** El art. 55 completo sobre un tramo. La serie de la tasa pasiva es acumulada, en porcentaje. */
  const conArt55 = (desde: string) => {
    const pasiva = crece('pasiva55', desde, hasta, 100);
    const techo = inflacionMas3(desde);
    if (pasiva === null || techo === null) return null;
    const porTasa = capital * pasiva;
    const piso = techo * 0.67;
    // Para el Banco Central el piso es el capital más el 67% del ajuste: da más que el 67% del total.
    const pisoBcra = capital + (techo - capital) * 0.67;
    const elegir = (p: number) => Math.min(techo, Math.max(porTasa, p));
    return { porTasa, techo, piso, total: elegir(piso), segunBcra: elegir(pisoBcra) };
  };

  if (regimen === 'art276') {
    const total = inflacionMas3(inicio);
    return total === null ? null : { total: centavos(total), hasta, regla: 'Inflación más 3% anual', detalle: [] };
  }

  const x = conArt55(inicio);
  if (!x) return null;
  const detalle = [
    { nombre: 'Tasa pasiva del Banco Central (inciso a)', monto: centavos(x.porTasa) },
    { nombre: 'Techo: inflación más 3% anual (inciso b)', monto: centavos(x.techo) },
    { nombre: 'Piso: 67% del techo (inciso c)', monto: centavos(x.piso) },
  ];
  if (Math.abs(x.segunBcra - x.total) >= 0.01) detalle.push({ nombre: 'Con el piso como lo calcula el Banco Central: capital más 67% del ajuste', monto: centavos(x.segunBcra) });

  if (cordoba) {
    const corte = sumarDias(REFORMA, -1);
    const pasiva = crece('pasiva', inicio, corte, 100);
    const despues = conArt55(REFORMA);
    if (pasiva === null || !despues) return null;
    const mensual = (desde: string, fin: string, tasa: number) => (fin < desde ? 0 : ((diasEntre(desde, fin) + 1) * 12 * tasa) / 365);
    const ultimoDelDos = sumarDias(SEREN_CAMBIO, -1);
    const fijo = mensual(inicio, corte < ultimoDelDos ? corte : ultimoDelDos, 0.02) + mensual(inicio > SEREN_CAMBIO ? inicio : SEREN_CAMBIO, corte, 0.03);
    const total = capital * (pasiva + fijo) + despues.total - capital;
    return {
      total: centavos(total),
      hasta,
      regla: 'Tasa «Seren» hasta el 5/3/2026 y art. 55 desde el 6/3/2026',
      detalle: [{ nombre: 'Con el art. 55 desde el primer día de mora', monto: centavos(x.total) }, ...detalle],
    };
  }
  const regla = x.total === x.techo ? 'Quedó en el techo: inflación más 3% anual' : x.total === x.piso ? 'Quedó en el piso: 67% de inflación más 3% anual' : 'Quedó la tasa pasiva del Banco Central';
  return { total: centavos(x.total), hasta, regla, detalle };
}

// --- Qué dicen los tribunales ------------------------------------------------------
// Solo lo que se pudo verificar, con su fuente. Si de una provincia no se encontró
// nada, se dice.

export type Criterio = { texto: string; enlaces: Enlace[] };

const LEY: Enlace = { texto: 'Ley 27.802', url: 'https://www.argentina.gob.ar/normativa/nacional/ley-27802-423680/texto' };
const CORTE = 'La Corte Suprema mandó aplicar el art. 55 en ocho causas, pero no se pronunció sobre si es constitucional («Cabana Opanasiuk», 5/11/2026).';
const NOTA_CORTE: Enlace = { texto: 'Nota sobre «Cabana Opanasiuk»', url: 'https://metajuridico.com/fallo-corte-suprema-art-55-ley-27802/' };
const SOUTO: Criterio = {
  texto: `El Tribunal Superior de la Ciudad rechazó por mayoría la inconstitucionalidad del art. 55 («Souto», 18/11/2026). En la Cámara del Trabajo hubo salas que lo aplicaron y otras que lo declararon inconstitucional en casos concretos.`,
  enlaces: [
    { texto: 'Fallo «Souto»', url: 'https://www.tsjbaires.gov.ar/components/com_expedientes/expedientes_download_EJE.php?expediente=91605&anio=2025&incidente=0&movimiento=2774534' },
    { texto: 'Qué dijo cada sala', url: 'https://jurisprudenciaarg.com/blog/1677-art-55-de-la-ley-27-802-que-dice-cada-sala-del-trabajo' },
  ],
};
const LOCAL: Record<string, Criterio> = {
  caba: SOUTO,
  nacion: SOUTO,
  pba: {
    texto: 'La Suprema Corte bonaerense rechazó la inconstitucionalidad del art. 55 («Fernández c/ Ozuna», causa L. 130.895, 21/10/2026). No se leyó el fallo completo: surge de una nota.',
    enlaces: [{ texto: 'Nota sobre «Fernández»', url: 'https://estudiovilaplana.com.ar/2026/10/21/actualizacion-creditos-laborales-scba-articulo-55-ley-27802/' }],
  },
  cordoba: {
    texto:
      'El Tribunal Superior de Córdoba aplica el art. 55 solo desde el 6/3/2026 («Manzanelli», 23/9/2026). Hasta el 5/3/2026 va la tasa de «Seren» (1/9/2023): pasiva del Banco Central más 2% mensual hasta el 31/12/2022 y 3% mensual desde el 1/1/2023. Ese fallo es anterior al de la Corte Suprema: el corte se puede discutir.',
    enlaces: [
      { texto: 'Sumario de «Manzanelli»', url: 'https://www.eldial.com/nuevo/nuevo_diseno/v2/fallo4.asp?base=14&id=66611&t=j&h=u' },
      { texto: 'Fallo «Seren»', url: 'https://ninolegal.com/fallo/seren' },
    ],
  },
  mendoza: { texto: 'No se encontró un fallo de la Suprema Corte de Mendoza sobre el art. 55: se aplica el texto de la ley.', enlaces: [] },
  tdf: { texto: 'No se encontró un fallo del Superior Tribunal de Tierra del Fuego sobre el art. 55: se aplica el texto de la ley.', enlaces: [] },
};

/** Cuándo se controló lo de arriba. */
export const CRITERIOS_AL = '2026-12-30';

export function criterio(regimen: Regimen, jurisdiccion: string): Criterio {
  if (regimen === 'art276') {
    return { texto: 'La ley manda sumar inflación más 3% anual desde que cada suma se debe hasta el pago. Es la regla para los juicios iniciados desde el 6/3/2026.', enlaces: [LEY] };
  }
  const local = LOCAL[jurisdiccion] ?? { texto: 'No se buscó el criterio de los tribunales de esta provincia: se aplica el texto de la ley.', enlaces: [] };
  return { texto: `Está discutido. ${CORTE} ${local.texto}`, enlaces: [LEY, NOTA_CORTE, ...local.enlaces] };
}

export const avisoDeFecha = (hasta: string, hoy: string) =>
  diasEntre(hasta, hoy) > 10
    ? `Ojo: los índices llegan solo hasta el ${formatoCorto(hasta)}. Controlá el monto antes de usarlo.`
    : `Con los índices del Banco Central al ${formatoCorto(hasta)}.`;

// --- Los valores que ya se trajeron --------------------------------------------------

export const clave = (serie: Serie, fecha: string) => `${serie}|${fecha}`;

/** Busca en lo ya cargado y anota en `faltan` lo que hay que ir a buscar. */
export const buscarEn =
  (cargados: ReadonlyMap<string, Valor | null>, faltan: Set<string>): Buscar =>
  (serie, fecha) => {
    const v = cargados.get(clave(serie, fecha));
    if (v === undefined) faltan.add(clave(serie, fecha));
    return v ?? null;
  };
