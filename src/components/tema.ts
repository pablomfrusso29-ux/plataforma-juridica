// Estilo "Despacho sobrio": fondo blanco, tinta casi negra, bordó para acciones
// y un naranja fuerte reservado para lo urgente, así los vencimientos no se pierden.
export const color = {
  fondo: '#FFFFFF',
  superficie: '#FFFFFF',
  borde: '#E6E2DC',
  bordeFuerte: '#CFCAC2',
  texto: '#1A1A1A',
  textoSuave: '#5F5F5F',
  /** Bordó: enlaces, pestaña activa y acentos. */
  primario: '#7D1D2C',
  primarioSuave: '#F7ECEE',
  /** Tinta: botón principal. */
  tinta: '#1A1A1A',
  urgente: '#9A3412',
  urgenteFuerte: '#C2410C',
  urgenteSuave: '#FFF1E8',
  urgenteBorde: '#F0B48E',
  neutroSuave: '#F0EEEA',
  neutroTexto: '#3F3F3F',
  ok: '#166534',
  okSuave: '#E8F5EC',
};

/**
 * Tablero de análisis, estilo «Mesa de trabajo»: menú azul noche, paneles
 * blancos sobre gris y azul para las acciones. Solo se usa en esa pantalla.
 */
export const mesa = {
  fondo: '#EEF0F3',
  menu: '#14233A',
  menuTexto: '#DBE3EE',
  menuLinea: '#34445E',
  borde: '#D5DAE0',
  linea: '#DFE3E8',
  texto: '#14202E',
  textoSuave: '#4F5B69',
  acento: '#1B4F8F',
  acentoSuave: '#E4EDF8',
  vence: '#FFE7D1',
  venceTexto: '#7A2E06',
};

/** Títulos con serifa (se cargan en el layout raíz; si no cargó, se usa la letra del sistema). */
export const fuenteTitulo = 'Newsreader_600SemiBold';

export const radio = { chico: 8, medio: 10 };

/** Alto mínimo de todo lo que se toca con el dedo. */
export const toque = 48;

export const anchoMaximo = 960;
