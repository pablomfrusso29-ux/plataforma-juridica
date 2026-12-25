// «Avisar al cliente»: a quién conviene avisarle, qué decirle y cómo responder
// lo que siempre preguntan. Son reglas fijas, sin IA, con los datos del caso.
//
// Los mensajes nunca prometen resultados ni fechas de vencimiento, y no llevan
// la descripción de los movimientos: es del abogado y puede tener notas internas.
// Todo lo manda el abogado, después de leerlo.
import { guiaDelCaso, nombreDeEtapa, pasosConEstado } from './etapas';
import { diasEntre, fechaDeInstante, formatoCorto, formatoLargo, sumarDias } from './fechas';
import { numeroDeWhatsApp } from './mensajeCliente';
import { FERIAS_JUDICIALES } from './plazos/calendario';
import type { AvisoCliente, Caso, Cliente, Expediente, MedioAviso, Movimiento, Presentacion, Vencimiento } from './tipos';

/** Días sin movimientos ni avisos para proponer «sin novedades». */
export const DIAS_SIN_NOVEDADES = 15;
/** Un movimiento más viejo que esto ya no se propone avisar como novedad. */
export const DIAS_DE_NOVEDAD = 7;

type EscritoPresentado = { id: string; titulo: string } & Presentacion;

/** Lo que se lee de cada caso abierto. */
export type CasoParaAvisar = Caso & {
  clientes: Pick<Cliente, 'nombre' | 'tipo' | 'telefono'> | null;
  expedientes: (Pick<Expediente, 'id' | 'tipo' | 'estado' | 'jurisdiccion'> & {
    movimientos: (Pick<Movimiento, 'id' | 'fecha' | 'tipo' | 'titulo' | 'descripcion'> & { created_at: string })[];
  })[];
  vencimientos: Pick<Vencimiento, 'id' | 'titulo' | 'fecha' | 'movimiento_id' | 'norma' | 'cumplido'>[];
  problemas: { titulo: string; hechos?: string | null; pretension?: string | null; documentos: string | null; problema_escritos: EscritoPresentado[] }[];
  escritos: EscritoPresentado[];
  avisos_cliente: AvisoCliente[];
};

/** Algo que pasó en el caso y le puede interesar al cliente. */
export type HechoAvisable = {
  /** 'm-<movimiento>' o 'p-<escrito>', como en la cronología. */
  clave: string;
  fecha: string;
  /** Cuándo se cargó; nulo en los escritos presentados sin expediente. */
  creado: string | null;
  tipo: Exclude<Movimiento['tipo'], 'nota'>;
  titulo: string;
  descripcion: string | null;
  /** Dónde tramita; nulo si no hay expediente. */
  en: Expediente['tipo'] | null;
};

const sinAcentos = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// --- Casos en los que un mensaje puede poner en riesgo al cliente -------------

const VIOLENCIA =
  /violencia (familiar|domestica|intrafamiliar|de genero|contra la mujer)|exclusion del? hogar|(prohibicion|restriccion|impedimento) de (acercamiento|contacto)|perimetral|medidas? de proteccion|boton antipanico|abuso sexual/;

type ProblemaDelCaso = { titulo: string; hechos?: string | null; pretension?: string | null };
type CasoConMedio = Pick<Caso, 'titulo' | 'materia' | 'descripcion' | 'medio_aviso'> & { problemas?: ProblemaDelCaso[] };

/** Mira también los hechos del análisis: un divorcio puede ser un caso de violencia. */
export function esCasoProtegido(c: Omit<CasoConMedio, 'medio_aviso'>): boolean {
  const delAnalisis = (c.problemas ?? []).flatMap((p) => [p.titulo, p.hechos, p.pretension]);
  return VIOLENCIA.test(sinAcentos([c.titulo, c.materia, c.descripcion, ...delAnalisis].filter(Boolean).join(' · ')));
}

