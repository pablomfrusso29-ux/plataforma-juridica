import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Switch, Text, View } from 'react-native';

import { AbrirPortal } from '@/components/AbrirPortal';
import { SeccionCaducidad } from '@/components/Caducidad';
import { SeccionProximoPaso } from '@/components/expedientes/ProximoPaso';
import { FilaMovimiento, FormMovimiento, SubirDocumento, type NuevoMovimiento } from '@/components/Movimientos';
import { Desplegable, FilaVencimiento, Item, Seccion } from '@/components/secciones';
import { color } from '@/components/tema';
import {
  Aviso,
  Boton,
  BotonBorrar,
  Campo,
  Cargando,
  Columnas,
  Etiqueta,
  Pantalla,
  Selector,
  TextoSuave,
} from '@/components/ui';
import { useAuth } from '@/lib/auth';
import {
  actualizarExpediente,
  agregarMovimientoConArchivo,
  agregarParte,
  borrarExpediente,
  borrarMovimiento,
  borrarParte,
  borrarVencimiento,
  detalleExpediente,
  marcarImpulso,
  marcarVencimiento,
  obtenerCaso,
  obtenerExpediente,
  type ArchivoAdjunto,
} from '@/lib/datos';
import { analizarElCaso } from '@/lib/empezar-caso';
import { formatoCorto, hoyISO, marcaDeEntrada } from '@/lib/fechas';
import { tienePlazos } from '@/lib/plazos';
import { AVISO_OTRA_JURISDICCION, NOMBRE_JURISDICCION } from '@/lib/portales/portales';
import {
  NOMBRE_ROL,
  NOMBRE_TIPO_EXPEDIENTE,
  opciones,
  type RolParte,
} from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

