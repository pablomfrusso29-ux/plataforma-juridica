/**
 * Motor de cálculo de plazos en días hábiles.
 *
 * Regla común a los tres regímenes cargados: el plazo corre desde el día
 * siguiente al de la notificación y no se cuentan los días inhábiles
 * (Ley 141 arts. 59 y 60; Ley 133 art. 15; Ley 147 art. 168).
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
): { inhabil: boolean; motivo?: string; fuente?: Fuente; dudoso?: DiaEspecial } {
  const especiales = diasEspeciales(f);
  const feriado = especiales.find((d) => d.tipo === 'feriado');
  const noLaborable = especiales.find((d) => d.tipo === 'no_laborable');

  if (esFinDeSemana(f)) return { inhabil: true, motivo: 'Fin de semana' };
  if (feriado) return { inhabil: true, motivo: `Feriado: ${feriado.nombre}`, fuente: feriado.fuente };
  if (tipoDias === 'habiles_judiciales') {
    const feria: Feria | undefined = feriaJudicial(f);
    if (feria) return { inhabil: true, motivo: feria.nombre, fuente: feria.fuente };
  }
  if (noLaborable) return { inhabil: false, dudoso: noLaborable };
  return { inhabil: false };
}

export function esDiaHabil(f: string, tipoDias: TipoDias): boolean {
  return !motivoInhabil(f, tipoDias).inhabil;
}

export function proximoDiaHabil(f: string, tipoDias: TipoDias): string {
  let d = sumar(f, 1);
  while (!esDiaHabil(d, tipoDias)) d = sumar(d, 1);
  return d;
}

export function calcularPlazo(args: {
  notificacion: string;
  dias: number;
  fuero: Fuero;
  tipoDias?: TipoDias;
}): ResultadoPlazo {
  const { notificacion, dias, fuero } = args;
  const tipoDias = args.tipoDias ?? TIPO_DIAS_FUERO[fuero];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(notificacion) || aISO(desdeISO(notificacion)) !== notificacion) throw new Error('Fecha de notificación inválida.');
  if (!Number.isInteger(dias) || dias < 1 || dias > MAX_DIAS) {
    throw new Error(`El plazo tiene que ser un número entero de días entre 1 y ${MAX_DIAS}.`);
  }

  const recorrido: DiaDelCalculo[] = [];
  const avisos: string[] = [];
  const reglas = COMPUTO[fuero];

  // El día de la notificación (o de la presentación) no se cuenta.
  recorrido.push({ fecha: notificacion, numero: null, motivo: 'Día de inicio (no se cuenta)' });

  let contados = 0;
  let d = notificacion;
  while (contados < dias) {
    d = sumar(d, 1);
    const m = motivoInhabil(d, tipoDias);
    if (m.inhabil) {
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
          tipoDias === 'habiles_judiciales' ? 'el Superior Tribunal' : 'la Administración'
        } lo declaró inhábil, el vencimiento se corre un día.`,
      );
    } else {
      recorrido.push({ fecha: d, numero: contados });
    }
  }
  const vencimiento = d;

  const fechaGracia = proximoDiaHabil(vencimiento, tipoDias);
  const gracia = {
    fecha: fechaGracia,
    detalle: reglas.gracia.detalle,
    fuente: reglas.gracia,
  };

  avisos.push(...avisosDeCobertura(notificacion, fechaGracia, tipoDias === 'habiles_judiciales'));
  if (tipoDias === 'habiles_administrativos') {
    avisos.push(
      'No están cargados los asuetos ni los días inhábiles que pueda declarar la Administración provincial por decreto.',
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
