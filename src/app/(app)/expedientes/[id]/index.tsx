import * as DocumentPicker from 'expo-document-picker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Linking, Pressable, Switch, Text, View } from 'react-native';

import { color } from '@/components/tema';
import {
  Aviso,
  Boton,
  BotonBorrar,
  Campo,
  Cargando,
  Etiqueta,
  Pantalla,
  Selector,
  Tarjeta,
  TextoSuave,
} from '@/components/ui';
import { useAuth } from '@/lib/auth';
import {
  actualizarExpediente,
  agregarMovimiento,
  agregarNota,
  agregarParte,
  agregarVencimiento,
  borrarExpediente,
  borrarMovimiento,
  borrarNota,
  borrarParte,
  borrarVencimiento,
  detalleExpediente,
  enlaceAdjunto,
  listarEntrevistas,
  marcarVencimiento,
  obtenerExpediente,
  subirAdjunto,
} from '@/lib/datos';
import { diasEntre, formatoCorto, hoyISO, leerFecha } from '@/lib/fechas';
import {
  NOMBRE_ESTADO_ENTREVISTA,
  NOMBRE_ROL,
  NOMBRE_TIPO_EXPEDIENTE,
  NOMBRE_TIPO_AUDIO,
  NOMBRE_TIPO_MOVIMIENTO,
  opciones,
  type Movimiento,
  type RolParte,
  type TipoMovimiento,
} from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

export default function DetalleExpediente() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { sesion } = useAuth();
  const { datos, error, cargando, recargar } = useCarga(
    async () => {
      const [expediente, detalle, entrevistas] = await Promise.all([
        obtenerExpediente(id),
        detalleExpediente(id),
        listarEntrevistas(id),
      ]);
      return { expediente, ...detalle, entrevistas };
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
        <Text style={{ fontSize: 24, fontWeight: '600', color: color.texto, letterSpacing: -0.3 }}>{exp.caratula}</Text>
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
          onPress={() => router.push({ pathname: '/expedientes/[id]/editar', params: { id } })}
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
        {datos.vencimientos.map((v) => {
          const dif = diasEntre(hoy, v.fecha);
          return (
            <Item key={v.id}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Switch
                  value={v.cumplido}
                  onValueChange={(c) => accion(() => marcarVencimiento(v.id, c))}
                  accessibilityLabel="Cumplido"
                />
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontSize: 14,
                      fontWeight: '500',
                      color: v.cumplido ? color.textoSuave : color.texto,
                      textDecorationLine: v.cumplido ? 'line-through' : 'none',
                    }}>
                    {v.titulo}
                  </Text>
                  <TextoSuave chico>
                    {formatoCorto(v.fecha)}
                    {!v.cumplido && dif < 0 ? ' · vencido' : !v.cumplido && dif === 0 ? ' · vence hoy' : ''}
                    {v.norma ? ` · ${v.norma}` : ''}
                  </TextoSuave>
                </View>
                <BotonBorrar onConfirmar={() => accion(() => borrarVencimiento(v.id))} />
              </View>
            </Item>
          );
        })}
        <FormVencimiento
          onAgregar={(titulo, fecha) => accion(() => agregarVencimiento({ expediente_id: id, titulo, fecha }))}
        />
        <Boton
          titulo="Calcular un plazo"
          variante="secundario"
          chico
          onPress={() => router.push({ pathname: '/plazos', params: { expediente: id } })}
        />
      </Seccion>

      {/* Historial */}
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

      {/* Entrevistas */}
      <Seccion titulo="Entrevistas">
        {datos.entrevistas.length === 0 ? (
          <TextoSuave>Sin entrevistas. Subí la grabación o un resumen dictado y se transcribe solo.</TextoSuave>
        ) : null}
        {datos.entrevistas.map((en) => (
          <Item key={en.id}>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.push({ pathname: '/expedientes/[id]/entrevistas/[entrevistaId]', params: { id, entrevistaId: en.id } })
              }
              style={({ pressed }) => [{ gap: 4 }, pressed && { opacity: 0.6 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ flex: 1, fontSize: 14, fontWeight: '500', color: color.texto }}>🎙 {en.titulo}</Text>
                <Etiqueta
                  texto={NOMBRE_ESTADO_ENTREVISTA[en.estado]}
                  tono={en.estado === 'lista' ? 'ok' : en.estado === 'error' ? 'urgente' : 'primario'}
                />
              </View>
              <TextoSuave chico>
                {formatoCorto(en.fecha_entrevista)} · {NOMBRE_TIPO_AUDIO[en.tipo_audio]}
              </TextoSuave>
              {en.apuntes || en.resumen || en.transcripcion ? (
                <Text numberOfLines={2} style={{ fontSize: 13, color: color.textoSuave }}>
                  {en.apuntes || en.resumen || en.transcripcion}
                </Text>
              ) : null}
            </Pressable>
          </Item>
        ))}
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/expedientes/[id]/entrevistas/nueva', params: { id } })}
          style={{ paddingVertical: 6 }}>
          <Text style={{ color: color.primario, fontWeight: '600', fontSize: 14 }}>+ Subir audio de entrevista</Text>
        </Pressable>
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

      {/* Notas */}
      <Seccion titulo="Notas">
        <FormNota onAgregar={(t) => accion(() => agregarNota(id, t))} />
        {datos.notas.map((n) => (
          <Item key={n.id}>
            <Text style={{ fontSize: 14, color: color.texto }}>{n.texto}</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <TextoSuave chico>{new Date(n.created_at).toLocaleString('es-AR')}</TextoSuave>
              <BotonBorrar onConfirmar={() => accion(() => borrarNota(n.id))} />
            </View>
          </Item>
        ))}
      </Seccion>

      <View style={{ marginTop: 16, gap: 6 }}>
        <TextoSuave chico>Borrar el expediente elimina también sus movimientos, adjuntos, notas, vencimientos y entrevistas.</TextoSuave>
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

