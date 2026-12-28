// Pestaña «Documentos» del caso: archivos del análisis y del expediente, y los escritos.
import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';

import { FilaAdjunto } from '@/components/Movimientos';
import { Item, Seccion } from '@/components/secciones';
import { color } from '@/components/tema';
import { Boton, Columnas, Etiqueta, TextoSuave } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import type { VistaCaso } from '@/lib/caso';
import { enlaceDocumento, MAX_BYTES_DOCUMENTO, MIMES_DOCUMENTO, subirDocumento } from '@/lib/datos';
import { porBloquesDe, rutaPorBloques } from '@/lib/escritos/por-bloques';
import { fechaDeInstante, formatoCorto } from '@/lib/fechas';
import { avisoSinLeer } from '@/lib/respuestas';
import { NOMBRE_TIPO_MOVIMIENTO } from '@/lib/tipos';

import type { Accion, DatosFicha } from './tipos';

export function Documentos({
  datos,
  accion,
  irA,
  onError,
}: {
  datos: DatosFicha;
  accion: Accion;
  irA: (v: VistaCaso) => void;
  onError: (e: string) => void;
}) {
  const { caso, problema } = datos;
  const casoId = caso.id;
  const clienteId = caso.cliente_id;
  const consultaId = caso.consulta_id ?? problema?.consulta_id;
  const conAdjuntos = datos.movimientos.filter((m) => (m.adjuntos ?? []).length > 0);
  const vacio = datos.documentos.length === 0 && conAdjuntos.length === 0;

  return (
    <Columnas
      proporcion={1.6}
      izquierda={
        <>
          <Seccion titulo="Documentos del caso">
            {consultaId ? (
              <SubirAlCaso consultaId={consultaId} accion={accion} onError={onError} />
            ) : (
              <TextoSuave>
                {datos.expedientes.length > 0
                  ? 'Los PDF del expediente se cargan desde Actuaciones y aparecen acá.'
                  : 'Los documentos entran con el análisis del caso o con un expediente. Este caso todavía no tiene ninguno de los dos.'}
              </TextoSuave>
            )}
            {!consultaId ? (
              <Boton
                titulo={datos.expedientes.length > 0 ? 'Ir a Actuaciones' : 'Analizar un caso'}
                variante="secundario"
                chico
                onPress={() =>
                  datos.expedientes.length > 0
                    ? irA('actuaciones')
                    : router.push({ pathname: '/clientes/analizar', params: { clienteId, casoId } })
                }
              />
            ) : null}
            {consultaId && vacio ? <TextoSuave>Todavía no hay documentos.</TextoSuave> : null}
            {datos.documentos.map((d) => (
              <Item key={d.id}>
                <Pressable
                  accessibilityRole="link"
                  onPress={async () => {
                    try {
                      await Linking.openURL(await enlaceDocumento(d.storage_path));
                    } catch (e) {
                      onError(e instanceof Error ? e.message : String(e));
                    }
                  }}>
                  <Text style={{ fontSize: 14, color: color.primario, textDecorationLine: 'underline' }}>📎 {d.nombre}</Text>
                </Pressable>
                <TextoSuave chico>Cargado el {formatoCorto(fechaDeInstante(d.created_at))}</TextoSuave>
                {d.estado === 'pendiente' ? <Etiqueta texto="Sin leer por el análisis" /> : null}
                {d.estado === 'error' ? <Etiqueta texto={d.error ?? 'No se pudo leer'} tono="urgente" /> : null}
                {avisoSinLeer(d) ? <TextoSuave chico>{avisoSinLeer(d)}</TextoSuave> : null}
              </Item>
            ))}
            {conAdjuntos.map((m) => (
              <Item key={m.id}>
                {(m.adjuntos ?? []).map((a) => (
                  <FilaAdjunto key={a.id} a={a} onError={onError} />
                ))}
                <TextoSuave chico>
                  Del expediente · {NOMBRE_TIPO_MOVIMIENTO[m.tipo]}: {m.titulo} · {formatoCorto(m.fecha)}
                </TextoSuave>
              </Item>
            ))}
          </Seccion>
          {problema?.documentos ? (
            <Seccion titulo="Documentos para pedir">
              <Text selectable style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>
                {problema.documentos}
              </Text>
              <TextoSuave chico>Lo sugirió el análisis de la consulta.</TextoSuave>
            </Seccion>
          ) : null}
        </>
      }
      derecha={<Escritos datos={datos} />}
    />
  );
}

