import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Platform, View } from 'react-native';

import { color, radio } from '@/components/tema';
import type { ArchivoCompartido } from '@/lib/compartido';

/** En la computadora se pueden arrastrar archivos encima. En el celular es solo el recuadro. */
export function ZonaParaSoltar({ alSoltar, inactiva, children }: { alSoltar: (archivos: ArchivoCompartido[]) => void; inactiva?: boolean; children: ReactNode }) {
  const caja = useRef<ComponentRef<typeof View>>(null);
  const soltar = useRef(alSoltar);
  const [encima, setEncima] = useState(false);
  useEffect(() => {
    soltar.current = alSoltar;
  });

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const el = caja.current as unknown as HTMLElement | null;
    if (!el) return;
    const sobre = (e: DragEvent) => {
      e.preventDefault();
      setEncima(!inactiva);
    };
    const afuera = () => setEncima(false);
    const suelta = (e: DragEvent) => {
      // Sin esto, el navegador abre el archivo y se pierde la pantalla.
      e.preventDefault();
      setEncima(false);
      const archivos = [...(e.dataTransfer?.files ?? [])];
      if (inactiva || !archivos.length) return;
      soltar.current(archivos.map((a) => ({ uri: URL.createObjectURL(a), name: a.name, mimeType: a.type || null, size: a.size })));
    };
    el.addEventListener('dragover', sobre);
    el.addEventListener('dragleave', afuera);
    el.addEventListener('drop', suelta);
    return () => {
      el.removeEventListener('dragover', sobre);
      el.removeEventListener('dragleave', afuera);
      el.removeEventListener('drop', suelta);
    };
  }, [inactiva]);

  return (
    <View
      ref={caja}
      style={{
        gap: 8,
        padding: 14,
        alignItems: 'flex-start',
        borderRadius: radio.chico,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: encima ? color.primario : color.bordeFuerte,
        backgroundColor: encima ? color.primarioSuave : color.superficieSuave,
      }}>
      {children}
    </View>
  );
}
