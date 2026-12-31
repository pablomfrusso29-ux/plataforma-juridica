// La aclaratoria y la reposición que se redactan con IA desde un expediente: qué
// artículos rigen en cada fuero y cómo se arma el pedido. No depende de la base,
// así se prueba sola. Las claves son los plazos del motor (src/lib/plazos), y un
// test controla que cada uno tenga el artículo que funda su plazo.

export const MODELO_RECURSOS = 'claude-sonnet-5-6';

export type TipoRecurso = 'aclaratoria' | 'reposicion';
export const esRecurso = (x: unknown): x is TipoRecurso => x === 'aclaratoria' || x === 'reposicion';

type Fuentes = {
  jurisdiccion: string;
  tipo: TipoRecurso;
  /** El código del que salen los demás artículos del caso. */
  norma: string;
  articulos: string[];
  /** Los de la apelación en subsidio: van solo si el abogado la eligió. */
  apelacion?: string[];
};

const de = (jurisdiccion: string, tipo: TipoRecurso, norma: string, articulos: string, apelacion = ''): Fuentes => {
  const ids = (xs: string) => xs.split(' ').filter(Boolean).map((n) => `${norma}-${n.padStart(3, '0')}`);
  return { jurisdiccion, tipo, norma, articulos: ids(articulos), apelacion: ids(apelacion) };
};

