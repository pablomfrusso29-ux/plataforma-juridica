import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { color, fuenteTitulo, radio } from '@/components/tema';
import { Aviso, Boton, Cargando, Etiqueta, Pantalla, Rotulo, Tarjeta, TextoSuave, Titulo } from '@/components/ui';
import {
  activarAvisos,
  avisosDisponibles,
  calendarioDisponible,
  descargarCalendario,
  estadoAvisos,
  sincronizarAvisos,
  type EstadoAvisos,
} from '@/lib/avisos';
import { agendaPendiente, marcarVencimiento, vencimientosParaAvisos } from '@/lib/datos';
import { diasEntre, formatoDiaSemana, formatoLargo, hoyISO } from '@/lib/fechas';
import type { VencimientoConCaso } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

export default function Hoy() {
  const hoy = hoyISO();
  const { datos, error, cargando, recargar } = useCarga(agendaPendiente);

  const lista = datos ?? [];
  const atrasados = lista.filter((v) => v.fecha < hoy);
  const deHoy = lista.filter((v) => v.fecha === hoy);
  const semana = lista.filter((v) => v.fecha > hoy);

  return (
    <Pantalla>
      <View>
        <TextoSuave>{formatoLargo(hoy)}</TextoSuave>
        <Titulo>Hoy</Titulo>
      </View>

      <Boton titulo="Analizar un caso" onPress={() => router.push('/clientes/analizar')} />

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Contador numero={deHoy.length + atrasados.length} texto={atrasados.length ? 'vencen hoy o atrasados' : 'vencen hoy'} urgente />
        <Contador numero={semana.length} texto="próximos 7 días" />
      </View>

      {error ? <Aviso texto={`No se pudo cargar la agenda: ${error}`} /> : null}
      {cargando && !datos ? <Cargando /> : null}

      {datos && lista.length === 0 ? (
        <Tarjeta>
          <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>Sin vencimientos esta semana</Text>
          <TextoSuave>Los vencimientos se cargan desde cada caso.</TextoSuave>
        </Tarjeta>
      ) : null}

      {atrasados.length > 0 ? <Rotulo>Atrasados</Rotulo> : null}
      {atrasados.map((v) => (
        <FilaVencimiento key={v.id} v={v} hoy={hoy} onCambio={recargar} />
      ))}

      {deHoy.length > 0 ? <Rotulo>Vencen hoy</Rotulo> : null}
      {deHoy.map((v) => (
        <FilaVencimiento key={v.id} v={v} hoy={hoy} onCambio={recargar} />
      ))}

      {semana.length > 0 ? <Rotulo>Esta semana</Rotulo> : null}
      {semana.map((v) => (
        <FilaVencimiento key={v.id} v={v} hoy={hoy} onCambio={recargar} />
      ))}

      <AvisosYCalendario agenda={datos} />

      <TextoSuave chico>
        Los vencimientos los cargás vos. El control del plazo es siempre del profesional.
      </TextoSuave>
    </Pantalla>
  );
}

/**
 * En el teléfono: avisos la víspera y el día de cada vencimiento, que se
 * reprograman cada vez que cambia la agenda. En la web: descargar el
 * calendario (.ics) para sumarlo a Google Calendar u Outlook.
 */
function AvisosYCalendario({ agenda }: { agenda: VencimientoConCaso[] | null }) {
  const [estado, setEstado] = useState<EstadoAvisos | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (!avisosDisponibles) return;
    estadoAvisos()
      .then(setEstado)
      .catch(() => setEstado('no_disponible'));
  }, []);

  // Cada vez que se recarga la agenda, se reprograman los avisos.
  useEffect(() => {
    if (!agenda || estado !== 'activos') return;
    vencimientosParaAvisos()
      .then(sincronizarAvisos)
      .catch(() => {});
  }, [agenda, estado]);

  if (avisosDisponibles && estado && estado !== 'activos') {
    return (
      <Tarjeta>
        <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>Avisos de vencimientos</Text>
        <TextoSuave>
          {estado === 'denegados'
            ? 'Los avisos están desactivados para esta app. Activalos en los ajustes del teléfono.'
            : 'Te avisamos la víspera a las 9 y el mismo día a las 8 de cada vencimiento.'}
        </TextoSuave>
        {estado === 'sin_pedir' ? (
          <View style={{ flexDirection: 'row' }}>
            <Boton
              titulo="Activar avisos"
              chico
              cargando={ocupado}
              onPress={async () => {
                setOcupado(true);
                try {
                  const ok = await activarAvisos();
                  setEstado(ok ? 'activos' : await estadoAvisos());
                } finally {
                  setOcupado(false);
                }
              }}
            />
          </View>
        ) : null}
      </Tarjeta>
    );
  }

  if (calendarioDisponible) {
    return (
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row' }}>
          <Boton
            titulo="Descargar calendario (.ics)"
            variante="secundario"
            chico
            cargando={ocupado}
            onPress={async () => {
              setOcupado(true);
              setMensaje(null);
              try {
                const v = await vencimientosParaAvisos();
                await descargarCalendario(v);
                setMensaje(
                  v.length
                    ? `Bajó un archivo con ${v.length} vencimiento${v.length === 1 ? '' : 's'} de los próximos 90 días. Abrilo o importalo en Google Calendar, Outlook o el calendario del teléfono.`
                    : 'No hay vencimientos pendientes en los próximos 90 días.',
                );
              } catch (e) {
                setMensaje(e instanceof Error ? e.message : String(e));
              } finally {
                setOcupado(false);
              }
            }}
          />
        </View>
        {mensaje ? <TextoSuave chico>{mensaje}</TextoSuave> : null}
      </View>
    );
  }
  return null;
}

