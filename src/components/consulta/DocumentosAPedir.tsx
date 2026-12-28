// Paso 3: los documentos que pide el análisis, para marcar los que ya llegaron.
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Item, Seccion } from '@/components/secciones';
import { color } from '@/components/tema';
import { Boton, Etiqueta, TextoSuave } from '@/components/ui';
import { guardarDocumentosRecibidos } from '@/lib/datos';
import { documentosDelProblema } from '@/lib/recorrido';
import type { Problema } from '@/lib/tipos';

export function DocumentosAPedir({ p, accion }: { p: Problema; accion: (f: () => Promise<unknown>) => Promise<void> }) {
  const [guardando, setGuardando] = useState<string | null>(null);
  const { tiene, aPedir, nota } = documentosDelProblema(p.documentos);
  // Sin la migración no hay dónde guardar: la lista se lee, pero no se marca.
  const seMarca = p.documentos_recibidos !== undefined;
  const ya = new Set(p.documentos_recibidos ?? []);

  async function alternar(d: string) {
    setGuardando(d);
    // Solo se guardan los que siguen en la lista.
    await accion(() => guardarDocumentosRecibidos(p.id, aPedir.filter((x) => (x === d ? !ya.has(x) : ya.has(x)))));
    setGuardando(null);
  }

  return (
    <Seccion titulo="Documentos">
      {!tiene && !nota && aPedir.length === 0 ? <TextoSuave>{p.sin_ia ? 'Para este tema todavía no hay una lista de documentos.' : 'El análisis no marcó documentos para pedir.'}</TextoSuave> : null}
      {aPedir.map((d) => (
        <Item key={d}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, columnGap: 14 }}>
            <Text style={{ flexGrow: 1, flexShrink: 1, flexBasis: 220, fontSize: 16, lineHeight: 23, fontWeight: '600', color: ya.has(d) ? color.textoSuave : color.texto }}>
              {d}
            </Text>
            <Etiqueta texto={ya.has(d) ? 'Lo tenés' : 'Falta'} tono={ya.has(d) ? 'ok' : 'urgente'} />
            {seMarca ? (
              <Boton
                titulo={ya.has(d) ? 'Deshacer' : 'Ya lo tengo'}
                accesible={`${ya.has(d) ? 'Deshacer' : 'Ya lo tengo'}: ${d}`}
                variante={ya.has(d) ? 'texto' : 'secundario'}
                chico
                cargando={guardando === d}
                deshabilitado={!!guardando}
                onPress={() => alternar(d)}
              />
            ) : null}
          </View>
        </Item>
      ))}
      {tiene ? (
        <Item>
          <Text style={{ fontSize: 14, lineHeight: 20, fontWeight: '700', color: color.textoSuave }}>Ya tiene</Text>
          <Text selectable style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>
            {tiene}
          </Text>
        </Item>
      ) : null}
      {nota ? <TextoSuave>{nota}</TextoSuave> : null}
    </Seccion>
  );
}