export const RECURSOS: Record<string, Fuentes> = {
  'civ-aclaratoria': de('tdf', 'aclaratoria', 'ley-tdf-147', '267'),
  'civ-reposicion': de('tdf', 'reposicion', 'ley-tdf-147', '268 269 270', '272 276'),
  'nac-aclaratoria': de('nacion', 'aclaratoria', 'ley-nac-17454', '166'),
  'nac-reposicion': de('nacion', 'reposicion', 'ley-nac-17454', '238 239 240 241', '242 248'),
  'nac-lab-aclaratoria': de('nacion', 'aclaratoria', 'ley-nac-18345', '99 100 102 103'),
  // El art. 155 de la Ley 18.345 manda aplicar los arts. 238 a 240 del CPCCN.
  'nac-lab-reposicion': de('nacion', 'reposicion', 'ley-nac-17454', '238 239 240'),
  'ccayt-aclaratoria': de('caba', 'aclaratoria', 'ley-caba-189', '151 218 219 220'),
  'ccayt-aclaratoria-camara': de('caba', 'aclaratoria', 'ley-caba-189', '245 151'),
  'ccayt-reposicion': de('caba', 'reposicion', 'ley-caba-189', '214 215 216 217', '221 223'),
  'consumo-aclaratoria': de('caba', 'aclaratoria', 'ley-caba-6407', '137 138 139'),
  'consumo-reposicion': de('caba', 'reposicion', 'ley-caba-6407', '140 141 142 143', '144 145 146'),
  'pba-aclaratoria': de('pba', 'aclaratoria', 'ley-pba-7425', '166'),
  'pba-aclaratoria-camara': de('pba', 'aclaratoria', 'ley-pba-7425', '267 166'),
  'pba-reposicion': de('pba', 'reposicion', 'ley-pba-7425', '238 239 240 241', '242 248'),
  // La apelación de la Ley 15.057 todavía no rige (Resolución SCBA 1840/24): no se ofrece su artículo.
  'pba-lab-aclaratoria': de('pba', 'aclaratoria', 'ley-pba-15057', '68'),
  'pba-lab-reposicion': de('pba', 'reposicion', 'ley-pba-15057', '69 70'),
  'pba-fam-aclaratoria': de('pba', 'aclaratoria', 'ley-pba-7425', '853 166'),
  'pba-fam-aclaratoria-camara': de('pba', 'aclaratoria', 'ley-pba-7425', '267 166'),
  'pba-fam-reposicion': de('pba', 'reposicion', 'ley-pba-7425', '852 238 239 240 241', '242 248'),
  // En la Biblioteca la Ley 12.008 está corrida un número: ver numeroOficial.
  'pba-ca-aclaratoria': de('pba', 'aclaratoria', 'ley-pba-12008', '51'),
  'pba-ca-reposicion': de('pba', 'reposicion', 'ley-pba-12008', '52 53', '54 55'),
  'cba-aclaratoria': de('cordoba', 'aclaratoria', 'ley-cba-8465', '336 337'),
  'cba-reposicion': de('cordoba', 'reposicion', 'ley-cba-8465', '358 359 360', '361'),
  'cba-lab-reposicion': de('cordoba', 'reposicion', 'ley-cba-7987', '91 92 93', '94'),
  'cba-fam-reposicion': de('cordoba', 'reposicion', 'ley-cba-10305', '134 135 136 137', '143 144'),
  'cba-fam-aclaratoria': de('cordoba', 'aclaratoria', 'ley-cba-8465', '336 337'),
  'cba-ca-aclaratoria': de('cordoba', 'aclaratoria', 'ley-cba-7182', '40'),
  // La Ley 7182 dice cuándo procede (art. 42) pero no fija el plazo: sale del código civil, por su art. 13.
  'cba-ca-reposicion': de('cordoba', 'reposicion', 'ley-cba-8465', '358 359 360'),
  'mza-aclaratoria-auto': de('mendoza', 'aclaratoria', 'ley-mza-9001', '132'),
  'mza-aclaratoria-sentencia': de('mendoza', 'aclaratoria', 'ley-mza-9001', '132'),
  'mza-reposicion': de('mendoza', 'reposicion', 'ley-mza-9001', '131', '133'),
  'mza-lab-aclaratoria': de('mendoza', 'aclaratoria', 'ley-mza-2144', '78'),
  'mza-lab-reposicion': de('mendoza', 'reposicion', 'ley-mza-2144', '83'),
  // Familia (Ley 9120, art. 37) y lo procesal administrativo (Ley 3918, arts. 64 y 76) remiten al código civil.
  'mza-fam-aclaratoria-auto': de('mendoza', 'aclaratoria', 'ley-mza-9001', '132'),
  'mza-fam-aclaratoria-sentencia': de('mendoza', 'aclaratoria', 'ley-mza-9001', '132'),
  'mza-fam-reposicion': de('mendoza', 'reposicion', 'ley-mza-9001', '131'),
  'mza-ca-aclaratoria-auto': de('mendoza', 'aclaratoria', 'ley-mza-9001', '132'),
  'mza-ca-aclaratoria-sentencia': de('mendoza', 'aclaratoria', 'ley-mza-9001', '132'),
  'mza-ca-reposicion': de('mendoza', 'reposicion', 'ley-mza-9001', '131'),
};

/** Las fuentes del plazo elegido, si son de ese recurso y de la provincia del expediente. En la Ciudad también rige lo nacional. */
export function fuentesDelRecurso(tipo: TipoRecurso, regla: unknown, jurisdiccion: string): Fuentes | null {
  const f = typeof regla === 'string' && Object.hasOwn(RECURSOS, regla) ? RECURSOS[regla] : null;
  if (!f || f.tipo !== tipo) return null;
  return f.jurisdiccion === jurisdiccion || (jurisdiccion === 'caba' && f.jurisdiccion === 'nacion') ? f : null;
}

/** En SAIJ, de donde sale la Biblioteca, la Ley 12.008 está corrida un número respecto del texto oficial. */
export const numeroOficial = (normaId: string, numero: string) => (normaId === 'ley-pba-12008' && /^\d+$/.test(numero) ? String(Number(numero) + 1) : numero);

/** Sin la nota de renumeración, que trae otro número de artículo. */
export const textoDelArticulo = (t: string) => t.replace(/^\(ex art[ií]culo[^)]*\)\.?\s*/i, '').replace(/\s*NOTA DE REDACCI[\s\S]*$/, '').trim();