function Contador({ numero, texto, urgente }: { numero: number; texto: string; urgente?: boolean }) {
  // Si hay algo que vence, el contador urgente va en naranja lleno para que no se pase por alto.
  const alerta = urgente && numero > 0;
  return (
    <View
      style={{
        flex: 1,
        borderRadius: radio.medio,
        borderWidth: 1,
        paddingVertical: 12,
        paddingHorizontal: 14,
        backgroundColor: alerta ? color.urgenteFuerte : color.superficie,
        borderColor: alerta ? color.urgenteFuerte : color.borde,
      }}>
      <Text style={{ fontFamily: fuenteTitulo, fontSize: 32, lineHeight: 36, color: alerta ? '#FFFFFF' : color.texto }}>
        {numero}
      </Text>
      <Text style={{ fontSize: 14, color: alerta ? '#FFFFFF' : color.textoSuave }}>{texto}</Text>
    </View>
  );
}

function FilaVencimiento({ v, hoy, onCambio }: { v: VencimientoConCaso; hoy: string; onCambio: () => void }) {
  const caso = v.casos;
  const exp = v.expedientes;
  const dif = diasEntre(hoy, v.fecha);
  const urgente = dif <= 0;
  const etiqueta = dif < 0 ? `Venció hace ${-dif} ${-dif === 1 ? 'día' : 'días'}` : dif === 0 ? 'Vence hoy' : null;
  const diaSemana = formatoDiaSemana(v.fecha).split(' ')[0];

  return (
    <Tarjeta
      urgente={urgente}
      onPress={
        caso
          ? () =>
              router.push(
                exp
                  ? {
                      pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]',
                      params: { clienteId: caso.cliente_id, casoId: caso.id, id: exp.id },
                    }
                  : { pathname: '/clientes/[clienteId]/casos/[casoId]', params: { clienteId: caso.cliente_id, casoId: caso.id } },
                { withAnchor: true },
              )
          : undefined
      }>
      <View style={{ flexDirection: 'row', gap: 14 }}>
        {/* Columna de la fecha, como en una agenda de papel. */}
        <View style={{ width: 44, alignItems: 'center' }}>
          <Text style={{ fontFamily: fuenteTitulo, fontSize: 28, lineHeight: 32, color: urgente ? color.urgente : color.texto }}>
            {Number(v.fecha.slice(8))}
          </Text>
          <Text style={{ fontSize: 13, color: urgente ? color.urgente : color.textoSuave }}>{diaSemana}</Text>
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          {etiqueta ? <Etiqueta texto={etiqueta} tono="urgente" /> : null}
          <Text style={{ fontSize: 16, fontWeight: '700', color: color.texto }}>{v.titulo}</Text>
          {caso ? (
            <Text style={{ fontSize: 14, color: color.texto }}>
              {caso.clientes ? `${caso.clientes.nombre} · ` : ''}
              {caso.titulo}
            </Text>
          ) : null}
          {exp ? (
            <TextoSuave chico>
              {[exp.organismo, exp.numero && `Exp. ${exp.numero}`].filter(Boolean).join(' · ') || exp.caratula}
            </TextoSuave>
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={async () => {
              await marcarVencimiento(v.id, true);
              onCambio();
            }}
            hitSlop={8}
            style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ color: color.primario, fontSize: 15, fontWeight: '600' }}>Marcar como cumplido</Text>
          </Pressable>
        </View>
      </View>
    </Tarjeta>
  );
}
