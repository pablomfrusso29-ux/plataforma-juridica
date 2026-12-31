import { useLocalSearchParams } from 'expo-router';

import { AgregarVencimiento } from '@/components/AgregarVencimiento';

/** «Agregar vencimiento». `nueva` cambia en cada entrada, para empezar de cero. */
export default function Agregar() {
  const { caso, expediente, fecha, nueva } = useLocalSearchParams<{ caso?: string; expediente?: string; fecha?: string; nueva?: string }>();
  return <AgregarVencimiento key={`${caso}-${expediente}-${fecha}-${nueva}`} caso={caso} expediente={expediente} fecha={fecha} />;
}
