// Los escritos ya preparados para el tema del caso, sin IA. Van primero donde
// se elige qué redactar, para que haya un solo camino a cada demanda.
import { router } from 'expo-router';
import { View } from 'react-native';

import { Seccion } from '@/components/secciones';
import { Boton, TextoSuave } from '@/components/ui';
import { porBloquesDe } from '@/lib/escritos/por-bloques';

export function ElegirPorBloques({ escritos, clienteId, casoId }: { escritos: ReturnType<typeof porBloquesDe>; clienteId: string; casoId: string }) {
  if (escritos.length === 0) return null;
  return (
    <Seccion titulo="Preparados para este tema">
      <TextoSuave>Ya traen el texto, las normas y la prueba, y se completan con los datos del caso. No usan IA.</TextoSuave>
      <View style={{ gap: 8, alignItems: 'flex-start' }}>
        {escritos.map((e, i) => (
          <Boton key={e.modelo} titulo={e.boton} variante={i === 0 ? undefined : 'secundario'} onPress={() => router.push({ pathname: e.ruta, params: { clienteId, casoId } })} />
        ))}
      </View>
    </Seccion>
  );
}
