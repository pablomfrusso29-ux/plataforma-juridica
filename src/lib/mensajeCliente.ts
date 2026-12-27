// «Preguntarle al cliente»: el mensaje de WhatsApp con las preguntas de «Falta
// saber» que puede contestar él. Lo manda el abogado, desde su WhatsApp.
import type { Problema } from './tipos';

export type PreguntaAlCliente = {
  /** Como está en «Falta saber». */
  pregunta: string;
  /** Como se le pregunta al cliente. */
  texto: string;
  /** Si le toca contestarla a él, según la IA. */
  sugerida: boolean;
};

/** Las pendientes, primero las que puede contestar el cliente. */
export function preguntasParaElCliente(p: Pick<Problema, 'preguntas_cliente'>, pendientes: string[]): PreguntaAlCliente[] {
  const de = new Map((p.preguntas_cliente ?? []).map((x) => [x.pregunta, x.texto]));
  const todas = pendientes.map((pregunta) => {
    const texto = de.get(pregunta);
    return { pregunta, texto: texto ?? pregunta, sugerida: !!texto };
  });
  return [...todas.filter((x) => x.sugerida), ...todas.filter((x) => !x.sugerida)];
}

/** Si la IA todavía no vio alguna de las pendientes. */
export function faltaPrepararPreguntas(p: Pick<Problema, 'preguntas_cliente'>, pendientes: string[]): boolean {
  const vistas = new Set((p.preguntas_cliente ?? []).map((x) => x.pregunta));
  return pendientes.some((q) => !vistas.has(q));
}

/** Con `documentos`, les suma al final lo que tiene que mandar. */
export function armarMensaje(textos: string[], documentos: string[] = []): string {
  const pedido = documentos.map((d) => `- ${d}`).join('\n');
  if (textos.length === 0) return pedido && `Hola, para avanzar con tu tema necesito que me mandes una foto o el PDF de esto, si lo tenés:\n\n${pedido}`;
  const cuales = textos.length === 1 ? 'que me contestes esto' : 'que me contestes estas preguntas';
  const preguntas = `Hola, para avanzar con tu tema necesito ${cuales}. Si te queda más cómodo, mandame un audio.\n\n${textos.map((t, i) => `${i + 1}. ${t}`).join('\n')}`;
  return pedido ? `${preguntas}\n\nY si los tenés, mandame una foto o el PDF de:\n${pedido}` : preguntas;
}

/**
 * El teléfono como lo pide WhatsApp: con país y sin signos. A los argentinos les
 * suma 54 9 y les quita el 0 y el 15. Null si no se entiende: se elige el
 * contacto en WhatsApp.
 */
export function numeroDeWhatsApp(telefono: string | null | undefined): string | null {
  const t = (telefono ?? '').trim();
  let n = t.replace(/\D/g, '');
  const conPais = t.startsWith('+') || n.startsWith('00');
  n = n.replace(/^00/, '');
  if (conPais && !n.startsWith('54')) return n.length >= 8 && n.length <= 15 ? n : null;
  if (n.startsWith('54') && (conPais || n.length >= 12)) n = n.slice(2);
  if (n.length === 11 && n.startsWith('9')) n = n.slice(1);
  n = n.replace(/^0/, '');
  // Característica de 2 a 4 números, el 15 y el resto: 12 en total.
  if (n.length === 12) n = n.replace(/^(11|[23]\d{2}|[23]\d{3})15(?=\d{6,8}$)/, '$1');
  return /^[1-3]\d{9}$/.test(n) ? `549${n}` : null;
}

export function enlaceDeWhatsApp(telefono: string | null | undefined, mensaje: string): string {
  return `https://wa.me/${numeroDeWhatsApp(telefono) ?? ''}?text=${encodeURIComponent(mensaje)}`;
}
