// Pestaña «Actuaciones» del caso: la cronología de todo lo que pasó y sus expedientes.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { AvisosDelCaso } from '@/components/AvisarCliente';
import { FilaMovimiento, FormMovimiento, SubirDocumento, type NuevoMovimiento } from '@/components/Movimientos';
import { BotonSuave, FilaNota, FormNota, Item, Seccion } from '@/components/secciones';
import { Icono } from '@/components/Icono';
import { color } from '@/components/tema';
import { Boton, BotonBorrar, Columnas, Selector, TextoSuave } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { cronologiaDelCaso, type Hecho } from '@/lib/caso';
import { agregarMovimientoConArchivo, agregarNota, borrarAviso, borrarMovimiento, borrarNota, marcarImpulso, type ArchivoAdjunto } from '@/lib/datos';
import { formatoCorto } from '@/lib/fechas';
import { NOMBRE_RESULTADO, NOMBRE_TIPO_EXPEDIENTE, type Expediente, type TipoAudioEntrevista } from '@/lib/tipos';

import { FilaEntrevista } from './FilaEntrevista';
import type { Accion, DatosFicha } from './tipos';

export function Actuaciones({
  datos,
  accion,
  recargar,
  onError,
}: {
  datos: DatosFicha;
  accion: Accion;
  recargar: () => Promise<void>;
  onError: (e: string) => void;
}) {
  const { caso } = datos;
  const casoId = caso.id;
  const clienteId = caso.cliente_id;
  const hechos = cronologiaDelCaso({ ...datos, escritos: [...datos.proyectos, ...datos.escritos] });
  const nombreExp = new Map(datos.expedientes.map((e) => [e.id, e.numero ? `Exp. ${e.numero}` : e.caratula]));

  const judiciales = new Set(datos.expedientes.filter((e) => e.tipo === 'judicial').map((e) => e.id));

  function subirAudio(tipo: TipoAudioEntrevista) {
    router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]/audio', params: { clienteId, casoId, tipo } });
  }

  function fila(h: Hecho) {
    switch (h.clase) {
      case 'movimiento':
        return (
          <FilaMovimiento
            key={h.clave}
            m={h.movimiento}
            // Con un solo expediente no hace falta decir de cuál es.
            origen={datos.expedientes.length > 1 ? nombreExp.get(h.movimiento.expediente_id) : null}
            onImpulso={judiciales.has(h.movimiento.expediente_id) ? (v) => accion(() => marcarImpulso(h.movimiento.id, v)) : undefined}
            onBorrar={() => accion(() => borrarMovimiento(h.movimiento))}
            onError={onError}
          />
        );
      case 'entrevista':
        return <FilaEntrevista key={h.clave} en={h.entrevista} clienteId={clienteId} casoId={casoId} />;
      case 'aviso':
        return (
          <Item key={h.clave}>
            <Text style={{ fontSize: 14, fontWeight: '500', color: color.texto }}>Aviso al cliente</Text>
            <Text selectable style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>
              {h.aviso.texto}
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <TextoSuave chico>{formatoCorto(h.fecha)}</TextoSuave>
              <BotonBorrar onConfirmar={() => accion(() => borrarAviso(h.aviso.id))} />
            </View>
          </Item>
        );
      case 'nota':
        return <FilaNota key={h.clave} n={h.nota} onBorrar={() => accion(() => borrarNota(h.nota.id))} />;
      case 'presentacion':
        return (
          <Item key={h.clave}>
            <Text style={{ fontSize: 14, fontWeight: '500', color: color.texto }}>Escrito presentado: {h.titulo}</Text>
            <TextoSuave chico>{formatoCorto(h.fecha)}</TextoSuave>
          </Item>
        );
      default:
        return (
          <Item key={h.clave}>
            <Text style={{ fontSize: 14, fontWeight: '500', color: color.texto }}>
              {h.clase === 'inicio' ? 'Inicio del caso' : 'Cierre del caso'}
              {h.clase === 'cierre' && caso.resultado ? `: ${NOMBRE_RESULTADO[caso.resultado]}` : ''}
            </Text>
            <TextoSuave chico>{formatoCorto(h.fecha)}</TextoSuave>
          </Item>
        );
    }
  }

  return (
    <Columnas
      proporcion={1.6}
      izquierda={
        <>
          <Seccion titulo="Agregar una actuación">
            {datos.expedientes.length > 0 ? <NuevaDeExpediente expedientes={datos.expedientes} recargar={recargar} /> : null}
            <FormNota onAgregar={(t) => accion(() => agregarNota(casoId, t))} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Boton titulo="Subir audio del cliente" variante="secundario" chico onPress={() => subirAudio('audio_cliente')} />
              <Boton titulo="Subir entrevista" variante="secundario" chico onPress={() => subirAudio('entrevista')} />
            </View>
            <TextoSuave chico>Los audios de WhatsApp y las entrevistas se transcriben y se resumen solos.</TextoSuave>
          </Seccion>
          <Seccion titulo="Cronología">{hechos.map(fila)}</Seccion>
        </>
      }
      derecha={
        <>
          {datos.avisos && caso.etapa !== 'cerrado' ? <AvisosDelCaso caso={caso} problema={datos.problema} avisos={datos.avisos} accion={accion} /> : null}
          <Seccion titulo="Expedientes">
            {datos.expedientes.length === 0 ? (
              <TextoSuave>Todavía no hay expediente. Se agrega cuando el caso va a juicio o a un trámite administrativo.</TextoSuave>
            ) : null}
            {datos.expedientes.map((e) => (
              <Item key={e.id}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({
                      pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]',
                      params: { clienteId, casoId, id: e.id },
                    })
                  }
                  style={({ pressed }) => [{ gap: 4 }, pressed && { opacity: 0.6 }]}>
                  <Text style={{ fontSize: 14, fontWeight: '500', color: color.texto }}><Icono nombre="carpeta" /> {e.caratula}</Text>
                  <TextoSuave chico>
                    {[NOMBRE_TIPO_EXPEDIENTE[e.tipo], e.organismo, e.numero && `Exp. ${e.numero}`, e.estado === 'archivado' && 'Archivado']
                      .filter(Boolean)
                      .join(' · ')}
                  </TextoSuave>
                </Pressable>
              </Item>
            ))}
            <BotonSuave
              texto="+ Agregar expediente"
              onPress={() =>
                router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/nuevo', params: { clienteId, casoId } })
              }
            />
          </Seccion>
        </>
      }
    />
  );
}

