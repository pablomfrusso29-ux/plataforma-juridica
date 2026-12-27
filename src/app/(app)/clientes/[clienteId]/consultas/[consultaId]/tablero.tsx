// El tablero ahora es parte del recorrido de la consulta: los enlaces de antes
// siguen andando y llevan al paso que corresponde.
import { Redirect, useLocalSearchParams } from 'expo-router';

export default function TableroAnterior() {
  const params = useLocalSearchParams<{ clienteId: string; consultaId: string; apartado?: string; problemaId?: string }>();
  return <Redirect href={{ pathname: '/clientes/[clienteId]/consultas/[consultaId]', params }} />;
}