function Seccion({ titulo, children, urgente }: { titulo: string; children: ReactNode; urgente?: boolean }) {
  return (
    <Tarjeta urgente={urgente} style={{ gap: 10, paddingVertical: 16, paddingHorizontal: 16 }}>
      <Text style={{ fontSize: 16, fontWeight: '600', color: color.texto }}>{titulo}</Text>
      {children}
    </Tarjeta>
  );
}

function Item({ children }: { children: ReactNode }) {
  return <View style={{ borderTopWidth: 1, borderTopColor: color.borde, paddingTop: 10, gap: 4 }}>{children}</View>;
}

function Desplegable({ titulo, children }: { titulo: string; children: (cerrar: () => void) => ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  if (!abierto) {
    return (
      <Pressable accessibilityRole="button" onPress={() => setAbierto(true)} style={{ paddingVertical: 6 }}>
        <Text style={{ color: color.primario, fontWeight: '600', fontSize: 14 }}>+ {titulo}</Text>
      </Pressable>
    );
  }
  return (
    <View style={{ gap: 10, backgroundColor: color.fondo, borderRadius: 10, padding: 12 }}>
      {children(() => setAbierto(false))}
    </View>
  );
}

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

function FormVencimiento({ onAgregar }: { onAgregar: (titulo: string, fecha: string) => Promise<void> }) {
  const [titulo, setTitulo] = useState('');
  const [fecha, setFecha] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  return (
    <Desplegable titulo="Agregar vencimiento">
      {(cerrar) => (
        <>
          <Campo etiqueta="Qué vence" value={titulo} onChangeText={setTitulo} placeholder="Ej.: Contestar traslado" />
          <Campo
            etiqueta="Fecha de vencimiento"
            value={fecha}
            onChangeText={setFecha}
            placeholder="dd/mm/aaaa"
            keyboardType="numbers-and-punctuation"
          />
          {error ? <Aviso texto={error} /> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Boton
              titulo="Agregar"
              chico
              cargando={guardando}
              onPress={async () => {
                const iso = leerFecha(fecha);
                if (!titulo.trim()) return setError('Escribí qué vence.');
                if (!iso) return setError('La fecha no es válida. Usá dd/mm/aaaa.');
                setGuardando(true);
                await onAgregar(titulo.trim(), iso);
                setGuardando(false);
                setTitulo('');
                setFecha('');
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

function FormNota({ onAgregar }: { onAgregar: (texto: string) => Promise<void> }) {
  const [texto, setTexto] = useState('');
  const [guardando, setGuardando] = useState(false);
  return (
    <Desplegable titulo="Agregar nota">
      {(cerrar) => (
        <>
          <Campo etiqueta="Nota" value={texto} onChangeText={setTexto} multiline />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Boton
              titulo="Guardar"
              chico
              cargando={guardando}
              deshabilitado={!texto.trim()}
              onPress={async () => {
                setGuardando(true);
                await onAgregar(texto.trim());
                setGuardando(false);
                setTexto('');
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
