import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';

import { QuedanPocos } from '@/components/Creditos';
import { AvisosDeHoy } from '@/components/AvisarCliente';
import { AvisosPortalesDeHoy } from '@/components/AvisosPortales';
import { Calendario } from '@/components/Calendario';
import { AlertasDeHoy, JuiciosSinControl } from '@/components/Caducidad';
import { Pestanas } from '@/components/Pestanas';
import { TarjetaNumero } from '@/components/TarjetaNumero';
import { color, radio } from '@/components/tema';
import { Aviso, Boton, Cargando, Columnas, Etiqueta, Fila, Lista, Pantalla, Subtitulo, Tarjeta, TextoSuave, useEscritorio } from '@/components/ui';
import { textoDelSeguimiento } from '@/lib/seguimiento-plazos';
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
import { agendaPendiente, caducidades, caducidadesParaAvisos, marcarTarea, marcarVencimiento, tareasPendientes, vencimientosParaAvisos, type JuicioConCaducidad, type TareaConCaso } from '@/lib/datos';
import { diasEntre, formatoCorto, formatoDiaSemana, formatoLargo, hoyISO, marcaDeEntrada, sumarDias } from '@/lib/fechas';
import { AVISO_COPIA } from '@/lib/ficha-expediente';
import type { VencimientoConCaso } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

type Vista = 'hoy' | 'calendario';
/** Cuántos de los que vencen más adelante se ven en Hoy; el resto, en el calendario. */
const MAS_ADELANTE = 4;