/** Varios códigos no traen epígrafe y el título es la primera oración: «Citación del testigo. 396.1…». */
export function tituloDelArticulo(a: { epigrafe: string | null; texto_vigente: string | null }): string {
  if (a.epigrafe) return a.epigrafe;
  const primera = textoDelArticulo(a.texto_vigente ?? '').split(/[.\n]/)[0];
  return primera.length <= 120 ? primera : '';
}

export type FuenteDelRecurso = { cita: string; texto: string; vigencia?: string };

export type DatosDelRecurso = {
  tipo: TipoRecurso;
  jurisdiccion: string;
  expediente: { tipo: string; fuero: string | null; rol_cliente: string | null };
  resolucion: string;
  pedido: string;
  apelacion: boolean;
  movimientos: { fecha: string; tipo: string; titulo: string; descripcion: string | null }[];
  hechos?: string | null;
  pretension?: string | null;
  vencimientos?: string;
  documentos?: string[];
  hoy: string;
  fuentes: FuenteDelRecurso[];
};

export const INSTRUCCIONES_RECURSOS = `Sos abogado de un estudio jurídico argentino. Redactás un escrito judicial breve, una aclaratoria o una reposición, que el abogado del caso va a revisar y firmar. Escribís en español rioplatense jurídico, claro, en prosa corrida y sin relleno ni repeticiones.

Te paso la resolución, lo que el abogado quiere plantear, datos del expediente y una lista de fuentes numeradas (F1, F2…). Lo que escribió el abogado manda sobre lo demás.

Qué devolvés:
- sumilla: el título en mayúsculas, con lo que se pide.
- cuerpo: desde «I. OBJETO» hasta el último punto del petitorio, con capítulos en números romanos. La aplicación pone antes el encabezado (tribunal, presentante, carátula, domicilio) y después el cierre y la firma: no los escribas, ni dejes marcas para esos datos.
- avisos: lo que el abogado tiene que controlar antes de presentar, hasta 6, del más grave al menos grave, cada uno en no más de dos oraciones. Lo que tiene que decidir o verificar empieza con «Confirmá: ». No repitas un dato suelto que ya marcaste en el texto.

Hechos:
- Usá solo los hechos que te paso. Si falta un dato necesario, escribí [completar: qué falta] en su lugar. La marca reemplaza al dato: no afirmes un hecho y le pongas la marca al lado. Nunca inventes datos.
- Lo que dice la resolución se transcribe entre comillas solo si te paso esas palabras exactas. Si te paso un resumen, contalo sin comillas. No digas que la resolución omite o contradice algo si no surge de lo que te paso.
- No digas que se acompaña un documento, ni que un escrito está presentado, si no surge de los datos.
- A las personas nombralas por su rol en el proceso (esta parte, la demandada, la testigo).
- No calcules ni afirmes en qué fecha vence el plazo, ni digas que se presenta en término si no te paso la fecha de notificación: en ese caso va [completar: fecha de notificación]. Si hay <vencimientos_agendados>, usá esas fechas en los avisos.

Normas:
- Citá solo las fuentes de la lista y solo con la marca de su número entre dobles corchetes, por ejemplo [[F2]], donde va la cita. El servidor la reemplaza por la cita entre paréntesis: no escribas en la frase el número de la norma ni del artículo, y si van varias juntas ponelas seguidas. No cites una fuente que no hace al caso.
- Nunca escribas un artículo, una ley, un fallo, un autor ni un plazo en días que no salga de la lista. Si hace falta uno que no está, no lo pongas en el escrito: decilo en avisos.
- Si la lista está vacía, no hay normas cargadas para esta provincia o este fuero. Escribí [completar: norma que admite el recurso y su plazo] donde vaya, una sola vez, fundá el resto en los hechos y no menciones normas de otra provincia ni de la Nación.
- Leé si la fuente admite el recurso contra este tipo de resolución. Si no lo admite o es dudoso, redactalo igual y ponelo primero en avisos con «Confirmá: ».

La aclaratoria corrige errores materiales, aclara conceptos oscuros o suple omisiones: no pidas que se cambie lo resuelto. Si lo que quiere el abogado cambia lo sustancial, redactá lo que sí entra y avisá qué queda afuera y que habría que recurrirlo.
La reposición va contra el error concreto de la resolución: decí cuál es, por qué surge del expediente y qué tiene que resolverse en su lugar.

Sobre la apelación en subsidio seguí lo que dice «Apelación en subsidio»: si no va, no la interpongas ni la menciones en el escrito, y si conviene pensarla decilo en avisos.

El escrito dice lo que se pide y por qué. Las dudas y los riesgos van solo en avisos. No escribas URLs.`;

