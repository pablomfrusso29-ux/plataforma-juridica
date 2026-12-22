import * as DocumentPicker from 'expo-document-picker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, Switch, Text, View } from 'react-native';

import { Desplegable, FilaVencimiento, FormVencimiento, Item, Seccion } from '@/components/secciones';
import { color, fuenteTitulo } from '@/components/tema';
import {
  Aviso,
  Boton,
  BotonBorrar,
  Campo,
  Cargando,
  Etiqueta,
  Pantalla,
  Selector,
  TextoSuave,
} from '@/components/ui';
import { useAuth } from '@/lib/auth';
import {
  actualizarExpediente,
  agregarMovimiento,
  agregarParte,
  agregarVencimiento,
  borrarExpediente,
  borrarMovimiento,
  borrarParte,
  borrarVencimiento,
  detalleExpediente,
  enlaceAdjunto,
  marcarVencimiento,
  obtenerExpediente,
  subirAdjunto,
} from '@/lib/datos';
import { formatoCorto, hoyISO, leerFecha } from '@/lib/fechas';
import {
  NOMBRE_ROL,
  NOMBRE_TIPO_EXPEDIENTE,
  NOMBRE_TIPO_MOVIMIENTO,
  opciones,
  type Movimiento,
  type RolParte,
  type TipoMovimiento,
} from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