/** Suma PDF o fotos a la consulta del caso. */
function SubirAlCaso({
  consultaId,
  accion,
  onError,
}: {
  consultaId: string;
  accion: Accion;
  onError: (e: string) => void;
}) {
  const { sesion } = useAuth();
  const [subiendo, setSubiendo] = useState(false);

  async function subir() {
    if (!sesion) return onError('La sesión venció. Volvé a ingresar.');
    const r = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/*'],
      copyToCacheDirectory: true,
      multiple: true,
    });
    if (r.canceled) return;
    const malo = r.assets.find((a) => !MIMES_DOCUMENTO.includes(a.mimeType ?? ''));
    if (malo) return onError(`«${malo.name}»: subí un PDF o una foto en JPG o PNG.`);
    const pesado = r.assets.find((a) => (a.size ?? 0) > MAX_BYTES_DOCUMENTO);
    if (pesado) return onError(`«${pesado.name}» pesa más de 20 MB.`);
    setSubiendo(true);
    await accion(async () => {
      for (const a of r.assets) {
        await subirDocumento({ userId: sesion.user.id, consultaId, uri: a.uri, nombre: a.name, mime: a.mimeType! });
      }
    });
    setSubiendo(false);
  }

  return (
    <View style={{ gap: 6 }}>
      <Boton titulo="Agregar documento" variante="secundario" chico cargando={subiendo} onPress={subir} />
      <TextoSuave chico>PDF o fotos, hasta 20 MB. Para que el análisis los tenga en cuenta, volvé a analizar el caso.</TextoSuave>
    </View>
  );
}

function Escritos({ datos }: { datos: DatosFicha }) {
  const { caso, problema, proyectos, escritos, expedientes } = datos;
  const casoId = caso.id;
  const clienteId = caso.cliente_id;
  const redactar = (escritoId?: string) =>
    problema &&
    router.push({
      pathname: '/clientes/[clienteId]/consultas/[consultaId]/redactar',
      params: { clienteId, consultaId: problema.consulta_id, problemaId: problema.id, ...(escritoId ? { escritoId } : {}) },
    });

  // Citan normas de Tierra del Fuego: no se ofrecen si el juicio es de otro lado.
  const porBloques = expedientes.every((e) => e.jurisdiccion === 'tdf') ? porBloquesDe(caso) : [];

  /** Los escritos por bloques tienen su pantalla y pueden no tener expediente. */
  function abrirEscrito(e: DatosFicha['escritos'][number]) {
    const ruta = rutaPorBloques(e.modelo);
    const id = e.expediente_id;
    if (ruta) router.push({ pathname: ruta, params: { clienteId, casoId, escritoId: e.id } });
    else if (id)
      router.push({
        pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]/escritos/[escritoId]',
        params: { clienteId, casoId, id, escritoId: e.id },
      });
  }

  return (
    <Seccion titulo="Escritos">
      {proyectos.length === 0 && escritos.length === 0 ? <TextoSuave>Todavía no hay escritos.</TextoSuave> : null}
      {proyectos.map((p) => (
        <FilaEscrito
          key={p.id}
          titulo={p.titulo}
          detalle={`${p.modelo || p.estado !== 'listo' ? 'Redactado con IA' : 'Desde una plantilla'} · ${formatoCorto(fechaDeInstante(p.editado_at ?? p.redactado_at ?? p.created_at))}`}
          presentado={p.presentado_el}
          estado={p.estado === 'generando' ? 'Redactando…' : p.estado === 'error' ? 'No se completó' : null}
          onPress={() => redactar(p.id)}
        />
      ))}
      {escritos.map((e) => (
        <FilaEscrito
          key={e.id}
          titulo={e.titulo}
          presentado={e.presentado_el}
          detalle={`Desde un modelo · ${formatoCorto(fechaDeInstante(e.updated_at))}`}
          onPress={() => abrirEscrito(e)}
        />
      ))}
      {porBloques.map((e) => (
        <Boton
          key={e.modelo}
          titulo={e.boton}
          variante="secundario"
          chico
          onPress={() => router.push({ pathname: e.ruta, params: { clienteId, casoId, ...(e.enExpediente && expedientes.length === 1 ? { expedienteId: expedientes[0].id } : {}) } })}
        />
      ))}
      {problema ? <Boton titulo={porBloques.length > 0 ? 'Redactar otro escrito' : 'Redactar escrito'} variante="secundario" chico onPress={() => redactar()} /> : null}
      {/* Sin análisis se redacta desde los modelos del expediente. */}
      {(problema ? [] : expedientes).map((e) => (
        <Boton
          key={e.id}
          titulo={expedientes.length > 1 ? `Redactar escrito (${e.numero ?? e.caratula})` : 'Redactar escrito'}
          variante="secundario"
          chico
          onPress={() =>
            router.push({
              pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]/escritos',
              params: { clienteId, casoId, id: e.id },
            })
          }
        />
      ))}
      {!problema && expedientes.length === 0 && porBloques.length === 0 ? (
        <TextoSuave chico>Para redactar uno hace falta el análisis del caso o un expediente.</TextoSuave>
      ) : null}
    </Seccion>
  );
}

function FilaEscrito({
  titulo,
  detalle,
  estado,
  presentado,
  onPress,
}: {
  titulo: string;
  detalle: string;
  estado?: string | null;
  presentado: string | null;
  onPress?: () => void;
}) {
  return (
    <Item>
      <Pressable
        accessibilityRole="button"
        disabled={!onPress}
        onPress={onPress}
        style={({ pressed }) => [{ gap: 4 }, pressed && { opacity: 0.6 }]}>
        <Text style={{ fontSize: 14, fontWeight: '600', color: onPress ? color.primario : color.texto }}>{titulo}</Text>
        <TextoSuave chico>{detalle}</TextoSuave>
        {estado ? <Etiqueta texto={estado} /> : null}
        {presentado ? <Etiqueta texto={`Presentado el ${formatoCorto(presentado)}`} tono="ok" /> : null}
      </Pressable>
    </Item>
  );
}