export const ESQUEMA_RECURSOS = {
  type: 'object',
  additionalProperties: false,
  required: ['sumilla', 'cuerpo', 'avisos'],
  properties: { sumilla: { type: 'string' }, cuerpo: { type: 'string' }, avisos: { type: 'array', items: { type: 'string' } } },
} as const;

const corto = (t: string | null | undefined, n: number) => {
  const s = (t ?? '').replace(/\s+/g, ' ').trim();
  return s.length > n ? `${s.slice(0, n)}…` : s;
};

const dia = (f: string) => f.slice(0, 10).split('-').reverse().map(Number).join('/');

/** Lo que recibe la IA. No van la carátula, el número ni los datos del cliente: los pone la app en el encabezado. */
export function pedidoDelRecurso(d: DatosDelRecurso, lugar: string): string {
  return [
    `Escrito: ${d.tipo === 'aclaratoria' ? 'pedido de aclaración, corrección o ampliación de una resolución' : 'recurso de reposición'}.`,
    lugar,
    `Expediente ${d.expediente.tipo}${d.expediente.fuero ? `, fuero ${corto(d.expediente.fuero, 100)}` : ''}.${d.expediente.rol_cliente ? ` El cliente es la parte ${d.expediente.rol_cliente}.` : ''}`,
    `Fecha de hoy: ${dia(d.hoy)}`,
    `<resolucion>\n${d.resolucion || '[El abogado no la cargó.]'}\n</resolucion>`,
    `<lo_que_plantea_el_abogado>\n${d.pedido}\n</lo_que_plantea_el_abogado>`,
    d.tipo === 'reposicion' && `Apelación en subsidio: ${d.apelacion ? 'sí, el abogado la eligió. Interponela en un capítulo breve, con los mismos fundamentos.' : 'no va, el abogado eligió no ponerla.'}`,
    d.vencimientos,
    d.movimientos.length > 0 && `<historial_del_expediente>\n${d.movimientos.map((m) => `- ${dia(m.fecha)} (${m.tipo.replace(/_/g, ' ')}): ${corto(m.titulo, 200)}${m.descripcion ? `. ${corto(m.descripcion, 600)}` : ''}`).join('\n')}\n</historial_del_expediente>`,
    d.hechos && `Hechos del caso: ${corto(d.hechos, 3000)}`,
    d.pretension && `Lo que pide el cliente en el caso: ${corto(d.pretension, 1000)}`,
    ...(d.documentos ?? []),
    `<fuentes>\n${d.fuentes.map((f, i) => `[F${i + 1}] ${f.cita}${f.vigencia ? `\n${f.vigencia}` : ''}\n${corto(f.texto, 1800)}`).join('\n\n') || '(vacía: no hay normas cargadas para este caso)'}\n</fuentes>`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

const NOMBRA_NORMA = /\b(?:arts?\.|art[ií]culos?)\s*\d+|\b(?:ley|decreto(?:-ley)?|acordada)\s+(?:provincial\s+|nacional\s+)?(?:n[.º°]*\s*)*\d[\d./]*|\bFallos:?\s*\d+/gi;

/** «Ley provincial N.º 147 — Código Procesal…» queda «Ley provincial N.º 147». */
const nombreCorto = (norma: string) => norma.split(' — ').find((x) => /^(?:Ley|Decreto)\b/.test(x)) ?? norma;

/** Junta los artículos de una misma norma. El nombre completo va solo la primera vez que aparece en el escrito. */
function juntarCitas(citas: string[], nombradas: Set<string>): string {
  const porNorma = new Map<string, string[]>();
  for (const c of new Set(citas)) {
    const i = c.lastIndexOf(', art. ');
    const [norma, articulo] = i < 0 ? [c, ''] : [c.slice(0, i), c.slice(i + 7)];
    porNorma.set(norma, [...(porNorma.get(norma) ?? []), ...(articulo ? [articulo] : [])]);
  }
  return [...porNorma]
    .map(([norma, arts]) => {
      const nombre = nombradas.has(norma) ? nombreCorto(norma) : norma;
      nombradas.add(norma);
      if (!arts.length) return nombre;
      return arts.length === 1 ? `${nombre}, art. ${arts[0]}` : `${nombre}, arts. ${arts.slice(0, -1).join(', ')} y ${arts.at(-1)}`;
    })
    .join('; ');
}

const plano = (t: string) => t.replace(/\s+/g, ' ').toLowerCase();

/**
 * Pone las citas en lugar de las marcas y avisa lo que la IA nombró sin fuente.
 * Lo que ya estaba en lo que escribió el abogado no se avisa.
 */
export function controlarRecurso(s: { sumilla: string; cuerpo: string; avisos: string[] }, fuentes: FuenteDelRecurso[], delAbogado: string): { sumilla: string; cuerpo: string; avisos: string[] } {
  const avisos: string[] = [];
  const dicho = plano(delAbogado);
  const sueltas = [...new Set([...`${s.sumilla}\n${s.cuerpo}`.matchAll(NOMBRA_NORMA)].map((m) => m[0]))].filter((x) => !dicho.includes(plano(x)));
  if (sueltas.length) avisos.push(`Confirmá: el escrito nombra ${sueltas.map((x) => `«${x}»`).join(', ')} sin una fuente de la Biblioteca. Controlalo o borralo.`);
  const nombradas = new Set<string>();
  const citar = (t: string) =>
    t
      .replace(/https?:\/\/\S+/gi, '')
      // Dos llaves son un campo de los modelos: el texto de la IA no puede traer uno.
      .replace(/\{\{|\}\}/g, '')
      .replace(/(?:\[\[\s*F\d+\s*\]\]\s*)+/gi, (grupo) => {
        const citas = [...grupo.matchAll(/F(\d+)/gi)].map((m) => {
          const f = fuentes[Number(m[1]) - 1];
          if (!f) avisos.push('La IA marcó una cita que no está entre las fuentes: completala o borrala.');
          return f ? f.cita : '[completar: cita]';
        });
        return `(${juntarCitas(citas, nombradas)})${/\s$/.test(grupo) ? ' ' : ''}`;
      })
      .replace(/ +([.,;:])/g, '$1')
      .trim();
  if (!fuentes.length) avisos.unshift('No hay normas cargadas en la Biblioteca para este recurso en esta provincia o este fuero. El escrito no las cita: completá la norma y controlá el plazo.');
  const cuerpo = citar(s.cuerpo);
  if (!/^[IVX\d]+\s*[.)-]+\s*PETITORIO\b/im.test(cuerpo)) avisos.unshift('El escrito quedó sin petitorio. No lo presentes así: volvé a redactarlo o completalo a mano.');
  return { sumilla: citar(s.sumilla), cuerpo, avisos: [...avisos, ...s.avisos.map(citar).filter((x) => x.length > 5)] };
}
