// Lo que la app controla de un escrito antes de que el abogado lo firme. Son
// reglas fijas sobre el texto: avisan qué mirar y no cambian nada. Que no haya
// avisos no quiere decir que el escrito esté bien.
import { pendientesDelTexto } from './escritos/completar';
import { pesos, type Liquidacion } from './liquidacion';
import type { Problema } from './tipos';

const llano = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MES_CON_ANIO = /\b(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)( del?)? (\d{4})\b/g;
const FECHA = /\b\d{1,2}\/(\d{1,2})\/(\d{4})\b/g;

/** Los meses que nombra un texto («marzo de 2019», «4/3/2019»), como aaaa-mm. */
function mesesNombrados(t: string): string[] {
  const conNombre = [...t.matchAll(MES_CON_ANIO)].map((m) => `${m[3]}-${String(MESES.indexOf(m[1]) + 1).padStart(2, '0')}`);
  const conNumero = [...t.matchAll(FECHA)].map((m) => `${m[2]}-${m[1].padStart(2, '0')}`);
  return [...conNombre, ...conNumero];
}

/** Desde cuándo están derogadas las multas (Ley 27.742, arts. 99 y 100). */
const SIN_MULTAS = '2024-07-09';

const ES_NORMA = /^(las? )?normas?\b|^articulos?\b|^cita\b/;
const EXPLICA_QUE_NO_VA = /derog|no se reclama|sin reclamar/;
const LEYES_DEROGADAS = /\b25\.?323\b|\b25\.?345\b|agravamiento|\bmultas?\b/;
const LEY_DE_EMPLEO = /\b24\.?013\b/;
const ARTICULOS_DEROGADOS = /\bart(iculo)?s?\.? ?(8|9|10|15)\b/;
const ES_SUELDO = /salario|sueldo|remuneracion|haberes|diferencia|horas (extra|suplementaria)/;
const SE_RECLAMA = /reclam|adeud|se deb|impag|rubro|liquid/;
const ORDINARIO = /(proceso|juicio|tramite|via) (laboral )?ordinari/;
const TRASLADO = /traslado (de la demanda )?por (el (termino|plazo) (legal )?de )?(diez|quince|10|15)\b/;

type Caso = {
  problema: Pick<Problema, 'materia'>;
  tipo: string;
  hoy: string;
  egreso?: string;
  liquidacion?: Liquidacion | null;
};

/** «[completar: confirmar…]» queda al lado de algo ya afirmado: si se borra la marca, el hecho queda sin respaldo. */
const SIN_CONFIRMAR = /([^.\n[\]]*)[ \t]*\[completar: *(?:confirm|verific|acredit|comprob|chequear|si es cierto)[^\]]*\]/gi;

function afirmadoSinConfirmar(texto: string): string[] {
  const frases = [...texto.matchAll(SIN_CONFIRMAR)].map((m) => {
    const palabras = m[1].trim().replace(/[,;:(]+$/, '').split(/\s+/).filter(Boolean);
    return palabras.length > 14 ? `…${palabras.slice(-14).join(' ')}` : palabras.join(' ');
  });
  return [...new Set(frases.filter((x) => x.length > 3))];
}

export function controlarEscrito(texto: string, { problema, tipo, hoy, egreso, liquidacion }: Caso): string[] {
  const avisos: string[] = [];
  const normas = pendientesDelTexto(texto).filter((x) => ES_NORMA.test(llano(x)));
  if (normas.length > 0) {
    const cuantas = normas.length === 1 ? 'Quedó 1 norma' : `Quedaron ${normas.length} normas`;
    avisos.push(`${cuantas} sin completar: ${normas.slice(0, 4).map((x) => `«${x}»`).join('; ')}${normas.length > 4 ? ` y ${normas.length - 4} más` : ''}.`);
  }

  const dudosas = afirmadoSinConfirmar(texto);
  if (dudosas.length > 0) {
    avisos.push(
      `El escrito da por cierto algo que falta confirmar: ${dudosas.slice(0, 5).map((x) => `«${x}»`).join('; ')}${dudosas.length > 5 ? ` y ${dudosas.length - 5} más` : ''}. Si no lo podés probar, sacá la frase entera, no solo la marca.`,
    );
  }

  const materia = llano(problema.materia ?? '');
  if (!/laboral|contrato de trabajo|derecho del trabajo/.test(materia) || /public/.test(materia)) return avisos;
  const todo = llano(texto);
  const parrafos = todo.split('\n');

  const multas = parrafos.some((x) => !EXPLICA_QUE_NO_VA.test(x) && (LEYES_DEROGADAS.test(x) || (LEY_DE_EMPLEO.test(x) && ARTICULOS_DEROGADOS.test(x))));
  if (multas && (!egreso || egreso >= SIN_MULTAS)) {
    avisos.push(
      'Nombra multas o agravamientos. Los de las leyes 24.013 (arts. 8 a 15), 25.323 y 25.345 están derogados desde el 9/7/2024 (Ley 27.742, arts. 99 y 100): revisá que no se reclamen.',
    );
  }

  const corte = `${Number(hoy.slice(0, 4)) - 2}${hoy.slice(4, 7)}`;
  const viejos = parrafos
    .filter((x) => ES_SUELDO.test(x) && SE_RECLAMA.test(x) && !x.includes('prescri'))
    .flatMap(mesesNombrados)
    .filter((x) => x < corte)
    .sort();
  if (viejos.length > 0) {
    const [a, m] = viejos[0].split('-');
    avisos.push(
      `Parece reclamar sueldos o diferencias desde ${MESES[Number(m) - 1]} de ${a}. Lo anterior a dos años está prescripto (LCT, art. 256): revisá si es un reclamo o solo cuenta la historia.`,
    );
  }

  if (tipo === 'demanda') {
    if (ORDINARIO.test(todo)) avisos.push('Pide el proceso ordinario. El juicio laboral de la Provincia tramita por el sumario (Ley 147, art. 638).');
    if (TRASLADO.test(todo)) avisos.push('Pide el traslado por un plazo. La Ley 147 prevé que la demanda laboral se conteste en la audiencia (art. 642.2), aunque hay juzgados que dan 10 días para hacerlo por escrito (art. 431.1): ajustalo al criterio del tuyo.');
    if (liquidacion && !texto.includes(pesos(liquidacion.total).slice(1))) {
      avisos.push(`El total del escrito no es el de la liquidación que calculó la app (${pesos(liquidacion.total)}): compará los montos.`);
    }
  }
  return avisos;
}
