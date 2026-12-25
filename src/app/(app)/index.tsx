import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { AlertasDeHoy, JuiciosSinControl } from '@/components/Caducidad';
import { color, radio } from '@/components/tema';
import { Aviso, Boton, Cargando, Columnas, Etiqueta, Fila, Lista, Pantalla, Subtitulo, Tarjeta, TextoSuave, useEscritorio } from '@/components/ui';
import {
  activarAvisos,
  avisosDisponibles,
  calendarioDisponible,
  descargarCalendario,
  estadoAvisos,
  impulsosComoVencimientos,
  sincronizarAvisos,
  type EstadoAvisos,
} from '@/lib/avisos';
import { agendaPendiente, caducidades, caducidadesParaAvisos, marcarVencimiento, vencimientosParaAvisos, type JuicioConCaducidad } from '@/lib/datos';
import { diasEntre, formatoDiaSemana, formatoLargo, hoyISO } from '@/lib/fechas';
import type { VencimientoConCaso } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

export default function Hoy() {
  const hoy = hoyISO();
  const { datos, error, cargando, recargar } = useCarga(agendaPendiente);

  const juicios = useCarga(() => caducidades());

  const lista = datos ?? [];
  const atrasados = lista.filter((v) => v.fecha < hoy);
  const deHoy = lista.filter((v) => v.fecha === hoy);
  const semana = lista.filter((v) => v.fecha > hoy);

  return (
    <Pantalla
      doble
      sobre={formatoLargo(hoy)}
      titulo="Hoy"
      acciones={
        <>
          <Contador
            numero={deHoy.length + atrasados.length}
            texto={atrasados.length ? 'Vencen hoy o atrasados' : 'Vencen hoy'}
            urgente
          />
          <Contador numero={semana.length} texto="Próximos 7 días" />
          <Boton titulo="Analizar un caso" chico onPress={() => router.push('/clientes/analizar')} />
        </>
      }>
      {error ? <Aviso texto={`No se pudo cargar la agenda: ${error}`} /> : null}
      {juicios.error ? <Aviso texto={`No se pudo revisar la caducidad de los juicios: ${juicios.error}`} /> : null}
      {cargando && !datos ? <Cargando /> : null}

      <Columnas
        proporcion={2.4}
        izquierda={
          <>
            {datos && lista.length === 0 ? (
              <Tarjeta>
                <Text style={{ fontSize: 16, fontWeight: '700', color: color.texto }}>Sin vencimientos esta semana</Text>
                <TextoSuave>Los vencimientos se cargan desde cada caso.</TextoSuave>
              </Tarjeta>
            ) : null}
            <Grupo titulo="Atrasados" lista={atrasados} hoy={hoy} onCambio={recargar} />
            <Grupo titulo="Vencen hoy" lista={deHoy} hoy={hoy} onCambio={recargar} />
            <AlertasDeHoy lista={juicios.datos ?? []} />
            <Grupo titulo="Esta semana" lista={semana} hoy={hoy} onCambio={recargar} />
          </>
        }
        derecha={
          <>
            <JuiciosSinControl lista={juicios.datos ?? []} />
            <AvisosYCalendario agenda={datos} juicios={juicios.datos} />
            <TextoSuave chico>
              Los vencimientos los cargás vos. El control del plazo es siempre del profesional.
            </TextoSuave>
          </>
        }
      />
    </Pantalla>
  );
}

/**
 * En el teléfono: avisos la víspera y el día de cada vencimiento, que se
 * reprograman cada vez que cambia la agenda. En la web: descargar el
 * calendario (.ics) para sumarlo a Google Calendar u Outlook.
 */
function AvisosYCalendario({ agenda, juicios }: { agenda: VencimientoConCaso[] | null; juicios: JuicioConCaducidad[] | null }) {
  const [estado, setEstado] = useState<EstadoAvisos | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (!avisosDisponibles) return;
    estadoAvisos()
      .then(setEstado)
      .catch(() => setEstado('no_disponible'));
  }, []);

  // Cada vez que se recarga la agenda o la caducidad, se reprograman los avisos.
  useEffect(() => {
    if (!agenda || !juicios || estado !== 'activos') return;
    vencimientosParaAvisos()
      .then((v) => sincronizarAvisos(v, caducidadesParaAvisos(juicios)))
      .catch(() => {});
  }, [agenda, juicios, estado]);

  if (avisosDisponibles && estado && estado !== 'activos') {
    return (
      <Tarjeta>
        <Subtitulo>Avisos de vencimientos</Subtitulo>
        <TextoSuave>
          {estado === 'denegados'
            ? 'Los avisos están desactivados para esta app. Activalos en los ajustes del teléfono.'
            : 'Te avisamos la víspera a las 9 y el mismo día a las 8 de cada vencimiento. La caducidad, también 60, 30 y 10 días antes.'}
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
      <Tarjeta style={{ gap: 10 }}>
        <Subtitulo>Tu calendario</Subtitulo>
        <TextoSuave>Llevá los vencimientos de los próximos 90 días y los plazos para impulsar tus juicios a Google Calendar, Outlook o el teléfono.</TextoSuave>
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
                const impulsos = impulsosComoVencimientos(caducidadesParaAvisos(await caducidades()));
                const v = [...(await vencimientosParaAvisos()), ...impulsos];
                await descargarCalendario(v);
                setMensaje(
                  v.length
                    ? `Bajó un archivo con ${v.length} vencimiento${v.length === 1 ? '' : 's'}. Abrilo o importalo en Google Calendar, Outlook o el calendario del teléfono.`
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
      </Tarjeta>
    );
  }
  return null;
}

