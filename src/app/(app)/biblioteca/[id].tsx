import { useLocalSearchParams } from 'expo-router';

import { FichaFuente } from '@/components/FichaFuente';

/** Ruta vieja de la ficha («r-<id>» o «n-<id>»); sigue andando para los enlaces guardados. */
export default function FichaPorId() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <FichaFuente id={id} />;
}