export default function DetalleExpediente() {
  const { clienteId, casoId, id } = useLocalSearchParams<{ clienteId: string; casoId: string; id: string }>();
  const { sesion } = useAuth();
  const { datos, error, cargando, recargar } = useCarga(
    async () => {
      const [expediente, detalle] = await Promise.all([obtenerExpediente(id), detalleExpediente(id)]);
      return { expediente, ...detalle };
    },
    id,
  );
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  async function accion(f: () => Promise<unknown>) {
    setErrorAccion(null);
    try {
      await f();
      await recargar();
    } catch (e) {
      setErrorAccion(e instanceof Error ? e.message : String(e));
    }
  }

  if (cargando && !datos) {
    return (
      <Pantalla arriba={false}>
        <Cargando />
      </Pantalla>
    );
  }
  if (error || !datos) {
    return (
      <Pantalla arriba={false}>
        <Aviso texto={error ?? 'No se pudo cargar el expediente.'} />
      </Pantalla>
    );
  }
  const exp = datos.expediente;
  if (!exp) {
    return (
      <Pantalla arriba={false}>
        <Aviso texto="El expediente no existe o no tenés acceso." />
      </Pantalla>
    );
  }

  const hoy = hoyISO();
  const pendientes = datos.vencimientos.filter((v) => !v.cumplido);
  const proximo = pendientes[0];

  return (
    <Pantalla arriba={false}>
      <Stack.Screen options={{ title: exp.numero ? `Exp. ${exp.numero}` : 'Expediente' }} />

      <View style={{ gap: 8 }}>
        <TextoSuave>{[exp.organismo, exp.numero && `Exp. ${exp.numero}`].filter(Boolean).join(' · ')}</TextoSuave>
        <Text style={{ fontFamily: fuenteTitulo, fontSize: 26, lineHeight: 30, color: color.texto }}>{exp.caratula}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Etiqueta texto={NOMBRE_TIPO_EXPEDIENTE[exp.tipo]} tono="primario" />
          {exp.fuero ? <Etiqueta texto={exp.fuero} tono="primario" /> : null}
          {exp.rol_cliente ? <Etiqueta texto={`Cliente: ${NOMBRE_ROL[exp.rol_cliente]}`} /> : null}
          {exp.estado === 'archivado' ? <Etiqueta texto="Archivado" /> : null}
          {proximo && proximo.fecha <= hoy ? (
            <Etiqueta texto={proximo.fecha < hoy ? 'Plazo vencido' : 'Plazo vence hoy'} tono="urgente" />
          ) : null}
        </View>
        {exp.fecha_inicio ? <TextoSuave chico>Inicio: {formatoCorto(exp.fecha_inicio)}</TextoSuave> : null}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Boton
          titulo="Editar datos"
          variante="secundario"
          chico
          onPress={() =>
            router.push({
              pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]/editar',
              params: { clienteId, casoId, id },
            })
          }
        />
        <Boton
          titulo={exp.estado === 'activo' ? 'Archivar' : 'Reactivar'}
          variante="secundario"
          chico
          onPress={() =>
            accion(() => actualizarExpediente(id, { estado: exp.estado === 'activo' ? 'archivado' : 'activo' }))
          }
        />
      </View>

      {errorAccion ? <Aviso texto={errorAccion} /> : null}

      {/* Vencimientos */}
      <Seccion titulo="Vencimientos" urgente={!!proximo && proximo.fecha <= hoy}>
        {datos.vencimientos.length === 0 ? <TextoSuave>Sin vencimientos cargados.</TextoSuave> : null}
        {datos.vencimientos.map((v) => (
          <FilaVencimiento
            key={v.id}
            v={v}
            onMarcar={(c) => accion(() => marcarVencimiento(v.id, c))}
            onBorrar={() => accion(() => borrarVencimiento(v.id))}
          />
        ))}
        <FormVencimiento
          onAgregar={(titulo, fecha) =>
            accion(() => agregarVencimiento({ caso_id: exp.caso_id, expediente_id: id, titulo, fecha }))
          }
        />
        <Boton
          titulo="Calcular un plazo"
          variante="secundario"
          chico
          onPress={() => router.push({ pathname: '/plazos', params: { caso: exp.caso_id, expediente: id } })}
        />
      </Seccion>

      {/* Historial */}
      <Seccion titulo="Escritos">
        <TextoSuave chico>Modelos completados con los datos del expediente, con descarga en Word y PDF.</TextoSuave>
        <Boton
          titulo="Ver y armar escritos"
          variante="secundario"
          chico
          onPress={() =>
            router.push({
              pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]/escritos',
              params: { clienteId, casoId, id },
            })
          }
        />
      </Seccion>

      <Seccion titulo="Historial">
        <FormMovimiento
          onAgregar={async (m, archivo) => {
            await accion(async () => {
              const mov = await agregarMovimiento({ expediente_id: id, ...m });
              if (archivo && sesion) {
                await subirAdjunto({
                  userId: sesion.user.id,
                  expedienteId: id,
                  movimientoId: mov.id,
                  uri: archivo.uri,
                  nombre: archivo.name,
                  mime: archivo.mimeType ?? null,
                });
              }
            });
          }}
        />
        {datos.movimientos.length === 0 ? <TextoSuave>Sin movimientos.</TextoSuave> : null}
        {datos.movimientos.map((m) => (
          <FilaMovimiento key={m.id} m={m} onBorrar={() => accion(() => borrarMovimiento(m))} onError={setErrorAccion} />
        ))}
      </Seccion>

      {/* Partes */}
      <Seccion titulo="Partes">
        {datos.partes.length === 0 ? <TextoSuave>Sin partes cargadas.</TextoSuave> : null}
        {datos.partes.map((p) => (
          <Item key={p.id}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontSize: 14, fontWeight: '500', color: color.texto }}>{p.nombre}</Text>
                <TextoSuave chico>
                  {NOMBRE_ROL[p.rol]}
                  {p.es_cliente ? ' · nuestro cliente' : ''}
                  {p.detalle ? ` · ${p.detalle}` : ''}
                </TextoSuave>
              </View>
              <BotonBorrar onConfirmar={() => accion(() => borrarParte(p.id))} />
            </View>
          </Item>
        ))}
        <FormParte onAgregar={(p) => accion(() => agregarParte({ expediente_id: id, ...p }))} />
      </Seccion>

      <View style={{ marginTop: 16, gap: 6 }}>
        <TextoSuave chico>Borrar el expediente elimina sus partes, movimientos, adjuntos y vencimientos. El caso, sus notas y sus audios quedan.</TextoSuave>
        <BotonBorrar
          titulo="Borrar expediente"
          onConfirmar={async () => {
            try {
              await borrarExpediente(id);
              router.back();
            } catch (e) {
              setErrorAccion(e instanceof Error ? e.message : String(e));
            }
          }}
        />
      </View>
    </Pantalla>
  );
}

// --- Piezas -----------------------------------------------------------------

function FilaMovimiento({
  m,
  onBorrar,
  onError,
}: {
  m: Movimiento;
  onBorrar: () => Promise<void>;
  onError: (e: string) => void;
}) {
  return (
    <Item>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View
          style={{
            width: 10,
            height: 10,
            borderRadius: 5,
            marginTop: 5,
            backgroundColor: m.tipo === 'cedula' ? color.urgenteFuerte : '#8A96A3',
          }}
        />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontSize: 14, fontWeight: '500', color: color.texto }}>
            {NOMBRE_TIPO_MOVIMIENTO[m.tipo]}: {m.titulo}
          </Text>
          <TextoSuave chico>{formatoCorto(m.fecha)}</TextoSuave>
          {m.descripcion ? <Text style={{ fontSize: 13, color: color.texto }}>{m.descripcion}</Text> : null}
          {(m.adjuntos ?? []).map((a) => (
            <Pressable
              key={a.id}
              accessibilityRole="link"
              onPress={async () => {
                try {
                  await Linking.openURL(await enlaceAdjunto(a.storage_path));
                } catch (e) {
                  onError(e instanceof Error ? e.message : String(e));
                }
              }}>
              <Text style={{ color: color.primario, fontSize: 13, textDecorationLine: 'underline' }}>📎 {a.nombre}</Text>
            </Pressable>
          ))}
        </View>
        <BotonBorrar onConfirmar={onBorrar} />
      </View>
    </Item>
  );
}