/** Dato destacado del encabezado; si hay algo que vence va en durazno, como el vencimiento del tablero. */
function Contador({ numero, texto, urgente }: { numero: number; texto: string; urgente?: boolean }) {
  const alerta = urgente && numero > 0;
  const tinta = alerta ? color.urgente : color.texto;
  return (
    <View
      accessible
      accessibilityLabel={`${texto}: ${numero}`}
      style={{
        borderRadius: radio.chico,
        paddingHorizontal: 14,
        paddingVertical: 8,
        backgroundColor: alerta ? color.urgenteSuave : color.fondo,
      }}>
      <Text style={{ fontSize: 14, lineHeight: 19, color: tinta }}>{texto}</Text>
      <Text style={{ fontSize: 20, lineHeight: 25, fontWeight: '700', color: tinta }}>{numero}</Text>
    </View>
  );
}

function Grupo({ titulo, lista, hoy, onCambio }: { titulo: string; lista: VencimientoConCaso[]; hoy: string; onCambio: () => void }) {
  if (lista.length === 0) return null;
  return (
    <Lista titulo={titulo}>
      {lista.map((v) => (
        <FilaVencimiento key={v.id} v={v} hoy={hoy} onCambio={onCambio} />
      ))}
    </Lista>
  );
}

function FilaVencimiento({ v, hoy, onCambio }: { v: VencimientoConCaso; hoy: string; onCambio: () => void }) {
  const escritorio = useEscritorio();
  const caso = v.casos;
  const exp = v.expedientes;
  const dif = diasEntre(hoy, v.fecha);
  const urgente = dif <= 0;
  const etiqueta = dif < 0 ? `Venció hace ${-dif} ${-dif === 1 ? 'día' : 'días'}` : dif === 0 ? 'Vence hoy' : null;
  const [diaSemana] = formatoDiaSemana(v.fecha).split(' ');

  const cumplir = (
    <Boton
      titulo="Marcar como cumplido"
      variante={escritorio ? 'secundario' : 'texto'}
      chico
      onPress={async () => {
        await marcarVencimiento(v.id, true);
        onCambio();
      }}
    />
  );

  return (
    <Fila
      onPress={
        caso
          ? () =>
              router.push(
                exp
                  ? {
                      pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]',
                      params: { clienteId: caso.cliente_id, casoId: caso.id, id: exp.id },
                    }
                  : {
                      pathname: '/clientes/[clienteId]/casos/[casoId]',
                      params: { clienteId: caso.cliente_id, casoId: caso.id, vista: 'plazos' },
                    },
                { withAnchor: true },
              )
          : undefined
      }>
      <View style={{ flexDirection: 'row', alignItems: escritorio ? 'center' : 'flex-start', gap: 14 }}>
        {/* La fecha, siempre en el mismo lugar para recorrer la lista de un vistazo. */}
        <View
          style={{
            width: 52,
            alignItems: 'center',
            paddingVertical: 6,
            borderRadius: radio.chico,
            backgroundColor: urgente ? color.urgenteSuave : color.fondo,
          }}>
          <Text style={{ fontSize: 20, lineHeight: 24, fontWeight: '700', color: urgente ? color.urgente : color.texto }}>
            {Number(v.fecha.slice(8))}
          </Text>
          <Text style={{ fontSize: 13, lineHeight: 17, color: urgente ? color.urgente : color.textoSuave }}>{diaSemana}</Text>
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '700', color: color.texto }}>{v.titulo}</Text>
          {caso ? (
            <Text style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>
              {caso.clientes ? `${caso.clientes.nombre} · ` : ''}
              {caso.titulo}
            </Text>
          ) : null}
          {exp ? (
            <TextoSuave chico>
              {[exp.organismo, exp.numero && `Exp. ${exp.numero}`].filter(Boolean).join(' · ') || exp.caratula}
            </TextoSuave>
          ) : null}
          {!escritorio ? (
            <>
              {etiqueta ? <Etiqueta texto={etiqueta} tono="urgente" /> : null}
              {cumplir}
            </>
          ) : null}
        </View>
        {escritorio ? (
          <>
            {etiqueta ? (
              <View>
                <Etiqueta texto={etiqueta} tono="urgente" />
              </View>
            ) : null}
            {cumplir}
          </>
        ) : null}
      </View>
    </Fila>
  );
}
