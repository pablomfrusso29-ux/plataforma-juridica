import { useLocalSearchParams } from 'expo-router';

import { LlegoCedula } from '@/components/LlegoCedula';

/** «Llegó una cédula». `nueva` cambia en cada entrada, para empezar de cero. */
export default function Cedula() {
  const { expediente, compartida, nueva } = useLocalSearchParams<{ expediente?: string; compartida?: string; nueva?: string }>();
  return <LlegoCedula key={`${expediente ?? ''}-${nueva ?? ''}`} expedienteInicial={expediente} compartida={!!compartida} />;
}