/** Cómo se le avisa; 'apagado' si hay que acordarlo antes. */
export function medioDelCaso(c: CasoConMedio): MedioAviso | 'apagado' {
  return c.medio_aviso ?? (esCasoProtegido(c) ? 'apagado' : 'whatsapp');
}

export type CasoDelCliente = CasoConMedio & Pick<Caso, 'id' | 'medio_aviso_detalle'>;

/**
 * Lo que hay que respetar antes de escribirle o llamar a un cliente. El
 * teléfono es uno solo: alcanza con un caso, aunque esté cerrado.
 */
export function cuidadosDelCliente<C extends CasoDelCliente>(casos: C[], sinCaso: ProblemaDelCaso[]) {
  return {
    /** Casos de violencia en los que falta acordar el medio. */
    porAcordar: casos.filter((c) => medioDelCaso(c) === 'apagado'),
    /** Los que acordaron otra cosa que su WhatsApp de siempre. */
    acordados: casos.filter((c) => c.medio_aviso && c.medio_aviso !== 'whatsapp'),
    /** Una consulta de violencia que todavía no es un caso: no hay dónde guardar el medio. */
    consulta: sinCaso.some((p) => esCasoProtegido({ titulo: p.titulo, materia: null, descripcion: null, problemas: [p] })),
  };
}

// --- Qué pasó -------------------------------------------------------------------

/** Del más nuevo al más viejo. Las notas y lo que todavía no pasó no cuentan. */
export function hechosDelCaso(c: Pick<CasoParaAvisar, 'expedientes' | 'escritos' | 'problemas'>, hoy: string): HechoAvisable[] {
  const deExpedientes = c.expedientes.flatMap((e) =>
    e.movimientos.flatMap((m): HechoAvisable[] =>
      m.tipo === 'nota'
        ? []
        : [{ clave: `m-${m.id}`, fecha: m.fecha, creado: m.created_at, tipo: m.tipo, titulo: m.titulo, descripcion: m.descripcion, en: e.tipo }],
    ),
  );
  const sueltos = [...c.escritos, ...c.problemas.flatMap((p) => p.problema_escritos)].flatMap((e): HechoAvisable[] =>
    e.presentado_el && !e.presentado_en
      ? [{ clave: `p-${e.id}`, fecha: e.presentado_el, creado: null, tipo: 'escrito_propio', titulo: e.titulo, descripcion: null, en: null }]
      : [],
  );
  return [...deExpedientes, ...sueltos]
    .filter((h) => h.fecha <= hoy)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || Date.parse(b.creado ?? b.fecha) - Date.parse(a.creado ?? a.fecha));
}

const DELICADO =
  /sentencia|cautelar|embargo|inhibicion|rechaz|desestim|denieg|denega|sancion|cesant|exonera|remate|desalojo|intimacion de pago|multa|detencion|prision|caducidad/;

/** Una resolución o algo que puede ser mala noticia: conviene llamar antes de escribir. */
export function esDelicado(h: Pick<HechoAvisable, 'tipo' | 'titulo'>): boolean {
  if (h.tipo === 'escrito_propio' || h.tipo === 'escrito_contraparte' || h.tipo === 'audiencia') return false;
  return h.tipo === 'resolucion' || DELICADO.test(sinAcentos(h.titulo));
}

function yaSeAviso(h: HechoAvisable, avisos: AvisoCliente[]): boolean {
  return avisos.some((a) => {
    if (a.hecho === h.clave) return true;
    // Contestar «¿qué documentos llevo?» no le cuenta lo que pasó.
    if (a.clase === 'respuesta') return false;
    return h.creado ? Date.parse(a.created_at) >= Date.parse(h.creado) : fechaDeInstante(a.created_at) > h.fecha;
  });
}

export type Propuesta = {
  clase: 'movimiento' | 'delicado' | 'sin_novedades' | 'apagado';
  titulo: string;
  hecho: HechoAvisable | null;
};

