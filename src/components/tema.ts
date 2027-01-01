// Los colores y medidas de toda la app. Salen de la maqueta que eligió Pablo:
// barras azul pizarra, paneles blancos sobre gris frío y azul para las acciones.
//
// Dos diferencias a propósito, para que se lea bien (contraste de 4,5 a 1):
// - el gris #94A3B8 de la maqueta va solo en bordes; en letra se usa #64748B.
// - #D97706 y #059669 van en íconos y cifras grandes; en letra chica, #92400E y #065F46.
export const color = {
  /** Gris de atrás; lo que se lee o se completa va en paneles de `superficie`. */
  fondo: '#F1F5F9',
  superficie: '#FFFFFF',
  /** Cabecera de las tarjetas y bloques de lectura. */
  superficieSuave: '#F8FAFC',
  borde: '#E2E8F0',
  /** Líneas dentro de un panel. */
  linea: '#E2E8F0',
  /** Entre los renglones de una tarjeta. */
  lineaSuave: '#F1F5F9',
  /** Borde de campos, opciones y botones. */
  bordeFuerte: '#94A3B8',
  texto: '#0F172A',
  textoSuave: '#475569',
  textoAyuda: '#64748B',
  /** Azul: botón principal, enlaces y lo que está elegido. */
  primario: '#1E3A8A',
  primarioVivo: '#2563EB',
  primarioSuave: '#EFF6FF',
  primarioBorde: '#BFDBFE',
  /** Borde de los botones celestes: se distinguen del fondo y de las etiquetas. */
  primarioBordeFuerte: '#3B82F6',
  /** Ámbar: lo que vence, lo que falta y los avisos. */
  urgente: '#92400E',
  urgenteFuerte: '#D97706',
  urgenteSuave: '#FEF3C7',
  urgenteBorde: '#FDE68A',
  /** Rojo: lo que se debe y lo que borra. */
  peligro: '#991B1B',
  peligroSuave: '#FEE2E2',
  peligroBorde: '#FECACA',
  neutroSuave: '#F1F5F9',
  neutroTexto: '#334155',
  ok: '#065F46',
  okFuerte: '#059669',
  okSuave: '#D1FAE5',
  okFondo: '#ECFDF5',
  okBorde: '#A7F3D0',
};

/** Por dónde va cada asunto. */
export const colorVia = {
  judicial: { fondo: '#DBEAFE', borde: '#BFDBFE', tinta: '#1E40AF' },
  administrativo: { fondo: '#F3E8FF', borde: '#E9D5FF', tinta: '#6B21A8' },
  extrajudicial: { fondo: '#CCFBF1', borde: '#99F6E4', tinta: '#115E59' },
  contratos: { fondo: '#FFEDD5', borde: '#FED7AA', tinta: '#9A3412' },
};

/** Barras oscuras: navegación, barra de arriba y menú del tablero. */
export const noche = {
  barra: '#0F172A',
  fondo: '#0F172A',
  pildora: '#1E293B',
  texto: '#CBD5E1',
  linea: '#334155',
  /** Cifras a favor sobre fondo oscuro. */
  ok: '#34D399',
};

export const radio = { chico: 8, medio: 12, pildora: 999 };

/** Sombra apenas marcada de las tarjetas. */
export const sombra = {
  shadowColor: '#0F172A',
  shadowOffset: { width: 0, height: 1 },
  shadowOpacity: 0.05,
  shadowRadius: 2,
  elevation: 1,
};

/** Rótulo chico en mayúsculas, encima de un dato o de un grupo. */
export const rotuloChico = {
  fontSize: 11,
  lineHeight: 15,
  fontWeight: '700',
  textTransform: 'uppercase',
  letterSpacing: 0.5,
  color: '#64748B',
} as const;

/** Alto mínimo de todo lo que se toca con el dedo. */
export const toque = 48;

/** Ancho máximo del contenido de una sola columna y de dos. */
export const anchoMaximo = 960;
export const anchoMaximoDoble = 1480;
/** Ancho del contenido centrado, en las pantallas con la barra de arriba. */
export const anchoCentrado = 1240;

/** Desde este ancho de ventana la navegación va al costado y entran dos columnas. */
export const anchoEscritorio = 1000;
