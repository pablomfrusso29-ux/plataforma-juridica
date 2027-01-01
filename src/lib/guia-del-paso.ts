// Las partes de cada paso del recorrido: lo que muestra la guía («Lo que sigue
// en Evaluar») y el «Ahora: …» de la barra de abajo. Sale de cómo está el caso;
// nada se guarda. Una parte optativa nunca frena el botón que sigue.

export type Parte = {
  id: string;
  titulo: string;
  detalle?: string;
  hecha?: boolean;
  opcional?: boolean;
  /** Todavía no se puede: depende de una anterior. */
  bloqueada?: boolean;
  /** Lo que dice la barra de abajo mientras se está en esta parte. Sin mayúscula. */
  ahora: string;
};

const cuantos = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios.replace('#', String(n)));
const si = (va: boolean, x: Parte): Parte[] => (va ? [x] : []);

export function partesDeEntrevista(s: { conProblemas: boolean; conPapeles: boolean; verPreguntas: boolean; preguntas: number; hayMaterial: boolean; leyendo: boolean }): Parte[] {
  if (!s.conProblemas) {
    return [
      { id: 'cargar', titulo: 'Cargar lo que contó el cliente', detalle: 'Grabalo, subí un audio o un papel, o escribilo', hecha: s.hayMaterial, ahora: 'cargá lo que te contó el cliente.' },
      { id: 'sacar', titulo: 'Sacar los datos', detalle: 'La IA lee todo y separa los problemas', bloqueada: !s.hayMaterial, ahora: s.leyendo ? 'esperá: la IA está leyendo. Tarda menos de un minuto.' : 'pedile a la IA que saque los datos.' },
    ];
  }
  const preguntas: Parte = {
    id: 'preguntas',
    titulo: s.preguntas ? cuantos(s.preguntas, 'Contestar 1 pregunta', 'Contestar # preguntas') : 'Contestar las preguntas',
    detalle: s.preguntas ? 'Lo que no sepas se le pide al cliente' : undefined,
    hecha: s.preguntas === 0,
    ahora: s.preguntas ? cuantos(s.preguntas, 'contestá la pregunta, si la sabés.', 'contestá las preguntas que sepas.') : 'mirá los problemas que surgen.',
  };
  return s.conPapeles
    ? [{ id: 'papeles', titulo: 'Mirar los papeles', hecha: s.verPreguntas, ahora: 'mirá qué dice cada papel.' }, preguntas]
    : [preguntas, { id: 'relato', titulo: 'Completar el relato', opcional: true, ahora: 'sumá lo que falte del relato.' }];
}

export function partesDeProblemas(s: { cuantos: number; porValidar: number }): Parte[] {
  const uno = s.cuantos === 1;
  return [
    ...si(!uno, { id: 'juntar', titulo: 'Elegir si van juntos', detalle: 'En un solo escrito, o cada uno por separado', hecha: s.porValidar === 0, ahora: 'elegí si van juntos o por separado.' }),
    { id: 'leer', titulo: uno ? 'Leerlo y corregirlo' : 'Leerlos y corregirlos', detalle: 'Sacá lo que no corresponda', hecha: s.porValidar === 0, ahora: uno ? 'leé el problema y validalo.' : 'leé los problemas y validalos.' },
    { id: 'validar', titulo: uno ? 'Validarlo' : 'Validarlos', detalle: 'Es lo que después se analiza', hecha: s.porValidar === 0, ahora: s.porValidar ? 'validá con el botón de abajo.' : 'ya está validado.' },
  ];
}

export function partesDeReunir(s: { documentos: number; mandado: boolean; montos: string | null; conMontos: boolean }): Parte[] {
  return [
    { id: 'marcar', titulo: 'Marcar lo que ya tenés', detalle: s.documentos ? cuantos(s.documentos, 'Falta 1 documento', 'Faltan # documentos') : 'No falta ninguno', hecha: s.documentos === 0, ahora: 'marcá lo que ya tenés.' },
    { id: 'pedir', titulo: 'Pedirle el resto al cliente', detalle: s.mandado ? 'Ya se lo mandaste' : 'En un solo mensaje', hecha: s.mandado, opcional: true, ahora: s.mandado ? 'esperá la respuesta, o seguí igual.' : 'prepará el mensaje para el cliente.' },
    ...si(!!s.montos, { id: 'montos', titulo: s.montos ?? '', hecha: s.conMontos, opcional: true, ahora: 'elegí los montos, si ya tenés los datos.' }),
  ];
}

