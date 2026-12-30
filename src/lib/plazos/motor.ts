/**
 * Motor de cálculo de plazos en días hábiles.
 *
 * Regla común a todos los regímenes cargados: el plazo corre desde el día
 * siguiente al de la notificación y no se cuentan los días inhábiles
 * (en Tierra del Fuego, Ley 141 arts. 59 y 60; Ley 133 art. 15; Ley 147 art.
 * 168; en las demás jurisdicciones, el `computo` de cada régimen).
 *
 * Criterio prudente: ante la duda (día no laborable, datos que faltan) se
 * cuenta el día como hábil, lo que da un vencimiento igual o anterior al real,
 * y se avisa para que el profesional lo controle.
 */

import {
  avisosDeCobertura,
  diasEspeciales,
  feriaJudicial,
  type DiaEspecial,
  type Feria,
  type Fuente,
} from './calendario';
import { aISO, desdeISO, esFinDeSemana, fechaLarga, sumar } from './fechas';
import { AUTORIDAD_JUDICIAL, type JurisdiccionConPlazos } from './jurisdicciones';
import type { Regimen } from './regimenes';
import { COMPUTO, TIPO_DIAS_FUERO, type Fuero, type TipoDias } from './reglas';

export type DiaDelCalculo = {
  fecha: string;
  /** Número de día hábil (1, 2, …) o null si no se cuenta. */
  numero: number | null;
  motivo?: string;
  fuente?: Fuente;
  /** Día que se contó pero merece revisión (no laborable). */
  dudoso?: boolean;
};

export type ResultadoPlazo = {
  notificacion: string;
  dias: number;
  tipoDias: TipoDias;
  vencimiento: string;
  /** Día y horario de gracia para presentar, si el régimen lo prevé. */
  gracia: { fecha: string; detalle: string; fuente: Fuente } | null;
  computo: Fuente;
  recorrido: DiaDelCalculo[];
  avisos: string[];
};

const MAX_DIAS = 365;

export function motivoInhabil(
  f: string,
  tipoDias: TipoDias,
  jurisdiccion: JurisdiccionConPlazos = 'tdf',
): { inhabil: boolean; motivo?: string; fuente?: Fuente; dudoso?: DiaEspecial; aviso?: string } {
  // Los corridos cuentan todos los días, también feriados y feria.
  if (tipoDias === 'corridos') return { inhabil: false };
  const especiales = diasEspeciales(f, jurisdiccion).filter((d) => d.alcance !== 'judicial' || tipoDias === 'habiles_judiciales');
  const feriado = especiales.find((d) => d.tipo === 'feriado');
  const noLaborable = especiales.find((d) => d.tipo === 'no_laborable');

  if (esFinDeSemana(f)) return { inhabil: true, motivo: 'Fin de semana' };
  if (feriado) return { inhabil: true, motivo: `Feriado: ${feriado.nombre}`, fuente: feriado.fuente };
  if (tipoDias === 'habiles_judiciales') {
    const feria: Feria | undefined = feriaJudicial(f, jurisdiccion);
    if (feria) return { inhabil: true, motivo: feria.nombre, fuente: feria.fuente, aviso: feria.aviso };
  }
  if (noLaborable) return { inhabil: false, dudoso: noLaborable };
  return { inhabil: false };
}

export function esDiaHabil(f: string, tipoDias: TipoDias, jurisdiccion: JurisdiccionConPlazos = 'tdf'): boolean {
  return !motivoInhabil(f, tipoDias, jurisdiccion).inhabil;
}

export function proximoDiaHabil(f: string, tipoDias: TipoDias, jurisdiccion: JurisdiccionConPlazos = 'tdf'): string {
  let d = sumar(f, 1);
  while (!esDiaHabil(d, tipoDias, jurisdiccion)) d = sumar(d, 1);
  return d;
}

type Argumentos = { notificacion: string; dias: number; tipoDias?: TipoDias };

