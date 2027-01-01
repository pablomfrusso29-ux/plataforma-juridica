import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { AbrirPortal } from '@/components/AbrirPortal';
import { SeccionCaducidad } from '@/components/Caducidad';
import { AccionPrioritaria } from '@/components/expedientes/AccionPrioritaria';
import { AgregarActuacion, type FormaDeCarga } from '@/components/expedientes/AgregarActuacion';
import { Hoja } from '@/components/expedientes/Dialogos';
import { Historial } from '@/components/expedientes/Historial';
import { Icono } from '@/components/Icono';
import type { NuevoMovimiento } from '@/components/Movimientos';
import { Desplegable, Seccion } from '@/components/secciones';
import { color, radio } from '@/components/tema';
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
  escritosDeLaFicha,
  estadoDeCaducidad,
  marcarImpulso,
  marcarVencimiento,
  obtenerCaso,
  obtenerExpediente,
  vencimientosDelCaso,
  type ArchivoAdjunto,
} from '@/lib/datos';
import { analizarElCaso } from '@/lib/empezar-caso';
import { formatoCorto, hoyISO } from '@/lib/fechas';
import { partesDeLaCaratula } from '@/lib/cedula/expediente';
import { esContraparte, unirVencimientos } from '@/lib/ficha-expediente';
import { alertaDeCaducidad, tienePlazos } from '@/lib/plazos';
import { AVISO_OTRA_JURISDICCION, NOMBRE_JURISDICCION } from '@/lib/portales/portales';
import {
  NOMBRE_ROL,
  NOMBRE_TIPO_EXPEDIENTE,
  opciones,
  type Movimiento,
  type Parte,
  type RolParte,
} from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';
import { regimenDelExpediente } from '@/lib/vencimientos';

