import { useLocalSearchParams } from 'expo-router';

import { ImportarCausas } from '@/components/importar/ImportarCausas';

/** «Importar causas» desde una planilla. `nueva` cambia en cada entrada, para empezar de cero. */
export default function Importar() {
  const { nueva } = useLocalSearchParams<{ nueva?: string }>();
  return <ImportarCausas key={nueva ?? ''} />;
}
