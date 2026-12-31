import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Pressable, Text } from 'react-native';

import { Icono } from '@/components/Icono';
import { color } from '@/components/tema';
import { useEscritorio } from '@/components/ui';

/** Copia la cita lista para pegar en un escrito y lo confirma en el mismo botón. */
export function CopiarCita({ cita, de }: { cita: string; /** Qué se cita, para el lector de pantalla. */ de: string }) {
  const [estado, setEstado] = useState<'copiada' | 'error' | null>(null);
  const escritorio = useEscritorio();
  useEffect(() => {
    if (!estado) return;
    const t = setTimeout(() => setEstado(null), 2500);
    return () => clearTimeout(t);
  }, [estado]);
  const tinta = estado === 'copiada' ? color.ok : estado === 'error' ? color.peligro : color.primario;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={estado === 'copiada' ? 'Cita copiada' : estado === 'error' ? 'No se pudo copiar la cita' : `Copiar la cita: ${de}`}
      accessibilityLiveRegion="polite"
      onPress={() =>
        Clipboard.setStringAsync(cita).then(
          () => setEstado('copiada'),
          () => setEstado('error'),
        )
      }
      style={({ pressed }) => ({
        minHeight: escritorio ? 32 : 44,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 10,
        borderRadius: 6,
        borderWidth: 1,
        borderColor: estado === 'copiada' ? color.okBorde : color.primarioBorde,
        backgroundColor: estado === 'copiada' ? color.okFondo : color.primarioSuave,
        opacity: pressed ? 0.6 : 1,
      })}>
      <Icono nombre={estado === 'copiada' ? 'hecho' : 'copiar'} tam={14} tinta={tinta} />
      <Text style={{ fontSize: 13, fontWeight: '600', color: tinta }}>
        {estado === 'copiada' ? 'Copiada' : estado === 'error' ? 'No se copió' : 'Copiar cita'}
      </Text>
    </Pressable>
  );
}
