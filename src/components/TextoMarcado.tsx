import { Text, type TextProps } from 'react-native';

import type { Tramo } from '@/lib/marcas';

import { MARCA_SUAVE } from './CitaVerificable';

/** Un texto con lo buscado resaltado en amarillo. */
export function TextoMarcado({ tramos, ...props }: TextProps & { tramos: Tramo[] }) {
  return (
    <Text {...props}>
      {tramos.map((t, i) =>
        t.marcado ? (
          <Text key={i} style={{ backgroundColor: MARCA_SUAVE, fontWeight: '600' }}>
            {t.texto}
          </Text>
        ) : (
          t.texto
        ),
      )}
    </Text>
  );
}