/** Carga un movimiento o su PDF en el expediente elegido. */
function NuevaDeExpediente({ expedientes, recargar }: { expedientes: Expediente[]; recargar: () => Promise<void> }) {
  const { sesion } = useAuth();
  const [elegido, setElegido] = useState<string | null>(null);
  const exp =
    expedientes.find((e) => e.id === elegido) ?? expedientes.find((e) => e.estado === 'activo') ?? expedientes[0];

  async function guardar(m: NuevoMovimiento, archivo: ArchivoAdjunto | null) {
    if (!sesion) throw new Error('La sesión venció. Volvé a ingresar.');
    await agregarMovimientoConArchivo({ expediente_id: exp.id, ...m }, archivo, sesion.user.id);
    await recargar();
  }

  return (
    <View style={{ gap: 10 }}>
      {expedientes.length > 1 ? (
        <Selector
          etiqueta="¿En qué expediente?"
          opciones={expedientes.map((e) => ({ valor: e.id, etiqueta: e.numero ? `${e.numero} · ${e.caratula}` : e.caratula }))}
          valor={exp.id}
          onCambio={(v) => v && setElegido(v)}
        />
      ) : null}
      {/* Al cambiar de expediente se empieza de nuevo: un PDF ya leído no puede quedar en otro. */}
      <View key={exp.id} style={{ gap: 10 }}>
        <SubirDocumento numero={exp.numero} judicial={exp.tipo === 'judicial'} onGuardar={guardar} />
        <FormMovimiento judicial={exp.tipo === 'judicial'} onGuardar={guardar} />
      </View>
    </View>
  );
}