export default function DetalleExpediente() {
  const { clienteId, casoId, id } = useLocalSearchParams<{ clienteId: string; casoId: string; id: string }>();
  const { sesion } = useAuth();
  const { datos, error, cargando, recargar } = useCarga(
    async () => {
      const [expediente, detalle, caso, delCaso, hechos] = await Promise.all([
        obtenerExpediente(id),
        detalleExpediente(id),
        obtenerCaso(casoId),
        vencimientosDelCaso(casoId),
        // Es solo para el estado del borrador: si falla, la ficha se ve igual.
        escritosDeLaFicha(casoId, id).catch(() => null),
      ]);
      return { expediente, ...detalle, vencimientos: unirVencimientos(detalle.vencimientos, delCaso), hechos, cliente: caso?.clientes?.nombre ?? null };
    },
    id,
  );
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [cargandoPor, setCargandoPor] = useState<FormaDeCarga | null>(null);
  const [menu, setMenu] = useState(false);
  // Al ir a otra pantalla (agendar, comprar créditos), la ventana no puede quedar encima.
  useFocusEffect(
    useCallback(
      () => () => {
        setCargandoPor(null);
        setMenu(false);
      },
      [],
    ),
  );
  const cerrarCarga = useCallback(() => setCargandoPor(null), []);
  const cerrarMenu = useCallback(() => setMenu(false), []);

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

  const escribir = (modelo: string, movimiento?: Movimiento) =>
    router.push({
      pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]/escritos/[escritoId]',
      params: { clienteId, casoId, id, escritoId: 'nuevo', modelo, ...(movimiento ? { movimiento: movimiento.id } : {}) },
    });
  const analizar = () => accion(() => analizarElCaso(clienteId, casoId));

  const hoy = hoyISO();
  const judicial = exp.tipo === 'judicial';
  const activo = exp.estado === 'activo';
  const proximo = datos.vencimientos.find((v) => !v.cumplido);
  const deCaratula = partesDeLaCaratula(exp, datos.cliente, datos.partes);
  const conCaducidad = judicial && activo && tienePlazos(exp.jurisdiccion);
  const caducidad = conCaducidad ? estadoDeCaducidad({ ...exp, movimientos: datos.movimientos }, datos.pausas, hoy) : null;
  const alerta = caducidad ? alertaDeCaducidad(caducidad, hoy) : null;
  // La Ley 147 rige lo civil, lo laboral y lo de familia; lo contencioso y lo administrativo, no.
  const ley147 = exp.jurisdiccion === 'tdf' && judicial && regimenDelExpediente(exp)?.id === 'civil';

  return (
    <View style={{ flex: 1 }}>
      <Pantalla
        arriba={false}
        doble
        centrada
        titulo={exp.caratula}
        sobre={
          <View style={{ gap: 2 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
              <Pressable accessibilityRole="link" onPress={() => router.navigate('/expedientes')} hitSlop={10}>
                <Text style={{ fontSize: 13, lineHeight: 18, fontWeight: '600', color: color.primario }}>Expedientes</Text>
              </Pressable>
              <TextoSuave chico>{['', exp.fuero, exp.numero ? `Exp. ${exp.numero}` : 'Sin número'].filter((x) => x !== null).join('  /  ')}</TextoSuave>
            </View>
            {exp.organismo ? <TextoSuave>{exp.organismo}</TextoSuave> : null}
          </View>
        }
        detalle={
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              <Etiqueta texto={NOMBRE_TIPO_EXPEDIENTE[exp.tipo]} tono="primario" />
              {exp.fuero ? <Etiqueta texto={exp.fuero} tono="ok" /> : null}
              {exp.rol_cliente || datos.cliente ? (
                <Etiqueta texto={`Cliente: ${[exp.rol_cliente && NOMBRE_ROL[exp.rol_cliente], datos.cliente && (exp.rol_cliente ? `(${datos.cliente})` : datos.cliente)].filter(Boolean).join(' ')}`} />
              ) : null}
              <Etiqueta texto={ley147 ? 'Ley 147 (TDF)' : NOMBRE_JURISDICCION[exp.jurisdiccion]} />
              {activo ? null : <Etiqueta texto="Archivado" />}
              {proximo && proximo.fecha <= hoy ? (
                <Etiqueta texto={proximo.fecha < hoy ? 'Plazo vencido' : 'Plazo vence hoy'} tono="urgente" />
              ) : null}
              {/* En el celular la tarjeta de caducidad queda abajo: lo urgente se ve acá. */}
              {alerta?.urgente ? <Etiqueta texto={`Caducidad: ${alerta.titulo}`} tono="peligro" icono="alerta" /> : null}
            </View>
            {exp.fecha_inicio ? <TextoSuave chico>Inicio: {formatoCorto(exp.fecha_inicio)}</TextoSuave> : null}
          </View>
        }
        acciones={
          <>
            {judicial ? <AbrirPortal compacto jurisdiccion={exp.jurisdiccion} enlace={exp.enlace_kayen ?? exp.enlace_portal ?? null} numero={exp.numero} /> : null}
            <Boton titulo="Analizar el caso (IA)" icono="ia" chico onPress={analizar} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Más opciones del expediente"
              onPress={() => setMenu(true)}
              style={({ pressed }) => ({
                width: 44,
                height: 44,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 1,
                borderColor: color.bordeFuerte,
                borderRadius: radio.chico,
                backgroundColor: pressed ? color.primarioSuave : color.superficie,
              })}>
              <Icono nombre="mas" tam={20} />
            </Pressable>
          </>
        }>
        <Stack.Screen options={{ title: exp.numero ? `Exp. ${exp.numero}` : 'Expediente' }} />

        {exp.jurisdiccion === 'otra' ? <Aviso texto={AVISO_OTRA_JURISDICCION} /> : null}
        {errorAccion ? <Aviso texto={errorAccion} /> : null}

        <Columnas
          proporcion={1.85}
          izquierda={
            <>
              <AccionPrioritaria
                expediente={exp}
                clienteId={clienteId}
                vencimientos={datos.vencimientos}
                movimientos={datos.movimientos}
                hechos={datos.hechos}
                onMarcar={(v, c) => accion(() => marcarVencimiento(v.id, c))}
                onBorrar={(v) => accion(() => borrarVencimiento(v.id))}
                onAnalizar={analizar}
                onCambio={recargar}
              />
              <Historial
                expediente={exp}
                movimientos={datos.movimientos}
                onCargar={setCargandoPor}
                onImpulso={(m, v) => accion(() => marcarImpulso(m.id, v))}
                onRecurso={escribir}
                onBorrar={(m) => accion(() => borrarMovimiento(m))}
                onError={setErrorAccion}
              />
            </>
          }
          derecha={
            <>
              {conCaducidad && tienePlazos(exp.jurisdiccion) ? (
                <SeccionCaducidad
                  expediente={exp}
                  jurisdiccion={exp.jurisdiccion}
                  movimientos={datos.movimientos}
                  pausas={datos.pausas}
                  accion={accion}
                  irAlEscrito={(modelo) => escribir(modelo)}
                />
              ) : null}

              <Seccion sobre="Sujetos procesales" titulo="Partes del expediente">
                {datos.partes.length + deCaratula.length === 0 ? <TextoSuave>La carátula no dice quiénes son las partes. Podés agregarlas.</TextoSuave> : null}
                {deCaratula.map((p) => (
                  <FilaParte
                    key={p.rol}
                    p={{ ...p, detalle: 'según la carátula' }}
                    contraparte={esContraparte(p, exp.rol_cliente)}
                    onDetalle={p.es_cliente ? undefined : (detalle) => accion(() => agregarParte({ expediente_id: id, ...p, detalle }))}
                  />
                ))}
                {datos.partes.map((p) => (
                  <FilaParte key={p.id} p={p} contraparte={esContraparte(p, exp.rol_cliente)} onBorrar={() => accion(() => borrarParte(p.id))} />
                ))}
                <FormParte key={deCaratula.length ? 'sumar' : 'primera'} cliente={datos.cliente} rolCliente={exp.rol_cliente} rolInicial={deCaratula.length ? 'tercero' : 'actora'} onAgregar={(p) => accion(() => agregarParte({ expediente_id: id, ...p }))} />
              </Seccion>

              {judicial && activo ? (
                <Seccion sobre="Escritos incidentales" titulo="Aclaratoria y reposición">
                  <TextoSuave chico>Se arman con los datos de este expediente, con IA o con la plantilla.</TextoSuave>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    <Boton titulo="Pedir aclaratoria" variante="secundario" chico onPress={() => escribir('aclaratoria')} />
                    <Boton titulo="Interponer reposición" variante="secundario" chico onPress={() => escribir('reposicion')} />
                  </View>
                </Seccion>
              ) : null}
            </>
          }
        />
      </Pantalla>

      {cargandoPor ? <AgregarActuacion expediente={exp} inicial={cargandoPor} onGuardar={guardarMovimiento} onRecargar={recargar} onCerrar={cerrarCarga} /> : null}
      {menu ? (
        <Hoja titulo="Opciones del expediente" ancho={420} onCerrar={cerrarMenu}>
          <Boton
            titulo="Editar datos"
            variante="secundario"
            onPress={() => {
              cerrarMenu();
              router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]/editar', params: { clienteId, casoId, id } });
            }}
          />
          <Boton
            titulo={activo ? 'Archivar expediente' : 'Reactivar expediente'}
            variante="secundario"
            onPress={() => {
              cerrarMenu();
              accion(() => actualizarExpediente(id, { estado: activo ? 'archivado' : 'activo' }));
            }}
          />
          <View style={{ gap: 6, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.bordeFuerte }}>
            <TextoSuave chico>Borrar el expediente elimina sus partes, movimientos, adjuntos y vencimientos. El caso, sus notas y sus audios quedan.</TextoSuave>
            <BotonBorrar
              titulo="Borrar expediente"
              onConfirmar={async () => {
                try {
                  await borrarExpediente(id);
                  cerrarMenu();
                  router.back();
                } catch (e) {
                  cerrarMenu();
                  setErrorAccion(e instanceof Error ? e.message : String(e));
                }
              }}
            />
          </View>
        </Hoja>
      ) : null}
    </View>
  );
}

