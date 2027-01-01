// Lo que completó el abogado y cambia el escrito: se le pasa a la IA, por la
// charla, para que lo use y no quede solo pegado. Los nombres, los documentos y los
// domicilios no van en el pedido: ahí no hay nada que redactar.
import { PEDIDO_DE_AJUSTE, esAjuste } from '../../../supabase/functions/_shared/ajuste';

import { claveDelDato, sePoneSolo, type DatosGuardados } from './datos-guardados';

const SOLO_IDENTIFICA = /^(nombre|apellido|dni|cuit|cuil|domicilio|dominio|matricula|monto|telefono|correo|datos registrales)\b/;
/** Para quién trabajaba sí importa: cambia la prueba. */
const DEL_TRABAJO = /\bempleador/;
const LARGO = 4500;

const renglon = (clave: string, valor: string) => `- ${clave}: ${valor.replace(/\s+/g, ' ').trim()}`;

export const cambiaElEscrito = (pendiente: string) => {
  const clave = claveDelDato(pendiente);
  return DEL_TRABAJO.test(clave) || (!SOLO_IDENTIFICA.test(clave) && !sePoneSolo(clave));
};

/** Los renglones que la IA todavía no vio en este escrito. `pedidos`: los de la charla que no fallaron. */
export function paraAjustar(datos: DatosGuardados, pedidos: string[]): string[] {
  const vistos = new Set(pedidos.filter(esAjuste).flatMap((p) => p.split('\n')));
  return Object.entries(datos).flatMap(([clave, valor]) => {
    const r = renglon(clave, valor);
    return valor.trim() && cambiaElEscrito(clave) && !vistos.has(r) ? [r] : [];
  });
}

/** El pedido entero, hasta donde entra en un mensaje. Lo que no entra queda para otro ajuste. */
export function pedidoDeAjuste(renglones: string[]): string {
  return renglones.reduce((t, r) => (t.length + r.length + 1 > LARGO ? t : `${t}\n${r}`), PEDIDO_DE_AJUSTE);
}

/** En la charla alcanza con cuántos datos fueron. */
export function pedidoALaVista(pedido: string): string {
  const n = pedido.split('\n').length - 1;
  return esAjuste(pedido) && n > 0 ? `Ajustá el escrito ${n === 1 ? 'al dato que completé' : `a los ${n} datos que completé`}.` : pedido;
}

const DE_ENTONCES = /\bal (iniciar|empezar|comenzar)\b|\b(al|cuando) (inicio|comienzo)\b|\bantes de la (union|convivencia)\b/;

/** Lo que conviene aclarar antes de contestar, para que un dato de hoy no quede como uno de entonces. */
export function ayudaDelDato(pendiente: string): string | null {
  const t = pendiente.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (DE_ENTONCES.test(t)) return 'Poné lo de ese momento, no lo de hoy.';
  return null;
}

/** Lo que una respuesta cambia en los números, aunque no se use la IA. */
export function avisosDeLoCompletado(datos: DatosGuardados, escrito?: string): string[] {
  const facturado = Object.entries(datos).some(([k, v]) => /\bfacturacion\b.*\bganancia\b|\bganancia\b.*\bfacturacion\b/.test(k) && /^\W*(es |son )?factur/i.test(v.trim()));
  const sinMediar = Object.entries(datos).some(([k, v]) => /\bmediacion\b.*\bformulario\b|\bformulario\b.*\bmediacion\b/.test(k) && /^\W*(no\b|todav[ií]a no\b|a[uú]n no\b)/i.test(v.trim()));
  // En el escrito que no pide la cuota, o que ya la pide desde el formulario, no hace falta.
  const desdeLaDemanda = escrito === undefined || (/\bcuota\b[^.\n]{0,40}\bdesde la demanda\b/i.test(escrito) && !/Ley 147, art\. 592/.test(escrito));
  return [
    ...(facturado ? ['Pusiste que lo que se sabe de la otra parte es lo que factura, no lo que gana. La cuota y la parte del reembolso salieron de ese número: revisá los montos, o pedí la prueba para saber cuánto le queda.'] : []),
    ...(sinMediar && desdeLaDemanda ? ['Pusiste que la mediación no se hizo, así que la cuota se pide desde la demanda. En Tierra del Fuego se debe desde que se presenta el formulario de mediación (Ley 147, art. 592): si lo presentás antes que la demanda, corregilo y pedila desde ese día.'] : []),
  ];
}
