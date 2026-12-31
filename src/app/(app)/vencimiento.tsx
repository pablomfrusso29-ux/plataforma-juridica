import { useLocalSearchParams } from 'expo-router';

import { DetalleVencimiento } from '@/components/Vencimiento';

/** Un vencimiento abierto desde Hoy, el calendario, el caso o el expediente. */
export default function VerVencimiento() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <DetalleVencimiento key={id} id={id} />;
}
