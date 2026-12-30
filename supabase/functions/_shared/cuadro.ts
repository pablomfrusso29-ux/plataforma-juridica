// El cuadro «Qué dice la demanda / Qué le contestamos»: cada reclamo de la otra
// parte con su respuesta. La demanda se parte en tramos numerados, así se sabe
// qué parte de ella no tiene respuesta sin tener que creerle a la IA. Lo usan la
// app y el servidor.

export type Postura = 'niega' | 'reconoce' | 'discute';
export type Peso = 'decisivo' | 'importante' | 'menor';
export type Tramo = { pagina: number | null; texto: string };

/** Las dos formas de contestar un punto que depende de algo que solo sabe el cliente. */
export type Consulta = { texto: string; si: { postura: Postura; respuesta: string }; no: { postura: Postura; respuesta: string } };

export type Punto = {
  /** «P1», «P2»…: no cambia aunque se reordene o se corrija. */
  id: string;
  titulo: string;
  dice: string;
  /** Copiado de la demanda y verificado; vacío si no coincidía. */
  cita: string;
  pagina: number | null;
  peso: Peso;
  postura: Postura;
  respuesta: string;
  prueba: string;
  /** Solo para el abogado: qué mirar o preguntar antes de afirmarlo, y qué juega en contra. Nunca va al escrito. */
  confirmar: string;
  /** Ids de problema_fuentes cuando se armó. Para usarlos, ver fuenteDelCuadro. */
  fuentes: string[];
  /** La respuesta nombra un artículo o una ley que no está en el análisis ni en la demanda. */
  norma_sin_fuente: boolean;
  /** Mientras no se conteste, la respuesta no se juega en ese hecho. Falta si no hay nada que preguntar y en los primeros cuadros. */
  consulta?: Consulta;
};

export type Cuadro = {
  puntos: Punto[];
  /** Lo que la demanda omite o contradice, y para qué sirve. */
  fallas: { que: string; sirve: string; pagina: number | null }[];
  /** Tramos que la IA dio por formales: se muestran para poder controlarlo. */
  aparte: (Tramo & { motivo: string })[];
  /** Tramos que no quedaron en ningún lado. */
  sueltos: Tramo[];
  /** Lo que no se leyó de la demanda. */
  avisos: string[];
  /** Las fuentes que citan los puntos. Reanalizar las borra y las crea con otro id; la clave es la misma. Falta en los primeros cuadros. */
  citadas?: { id: string; clave: string; cita: string }[];
};

/** Lo que corrigió el abogado, por punto. */
export type CambiosDelCuadro = Record<string, { postura?: Postura; respuesta?: string; elegida?: 'si' | 'no' }>;

export const LARGO_RESPUESTA = 2000;
const POSTURAS: Postura[] = ['niega', 'reconoce', 'discute'];
const PESOS: Peso[] = ['decisivo', 'importante', 'menor'];

const una = (x: unknown) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim() : '');

const MINIMO = 300;
const MAXIMO = 900;

