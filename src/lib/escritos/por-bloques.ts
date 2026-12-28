// Los escritos que se arman por bloques y dónde está la pantalla de cada uno.
import { AUMENTO_CUOTA } from './aumento-cuota';
import { AUTORIZACION_VIAJE, esDeViaje, NOTA_VIAJE } from './autorizacion-viaje';
import { CUOTAS_IMPAGAS } from './cuotas-impagas';
import { DEMANDA_ALIMENTOS, esDeAlimentos } from './demanda-alimentos';
import { DEMANDA_CUIDADO, esDeCuidado } from './demanda-cuidado';
import { DEMANDA_DIVORCIO, esDeDivorcio } from './demanda-divorcio';
import { DIVORCIO_CONJUNTO } from './divorcio-conjunto';

export const ESCRITOS_POR_BLOQUES = [
  {
    ...DEMANDA_ALIMENTOS,
    boton: 'Armar la demanda de alimentos',
    ruta: '/clientes/[clienteId]/casos/[casoId]/demanda-alimentos',
    corresponde: esDeAlimentos,
  },
  {
    ...AUMENTO_CUOTA,
    boton: 'Armar el pedido de aumento de cuota',
    ruta: '/clientes/[clienteId]/casos/[casoId]/aumento-cuota',
    corresponde: esDeAlimentos,
  },
  {
    ...CUOTAS_IMPAGAS,
    boton: 'Armar el cobro de cuotas impagas',
    ruta: '/clientes/[clienteId]/casos/[casoId]/cuotas-impagas',
    corresponde: esDeAlimentos,
  },
  {
    ...DEMANDA_DIVORCIO,
    boton: 'Armar la demanda de divorcio',
    ruta: '/clientes/[clienteId]/casos/[casoId]/demanda-divorcio',
    corresponde: esDeDivorcio,
  },
  {
    ...DIVORCIO_CONJUNTO,
    boton: 'Armar el divorcio de común acuerdo',
    ruta: '/clientes/[clienteId]/casos/[casoId]/divorcio-conjunto',
    corresponde: esDeDivorcio,
  },
  {
    ...DEMANDA_CUIDADO,
    boton: 'Armar la demanda de cuidado y comunicación',
    ruta: '/clientes/[clienteId]/casos/[casoId]/demanda-cuidado',
    corresponde: esDeCuidado,
  },
  {
    ...NOTA_VIAJE,
    boton: 'Armar la nota al otro progenitor',
    ruta: '/clientes/[clienteId]/casos/[casoId]/nota-viaje',
    corresponde: esDeViaje,
  },
  {
    ...AUTORIZACION_VIAJE,
    boton: 'Armar el pedido al juez para viajar',
    ruta: '/clientes/[clienteId]/casos/[casoId]/autorizacion-viaje',
    corresponde: esDeViaje,
  },
] as const;

export const rutaPorBloques = (modelo: string | undefined) => ESCRITOS_POR_BLOQUES.find((e) => e.modelo === modelo)?.ruta;

/** Los que corresponden a un caso, por su materia y su título. */
export const porBloquesDe = (caso: { titulo: string; materia: string | null }) => ESCRITOS_POR_BLOQUES.filter((e) => e.corresponde(caso));

/** Las plantillas generales que no se ofrecen si el tema tiene su escrito por bloques: serían dos escritos distintos para lo mismo. */
export const PLANTILLAS_REEMPLAZADAS = ['demanda', 'alim-demanda', 'alim-demanda-provisorios', 'alim-liquidacion', 'alim-intima-embargo', 'alim-registro-deudores'];
