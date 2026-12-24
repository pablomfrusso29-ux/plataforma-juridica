// Estilo «Mesa de trabajo», el mismo en toda la app: navegación azul noche,
// paneles blancos sobre gris, azul para las acciones y durazno para lo que vence.
export const color = {
  /** Gris de atrás; lo que se lee o se completa va en paneles de `superficie`. */
  fondo: '#EEF0F3',
  superficie: '#FFFFFF',
  borde: '#D5DAE0',
  /** Líneas dentro de un panel. */
  linea: '#DFE3E8',
  /** Borde de campos, opciones y botones. */
  bordeFuerte: '#A9B3BF',
  texto: '#14202E',
  textoSuave: '#4F5B69',
  textoAyuda: '#6B7683',
  /** Azul: botón principal, enlaces y lo que está elegido. */
  primario: '#1B4F8F',
  primarioSuave: '#E4EDF8',
  primarioBorde: '#B9CFEA',
  urgente: '#7A2E06',
  urgenteFuerte: '#C2410C',
  urgenteSuave: '#FFE7D1',
  urgenteBorde: '#F0B48E',
  neutroSuave: '#EEF0F3',
  neutroTexto: '#3A4654',
  ok: '#166534',
  okSuave: '#E8F5EC',
};

/** Barras azul noche: navegación, encabezados del celular y menú del tablero. */
export const noche = {
  /** Navegación principal, un tono más oscura que el menú del tablero. */
  barra: '#0D1A2C',
  fondo: '#14233A',
  texto: '#DBE3EE',
  linea: '#34445E',
};

export const radio = { chico: 6, medio: 8 };

/** Alto mínimo de todo lo que se toca con el dedo. */
export const toque = 48;

/** Ancho máximo del contenido de una sola columna y de dos. */
export const anchoMaximo = 960;
export const anchoMaximoDoble = 1480;

/** Desde este ancho de ventana la navegación va al costado y entran dos columnas. */
export const anchoEscritorio = 1000;
