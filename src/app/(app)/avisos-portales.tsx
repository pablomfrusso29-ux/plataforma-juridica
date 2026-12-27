import { Redirect } from 'expo-router';

import { AvisosPortales } from '@/components/AvisosPortales';
import { DOMINIO_AVISOS } from '@/lib/datos';

/** Sin un dominio que reciba los correos, la pantalla no se ofrece. */
export default function PantallaAvisosPortales() {
  return DOMINIO_AVISOS ? <AvisosPortales /> : <Redirect href="/" />;
}