export default function Hoy() {
  const { vista: pedida, dia, agendado } = useLocalSearchParams<{ vista?: string; dia?: string; agendado?: string }>();
  const vista: Vista = pedida === 'calendario' ? 'calendario' : 'hoy';
  const verVista = (v: Vista) => router.setParams({ vista: v, dia: undefined, agendado: undefined });
  const hoy = hoyISO();
  const { datos, error, cargando, recargar } = useCarga(agendaPendiente);

  const juicios = useCarga(() => caducidades());
  const tareas = useCarga(tareasPendientes);

  const lista = datos ?? [];
  const atrasados = lista.filter((v) => v.fecha < hoy);
  const deHoy = lista.filter((v) => v.fecha === hoy);
  const finDeSemana = sumarDias(hoy, 7);
  const semana = lista.filter((v) => v.fecha > hoy && v.fecha <= finDeSemana);
  const despues = lista.filter((v) => v.fecha > finDeSemana);

  return (
    <Pantalla
      doble
      sobre={formatoLargo(hoy)}
      titulo="Hoy"
      acciones={
        <>
          <Boton
            titulo="Llegó una cédula"
            icono="documento"
            variante="secundario"
            chico
            onPress={() => router.push({ pathname: '/cedula', params: { nueva: marcaDeEntrada() } })}
          />
          <Boton
            titulo="Vencimiento"
            accesible="Agregar vencimiento"
            icono="sumar"
            variante="secundario"
            chico
            onPress={() => router.push({ pathname: '/agregar-vencimiento', params: { nueva: marcaDeEntrada() } })}
          />
          <Boton titulo="Empezar caso o contrato" icono="sumar" chico onPress={() => router.push('/clientes/analizar')} />
        </>
      }
      pestanas={
        <Pestanas<Vista>
          items={[
            { id: 'hoy', titulo: 'Hoy' },
            { id: 'calendario', titulo: 'Calendario' },
          ]}
          valor={vista}
          onCambio={verVista}
        />
      }
      vista={vista}>
      <QuedanPocos />
      {error ? <Aviso texto={`No se pudo cargar la agenda: ${error}`} /> : null}
      {juicios.error ? <Aviso texto={`No se pudo revisar la caducidad de los juicios: ${juicios.error}`} /> : null}
      {cargando && !datos ? <Cargando /> : null}
      {vista === 'calendario' ? (
        <>
          {agendado && dia ? <Aviso tono="primario" texto={`Quedó agendado para el ${formatoCorto(dia)}.`} /> : null}
          {tareas.error ? <Aviso texto={`No se pudieron cargar las tareas: ${tareas.error}`} /> : null}
          {datos ? <Calendario key={`${dia}-${agendado}`} vencimientos={datos} tareas={tareas.datos ?? []} juicios={juicios.datos ?? []} diaInicial={dia} /> : null}
        </>
      ) : null}
      {vista === 'hoy' && datos ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <TarjetaNumero
            base={0}
            rotulo="Atrasados"
            valor={String(atrasados.length)}
            icono="alerta"
            fondo={atrasados.length ? color.peligroSuave : color.okFondo}
            tinta={atrasados.length ? color.peligro : color.okFuerte}
            tonoValor={atrasados.length ? color.peligro : undefined}
          />
          <TarjetaNumero base={0} rotulo="Vencen hoy" valor={String(deHoy.length)} icono="plazos" fondo={color.urgenteSuave} tinta={color.urgenteFuerte} tonoValor={deHoy.length ? color.urgente : undefined} />
          <TarjetaNumero base={0} rotulo="Esta semana" valor={String(semana.length)} icono="hoy" />
        </View>
      ) : null}

      {vista === 'hoy' ? <Columnas
        proporcion={2.4}
        izquierda={
          <>
            {datos && lista.length === despues.length ? (
              <Tarjeta>
                <Text style={{ fontSize: 16, fontWeight: '700', color: color.texto }}>Sin vencimientos esta semana</Text>
                <TextoSuave>Al validar los problemas de un caso, su plazo se agenda solo. Los demás se cargan con «Vencimiento» o desde cada caso.</TextoSuave>
              </Tarjeta>
            ) : null}
            <Grupo titulo="Atrasados" lista={atrasados} hoy={hoy} onCambio={recargar} />
            <Grupo titulo="Vencen hoy" lista={deHoy} hoy={hoy} onCambio={recargar} />
            <AlertasDeHoy lista={juicios.datos ?? []} />
            <Grupo titulo="Esta semana" lista={semana} hoy={hoy} onCambio={recargar} />
            <Grupo titulo="Más adelante" lista={despues.slice(0, MAS_ADELANTE)} hoy={hoy} onCambio={recargar} />
            {despues.length > MAS_ADELANTE ? <Boton titulo={`Ver los ${despues.length} en el calendario`} variante="texto" chico onPress={() => verVista('calendario')} /> : null}
            <AvisosPortalesDeHoy />
            <AvisosDeHoy />
            <TareasDeHoy tareas={tareas} />
          </>
        }
        derecha={
          <>
            <JuiciosSinControl lista={juicios.datos ?? []} />
            <AvisosYCalendario agenda={datos} juicios={juicios.datos} />
            <TextoSuave chico>
              La app propone fechas con su norma; confirmalas siempre. El control del plazo es siempre del profesional.
            </TextoSuave>
          </>
        }
      /> : null}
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

/** Cuántas tareas se ven antes de pedir el resto. */
const TAREAS_A_LA_VISTA = 5;

/** «Para hacer»: las tareas pendientes de todos los casos abiertos. */
function TareasDeHoy({ tareas: { datos, error, recargar } }: { tareas: ReturnType<typeof useCarga<TareaConCaso[]>> }) {
  const [todas, setTodas] = useState(false);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  if (error) return <Aviso texto={`No se pudieron cargar las tareas: ${error}`} />;
  if (!datos || datos.length === 0) return null;
  const visibles = todas ? datos : datos.slice(0, TAREAS_A_LA_VISTA);
  return (
    <Lista titulo={`Para hacer (${datos.length})`}>
      {errorAccion ? <Aviso texto={errorAccion} /> : null}
      {visibles.map((t) => (
        <Fila key={t.id}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Switch
              value={false}
              accessibilityLabel={`Marcar como hecha: ${t.titulo}`}
              onValueChange={async () => {
                setErrorAccion(null);
                try {
                  await marcarTarea(t.id, true);
                } catch (e) {
                  setErrorAccion(e instanceof Error ? e.message : String(e));
                }
                await recargar();
              }}
            />
            <Pressable
              accessibilityRole="link"
              disabled={!t.casos}
              style={({ pressed }) => [{ flex: 1, gap: 2 }, pressed && { opacity: 0.6 }]}
              onPress={() =>
                t.casos &&
                router.push(
                  {
                    pathname: '/clientes/[clienteId]/casos/[casoId]',
                    params: { clienteId: t.casos.cliente_id, casoId: t.casos.id, vista: 'plazos' },
                  },
                  { withAnchor: true },
                )
              }>
              <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '600', color: color.texto }}>{t.titulo}</Text>
              <TextoSuave chico>
                {[t.casos?.clientes?.nombre, t.casos?.titulo, t.fecha && `para el ${formatoCorto(t.fecha)}`].filter(Boolean).join(' · ')}
              </TextoSuave>
            </Pressable>
          </View>
        </Fila>
      ))}
      {datos.length > TAREAS_A_LA_VISTA ? (
        <View style={{ padding: 8, alignItems: 'flex-start' }}>
          <Boton titulo={todas ? 'Ver menos' : `Ver las ${datos.length}`} variante="texto" chico onPress={() => setTodas(!todas)} />
        </View>
      ) : null}
    </Lista>
  );
}

