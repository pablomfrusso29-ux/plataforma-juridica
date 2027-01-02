// Antes de validar: qué papeles hay y cuáles faltan. Cada uno que falta se sube ahí
// mismo, y queda tildado, o se marca si está en papel. Todo se puede deshacer.
import * as DocumentPicker from 'expo-document-picker';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Icono } from '@/components/Icono';
import { color } from '@/components/tema';
import { Aviso, Boton } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { guardarDocumentosRecibidos, MAX_BYTES_DOCUMENTO, MIMES_DOCUMENTO, subirDocumento } from '@/lib/datos';
import { conRecibido, papelesDelCaso } from '@/lib/papeles-traidos';
import { documentosDelProblema, loConsigueElAbogado } from '@/lib/recorrido';
import type { DocumentoConsulta, Problema } from '@/lib/tipos';

import { Bloque, estilos, Plegado } from './piezas';

/** Más que esto tapa el resto de la pantalla. */
const A_LA_VISTA = 4;

export function PapelesDelCaso({ consultaId, problemas, documentos, recargar }: { consultaId: string; problemas: Problema[]; documentos: DocumentoConsulta[]; recargar: () => Promise<void> }) {
  const { sesion } = useAuth();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { dice, llegaron, faltan, notas } = papelesDelCaso(problemas);
  if (!documentos.length && !dice.length && !llegaron.length && !faltan.length && !notas.length) return null;

  async function hacer(papel: string, f: () => Promise<unknown>) {
    setOcupado(papel);
    setError(null);
    try {
      await f();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      await recargar();
      setOcupado(null);
    }
  }
  const marcar = (papel: string, esta: boolean) => Promise.all(problemas.filter((p) => documentosDelProblema(p.documentos).aPedir.includes(papel)).map((p) => guardarDocumentosRecibidos(p.id, conRecibido(p, papel, esta))));
  async function subir(papel: string) {
    const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], copyToCacheDirectory: true, multiple: true });
    if (r.canceled || !sesion) return;
    await hacer(papel, async () => {
      for (const a of r.assets) {
        if (!MIMES_DOCUMENTO.includes(a.mimeType ?? '')) throw new Error(`«${a.name}»: subí un PDF o una foto en JPG o PNG.`);
        if ((a.size ?? 0) > MAX_BYTES_DOCUMENTO) throw new Error(`«${a.name}» pesa más de 20 MB.`);
      }
      // Ya se sabe cuál es: no hace falta adivinarlo por el nombre.
      for (const a of r.assets) await subirDocumento({ userId: sesion.user.id, consultaId, uri: a.uri, nombre: a.name, mime: a.mimeType!, sinTildar: true });
      await marcar(papel, true);
    });
  }

  const esta = (texto: string, papel?: string) => (
    <View key={texto} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Icono nombre="bien" tam={20} tinta={color.okFuerte} />
      <Text selectable style={[estilos.texto, { flex: 1 }]}>{texto}</Text>
      {papel ? <Boton titulo="Deshacer" accesible={`Deshacer: ${papel}`} variante="suave" chico cargando={ocupado === papel} deshabilitado={!!ocupado} onPress={() => void hacer(papel, () => marcar(papel, false))} /> : null}
    </View>
  );
  const falta = (d: string) => (
    <View key={d} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingVertical: 4 }}>
      <Text selectable style={[estilos.texto, { flexGrow: 1, flexShrink: 1, flexBasis: 220 }]}>{d}</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Boton titulo="Subir" accesible={`Subir: ${d}`} variante="secundario" chico cargando={ocupado === d} deshabilitado={!!ocupado} onPress={() => void subir(d)} />
        <Boton titulo="Ya lo tengo" accesible={`Ya lo tengo: ${d}`} variante="suave" chico deshabilitado={!!ocupado} onPress={() => void hacer(d, () => marcar(d, true))} />
      </View>
    </View>
  );
  const grupos = [
    { titulo: 'Falta pedirle', docs: faltan.filter((d) => !loConsigueElAbogado(d)) },
    { titulo: 'Lo conseguís vos', docs: faltan.filter(loConsigueElAbogado) },
  ].filter((g) => g.docs.length);

  return (
    <>
      {documentos.length || dice.length || llegaron.length ? (
        <Bloque titulo="Trajo">
          {documentos.map((d) => esta(d.nombre))}
          {llegaron.map((d) => esta(d, d))}
          {dice.map((d) => (
            <Text key={d} selectable style={estilos.texto}>
              <Text style={{ fontWeight: '700' }}>Según el caso, tiene: </Text>
              {d}
            </Text>
          ))}
        </Bloque>
      ) : null}
      {grupos.map((g) => (
        <Bloque key={g.titulo} titulo={g.titulo}>
          {g.docs.slice(0, A_LA_VISTA).map(falta)}
          {g.docs.length > A_LA_VISTA ? <Plegado titulo={`Ver ${g.docs.length - A_LA_VISTA} más`}>{g.docs.slice(A_LA_VISTA).map(falta)}</Plegado> : null}
        </Bloque>
      ))}
      {notas.length ? (
        <Bloque titulo="Papeles">
          {notas.map((n) => (
            <Text key={n} selectable style={estilos.texto}>{n}</Text>
          ))}
        </Bloque>
      ) : null}
      {error ? <Aviso texto={error} /> : null}
    </>
  );
}
