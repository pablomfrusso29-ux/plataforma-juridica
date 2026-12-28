// Los escritos que se arman por bloques y dónde está la pantalla de cada uno.
import { DEMANDA_ALIMENTOS, esDeAlimentos } from './demanda-alimentos';
import { DEMANDA_DIVORCIO, esDeDivorcio } from './demanda-divorcio';

export const ESCRITOS_POR_BLOQUES = [
  {
    ...DEMANDA_ALIMENTOS,
    boton: 'Armar la demanda de alimentos',
    ruta: '/clientes/[clienteId]/casos/[casoId]/demanda-alimentos',
    corresponde: esDeAlimentos,
  },
  {
    ...DEMANDA_DIVORCIO,
    boton: 'Armar la demanda de divorcio',
    ruta: '/clientes/[clienteId]/casos/[casoId]/demanda-divorcio',
    corresponde: esDeDivorcio,
  },
] as const;

export const rutaPorBloques = (modelo: string | undefined) => ESCRITOS_POR_BLOQUES.find((e) => e.modelo === modelo)?.ruta;