export default function DetalleExpediente() {
  const { clienteId, casoId, id } = useLocalSearchParams<{ clienteId: string; casoId: string; id: string }>();
  const { sesion } = useAuth();
  const { datos, error, cargando, recargar } = useCarga(
    async () => {
      const [expediente, detalle, caso] = await Promise.all([obtenerExpediente(id), detalleExpediente(id), obtenerCaso(casoId)]);
      return { expediente, ...detalle, cliente: caso?.clientes?.nombre ?? null };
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

  async function guardarMovimiento(m: NuevoMovimiento, archivo: ArchivoAdjunto | null) {
    if (!sesion) throw new Error('La sesión venció. Volvé a ingresar.');
    await agregarMovimientoConArchivo({ expediente_id: id, ...m }, archivo, sesion.user.id);
    await recargar();
  }

  const deTdf = exp.jurisdiccion === 'tdf';
  const hoy = hoyISO();
  const pendientes = datos.vencimientos.filter((v) => !v.cumplido);
  const proximo = pendientes[0];

  return (
    <Pantalla
      arriba={false}
      doble
      titulo={exp.caratula}
      sobre={[exp.organismo, exp.numero && `Exp. ${exp.numero}`].filter(Boolean).join(' · ')}
      detalle={
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            <Etiqueta texto={NOMBRE_TIPO_EXPEDIENTE[exp.tipo]} />
            {deTdf ? null : <Etiqueta texto={NOMBRE_JURISDICCION[exp.jurisdiccion]} />}
            {exp.fuero ? <Etiqueta texto={exp.fuero} /> : null}
            {exp.rol_cliente ? <Etiqueta texto={`Cliente: ${NOMBRE_ROL[exp.rol_cliente]}`} /> : null}
            {exp.estado === 'archivado' ? <Etiqueta texto="Archivado" /> : null}
            {proximo && proximo.fecha <= hoy ? (
              <Etiqueta texto={proximo.fecha < hoy ? 'Plazo vencido' : 'Plazo vence hoy'} tono="urgente" />
            ) : null}
          </View>
          {exp.fecha_inicio ? <TextoSuave chico>Inicio: {formatoCorto(exp.fecha_inicio)}</TextoSuave> : null}
        </View>
      }
      acciones={
        <>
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
          <Boton titulo="Analizar el caso" chico onPress={() => accion(() => analizarElCaso(clienteId, casoId))} />
        </>
      }>
      <Stack.Screen options={{ title: exp.numero ? `Exp. ${exp.numero}` : 'Expediente' }} />

      {exp.tipo === 'judicial' ? (
        <AbrirPortal jurisdiccion={exp.jurisdiccion} enlace={exp.enlace_kayen ?? exp.enlace_portal ?? null} numero={exp.numero} />
      ) : null}
      {exp.jurisdiccion === 'otra' ? <Aviso texto={AVISO_OTRA_JURISDICCION} /> : null}

      {errorAccion ? <Aviso texto={errorAccion} /> : null}

      <Columnas
        proporcion={1.6}
        izquierda={
          <>
            {exp.tipo === 'judicial' && tienePlazos(exp.jurisdiccion) && exp.estado === 'activo' ? (
              <SeccionCaducidad
                expediente={exp}
                jurisdiccion={exp.jurisdiccion}
                movimientos={datos.movimientos}
                pausas={datos.pausas}
                accion={accion}
                irAlEscrito={(modelo) =>
                  router.push({
                    pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]/escritos/[escritoId]',
                    params: { clienteId, casoId, id, escritoId: 'nuevo', modelo },
                  })
                }
              />
            ) : null}

            {exp.tipo === 'judicial' && exp.estado === 'activo' ? (
              <SeccionProximoPaso
                expedienteId={id}
                clave={JSON.stringify([datos.movimientos.map((m) => [m.id, m.impulsa]), datos.vencimientos.map((v) => [v.id, v.cumplido, v.fecha])])}
                onCambio={recargar}
              />
            ) : null}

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
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                <Boton
                  titulo="Llegó una cédula"
                  icono="documento"
                  chico
                  onPress={() => router.push({ pathname: '/cedula', params: { expediente: id, nueva: marcaDeEntrada() } })}
                />
                <Boton
                  titulo="Agregar vencimiento"
                  icono="sumar"
                  variante="secundario"
                  chico
                  onPress={() => router.push({ pathname: '/agregar-vencimiento', params: { caso: exp.caso_id, expediente: id, nueva: marcaDeEntrada() } })}
                />
              </View>
            </Seccion>

            {exp.tipo === 'judicial' && exp.estado === 'activo' ? (
              <Seccion titulo="Aclaratoria y reposición">
                <TextoSuave chico>Se arman con los datos de este expediente, con IA o con la plantilla.</TextoSuave>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {(
                    [
                      ['aclaratoria', 'Pedir aclaratoria'],
                      ['reposicion', 'Interponer reposición'],
                    ] as const
                  ).map(([modelo, titulo]) => (
                    <Boton
                      key={modelo}
                      titulo={titulo}
                      variante="secundario"
                      chico
                      onPress={() =>
                        router.push({
                          pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]/escritos/[escritoId]',
                          params: { clienteId, casoId, id, escritoId: 'nuevo', modelo },
                        })
                      }
                    />
                  ))}
                </View>
              </Seccion>
            ) : null}

            <Seccion titulo="Historial">
              <View style={{ flexDirection: 'row' }}>
                <Boton
                  titulo="Pegar proveído"
                  icono="pegar"
                  chico
                  onPress={() => router.push({ pathname: '/proveido', params: { expediente: id, nueva: marcaDeEntrada() } })}
                />
              </View>
              <SubirDocumento numero={exp.numero} judicial={exp.tipo === 'judicial'} onGuardar={guardarMovimiento} />
              <FormMovimiento judicial={exp.tipo === 'judicial'} onGuardar={guardarMovimiento} />
              {datos.movimientos.length === 0 ? <TextoSuave>Sin movimientos.</TextoSuave> : null}
              {datos.movimientos.map((m) => (
                <FilaMovimiento
                  key={m.id}
                  m={m}
                  onImpulso={exp.tipo === 'judicial' ? (v) => accion(() => marcarImpulso(m.id, v)) : undefined}
                  onBorrar={() => accion(() => borrarMovimiento(m))}
                  onError={setErrorAccion}
                />
              ))}
            </Seccion>

          </>
        }
        derecha={
          <>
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
              <FormParte cliente={datos.cliente} rolCliente={exp.rol_cliente} onAgregar={(p) => accion(() => agregarParte({ expediente_id: id, ...p }))} />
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
          </>
        }
      />

    </Pantalla>
  );
}

// --- Piezas -----------------------------------------------------------------

function FormParte({
  cliente,
  rolCliente,
  onAgregar,
}: {
  /** Nombre del cliente del caso, para no volver a escribirlo. */
  cliente: string | null;
  rolCliente: RolParte | null;
  onAgregar: (p: { nombre: string; rol: RolParte; es_cliente: boolean; detalle: string | null }) => Promise<void>;
}) {
  const [nombre, setNombre] = useState('');
  const [rol, setRol] = useState<RolParte>('actora');
  const [esCliente, setEsCliente] = useState(false);
  const [detalle, setDetalle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  function marcarCliente(es: boolean) {
    setEsCliente(es);
    if (!es) return;
    if (!nombre.trim() && cliente) setNombre(cliente);
    if (rolCliente) setRol(rolCliente);
  }

  return (
    <Desplegable titulo="Agregar parte">
      {(cerrar) => (
        <>
          <Campo etiqueta="Nombre" value={nombre} onChangeText={setNombre} />
          <Selector etiqueta="Rol" opciones={opciones(NOMBRE_ROL)} valor={rol} onCambio={(v) => v && setRol(v)} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Switch value={esCliente} onValueChange={marcarCliente} accessibilityLabel="Es nuestro cliente" />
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
