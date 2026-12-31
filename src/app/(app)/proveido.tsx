import { useLocalSearchParams } from 'expo-router';

import { PegarProveido } from '@/components/PegarProveido';

/** «Pegar proveído». `nueva` cambia en cada entrada, para empezar de cero. */
export default function Proveido() {
  const { expediente, nueva } = useLocalSearchParams<{ expediente?: string; nueva?: string }>();
  return <PegarProveido key={`${expediente ?? ''}-${nueva ?? ''}`} expedienteInicial={expediente} />;
}
