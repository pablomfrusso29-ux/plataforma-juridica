// Paso 1: los papeles que trajo el cliente, con lo imprescindible primero.
import * as DocumentPicker from 'expo-document-picker';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Caja, Negrita, Parrafo, Renglon } from '@/components/recorrido/piezas';
import { color } from '@/components/tema';
import { Aviso, Boton, BotonBorrar, Casilla, estilos, TextoSuave } from '@/components/ui';
import { ZonaParaSoltar } from '@/components/ZonaParaSoltar';
import { useAuth } from '@/lib/auth';
import { papelesDeLaCautelar } from '@/lib/cautelares';
import { clasificarArchivo } from '@/lib/contratos';
import { borrarDocumento, subirDocumento } from '@/lib/datos';
import type { Adjunto, DocumentoConsulta } from '@/lib/tipos';

import { NOMBRE_CLASE, papelesQueFaltan } from '../../../supabase/functions/_shared/cautelar';

type Archivo = { uri: string; name: string; mimeType?: string | null; size?: number | null };

export function PapelesDeCautelar({
  clienteId,
  casoId,
  consultaId,
  documentos,
  adjuntos,
  ocupado,
  recargar,
  onLeer,
  onVolver,
}: {
  clienteId: string;
  casoId: string;
  consultaId: string | null;
  documentos: DocumentoConsulta[];
  /** Los que ya están en el expediente y todavía no se usaron. */
  adjuntos: Adjunto[];
  ocupado: boolean;
  recargar: () => Promise<void>;
  onLeer: (consultaId: string, adjuntos: Adjunto[]) => void;
  /** Si ya se habían leído. */
  onVolver?: () => void;
}) {
  const { sesion } = useAuth();
  const [subiendo, setSubiendo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sinUsar, setSinUsar] = useState<string[]>([]);
  const [propia, setPropia] = useState(consultaId);
  const usar = adjuntos.filter((a) => !sinUsar.includes(a.id));

  async function subir(archivos: Archivo[]) {
    if (!sesion || !archivos.length) return;
    setError(null);
    const fallas: string[] = [];
    try {
      const id = propia ?? (await papelesDeLaCautelar({ clienteId, casoId, consultaId }));
      setPropia(id);
      for (const [i, a] of archivos.entries()) {
        const x = clasificarArchivo(a);
        if (typeof x === 'string') fallas.push(x);
        else if (x.clase === 'audio') fallas.push(`«${a.name}» es un audio. Acá van PDF y fotos.`);
        else {
          setSubiendo(`Subiendo ${i + 1} de ${archivos.length}`);
          await subirDocumento({ userId: sesion.user.id, consultaId: id, uri: x.uri, nombre: x.nombre, mime: x.mime });
        }
      }
    } catch (e) {
      fallas.push(e instanceof Error ? e.message : String(e));
    }
    setError(fallas.join(' ') || null);
    await recargar();
    setSubiendo(null);
  }

  async function elegir() {
    const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], copyToCacheDirectory: true, multiple: true });
    if (!r.canceled) await subir(r.assets);
  }

  const cuantos = documentos.length + usar.length;
  return (
    <>
      <Caja titulo="Qué hace falta" detalle="Subí todo junto, sin ordenarlo: la IA reconoce cada papel y te dice si falta alguno.">
        {papelesQueFaltan([]).map((x) => (
          <Parrafo key={x.clase}>
            <Negrita>{NOMBRE_CLASE[x.clase]}</Negrita>
            {x.imprescindible ? ' (imprescindible). ' : '. '}
            {x.para}
          </Parrafo>
        ))}
      </Caja>
      <Caja titulo={cuantos ? `Papeles para leer (${cuantos})` : 'Los papeles'}>
        {documentos.map((d) => (
          <View key={d.id} style={[estilos.fila, { justifyContent: 'space-between' }]}>
            <Text style={{ flex: 1, fontSize: 15, lineHeight: 21, color: color.texto }}>
              {d.nombre}
              {d.paginas_total ? ` (${d.paginas_total === 1 ? '1 página' : `${d.paginas_total} páginas`})` : ''}
              {d.estado === 'error' ? `. ${d.error ?? 'No se pudo leer.'}` : ''}
            </Text>
            <BotonBorrar
              titulo="Sacar"
              onConfirmar={async () => {
                try {
                  await borrarDocumento(d);
                } catch (e) {
                  setError(e instanceof Error ? e.message : String(e));
                }
                await recargar();
              }}
            />
          </View>
        ))}
        {adjuntos.length ? (
          <View style={{ gap: 2 }}>
            <TextoSuave>Ya están en el expediente. Destildá los que no tengan que ver.</TextoSuave>
            {adjuntos.map((a) => (
              <Casilla key={a.id} texto={a.nombre} marcada={!sinUsar.includes(a.id)} onCambio={(v) => setSinUsar(v ? sinUsar.filter((x) => x !== a.id) : [...sinUsar, a.id])} />
            ))}
          </View>
        ) : null}
        <ZonaParaSoltar alSoltar={subir} inactiva={!!subiendo || ocupado}>
          <Boton titulo={subiendo ?? 'Subir papeles'} icono="sumar" variante="secundario" cargando={!!subiendo} deshabilitado={ocupado} onPress={elegir} />
          <TextoSuave chico>PDF o fotos, varios a la vez. Hasta 20 MB y 400 páginas cada uno.</TextoSuave>
        </ZonaParaSoltar>
        {error ? <Aviso texto={error} /> : null}
        <View style={estilos.fila}>
          <Boton
            titulo="Leer los papeles"
            icono="ia"
            cargando={ocupado}
            deshabilitado={!cuantos || !!subiendo}
            onPress={async () => {
              try {
                const id = propia ?? (await papelesDeLaCautelar({ clienteId, casoId, consultaId }));
                setPropia(id);
                onLeer(id, usar);
              } catch (e) {
                setError(e instanceof Error ? e.message : String(e));
              }
            }}
          />
          {onVolver ? <Boton titulo="Volver sin cambiar nada" variante="texto" onPress={onVolver} /> : null}
        </View>
        {onVolver ? <Renglon tono="amarillo" texto="Si leés de nuevo, se rehace el análisis y se pierde lo que elegiste. Los escritos guardados quedan." /> : null}
      </Caja>
    </>
  );
}