export function partesDeEvaluar(s: {
  analizado: boolean;
  armando: boolean;
  preguntas: number;
  quedaContestar: boolean;
  /** Cómo se llama la parte de los números, si el caso la lleva. */
  montos: string | null;
  conMontos: boolean;
  hayEscrito: boolean;
  /** Ya se puede pasar a confirmar el escrito. */
  sePuedeRedactar: boolean;
  dosDemandas: boolean;
}): Parte[] {
  const redactar: Parte = {
    id: 'redactar',
    titulo: 'Confirmar y redactar',
    detalle: s.dosDemandas ? 'Dos demandas: los alimentos, aparte' : undefined,
    hecha: s.analizado && s.hayEscrito,
    bloqueada: !s.analizado || !s.sePuedeRedactar,
    ahora: s.dosDemandas ? 'controlá cómo se van a hacer las dos demandas.' : 'controlá cómo se va a hacer el escrito.',
  };
  if (!s.analizado) {
    return [
      { id: 'analizar', titulo: 'Analizar el caso', detalle: 'La IA busca normas y fallos', ahora: s.armando ? 'esperá: la IA está analizando el caso. Podés salir, sigue sola.' : 'pedí el análisis.' },
      { id: 'elegir', titulo: 'Ver qué conviene hacer', bloqueada: true, ahora: '' },
      redactar,
    ];
  }
  return [
    ...si(s.quedaContestar, { id: 'saber', titulo: 'Contestar lo que falta', detalle: s.preguntas ? cuantos(s.preguntas, '1 pregunta', '# preguntas') : undefined, opcional: true, ahora: 'contestá lo que sepas, o seguí sin contestar.' }),
    ...si(!!s.montos, { id: 'montos', titulo: s.montos ?? '', hecha: s.conMontos, opcional: true, ahora: 'cargá los números, o seguí sin cargarlos.' }),
    { id: 'elegir', titulo: 'Ver qué conviene hacer', detalle: 'La estrategia, los argumentos y el riesgo', hecha: s.hayEscrito, ahora: s.sePuedeRedactar ? 'mirá qué conviene hacer.' : 'elegí cómo seguir.' },
    redactar,
  ];
}

export type EstadoDelEscrito = {
  escritoId: string;
  faltan: number;
  /** Los cambios que propuso la IA y el abogado no aceptó ni descartó. */
  porDecidir: number;
  avisos: number;
  /** Null si la base no tiene la lectura crítica. */
  lectura: 'sin-hacer' | 'leyendo' | 'hecha' | null;
  presentado: boolean;
};

export function partesDeActuar(s: EstadoDelEscrito | null): Parte[] {
  if (!s) return [];
  if (s.presentado) {
    return [
      { id: 'salir', titulo: 'Presentarlo', hecha: true, ahora: 'ya está presentado.' },
      { id: 'novedad', titulo: 'Contar qué pasó', detalle: 'La IA vuelve a evaluar', ahora: 'cuando haya una novedad, contala arriba.' },
    ];
  }
  return [
    ...si(s.porDecidir > 0, { id: 'hablar', titulo: cuantos(s.porDecidir, 'Decidir 1 cambio de la IA', 'Decidir # cambios de la IA'), detalle: 'Lo que no aceptes no va en el Word', ahora: cuantos(s.porDecidir, 'aceptá o descartá el cambio que propuso la IA.', 'aceptá o descartá los # cambios que propuso la IA.') }),
    { id: 'completar', titulo: s.faltan ? cuantos(s.faltan, 'Completar 1 dato', 'Completar # datos') : 'Completar los datos', hecha: s.faltan === 0, ahora: s.faltan ? cuantos(s.faltan, 'completá el dato resaltado.', 'completá los # datos resaltados.') : 'leé el escrito entero.' },
    { id: 'revisar', titulo: s.avisos ? cuantos(s.avisos, 'Mirar 1 aviso', 'Mirar los # avisos') : 'Mirar los avisos', detalle: s.avisos ? 'Conviene resolverlos antes de firmar' : 'No hay ninguno', hecha: s.avisos === 0, ahora: s.avisos ? cuantos(s.avisos, 'mirá el aviso.', 'mirá los # avisos.') : 'mirá las fuentes que cita.' },
    ...si(!!s.lectura, { id: 'lectura', titulo: 'Lectura crítica', detalle: 'La IA busca por dónde lo atacarían', hecha: s.lectura === 'hecha', opcional: true, ahora: s.lectura === 'leyendo' ? 'esperá: la IA lo está leyendo.' : s.lectura === 'hecha' ? 'mirá lo que marcó la lectura crítica.' : 'pedí la lectura crítica, si querés.' }),
    { id: 'salir', titulo: 'Bajarlo y presentarlo', ahora: s.faltan ? cuantos(s.faltan, 'todavía falta 1 dato. Podés bajarlo igual.', 'todavía faltan # datos. Podés bajarlo igual.') : 'bajalo y, cuando lo presentes, marcalo.' },
  ];
}

/** En qué parte se está: la que tocó el abogado o, si no, la primera sin hacer. */
export function parteActual(partes: Parte[], elegida: string | null): Parte | null {
  return partes.find((x) => x.id === elegida && !x.bloqueada) ?? partes.find((x) => !x.hecha && !x.bloqueada) ?? partes[partes.length - 1] ?? null;
}

export const enMinuscula = (t: string) => t.charAt(0).toLocaleLowerCase('es') + t.slice(1);