/** Con `fuero` calcula en Tierra del Fuego; con `regimen`, en la jurisdicción de ese régimen. */
export function calcularPlazo(args: Argumentos & ({ fuero: Fuero; regimen?: undefined } | { regimen: Regimen; fuero?: undefined })): ResultadoPlazo {
  const { notificacion, dias, regimen } = args;
  const jurisdiccion = regimen?.jurisdiccion ?? 'tdf';
  const tipoDias = args.tipoDias ?? (regimen ? regimen.tipoDias : TIPO_DIAS_FUERO[args.fuero]);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(notificacion) || aISO(desdeISO(notificacion)) !== notificacion) throw new Error('Fecha de notificación inválida.');
  if (!Number.isInteger(dias) || dias < 1 || dias > MAX_DIAS) {
    throw new Error(`El plazo tiene que ser un número entero de días entre 1 y ${MAX_DIAS}.`);
  }

  const recorrido: DiaDelCalculo[] = [];
  const avisos: string[] = [];
  const reglas = regimen ?? COMPUTO[args.fuero];
  const avisosFeria = new Set<string>();

  // El día de la notificación (o de la presentación) no se cuenta.
  recorrido.push({ fecha: notificacion, numero: null, motivo: 'Día de inicio (no se cuenta)' });

  let contados = 0;
  let d = notificacion;
  while (contados < dias) {
    d = sumar(d, 1);
    const m = motivoInhabil(d, tipoDias, jurisdiccion);
    if (m.inhabil) {
      if (m.aviso) avisosFeria.add(m.aviso);
      recorrido.push({ fecha: d, numero: null, motivo: m.motivo, fuente: m.fuente });
      continue;
    }
    contados++;
    if (m.dudoso) {
      recorrido.push({
        fecha: d,
        numero: contados,
        motivo: `${m.dudoso.nombre} (no laborable, se cuenta como hábil)`,
        fuente: m.dudoso.fuente,
        dudoso: true,
      });
      avisos.push(
        `El ${fechaLarga(d)} es día no laborable (${m.dudoso.nombre}, ${m.dudoso.fuente.norma}). Se contó como hábil; si ${
          tipoDias === 'habiles_judiciales' ? AUTORIDAD_JUDICIAL[jurisdiccion] : 'la Administración'
        } lo declaró inhábil, el vencimiento se corre un día.`,
      );
    } else {
      recorrido.push({ fecha: d, numero: contados });
    }
  }
  const vencimiento = d;

  // Los corridos cuentan todos los días, pero se presenta en un día hábil del tribunal.
  const paraPresentar = tipoDias === 'corridos' ? 'habiles_judiciales' : tipoDias;
  const fechaGracia = proximoDiaHabil(vencimiento, paraPresentar, jurisdiccion);
  if (tipoDias === 'corridos') {
    avisos.push('Son días corridos: se contaron también los fines de semana, los feriados y la feria.');
    const m = motivoInhabil(vencimiento, paraPresentar, jurisdiccion);
    if (m.inhabil) avisos.push('El plazo termina en un día inhábil. Presentá el último día hábil anterior: no te confíes en que se corra al siguiente.');
  }
  const gracia = {
    fecha: fechaGracia,
    detalle: reglas.gracia.detalle,
    fuente: reglas.gracia,
  };

  avisos.push(...avisosFeria);
  avisos.push(...avisosDeCobertura(notificacion, fechaGracia, paraPresentar === 'habiles_judiciales', jurisdiccion));
  avisos.push(...(regimen?.avisos ?? []));
  if (tipoDias === 'habiles_administrativos') {
    avisos.push(
      'No están cargados los asuetos ni los días inhábiles que pueda declarar la Administración por decreto.',
    );
  }

  return {
    notificacion,
    dias,
    tipoDias,
    vencimiento,
    gracia,
    computo: reglas.computo,
    recorrido,
    avisos,
  };
}
