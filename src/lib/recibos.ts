// El recibo simple de un cobro y los mensajes de pago para el cliente. El
// recibo es una constancia: la factura se emite en ARCA y la app no la hace.
import { formatoCorto } from './fechas';
import { formatoMonto, type Cobro } from './honorarios';
import { soloMatricula } from './matricula';

const HASTA_29 =
  'cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve'.split(' ');
const DECENAS = ',,,treinta,cuarenta,cincuenta,sesenta,setenta,ochenta,noventa'.split(',');
const CENTENAS = ',ciento,doscientos,trescientos,cuatrocientos,quinientos,seiscientos,setecientos,ochocientos,novecientos'.split(',');

function hasta999(n: number): string {
  if (n === 100) return 'cien';
  const resto = n % 100;
  const chico = resto < 30 ? HASTA_29[resto] : DECENAS[Math.floor(resto / 10)] + (resto % 10 ? ` y ${HASTA_29[resto % 10]}` : '');
  return [CENTENAS[Math.floor(n / 100)], (resto > 0 || n === 0) && chico].filter(Boolean).join(' ');
}

/** «Veintiuno» y «uno» se acortan delante de «mil» y de «millones». */
const acortar = (t: string) => t.replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un');

function hasta999999(n: number): string {
  const miles = Math.floor(n / 1000);
  const resto = n % 1000;
  if (!miles) return hasta999(resto);
  return [miles === 1 ? 'mil' : `${acortar(hasta999(miles))} mil`, resto > 0 && hasta999(resto)].filter(Boolean).join(' ');
}

/** Un entero en letras, hasta 999.999 millones: más no entra en la base. */
export function enLetras(n: number): string {
  const millones = Math.floor(n / 1_000_000);
  const resto = n % 1_000_000;
  if (!millones) return hasta999999(resto);
  return [millones === 1 ? 'un millón' : `${acortar(hasta999999(millones))} millones`, resto > 0 && hasta999999(resto)].filter(Boolean).join(' ');
}

const NOMBRE_MONEDA: Record<string, string> = { ARS: 'pesos', USD: 'dólares estadounidenses' };

/** «pesos ciento cincuenta mil», «pesos mil con 50/100». */
export function montoEnLetras(monto: number, moneda: string): string {
  const centavos = Math.round(monto * 100);
  const resto = centavos % 100;
  return `${NOMBRE_MONEDA[moneda] ?? moneda} ${enLetras(Math.floor(centavos / 100))}${resto ? ` con ${String(resto).padStart(2, '0')}/100` : ''}`;
}

export type DatosDelRecibo = {
  cobro: Pick<Cobro, 'fecha' | 'monto' | 'moneda' | 'concepto' | 'medio'>;
  cliente: { nombre: string; documento: string | null };
  abogado: { nombre: string; matricula: string | null; domicilio_constituido: string | null };
  /** Título del caso, si el cobro es de uno. */
  caso?: string | null;
};

export const NO_ES_FACTURA = 'Documento no válido como factura.';

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function tituloDelRecibo(d: Pick<DatosDelRecibo, 'cobro' | 'cliente'>): string {
  return `Recibo ${d.cliente.nombre} ${d.cobro.fecha}`;
}

export function reciboHtml(d: DatosDelRecibo): string {
  const { cobro, cliente, abogado } = d;
  const importe = formatoMonto(cobro.monto, cobro.moneda);
  const renglones = [
    ['Recibí de', [cliente.nombre, cliente.documento].filter(Boolean).join(' · ')],
    ['La suma de', `${montoEnLetras(cobro.monto, cobro.moneda)} (${importe})`],
    ['En concepto de', cobro.concepto?.trim() || 'Honorarios profesionales'],
    ['Caso', d.caso ?? ''],
    ['Medio de pago', cobro.medio?.trim() ?? ''],
    ['Fecha del pago', formatoCorto(cobro.fecha)],
  ].filter(([, v]) => v);
  const datos = [abogado.matricula && `Matrícula ${soloMatricula(abogado.matricula)}`, abogado.domicilio_constituido].filter(Boolean).join(' · ');
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(tituloDelRecibo(d))}</title>
<style>@page{size:A4;margin:2cm}body{font-family:Arial,sans-serif;font-size:12pt;line-height:1.5;color:#0f172a}
header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #1e3a8a;padding-bottom:12pt;margin-bottom:18pt}
h1{font-size:20pt;margin:0;color:#1e3a8a}p{margin:0}.importe{font-size:18pt;font-weight:bold;white-space:nowrap}
table{width:100%;border-collapse:collapse}th,td{text-align:left;vertical-align:top;padding:7pt 0;border-bottom:1px solid #cbd5e1}
th{width:32%;font-weight:normal;color:#475569}.firma{margin:70pt 0 0 auto;width:55%;border-top:1px solid #0f172a;padding-top:6pt;text-align:center}
.nota{margin-top:36pt;font-size:10pt;color:#475569}</style></head><body>
<header><div><h1>Recibo de pago</h1><p><b>${esc(abogado.nombre)}</b></p><p>${esc(datos)}</p></div><p class="importe">${esc(importe)}</p></header>
<table>${renglones.map(([k, v]) => `<tr><th>${k}</th><td>${esc(v)}</td></tr>`).join('')}</table>
<p class="firma">Firma y aclaración<br>${esc(abogado.nombre)}</p>
<p class="nota">${NO_ES_FACTURA}</p></body></html>`;
}

const montosJuntos = (saldo: [string, number][]) => saldo.map(([moneda, n]) => formatoMonto(n, moneda)).join(' y ');

/** Null si no debe nada. */
export function mensajeDeSaldo(saldo: Record<string, number>): string | null {
  const debe = Object.entries(saldo).filter(([, n]) => n > 0);
  if (!debe.length) return null;
  return `Hola, te escribo por los honorarios: a hoy queda un saldo pendiente de ${montosJuntos(debe)}. Avisame cuándo te queda cómodo pagarlo. Si ya lo pagaste, mandame el comprobante y lo anoto. ¡Gracias!`;
}

export function mensajeDeCobro(c: DatosDelRecibo['cobro']): string {
  const concepto = c.concepto?.trim();
  return `Hola, te confirmo que recibí tu pago de ${formatoMonto(c.monto, c.moneda)} del ${formatoCorto(c.fecha)}${concepto ? `, por: ${concepto}` : ''}. ¡Gracias!`;
}