type EnAgenda = Awaited<ReturnType<typeof agendaPendiente>>[number];

function Grupo({ titulo, lista, hoy, onCambio }: { titulo: string; lista: EnAgenda[]; hoy: string; onCambio: () => void }) {
  if (lista.length === 0) return null;
  return (
    <Lista titulo={titulo}>
      {lista.map((v) => (
        <FilaVencimiento key={v.id} v={v} hoy={hoy} onCambio={onCambio} />
      ))}
    </Lista>
  );
}

function FilaVencimiento({ v, hoy, onCambio }: { v: EnAgenda; hoy: string; onCambio: () => void }) {
  const escritorio = useEscritorio();
  const caso = v.casos;
  const exp = v.expedientes;
  const dif = diasEntre(hoy, v.fecha);
  const urgente = dif <= 0;
  const vencido = dif < 0;
  const alerta = vencido ? { fondo: color.peligroSuave, tinta: color.peligro } : { fondo: color.urgenteSuave, tinta: color.urgente };
  const etiqueta = dif < 0 ? `Venció hace ${-dif} ${-dif === 1 ? 'día' : 'días'}` : dif === 0 ? 'Vence hoy' : null;
  const [diaSemana] = formatoDiaSemana(v.fecha).split(' ');

  const cumplir = (
    <Boton
      titulo="Marcar como cumplido"
      icono="hecho"
      variante={escritorio ? 'secundario' : 'texto'}
      chico
      onPress={async () => {
        await marcarVencimiento(v.id, true);
        onCambio();
      }}
    />
  );

  return (
    <Fila onPress={() => router.push({ pathname: '/vencimiento', params: { id: v.id } })}>
      <View style={{ flexDirection: 'row', alignItems: escritorio ? 'center' : 'flex-start', gap: 14 }}>
        {/* La fecha, siempre en el mismo lugar para recorrer la lista de un vistazo. */}
        <View
          style={{
            width: 52,
            alignItems: 'center',
            paddingVertical: 6,
            borderRadius: radio.chico,
            backgroundColor: urgente ? alerta.fondo : color.fondo,
          }}>
          <Text style={{ fontSize: 20, lineHeight: 24, fontWeight: '700', color: urgente ? alerta.tinta : color.texto }}>
            {Number(v.fecha.slice(8))}
          </Text>
          <Text style={{ fontSize: 13, lineHeight: 17, color: urgente ? alerta.tinta : color.textoSuave }}>{diaSemana}</Text>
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
          {textoDelSeguimiento(v) ? <TextoSuave chico>{textoDelSeguimiento(v)}</TextoSuave> : null}
          {v.copias.length > 0 ? <TextoSuave chico>{AVISO_COPIA}.</TextoSuave> : null}
          {!escritorio ? (
            <>
              {etiqueta ? <Etiqueta texto={etiqueta} tono={vencido ? 'peligro' : 'urgente'} /> : null}
              {cumplir}
            </>
          ) : null}
        </View>
        {escritorio ? (
          <>
            {etiqueta ? (
              <View>
                <Etiqueta texto={etiqueta} tono={vencido ? 'peligro' : 'urgente'} />
              </View>
            ) : null}
            {cumplir}
          </>
        ) : null}
      </View>
    </Fila>
  );
}