/** Qué conviene avisarle hoy al cliente de este caso; nulo si está al día. */
export function propuestaDeAviso(c: CasoParaAvisar, hoy: string): Propuesta | null {
  if (c.etapa === 'cerrado') return null;
  if (medioDelCaso(c) === 'apagado') return { clase: 'apagado', titulo: 'Falta acordar un medio seguro', hecho: null };
  const hechos = hechosDelCaso(c, hoy);
  const nuevos = hechos.filter((h) => diasEntre(h.fecha, hoy) <= DIAS_DE_NOVEDAD && !yaSeAviso(h, c.avisos_cliente));
  // Si hay varios sin avisar, primero el delicado, aunque no sea el último.
  const hecho = nuevos.find(esDelicado) ?? nuevos[0];
  if (hecho) return { clase: esDelicado(hecho) ? 'delicado' : 'movimiento', titulo: hecho.titulo, hecho };

  const ultimo = hechos[0];
  if (!ultimo) return null;
  const contacto = c.avisos_cliente.map((a) => fechaDeInstante(a.created_at)).sort().at(-1) ?? '';
  const desde = contacto > ultimo.fecha ? contacto : ultimo.fecha;
  if (diasEntre(desde, hoy) < DIAS_SIN_NOVEDADES) return null;
  return { clase: 'sin_novedades', titulo: `${diasEntre(ultimo.fecha, hoy)} días sin movimientos`, hecho: ultimo };
}

const ORDEN: Propuesta['clase'][] = ['delicado', 'movimiento', 'sin_novedades', 'apagado'];

export type CasoConPropuesta = { caso: CasoParaAvisar; propuesta: Propuesta };

/** Lo delicado primero; dentro de cada clase, lo más reciente, y en «sin novedades», lo más viejo. */
export function aQuienAvisar(casos: CasoParaAvisar[], hoy: string): CasoConPropuesta[] {
  return casos
    .flatMap((caso) => {
      const propuesta = propuestaDeAviso(caso, hoy);
      return propuesta ? [{ caso, propuesta }] : [];
    })
    .sort((a, b) => {
      const porClase = ORDEN.indexOf(a.propuesta.clase) - ORDEN.indexOf(b.propuesta.clase);
      const porFecha = (a.propuesta.hecho?.fecha ?? '').localeCompare(b.propuesta.hecho?.fecha ?? '');
      return porClase || (a.propuesta.clase === 'sin_novedades' ? porFecha : -porFecha);
    });
}

// --- Los mensajes ---------------------------------------------------------------

/** "16 de noviembre"; con el año si no es el de hoy. */
function diaYMes(fecha: string, hoy: string): string {
  const [, ...resto] = formatoLargo(fecha).split(' ');
  return resto.join(' ') + (fecha.slice(0, 4) === hoy.slice(0, 4) ? '' : ` de ${fecha.slice(0, 4)}`);
}

function cuando(fecha: string, hoy: string): string {
  const dif = diasEntre(fecha, hoy);
  return dif === 0 ? 'hoy' : dif === 1 ? 'ayer' : `el ${diaYMes(fecha, hoy)}`;
}

const enMinuscula = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
const enMayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const limpio = (t: string) => t.trim().replace(/[.\s]+$/, '');

/** Lo que pasó, como se lo diría a un cliente. Si no se reconoce, va el título entre comillas. */
function loQuePaso(h: Pick<HechoAvisable, 'tipo' | 'titulo'>): string {
  const titulo = limpio(h.titulo);
  const t = sinAcentos(titulo);
  switch (h.tipo) {
    case 'escrito_propio':
      if (/^contest\w* (de |la )*demanda/.test(t)) return 'contestamos la demanda';
      if (/^((promueve|inicia|interpone) )?demanda/.test(t)) return 'presentamos la demanda';
      if (/^recurso /.test(t)) return `presentamos el ${enMinuscula(titulo)}`;
      if (/^descargo/.test(t)) return 'presentamos el descargo';
      if (/^alegato/.test(t)) return 'presentamos el alegato';
      return `presentamos un escrito: «${titulo}»`;
    case 'escrito_contraparte':
      return `la otra parte presentó un escrito: «${titulo}»`;
    case 'cedula':
      return `nos notificaron: «${titulo}»`;
    case 'resolucion':
      return `salió una resolución: «${titulo}»`;
    case 'audiencia':
      return 'fue la audiencia';
    default:
      return `hubo un movimiento: «${titulo}»`;
  }
}