/** La demanda en tramos de unas pocas oraciones, con su página. */
export function partirDemanda(texto: string): Tramo[] {
  const partes = texto.split(/^\[Página (\d+)[^\]]*\]$/m);
  const paginas: Tramo[] = [{ pagina: null, texto: partes[0] }];
  for (let i = 1; i < partes.length; i += 2) paginas.push({ pagina: Number(partes[i]), texto: partes[i + 1] });
  return paginas.flatMap(({ pagina, texto: t }) => {
    const tramos: string[] = [];
    let actual = '';
    const cerrar = () => {
      if (actual) tramos.push(actual);
      actual = '';
    };
    for (const oracion of una(t).split(/(?<=[.;:])\s+(?=[«"“¿(\-–•A-ZÁÉÍÓÚÑ0-9])/)) {
      if (actual && actual.length + oracion.length > MAXIMO) cerrar();
      actual = [actual, oracion].filter(Boolean).join(' ');
      // Una oración que no termina nunca (un escaneo sin puntuación) se corta en un espacio.
      while (actual.length > MAXIMO) {
        const corte = actual.lastIndexOf(' ', MAXIMO);
        tramos.push(actual.slice(0, corte > 0 ? corte : MAXIMO));
        actual = actual.slice(corte > 0 ? corte + 1 : MAXIMO);
      }
      if (actual.length >= MINIMO) cerrar();
    }
    cerrar();
    return tramos.filter((x) => /\p{L}{3}/u.test(x)).map((x) => ({ pagina, texto: x }));
  });
}

/** La demanda como la lee la IA: cada tramo con su número. */
export const demandaNumerada = (tramos: Tramo[]) => tramos.map((t, i) => `[T${i + 1}] ${t.texto}`).join('\n');

const plano = (t: string) =>
  una(t)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Los artículos y las leyes que nombra un texto, sin puntos de miles. */
function normasNombradas(t: string): string[] {
  const x = plano(t.replace(/(\d)\.(\d{3})/g, '$1$2'));
  const salida: string[] = [];
  for (const [, tipo, resto] of x.matchAll(/\b(arts?|articulos?|ley|leyes|decretos?|dec) ((?:(?:n|nro|y|e|a|bis|ter|quater|inc|inciso|[a-z]|\d+) ?)+)/g)) {
    for (const [n] of resto.matchAll(/\d+/g)) salida.push(`${tipo.startsWith('art') ? 'art' : 'ley'} ${n}`);
  }
  return salida;
}

type SalidaDeOpcion = { postura: string; respuesta: string };

export type SalidaDelCuadro = {
  puntos: { titulo: string; dice: string; cita: string; tramos: number[]; peso: string; postura: string; respuesta: string; prueba: string; confirmar: string; fuentes: string[]; pregunta?: string; si?: SalidaDeOpcion; no?: SalidaDeOpcion }[];
  fallas: { que: string; sirve: string; tramos: number[] }[];
  aparte: { desde: number; hasta: number; motivo: string }[];
};

const posturaDe = (x: unknown): Postura => (POSTURAS.includes(x as Postura) ? (x as Postura) : 'discute');

/** Sin las dos respuestas no hay qué elegir: queda como un punto común. */
function consultaDe(p: SalidaDelCuadro['puntos'][number]): Consulta | undefined {
  const texto = una(p.pregunta);
  const de = (o?: SalidaDeOpcion) => ({ postura: posturaDe(o?.postura), respuesta: una(o?.respuesta).slice(0, LARGO_RESPUESTA) });
  const [si, no] = [de(p.si), de(p.no)];
  return texto && si.respuesta && no.respuesta ? { texto, si, no } : undefined;
}

/**
 * Deja la salida de la IA lista para guardar: citas verificadas, fuentes que
 * existen, los puntos por peso y los tramos que quedaron sin respuesta.
 */
export function armarCuadro(s: SalidaDelCuadro, tramos: Tramo[], fuentes: { id: string; clave: string; cita: string; texto: string }[], avisos: string[] = []): Cuadro {
  const entera = ` ${plano(tramos.map((t) => t.texto).join(' '))} `;
  const conocidas = new Set(normasNombradas([...tramos.map((t) => t.texto), ...fuentes.map((f) => f.texto)].join(' . ')));
  const valido = (n: number) => Number.isInteger(n) && n >= 1 && n <= tramos.length;
  const pagina = (ns: number[]) => tramos[ns.filter(valido)[0] - 1]?.pagina ?? null;
  const usados = new Set<number>();
  const puntos = s.puntos
    .filter((p) => una(p.titulo) && una(p.respuesta))
    .map((p) => {
      p.tramos.filter(valido).forEach((n) => usados.add(n));
      const consulta = consultaDe(p);
      const cita = una(p.cita).replace(/^[«"“]|[»"”]$/g, '');
      return {
        titulo: una(p.titulo),
        dice: una(p.dice),
        cita: plano(cita) && entera.includes(` ${plano(cita)} `) ? cita : '',
        pagina: pagina(p.tramos),
        peso: PESOS.includes(p.peso as Peso) ? (p.peso as Peso) : 'importante',
        postura: posturaDe(p.postura),
        respuesta: una(p.respuesta).slice(0, LARGO_RESPUESTA),
        prueba: una(p.prueba),
        confirmar: una(p.confirmar),
        fuentes: [...new Set(p.fuentes.flatMap((f) => fuentes[Number(/^\[*F(\d+)/i.exec(una(f))?.[1]) - 1]?.id ?? []))],
        norma_sin_fuente: normasNombradas([p.respuesta, consulta?.si.respuesta, consulta?.no.respuesta].filter(Boolean).join(' . ')).some((n) => !conocidas.has(n)),
        ...(consulta ? { consulta } : {}),
      } satisfies Omit<Punto, 'id'>;
    })
    .sort((a, b) => PESOS.indexOf(a.peso) - PESOS.indexOf(b.peso))
    .map((p, i) => ({ id: `P${i + 1}`, ...p }));
  const fallas = s.fallas.filter((f) => una(f.que)).map((f) => ({ que: una(f.que), sirve: una(f.sirve), pagina: pagina(f.tramos) }));
  const aparte: Cuadro['aparte'] = [];
  for (const { desde, hasta, motivo } of s.aparte) {
    for (let n = Math.max(1, Math.trunc(desde)); n <= Math.min(hasta, tramos.length); n++) {
      // Si además lo contesta un punto, no está aparte.
      if (usados.has(n)) continue;
      usados.add(n);
      aparte.push({ ...tramos[n - 1], motivo: una(motivo) });
    }
  }
  const enUso = new Set(puntos.flatMap((p) => p.fuentes));
  const citadas = fuentes.filter((f) => enUso.has(f.id)).map(({ id, clave, cita }) => ({ id, clave, cita: una(cita) }));
  return { puntos, fallas, aparte, sueltos: tramos.filter((_, i) => !usados.has(i + 1)), avisos, citadas };
}

/** La fuente que citó un punto entre las que hoy tiene el análisis, o null si ya no está. */
export function fuenteDelCuadro<F extends { id: string; clave?: string | null }>(cuadro: Cuadro, id: string, actuales: F[]): F | null {
  const clave = cuadro.citadas?.find((f) => f.id === id)?.clave;
  return actuales.find((f) => f.id === id) ?? (clave ? actuales.find((f) => f.clave === clave) : undefined) ?? null;
}

/** Los puntos como quedaron después de lo que corrigió el abogado. */
export function puntosDelCuadro(cuadro: Cuadro, cambios: CambiosDelCuadro | null | undefined): (Punto & { corregido: boolean; elegida: 'si' | 'no' | null; pendiente: boolean })[] {
  return cuadro.puntos.map((p) => {
    const c = cambios?.[p.id];
    const respuesta = una(c?.respuesta) || p.respuesta;
    const postura = c?.postura && POSTURAS.includes(c.postura) ? c.postura : p.postura;
    return { ...p, postura, respuesta, corregido: respuesta !== p.respuesta || postura !== p.postura || !!(p.consulta && c), elegida: (p.consulta && c?.elegida) || null, pendiente: !!p.consulta && !c };
  });
}

/** Los cambios con uno más; lo que queda igual a lo propuesto no se guarda. */
export function conCambio(cuadro: Cuadro, cambios: CambiosDelCuadro, id: string, nuevo: { postura: Postura; respuesta: string }): CambiosDelCuadro {
  const { [id]: _, ...resto } = cambios;
  const p = cuadro.puntos.find((x) => x.id === id);
  if (!p) return resto;
  const respuesta = una(nuevo.respuesta).slice(0, LARGO_RESPUESTA);
  // Si había una pregunta, guardar el punto es contestarla, aunque el texto quede igual.
  if (p.consulta) return { ...resto, [id]: { postura: nuevo.postura, respuesta: respuesta || p.respuesta } };
  const c = { ...(nuevo.postura !== p.postura ? { postura: nuevo.postura } : {}), ...(respuesta && respuesta !== p.respuesta ? { respuesta } : {}) };
  return Object.keys(c).length ? { ...resto, [id]: c } : resto;
}

/** Los cambios con la pregunta de un punto contestada; con null vuelve a quedar sin contestar. */
export function conEleccion(cuadro: Cuadro, cambios: CambiosDelCuadro, id: string, elegida: 'si' | 'no' | null): CambiosDelCuadro {
  const { [id]: _, ...resto } = cambios;
  const consulta = cuadro.puntos.find((x) => x.id === id)?.consulta;
  return consulta && elegida ? { ...resto, [id]: { ...consulta[elegida], elegida } } : resto;
}

/** Qué documento es la demanda: por el nombre, y si no, por cómo empieza. Vacío si no se reconoce. */
export function documentosDeLaDemanda(docs: { id: string; nombre: string; comienzo?: string | null }[]): string[] {
  const nombre = (d: { nombre: string }) => plano(d.nombre);
  const esOtraCosa = (n: string) => /\b(contesta\w*|cedula|poder|responde|reconvencion)\b/.test(n);
  const porNombre = docs.filter((d) => /\bdemanda\b/.test(nombre(d)) && !esOtraCosa(nombre(d)));
  if (porNombre.length) return porNombre.map((d) => d.id);
  return docs
    .filter((d) => /\b(promuev\w+|interpon\w+|inici\w+|entabl\w+|deduc\w+)( \w+){0,3} demanda\b/.test(plano((d.comienzo ?? '').slice(0, 3000))) && !esOtraCosa(nombre(d)))
    .map((d) => d.id);
}

const NOMBRE_POSTURA: Record<Postura, string> = { niega: 'Se niega', reconoce: 'Se reconoce', discute: 'Se discute' };

/** Para quien redacta la contestación. «cita» da el número de la fuente en su lista. */
export function bloqueDelCuadro(cuadro: Cuadro, cambios: CambiosDelCuadro | null | undefined, cita: (fuenteId: string) => string | null): string {
  const puntos = puntosDelCuadro(cuadro, cambios);
  if (puntos.length === 0) return '';
  return [
    '<cuadro_de_la_demanda>',
    ...puntos.map((p) => {
      const marcas = p.fuentes.flatMap((f) => cita(f) ?? []);
      return [
        `[[${p.id}]] ${p.titulo}. La demanda dice: ${p.dice}`,
        `${NOMBRE_POSTURA[p.postura]}${p.corregido ? ' (lo decidió el abogado)' : ''}: ${p.respuesta}`,
        p.pendiente && `Falta que el abogado conteste: «${p.consulta!.texto}» No afirmes, reconozcas ni niegues ese hecho en ningún lado del escrito: en su lugar poné [completar: ${p.consulta!.texto.replace(/[[\]¿?]/g, '')}].`,
        p.prueba && `Prueba: ${p.prueba}`,
        marcas.length && `Fuentes: ${marcas.join(' ')}`,
        p.confirmar && `Solo para vos, no va en el escrito: ${p.confirmar}`,
      ]
        .filter(Boolean)
        .join('\n');
    }),
    ...(cuadro.fallas.length ? ['Lo que la demanda omite o contradice:', ...cuadro.fallas.map((f) => `- ${f.que} ${f.sirve}`)] : []),
    'Contestá todos los puntos, cada uno en el lugar del escrito que le toca, y al final del párrafo que lo contesta poné su marca, por ejemplo [[P3]]. El servidor las usa para controlar que no falte ninguno y después las borra. No marques un punto que no contestaste.',
    'La postura de cada punto se respeta: lo que se niega va en la negativa particular, lo que se reconoce no se niega en ningún lado y lo que se discute no se da por cierto. Si un punto choca con <defensas>, mandan las defensas, y avisalo en faltantes.',
    'Lo que dice «Solo para vos» no se escribe ni se insinúa en el texto. Si ahí dice que falta confirmar un hecho, conseguir una pieza o que algo no tiene constancia, la respuesta de ese punto no lo puede afirmar aunque lo diga: en su lugar poné [completar: …], salvo que ese punto lo haya decidido el abogado. Vale para todo el escrito, no solo donde se contesta ese punto. En faltantes contalo solo si puede hacer perder el caso.',
    '</cuadro_de_la_demanda>',
  ].join('\n');
}

const MARCA = /[ \t]*\[\[\s*P(\d+)\s*\]\]/gi;

/** Saca las marcas del escrito y dice qué puntos contestó. */
export function sacarMarcas(texto: string): { texto: string; contestados: string[] } {
  const contestados = new Set<string>();
  const limpio = texto.replace(MARCA, (_m, n: string) => {
    contestados.add(`P${Number(n)}`);
    return '';
  });
  return { texto: limpio, contestados: [...contestados] };
}

/** Los avisos que salen del cuadro cuando el escrito ya está. */
export function avisosDelCuadro(cuadro: Cuadro, cambios: CambiosDelCuadro | null | undefined, contestados: string[]): string[] {
  const puntos = puntosDelCuadro(cuadro, cambios);
  const lista = (ps: Punto[]) => ps.map((p) => `«${p.titulo}»`).join('; ');
  const sin = puntos.filter((p) => !contestados.includes(p.id));
  const pendientes = puntos.filter((p) => p.pendiente);
  const reconocidos = puntos.filter((p) => p.postura === 'reconoce');
  return [
    ...(pendientes.length ? [`Confirmá: ${pendientes.map((p) => p.consulta!.texto).join(' ')} El escrito lo dejó para completar. No lo presentes así: lo que no se reconoce ni se niega puede tomarse como reconocido.`] : []),
    ...(sin.length ? [`Puntos de la demanda que el escrito no contestó: ${lista(sin)}. Sumalos antes de presentar.`] : []),
    ...(cuadro.sueltos.length ? [`${cuadro.sueltos.length === 1 ? 'Una parte de la demanda no quedó' : `${cuadro.sueltos.length} partes de la demanda no quedaron`} en el cuadro. Miralas en Evaluar antes de presentar.`] : []),
    ...(reconocidos.length ? [`Confirmá: el escrito reconoce ${lista(reconocidos)}. Hablalo con el cliente antes de firmar, porque después no se puede volver atrás.`] : []),
  ];
}
