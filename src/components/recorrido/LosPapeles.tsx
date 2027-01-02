// Los papeles del caso y lo que dice cada uno: quién lo dice y en qué hoja está.
// Que un papel lo diga no lo hace cierto; por eso la etiqueta va siempre.
import * as DocumentPicker from 'expo-document-picker';
import { useState } from 'react';
import { Linking, Text, View } from 'react-native';

import { Item } from '@/components/secciones';
import { color } from '@/components/tema';
import { Aviso, Boton, Etiqueta, TextoSuave, estilos } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { enlaceDocumento, MAX_BYTES_DOCUMENTO, MIMES_DOCUMENTO, subirDocumento } from '@/lib/datos';
import { avisoDeLectura } from '@/lib/respuestas';
import type { DocumentoConsulta } from '@/lib/tipos';

import { lugarDe, NOMBRE_QUIEN_LO_DICE, type DatoDePapel, type Papeles } from '../../../supabase/functions/_shared/papeles';

import { Caja, Parrafo } from './piezas';

export function LosPapeles({
  consultaId,
  documentos,
  papeles,
  leido,
  recargar,
}: {
  consultaId: string;
  documentos: DocumentoConsulta[];
  papeles: Papeles;
  /** Ya se hizo el análisis. */
  leido: boolean;
  recargar: () => Promise<void>;
}) {
  const { sesion } = useAuth();
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Los que había que pedir y se reconocieron por el nombre del archivo. */
  const [tildados, setTildados] = useState<string[]>([]);

  async function subir() {
    const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], copyToCacheDirectory: true, multiple: true });
    if (r.canceled || !sesion) return;
    setSubiendo(true);
    setError(null);
    try {
      for (const a of r.assets) {
        if (!MIMES_DOCUMENTO.includes(a.mimeType ?? '')) throw new Error(`«${a.name}»: subí un PDF o una foto en JPG o PNG.`);
        if ((a.size ?? 0) > MAX_BYTES_DOCUMENTO) throw new Error(`«${a.name}» pesa más de 20 MB.`);
        await subirDocumento({ userId: sesion.user.id, consultaId, uri: a.uri, nombre: a.name, mime: a.mimeType!, onTildado: (papel) => setTildados((ya) => [...new Set([...ya, papel])]) });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      await recargar();
      setSubiendo(false);
    }
  }

  async function abrir(d: DocumentoConsulta) {
    setError(null);
    try {
      await Linking.openURL(await enlaceDocumento(d.storage_path));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  const hay = papeles.datos.length > 0;
  return (
    <Caja
      titulo={hay ? '¿Qué dicen los papeles?' : 'Los papeles del caso'}
      detalle={
        hay
          ? 'Cada dato lleva quién lo dice y en qué hoja está. Que un papel lo diga no quiere decir que sea cierto.'
          : 'Subí primero lo que haya: la demanda, cartas, telegramas, recibos. Lo que ya está escrito no se vuelve a preguntar.'
      }>
      {papeles.contradicciones.map((c) => (
        <Aviso
          key={c.tema}
          texto={`No coinciden sobre «${c.tema}»: ${papeles.datos
            .filter((d) => c.datos.includes(d.id))
            .map((d) => `${lugarDe(d)} dice «${d.valor}»`)
            .join('; ')}. Lo decidís en la revisión, antes del escrito.`}
        />
      ))}
      {documentos.map((d) => {
        const suyos = papeles.datos.filter((x) => x.documento === d.nombre);
        const aviso = d.estado === 'error' ? (d.error ?? 'No se pudo leer.') : d.estado === 'listo' ? avisoDeLectura(d) : null;
        return (
          <Item key={d.id}>
            <View style={[estilos.fila, { justifyContent: 'space-between' }]}>
              <Text accessibilityRole="header" style={{ flexShrink: 1, fontSize: 16, lineHeight: 22, fontWeight: '700', color: color.texto }}>
                {d.nombre}
              </Text>
              <Boton titulo="Abrir el original" accesible={`Abrir el original: ${d.nombre}`} variante="suave" chico onPress={() => abrir(d)} />
            </View>
            {aviso ? <TextoSuave>{aviso}</TextoSuave> : null}
            {suyos.map((x) => (
              <Dato key={x.id} d={x} />
            ))}
            {hay && !suyos.length && !aviso ? <TextoSuave>{d.estado === 'pendiente' ? 'Todavía no se leyó.' : 'No saqué ningún dato para el caso de este papel.'}</TextoSuave> : null}
          </Item>
        );
      })}
      {leido && !hay && documentos.length > 0 ? <TextoSuave>De estos papeles todavía no hay datos separados. Salen cuando la IA los vuelve a leer.</TextoSuave> : null}
      {error ? <Aviso texto={error} /> : null}
      {tildados.length ? <Aviso tono="primario" texto={`Por el nombre del archivo, tildé como recibido: ${tildados.join('; ')}. Si no es, tocá «Deshacer» en la lista de papeles.`} /> : null}
      <View style={estilos.fila}>
        <Boton titulo={documentos.length ? 'Subir otro papel' : 'Subir un papel'} variante="secundario" chico cargando={subiendo} onPress={subir} />
        <TextoSuave>PDF o fotos.</TextoSuave>
      </View>
    </Caja>
  );
}

function Dato({ d }: { d: DatoDePapel }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <View style={{ gap: 4, borderTopWidth: 1, borderTopColor: color.linea, paddingTop: 10, marginTop: 6 }}>
      <View style={[estilos.fila, { justifyContent: 'space-between' }]}>
        <Text style={{ flexShrink: 1, fontSize: 14, lineHeight: 20, color: color.textoSuave }}>{d.dato}</Text>
        <Etiqueta texto={NOMBRE_QUIEN_LO_DICE[d.quien]} tono={d.quien === 'papel' ? 'neutro' : 'primario'} />
      </View>
      <Parrafo>{d.valor}</Parrafo>
      {d.nota ? <Text style={{ fontSize: 14, lineHeight: 20, color: color.urgente }}>{d.nota}</Text> : null}
      {d.pasaje ? (
        <>
          <View style={{ flexDirection: 'row' }}>
            <Boton titulo={`${abierto ? 'Cerrar' : 'Ver'} ${d.pagina ? `hoja ${d.pagina}` : 'la frase'}`} accesible={`${abierto ? 'Cerrar' : 'Ver'} ${d.pagina ? `hoja ${d.pagina}` : 'la frase'}: ${d.dato}`} variante="suave" chico onPress={() => setAbierto(!abierto)} />
          </View>
          {abierto ? (
            <View style={{ borderLeftWidth: 3, borderLeftColor: color.bordeFuerte, paddingLeft: 12 }}>
              <Parrafo>«{d.pasaje}»</Parrafo>
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}
