// El texto de la norma que se tocó en el escrito, sin salir de la pantalla.
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal, ScrollView, Text, View } from 'react-native';

import { color, radio } from '@/components/tema';
import { Aviso, Boton, Cargando } from '@/components/ui';
import { NORMAS } from '@/lib/escritos/demanda-alimentos';
import { textoDeNorma } from '@/lib/escritos/texto-norma';

export function VerNorma({ norma, onCerrar }: { norma: string; onCerrar: () => void }) {
  const n = NORMAS[norma];
  const [texto, setTexto] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    textoDeNorma(n)
      .then((t) => {
        if (!vigente) return;
        if (t) setTexto(t);
        else setError('Este artículo no está en la Biblioteca.');
      })
      .catch((e) => vigente && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      vigente = false;
    };
  }, [n]);

  function abrir() {
    onCerrar();
    if (n.ccyc) router.push({ pathname: '/biblioteca/ccyc/[articulo]', params: { articulo: String(n.ccyc) } });
    else if (n.ley) router.push({ pathname: '/biblioteca/[id]', params: { id: `n-${n.ley.norma}`, articulo: n.ley.articulo } });
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCerrar}>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 16, backgroundColor: 'rgba(13,26,44,0.55)' }}>
        <View
          accessibilityViewIsModal
          style={{ width: '100%', maxWidth: 560, maxHeight: '85%', gap: 12, padding: 20, borderRadius: radio.medio, backgroundColor: color.superficie }}>
          <Text accessibilityRole="header" style={{ fontSize: 17, lineHeight: 23, fontWeight: '700', color: color.texto }}>
            {n.nombre}
          </Text>
          {error ? <Aviso texto={error} /> : null}
          {!texto && !error ? <Cargando /> : null}
          {texto ? (
            <ScrollView style={{ flexShrink: 1 }}>
              <Text selectable style={{ fontSize: 16, lineHeight: 25, color: color.texto }}>
                {texto}
              </Text>
            </ScrollView>
          ) : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Boton titulo="Cerrar" chico onPress={onCerrar} />
            <Boton titulo="Ver en la Biblioteca" variante="secundario" chico onPress={abrir} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
