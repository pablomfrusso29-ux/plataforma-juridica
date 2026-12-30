// Lee el archivo de series del Banco Central (tas5_ser.txt): un renglón por día,
// «código;dd/mm/aaaa;valor», sin encabezado.

/** Código de cada serie en el archivo. 9823 es la que usa la calculadora oficial del art. 55. */
export const CODIGOS: Record<string, string> = { '3540': 'cer', '9823': 'pasiva55', '3539': 'pasiva' };
export const SERIES = Object.values(CODIGOS);

export type FilaIndice = { serie: string; fecha: string; valor: number };

/** Corta con error si el archivo no es el de siempre: un índice mal leído es peor que uno viejo. */
export function leerSeries(texto: string, hoy: string): FilaIndice[] {
  const filas: FilaIndice[] = [];
  const ultimo: Record<string, FilaIndice> = {};
  for (const renglon of texto.split('\n')) {
    const m = /^(\d+);(\d{2})\/(\d{2})\/(\d{4});(\d+(?:\.\d+)?)\s*$/.exec(renglon);
    const serie = m && Object.hasOwn(CODIGOS, m[1]) ? CODIGOS[m[1]] : null;
    if (!m || !serie) continue;
    const fila = { serie, fecha: `${m[4]}-${m[3]}-${m[2]}`, valor: Number(m[5]) };
    const anterior = ultimo[serie];
    if (anterior) {
      const dias = (Date.parse(fila.fecha) - Date.parse(anterior.fecha)) / 86_400_000;
      if (dias !== 1) throw new Error(`Serie ${serie}: falta un día antes del ${fila.fecha}.`);
      // De un día al otro ninguna se mueve más de un 10%.
      const base = serie === 'cer' ? 0 : 100;
      if (Math.abs((base + fila.valor) / (base + anterior.valor) - 1) > 0.1) throw new Error(`Serie ${serie}: salto raro el ${fila.fecha}.`);
    }
    ultimo[serie] = fila;
    filas.push(fila);
  }
  const limite = new Date(Date.parse(hoy) - 20 * 86_400_000).toISOString().slice(0, 10);
  for (const s of SERIES) if (!ultimo[s] || ultimo[s].fecha < limite) throw new Error(`Serie ${s}: no está o quedó vieja.`);
  return filas;
}
