import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { FichaLateral } from '@/components/biblioteca/FichaLateral';
import { estilos, Pantalla } from '@/components/ui';
import { bibliotecaEnMemoria } from '@/lib/biblioteca';
import { useCarga } from '@/lib/useCarga';

/** En el celular, la ficha que en la computadora va al costado de la lista. */
export default function FichaEnCelular() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { datos: todas } = useCarga(bibliotecaEnMemoria);
  return (
    <Pantalla arriba={false}>
      <View style={estilos.lista}>
        <FichaLateral
          id={id}
          todas={todas ?? []}
          onElegir={(otra) => router.push({ pathname: '/biblioteca/ficha/[id]', params: { id: otra } })}
          onVoz={(voz) => router.navigate({ pathname: '/biblioteca', params: { voz } })}
        />
      </View>
    </Pantalla>
  );
}
