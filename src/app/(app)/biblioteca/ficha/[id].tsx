import { router, useLocalSearchParams } from 'expo-router';

import { FichaLateral } from '@/components/biblioteca/FichaLateral';
import { Pantalla, Tarjeta } from '@/components/ui';
import { bibliotecaEnMemoria } from '@/lib/biblioteca';
import { useCarga } from '@/lib/useCarga';

/** En el celular, la ficha que en la computadora va al costado de la lista. */
export default function FichaEnCelular() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { datos: todas } = useCarga(bibliotecaEnMemoria);
  return (
    <Pantalla arriba={false}>
      <Tarjeta>
        <FichaLateral
          id={id}
          todas={todas ?? []}
          onElegir={(otra) => router.push({ pathname: '/biblioteca/ficha/[id]', params: { id: otra } })}
          onVoz={(voz) => router.navigate({ pathname: '/biblioteca', params: { voz } })}
        />
      </Tarjeta>
    </Pantalla>
  );
}