// --- Piezas -----------------------------------------------------------------

function FilaParte({
  p,
  contraparte,
  onBorrar,
  onDetalle,
}: {
  p: Omit<Parte, 'id' | 'expediente_id'>;
  contraparte: boolean;
  /** Las que salen de la carátula no se borran: se corrige la carátula. */
  onBorrar?: () => Promise<void>;
  onDetalle?: (detalle: string) => Promise<void>;
}) {
  const [detalle, setDetalle] = useState('');
  return (
    <View style={{ gap: 2, paddingHorizontal: 12, paddingTop: 10, paddingBottom: onBorrar ? 0 : 10, borderRadius: radio.chico, borderWidth: 1, borderColor: color.borde, backgroundColor: color.superficieSuave }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <Text style={{ flex: 1, fontSize: 15, lineHeight: 21, fontWeight: '700', color: color.texto }}>{p.nombre}</Text>
        {p.es_cliente ? <Etiqueta texto="Tu cliente" tono="ok" /> : contraparte ? <Etiqueta texto="Contraparte" /> : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flexShrink: 1 }}>
          <TextoSuave chico>{[NOMBRE_ROL[p.rol], p.detalle].filter(Boolean).join(' · ')}</TextoSuave>
        </View>
        {onBorrar ? <BotonBorrar onConfirmar={onBorrar} /> : null}
      </View>
      {onDetalle ? (
        <Desplegable titulo="Agregar su abogado o domicilio">
          {(cerrar) => (
            <>
              <Campo etiqueta="Abogado, domicilio constituido u otro dato" value={detalle} onChangeText={setDetalle} />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Boton titulo="Guardar" chico deshabilitado={!detalle.trim()} onPress={() => onDetalle(detalle.trim())} />
                <Boton titulo="Cancelar" variante="texto" chico onPress={cerrar} />
              </View>
            </>
          )}
        </Desplegable>
      ) : null}
    </View>
  );
}

function FormParte({
  cliente,
  rolCliente,
  rolInicial,
  onAgregar,
}: {
  /** Nombre del cliente del caso, para no volver a escribirlo. */
  cliente: string | null;
  rolCliente: RolParte | null;
  rolInicial: RolParte;
  onAgregar: (p: { nombre: string; rol: RolParte; es_cliente: boolean; detalle: string | null }) => Promise<void>;
}) {
  const [nombre, setNombre] = useState('');
  const [rol, setRol] = useState<RolParte>(rolInicial);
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
