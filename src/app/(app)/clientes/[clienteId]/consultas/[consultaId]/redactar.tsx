// Los escritos se preparan dentro del recorrido: los enlaces de antes siguen
// andando. Con un escrito ya hecho llevan a «Actuar»; si no, a «Evaluar».
import { Redirect, useLocalSearchParams } from 'expo-router';

export default function RedactarAnterior() {
  const params = useLocalSearchParams<{ clienteId: string; consultaId: string; problemaId?: string; escritoId?: string; tipo?: string }>();
  return <Redirect href={{ pathname: '/clientes/[clienteId]/consultas/[consultaId]', params: { ...params, paso: params.escritoId ? '5' : '4' } }} />;
}
