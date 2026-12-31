import { Redirect } from 'expo-router';

import { PantallaCreditos } from '@/components/Creditos';
import { CON_CREDITOS } from '@/lib/useSaldoIA';

/** Por ahora, solo en la copia de prueba. */
export default function Creditos() {
  return CON_CREDITOS ? <PantallaCreditos /> : <Redirect href="/cuenta" />;
}
