// Portales judiciales de cada jurisdicción. La app solo los abre en el
// navegador del abogado, que ingresa con su propio usuario: no guarda claves ni
// los consulta. Sin dependencias, para probarlo con node.

import { BUSCADOR_KAYEN, leerEnlaceKayen } from '../kayen/enlace';

export type Jurisdiccion = 'tdf' | 'nacion' | 'caba' | 'pba' | 'cordoba' | 'mendoza' | 'otra';

export const NOMBRE_JURISDICCION: Record<Jurisdiccion, string> = {
  tdf: 'Tierra del Fuego',
  nacion: 'Nación',
  caba: 'Ciudad de Buenos Aires',
  pba: 'Provincia de Buenos Aires',
  cordoba: 'Córdoba',
  mendoza: 'Mendoza',
  otra: 'Otra',
};

/** Lo que la app no hace en los expedientes de fuera de Tierra del Fuego. */
export function avisoFueraDeTdf(jurisdiccion: Jurisdiccion): string {
  return jurisdiccion === 'otra'
    ? 'La app no tiene los plazos de esta jurisdicción ni controla la caducidad. Calculá los vencimientos vos y cargalos a mano.'
    : 'En esta jurisdicción la app calcula plazos con «Calcular un plazo», pero no controla la caducidad ni arma sola la respuesta a una cédula.';
}

export type Portal = {
  /** Como se lo nombra en los botones: «Buscar en …». */
  nombre: string;
  /** Página oficial donde se busca un expediente. */
  buscador: string;
  /** Dominio oficial: los enlaces guardados tienen que ser de ahí (o de un subdominio). */
  dominio: string;
  acceso: string;
};

/** Los dominios se repiten en la migración 20270207000000_portales_judiciales.sql. */
export const PORTALES: Record<Exclude<Jurisdiccion, 'otra'>, Portal> = {
  tdf: {
    nombre: 'Kayen',
    buscador: BUSCADOR_KAYEN,
    dominio: 'kayen.justierradelfuego.gov.ar',
    acceso: 'Se abre en otra pestaña, con tu usuario de Kayen.',
  },
  nacion: {
    nombre: 'el PJN',
    buscador: 'https://scw.pjn.gov.ar/',
    dominio: 'pjn.gov.ar',
    acceso: 'Se abre en otra pestaña. Los expedientes de Familia y Penal piden tu usuario.',
  },
  caba: {
    nombre: 'el EJE',
    buscador: 'https://eje.juscaba.gob.ar/',
    dominio: 'juscaba.gob.ar',
    acceso: 'Se abre en otra pestaña. La consulta pública no pide usuario.',
  },
  pba: {
    nombre: 'la MEV',
    buscador: 'https://mev.scba.gov.ar/',
    dominio: 'scba.gov.ar',
    acceso: 'Se abre en otra pestaña, con tu usuario de la MEV.',
  },
  cordoba: {
    nombre: 'el SAC',
    buscador: 'https://www.justiciacordoba.gob.ar/justiciacordoba/servicios/ConsultaJuicios.aspx',
    dominio: 'justiciacordoba.gob.ar',
    acceso: 'Se abre en otra pestaña la consulta pública, que muestra los datos básicos.',
  },
  mendoza: {
    nombre: 'Iurix Online',
    buscador: 'https://iol.jus.mendoza.gov.ar/iol-ui/p/inicio',
    dominio: 'jus.mendoza.gov.ar',
    acceso: 'Se abre en otra pestaña. Sin usuario se ven solo los expedientes públicos.',
  },
};

export function portalDe(jurisdiccion: string): Portal | null {
  return (PORTALES as Record<string, Portal | undefined>)[jurisdiccion] ?? null;
}

export type EnlaceLeido = { enlace: string | null; error: string | null };

/** Revisa la dirección que pegó el abogado. Vacío es válido (sin enlace). */
export function leerEnlacePortal(texto: string, jurisdiccion: Jurisdiccion): EnlaceLeido {
  if (jurisdiccion === 'tdf') return leerEnlaceKayen(texto);
  const t = texto.trim();
  const portal = portalDe(jurisdiccion);
  if (!t || !portal) return { enlace: null, error: null };
  const partes = /^https?:\/\/([a-z0-9.-]+)(\/\S*)?$/i.exec(t);
  const sitio = partes?.[1].toLowerCase() ?? '';
  if (!partes || (sitio !== portal.dominio && !sitio.endsWith(`.${portal.dominio}`))) {
    return { enlace: null, error: `El enlace tiene que ser del portal oficial (${portal.dominio}).` };
  }
  if ((partes[2] ?? '/') === '/') {
    return { enlace: null, error: 'Ese enlace no es el de un expediente. Copiá la dirección con el expediente abierto, o dejá el campo vacío.' };
  }
  return { enlace: `https://${sitio}${partes[2]}`, error: null };
}
