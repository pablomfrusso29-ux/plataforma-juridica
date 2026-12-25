import { useLocalSearchParams } from 'expo-router';

import { AvisarCliente } from '@/components/AvisarCliente';

/** «Avisar al cliente». `caso` abre ese caso; `modo=pregunta`, las respuestas frecuentes. */
export default function Avisar() {
  const { caso, modo } = useLocalSearchParams<{ caso?: string; modo?: string }>();
  return <AvisarCliente casoId={caso} preguntando={modo === 'pregunta'} />;
}
