// Qué correos acepta «recibir-avisos» y cómo se guardan. Sin dependencias, para
// probarlo con node (src/lib/portales/portales.test.ts).

export type Clase = 'nacion' | 'pba' | 'verificacion';

/** Dominios desde donde escriben el PJN y la MEV. */
const OFICIALES: { dominio: string; clase: Clase }[] = [
  { dominio: 'pjn.gov.ar', clase: 'nacion' },
  { dominio: 'scba.gov.ar', clase: 'pba' },
];
/** Gmail manda un código a la dirección nueva antes de dejar reenviarle correo. */
const VERIFICACION = 'forwarding-noreply@google.com';

/** Quién escribe, o null si no es un remitente oficial: esos correos no se guardan. */
export function claseDe(remitente: string): Clase | null {
  const r = remitente.trim().toLowerCase();
  if (r === VERIFICACION) return 'verificacion';
  const partes = r.split('@');
  if (partes.length !== 2 || !partes[0]) return null;
  return OFICIALES.find((o) => partes[1] === o.dominio || partes[1].endsWith(`.${o.dominio}`))?.clase ?? null;
}

/** La clave del buzón, que es lo que va antes de la arroba. */
export function claveDe(destinatario: string): string | null {
  return /^<?([a-f0-9]{20})@/i.exec(destinatario.trim())?.[1].toLowerCase() ?? null;
}

const ENTIDADES: Record<string, string> = {
  nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', ordm: 'º', deg: '°',
  aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', uuml: 'ü',
  Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ', Uuml: 'Ü',
};

export function textoDeHtml(html: string): string {
  return html
    .replace(/<(script|style|head)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<(br|\/p|\/div|\/tr|\/li|\/h\d)\b[^>]*>/gi, '\n')
    .replace(/<\/t[dh]\s*>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (todo, e: string) => {
      if (e[0] !== '#') return ENTIDADES[e] ?? todo;
      const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1));
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ' ';
    });
}

export function limpiar(texto: string, maximo: number): string {
  return texto
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '')
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, maximo);
}