function FormMovimiento({
  onAgregar,
}: {
  onAgregar: (
    m: { fecha: string; tipo: TipoMovimiento; titulo: string; descripcion: string | null },
    archivo: DocumentPicker.DocumentPickerAsset | null,
  ) => Promise<void>;
}) {
  const [fecha, setFecha] = useState(formatoCorto(hoyISO()));
  const [tipo, setTipo] = useState<TipoMovimiento>('cedula');
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [archivo, setArchivo] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  return (
    <Desplegable titulo="Nuevo movimiento">
      {(cerrar) => (
        <>
          <Selector etiqueta="Tipo" opciones={opciones(NOMBRE_TIPO_MOVIMIENTO)} valor={tipo} onCambio={(v) => v && setTipo(v)} />
          <Campo etiqueta="Título" value={titulo} onChangeText={setTitulo} placeholder="Ej.: Traslado de la demanda" />
          <Campo
            etiqueta="Fecha"
            value={fecha}
            onChangeText={setFecha}
            placeholder="dd/mm/aaaa"
            keyboardType="numbers-and-punctuation"
          />
          <Campo etiqueta="Detalle (opcional)" value={descripcion} onChangeText={setDescripcion} multiline />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Boton
              titulo={archivo ? 'Cambiar adjunto' : 'Adjuntar archivo'}
              variante="secundario"
              chico
              onPress={async () => {
                const r = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, multiple: false });
                if (!r.canceled && r.assets[0]) setArchivo(r.assets[0]);
              }}
            />
            {archivo ? <TextoSuave chico>{archivo.name}</TextoSuave> : null}
          </View>
          {error ? <Aviso texto={error} /> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Boton
              titulo="Guardar"
              chico
              cargando={guardando}
              onPress={async () => {
                const iso = leerFecha(fecha);
                if (!titulo.trim()) return setError('Escribí un título.');
                if (!iso) return setError('La fecha no es válida. Usá dd/mm/aaaa.');
                setGuardando(true);
                await onAgregar({ fecha: iso, tipo, titulo: titulo.trim(), descripcion: descripcion.trim() || null }, archivo);
                setGuardando(false);
                setTitulo('');
                setDescripcion('');
                setArchivo(null);
                setError(null);
                cerrar();
              }}
            />
            <Boton titulo="Cancelar" variante="texto" chico onPress={cerrar} />
          </View>
        </>
      )}
    </Desplegable>
  );
}

function FormParte({
  onAgregar,
}: {
  onAgregar: (p: { nombre: string; rol: RolParte; es_cliente: boolean; detalle: string | null }) => Promise<void>;
}) {
  const [nombre, setNombre] = useState('');
  const [rol, setRol] = useState<RolParte>('actora');
  const [esCliente, setEsCliente] = useState(false);
  const [detalle, setDetalle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  return (
    <Desplegable titulo="Agregar parte">
      {(cerrar) => (
        <>
          <Campo etiqueta="Nombre" value={nombre} onChangeText={setNombre} />
          <Selector etiqueta="Rol" opciones={opciones(NOMBRE_ROL)} valor={rol} onCambio={(v) => v && setRol(v)} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Switch value={esCliente} onValueChange={setEsCliente} accessibilityLabel="Es nuestro cliente" />
            <Text style={{ fontSize: 14, color: color.texto }}>Es nuestro cliente</Text>
          </View>
          <Campo etiqueta="Detalle (opcional)" value={detalle} onChangeText={setDetalle} placeholder="Letrado, domicilio constituido…" />
          {error ? <Aviso texto={error} /> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Boton
              titulo="Agregar"
              chico
              cargando={guardando}
              onPress={async () => {
                if (!nombre.trim()) return setError('Escribí el nombre.');
                setGuardando(true);
                await onAgregar({ nombre: nombre.trim(), rol, es_cliente: esCliente, detalle: detalle.trim() || null });
                setGuardando(false);
                setNombre('');
                setDetalle('');
                setEsCliente(false);
                setError(null);
                cerrar();
              }}
            />
            <Boton titulo="Cancelar" variante="texto" chico onPress={cerrar} />
          </View>
        </>
      )}
    </Desplegable>
  );
}