/** El nombre de pila si se reconoce; si no, el saludo va solo. */
export function saludo(cliente: Pick<Cliente, 'nombre' | 'tipo'> | null): string {
  if (!cliente || cliente.tipo !== 'persona' || !/^[\p{L}\s,.'-]+$/u.test(cliente.nombre)) return 'Hola.';
  const [antes, despues] = cliente.nombre.split(',');
  const nombre = (despues ?? antes).trim().split(/\s+/)[0] ?? '';
  // «PÉREZ JUAN»: todo en mayúsculas y sin coma no dice cuál es el nombre.
  if (nombre.length < 2 || (!despues && antes === antes.toUpperCase())) return 'Hola.';
  return `Hola, ${nombre.charAt(0).toUpperCase()}${nombre.slice(1).toLowerCase()}.`;
}

/** La feria que está en curso o empieza dentro de los 15 días, si hay un juicio activo de Tierra del Fuego. */
function fraseDeFeria(c: Pick<CasoParaAvisar, 'expedientes'>, hoy: string): string {
  if (!c.expedientes.some((e) => e.tipo === 'judicial' && e.estado === 'activo' && e.jurisdiccion === 'tdf')) return '';
  const f = FERIAS_JUDICIALES.find((x) => x.hasta >= hoy && x.desde <= sumarDias(hoy, 15));
  if (!f) return '';
  const hasta = diaYMes(f.hasta, hoy);
  return f.desde <= hoy
    ? `Hasta el ${hasta} hay feria judicial, así que es normal que no haya movimientos.`
    : `Del ${diaYMes(f.desde, hoy)} al ${hasta} hay feria judicial, así que es normal que no haya movimientos.`;
}

function loQueSigue(h: HechoAvisable): string {
  if (h.en === 'judicial') return 'Ahora le toca al juzgado dar el próximo paso.';
  if (h.en === 'administrativo') return 'Ahora tiene que responder el organismo.';
  return 'Ahora hay que esperar la respuesta.';
}

const parrafos = (...p: string[]) => p.filter(Boolean).join('\n\n');
const juntar = (...p: string[]) => p.filter(Boolean).join(' ');

/** Lo que falta completar a mano; mientras esté, no se puede mandar. */
export const FALTA = '[completar]';

export function armarAviso(c: CasoParaAvisar, p: Propuesta, hoy: string): string {
  const h = p.hecho;
  if (!h || p.clase === 'apagado') return '';
  const hola = saludo(c.clientes);
  const feria = fraseDeFeria(c, hoy);
  const paso = `${cuando(h.fecha, hoy)} ${loQuePaso(h)}`;
  if (p.clase === 'delicado') {
    const decidir = plazosDelHecho(c, h).length > 0;
    return parrafos(
      `${hola} Como te conté por teléfono, ${paso}.`,
      decidir
        ? 'Tenemos que decidir si presentamos algo. Confirmame por acá qué querés hacer: cuanto antes me digas, más tiempo tengo para prepararlo.'
        : 'Si te quedó alguna duda, escribime.',
    );
  }
  if (p.clase === 'sin_novedades') {
    return parrafos(
      `${hola} Te cuento cómo sigue tu caso. Todavía no hay novedades: lo último fue ${cuando(h.fecha, hoy)}, cuando ${loQuePaso(h)}.`,
      feria || 'Que no haya novedades no significa que haya un problema. Lo estoy siguiendo.',
      'Apenas pase algo, te escribo.',
    );
  }
  switch (h.tipo) {
    case 'escrito_propio':
      return parrafos(`${hola} ${enMayuscula(paso)}.`, juntar(loQueSigue(h), feria), 'Por ahora no tenés que hacer nada. Apenas haya una novedad, te escribo.');
    case 'audiencia':
      return parrafos(`${hola} ${enMayuscula(paso)}. ${FALTA}`, juntar(feria, 'Apenas haya una novedad, te escribo.'));
    default:
      return parrafos(`${hola} Hay una novedad en tu caso: ${paso}.`, 'La estoy viendo. Si necesito algo de vos, te escribo.', feria);
  }
}

/** Los plazos pendientes que nacieron de esa notificación. Son para el abogado, no van en el mensaje. */
export function plazosDelHecho(c: Pick<CasoParaAvisar, 'vencimientos'>, h: HechoAvisable) {
  return c.vencimientos.filter((v) => !v.cumplido && v.movimiento_id && h.clave === `m-${v.movimiento_id}`).sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/** Por qué se propone: lo ve solo el abogado. */
export function motivosDelAviso(c: CasoParaAvisar, p: Propuesta): string[] {
  if (p.clase === 'apagado') return ['Parece un caso de violencia familiar. Otra persona podría ver el teléfono.'];
  const h = p.hecho!;
  const ultimo = c.avisos_cliente.filter((a) => a.estado === 'mandado').map((a) => a.created_at).sort().at(-1);
  return [
    `${p.clase === 'sin_novedades' ? 'Lo último: ' : ''}${h.titulo}, ${formatoCorto(h.fecha)}.`,
    ultimo ? `Último aviso: ${formatoCorto(fechaDeInstante(ultimo))}.` : 'Todavía no le mandaste ningún aviso desde la app.',
  ];
}

// --- Respuestas a lo que siempre preguntan -----------------------------------------

export type IdPregunta = 'novedades' | 'cuanto_falta' | 'que_paso' | 'documentos' | 'tengo_que_ir';

export const PREGUNTAS: { id: IdPregunta; texto: string }[] = [
  { id: 'novedades', texto: '¿Hay alguna novedad?' },
  { id: 'cuanto_falta', texto: '¿Cuánto falta?' },
  { id: 'que_paso', texto: '¿Qué pasó en la audiencia?' },
  { id: 'documentos', texto: '¿Qué documentos llevo?' },
  { id: 'tengo_que_ir', texto: '¿Tengo que ir a la audiencia?' },
];

const esAudiencia = (titulo: string) => /\baudiencia/.test(sinAcentos(titulo));

/** La próxima audiencia agendada. La hora solo está si va en el título. */
export function proximaAudiencia(c: Pick<CasoParaAvisar, 'vencimientos'>, hoy: string) {
  const v = c.vencimientos
    .filter((x) => !x.cumplido && x.fecha >= hoy && esAudiencia(x.titulo) && !/^(preparar|ultimo dia)/.test(sinAcentos(x.titulo)))
    .sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
  if (!v) return null;
  const hora = v.titulo.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/);
  return { fecha: v.fecha, hora: hora ? `${hora[1]}:${hora[2]}` : null };
}

/** Los documentos que nombra el análisis: algunos ya los puede tener el cliente, así que los elige el abogado. */
export function documentosDelAnalisis(c: Pick<CasoParaAvisar, 'problemas'>): string[] {
  const items = c.problemas
    .flatMap((p) => (p.documentos ?? '').split(/\n+|;\s*|\.\s+(?=\p{Lu})/u))
    .map((x) => limpio(x.replace(/^\s*(?:[-•*]|\d+[.)])\s+/, '')))
    .filter((x) => x.length > 2);
  return [...new Set(items)];
}

/** Lo que el caso no dice y completa el abogado al responder. */
export type DatosDeRespuesta = { quePaso: string; documentos: string[]; tieneQueIr: boolean | null };

export type Respuesta = {
  texto: string;
  /** De dónde salió, para el abogado. */
  origen: string;
  /** Qué dato hay que pedirle al abogado, si el caso no lo tiene. */
  pide: 'que_paso' | 'documentos' | 'tiene_que_ir' | null;
  /** Lo que cuenta, para no volver a proponerlo. */
  hecho: HechoAvisable | null;
};

const enLista = (xs: string[]) => (xs.length < 2 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`);

export function responder(c: CasoParaAvisar, id: IdPregunta, datos: DatosDeRespuesta, hoy: string): Respuesta {
  const hola = saludo(c.clientes);
  const hechos = hechosDelCaso(c, hoy);
  const audiencia = proximaAudiencia(c, hoy);
  const diaAudiencia = audiencia ? `el ${enMinuscula(formatoLargo(audiencia.fecha))}${audiencia.hora ? ` a las ${audiencia.hora}` : ''}` : '';
  const feria = fraseDeFeria(c, hoy);
  switch (id) {
    case 'novedades': {
      const h = hechos[0] ?? null;
      return {
        texto: parrafos(
          h ? `${hola} Lo último fue ${cuando(h.fecha, hoy)}, cuando ${loQuePaso(h)}.` : `${hola} Todavía no hay novedades en tu caso. Lo estoy siguiendo.`,
          audiencia ? `Lo próximo es la audiencia, ${diaAudiencia}.` : feria,
          'Si pasa algo, te escribo.',
        ),
        origen: h ? `Armado con la última actuación (${formatoCorto(h.fecha)}) y la agenda.` : 'El caso todavía no tiene actuaciones.',
        pide: null,
        hecho: h,
      };
    }
    case 'cuanto_falta': {
      const guia = guiaDelCaso(c);
      // El recurso y la ejecución no siempre pasan: no se le anuncian.
      const siguen = guia
        ? pasosConEstado(guia, false).filter((p) => p.estado === 'falta' && p.id !== 'recurso' && p.id !== 'ejecucion').map((p) => p.nombre.toLowerCase())
        : [];
      return {
        texto: parrafos(
          `${hola} Hoy no te puedo dar una fecha, porque no depende solo de nosotros.`,
          juntar(
            `Ahora estamos en esta etapa: ${nombreDeEtapa(c).toLowerCase()}.`,
            siguen.length ? `Después ${siguen.length === 1 ? 'viene' : 'vienen'}: ${enLista(siguen)}.` : '',
            audiencia ? `Lo próximo que ya tiene día es la audiencia, ${diaAudiencia}.` : '',
          ),
          juntar(feria, 'Te voy avisando cada paso.'),
        ),
        origen: 'Armado con la etapa del caso y la agenda.',
        pide: null,
        hecho: null,
      };
    }
    case 'que_paso': {
      const h = hechos.find((x) => x.tipo === 'audiencia') ?? null;
      const agendada = c.vencimientos.filter((v) => v.fecha <= hoy && esAudiencia(v.titulo)).map((v) => v.fecha).sort().at(-1);
      const fecha = h?.fecha ?? agendada;
      if (!fecha) {
        return {
          texto: `${hola} Todavía no hubo audiencia. ${audiencia ? `Es ${diaAudiencia}.` : 'Cuando haya fecha, te aviso y la preparamos.'}`,
          origen: 'El caso no tiene una audiencia hecha.',
          pide: null,
          hecho: null,
        };
      }
      const dato = limpio(datos.quePaso);
      return {
        texto: parrafos(
          `${hola} Te cuento cómo fue la audiencia (${cuando(fecha, hoy)}): ${dato ? enMinuscula(dato) : FALTA}.`,
          audiencia && audiencia.fecha > fecha ? `La próxima es ${diaAudiencia}.` : 'Apenas haya una novedad, te escribo.',
        ),
        origen: 'Se completa con lo que escribas arriba.',
        pide: 'que_paso',
        hecho: h,
      };
    }
    case 'documentos':
      return {
        texto: parrafos(
          `${hola} Para tu caso necesito:\n\n${datos.documentos.length ? datos.documentos.map((d, i) => `${i + 1}. ${enMayuscula(d)}`).join('\n') : FALTA}`,
          'Si podés, sacales una foto y mandámela por acá.',
        ),
        origen: 'Va lo que marques o escribas arriba.',
        pide: 'documentos',
        hecho: null,
      };
    case 'tengo_que_ir':
      if (!audiencia) {
        return {
          texto: `${hola} Por ahora no hay ninguna audiencia fijada. Cuando haya fecha, te digo el día, la hora y si tenés que venir.`,
          origen: 'La agenda del caso no tiene audiencias.',
          pide: null,
          hecho: null,
        };
      }
      return {
        texto:
          datos.tieneQueIr === false
            ? `${hola} No, no hace falta que vengas. La audiencia es ${diaAudiencia} y voy yo. Después te cuento cómo fue.`
            : `${hola} ${datos.tieneQueIr ? 'Sí, tenés que venir.' : FALTA} La audiencia es ${diaAudiencia}. Traé el DNI. Unos días antes hablamos para prepararla.`,
        origen: `Armado con la agenda del caso.${audiencia.hora ? '' : ' La hora no está cargada: agregala.'}`,
        pide: 'tiene_que_ir',
        hecho: null,
      };
  }
}

// --- Por qué medio ---------------------------------------------------------------

export const MEDIOS: { valor: MedioAviso; titulo: string; detalle: string }[] = [
  { valor: 'persona', titulo: 'Solo en persona', detalle: 'En el estudio, sin mensajes ni llamadas' },
  { valor: 'llamada', titulo: 'Llamada en un horario', detalle: 'Lo llamás vos cuando puede hablar' },
  { valor: 'otro', titulo: 'Otro teléfono', detalle: 'El mensaje solo pide que te llame, sin decir por qué' },
  { valor: 'whatsapp', titulo: 'Su WhatsApp de siempre', detalle: 'Con el mensaje completo' },
];

/** Lo que va al otro teléfono: no dice de qué se trata. */
export const MENSAJE_NEUTRO = 'Hola. Cuando puedas, llamame.';

export type Envio =
  | { modo: 'whatsapp'; telefono: string | null; texto: string; aclaracion: string | null }
  /** No se manda: es una guía de qué contarle. */
  | { modo: 'contar'; texto: string; aclaracion: string };

/** Cómo sale lo que hay para contar, según el medio del caso. Nulo si los avisos están apagados. */
export function envioPara(c: CasoConMedio & Pick<Caso, 'medio_aviso_detalle'> & { clientes: { telefono: string | null } | null }, texto: string): Envio | null {
  const detalle = c.medio_aviso_detalle?.trim() || null;
  // Hablando no tiene sentido «como te conté por teléfono» ni «por acá».
  const hablado = texto
    .replace(/Como te conté por teléfono, (\p{L})/u, (_, l: string) => l.toUpperCase())
    .replace(/ por acá\b/g, '')
    .replace(/te escribo/g, 'te aviso')
    .replace('escribime', 'preguntame');
  switch (medioDelCaso(c)) {
    case 'apagado':
      return null;
    case 'persona':
      return { modo: 'contar', texto: hablado, aclaracion: 'Acordaron hablar solo en persona. No le escribas ni lo llames.' };
    case 'llamada':
      return { modo: 'contar', texto: hablado, aclaracion: `Acordaron hablar por llamada${detalle ? `: ${detalle}` : ''}. No le escribas.` };
    case 'otro':
      return { modo: 'whatsapp', telefono: detalle, texto: MENSAJE_NEUTRO, aclaracion: 'Va al otro teléfono que acordaron y no dice de qué se trata.' };
    default:
      return {
        modo: 'whatsapp',
        telefono: c.clientes?.telefono ?? null,
        texto,
        aclaracion: numeroDeWhatsApp(c.clientes?.telefono) ? null : 'El cliente no tiene un celular cargado que sirva: elegí el contacto en WhatsApp.',
      };
  }
}
