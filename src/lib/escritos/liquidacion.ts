// La liquidación de cuotas impagas: un renglón por mes, con lo que se debía pagar y lo
// que se pagó. Los saldos, la suma y los meses que se nombran en el escrito salen de acá.

import { escribirMonto, leerMonto } from './bloques';

/** Como se escribe en la planilla: «mm/aaaa» y montos en pesos. */
export type FilaCuota = { mes: string; cuota: string; pagado: string };

/** Un mes que se entiende: `orden` cuenta los meses para poder compararlos. */
export type CuotaImpaga = { orden: number; cuota: number; pagado: number; saldo: number };

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** Se guarda como texto, un renglón por mes: «03/2026|200000|50000». */
export const leerFilas = (texto: string | undefined): FilaCuota[] =>
  (texto ?? '')
    .split('\n')
    .filter(Boolean)
    .map((r) => {
      const [mes = '', cuota = '', pagado = ''] = r.split('|');
      return { mes, cuota, pagado };
    });

const sinSeparadores = (t: string) => t.replace(/[|\n]/g, '');

export const escribirFilas = (filas: FilaCuota[]) => filas.map((f) => [f.mes, f.cuota, f.pagado].map(sinSeparadores).join('|')).join('\n');

export function leerMes(texto: string): number | null {
  const m = texto.trim().match(/^(\d{1,2})[/-](\d{4})$/);
  const mes = Number(m?.[1]);
  return m && mes >= 1 && mes <= 12 ? Number(m[2]) * 12 + mes - 1 : null;
}

const escribirMes = (orden: number) => `${String((orden % 12) + 1).padStart(2, '0')}/${Math.floor(orden / 12)}`;
const mesYAnio = (orden: number) => `${MESES[orden % 12]} de ${Math.floor(orden / 12)}`;

/** La cuenta de un renglón, o null si falta algo o no se entiende. */
export function leerCuota(f: FilaCuota): CuotaImpaga | null {
  const orden = leerMes(f.mes);
  const cuota = leerMonto(f.cuota);
  const pagado = f.pagado.trim() ? leerMonto(f.pagado) : 0;
  if (orden === null || !cuota || pagado === null) return null;
  // En centavos, para que la suma cierre.
  return { orden, cuota, pagado, saldo: Math.round((cuota - pagado) * 100) / 100 };
}

/** El renglón que sigue: el mes siguiente al último, con la misma cuota. */
export function filaSiguiente(filas: FilaCuota[]): FilaCuota {
  const ultima = filas.at(-1);
  const orden = ultima ? leerMes(ultima.mes) : null;
  return { mes: orden === null ? '' : escribirMes(orden + 1), cuota: ultima?.cuota ?? '', pagado: '' };
}

export type Liquidacion = {
  /** Las que tienen saldo, de la más vieja a la más nueva. */
  impagas: CuotaImpaga[];
  capital: number;
  /** Cuántos renglones no se entienden. */
  incompletas: number;
  repetidas: boolean;
  /** Hay un pago mayor que la cuota de ese mes. */
  deMas: boolean;
  /** La mayor cantidad de meses seguidos con deuda. */
  seguidas: number;
  /** Tres seguidas, o cinco alternadas en 24 meses. */
  paraRegistro: boolean;
};

export function liquidar(texto: string | undefined): Liquidacion {
  const filas = leerFilas(texto);
  const cuotas = filas.map(leerCuota).filter((c) => c !== null);
  const impagas = cuotas.filter((c) => c.saldo > 0).sort((a, b) => a.orden - b.orden);
  const meses = [...new Set(impagas.map((c) => c.orden))];
  let seguidas = 0;
  let racha = 0;
  meses.forEach((m, i) => {
    racha = i > 0 && m === meses[i - 1] + 1 ? racha + 1 : 1;
    seguidas = Math.max(seguidas, racha);
  });
  return {
    impagas,
    capital: Math.round(impagas.reduce((t, c) => t + c.saldo, 0) * 100) / 100,
    incompletas: filas.length - cuotas.length,
    repetidas: new Set(cuotas.map((c) => c.orden)).size < cuotas.length,
    deMas: cuotas.some((c) => c.saldo < 0),
    seguidas,
    paraRegistro: seguidas >= 3 || meses.some((m, i) => i >= 4 && m - meses[i - 4] <= 24),
  };
}

/** «Marzo de 2026: cuota $ 200.000, pagado $ 50.000, saldo $ 150.000.» */
export function renglonDeCuota(c: CuotaImpaga): string {
  const mes = mesYAnio(c.orden);
  return `${mes.charAt(0).toUpperCase()}${mes.slice(1)}: cuota ${escribirMonto(c.cuota)}, pagado ${escribirMonto(c.pagado)}, saldo ${escribirMonto(c.saldo)}.`;
}

/** «enero y marzo a mayo de 2026»: los meses seguidos se nombran juntos. */
export function mesesEnTexto(ordenes: number[]): string {
  const tramos: [number, number][] = [];
  for (const m of ordenes) {
    const ultimo = tramos.at(-1);
    if (ultimo && m <= ultimo[1] + 1) ultimo[1] = m;
    else tramos.push([m, m]);
  }
  const anio = (m: number) => Math.floor(m / 12);
  const textos = tramos.map(([a, b], i) => {
    // «agosto y octubre de 2026»: el año se dice una vez si el que sigue es el mismo.
    const sigue = tramos[i + 1];
    const fin = sigue && anio(a) === anio(sigue[1]) ? MESES[b % 12] : mesYAnio(b);
    if (a === b) return fin;
    return `${anio(a) === anio(b) ? MESES[a % 12] : mesYAnio(a)} ${b === a + 1 ? 'y' : 'a'} ${fin}`;
  });
  return textos.length > 1 ? `${textos.slice(0, -1).join(', ')} y ${textos.at(-1)}` : (textos[0] ?? '');
}
