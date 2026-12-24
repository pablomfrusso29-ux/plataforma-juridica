// Pestaña «Resumen» del caso: en qué está, qué vence y qué falta.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Cronometro } from '@/components/Honorarios';
import { Enlace, Item, Seccion } from '@/components/secciones';
import { FaltaSaber } from '@/components/TarjetaProblema';
import { color, radio } from '@/components/tema';
import { Aviso, Boton, BotonBorrar, Campo, Columnas, Etiqueta, Selector, TextoSuave } from '@/components/ui';
import { cuentaDeCotejo, estadoDelArgumento } from '@/lib/argumentos';
import { cuantoFalta, type VistaCaso } from '@/lib/caso';
import { borrarCaso, cambiarEtapa } from '@/lib/datos';
import { formatoCorto, formatoLargo, hoyISO, leerFecha } from '@/lib/fechas';
import { NOMBRE_CAMINO, NOMBRE_ETAPA, NOMBRE_RESULTADO, opciones, type EtapaCaso, type ResultadoCaso } from '@/lib/tipos';

import type { Accion, DatosFicha } from './tipos';

const ETAPAS = Object.keys(NOMBRE_ETAPA) as EtapaCaso[];

export function Resumen({
  datos,
  accion,
  recargar,
  irA,
  onError,
}: {
  datos: DatosFicha;
  accion: Accion;
  recargar: () => Promise<void>;
  irA: (v: VistaCaso) => void;
  onError: (e: string) => void;
}) {
  const [cerrando, setCerrando] = useState(false);
  const { caso, problema } = datos;
  const casoId = caso.id;
  const clienteId = caso.cliente_id;

  return (
    <Columnas
      proporcion={1.6}
      derechaPrimero
      izquierda={
        <>
          <Seccion titulo="Etapa">
            <Etapas
              actual={caso.etapa}
              onElegir={(e) => {
                if (e === caso.etapa) return;
                if (e === 'cerrado') setCerrando(true);
                else {
                  setCerrando(false);
                  accion(() => cambiarEtapa(casoId, e));
                }
              }}
            />
            {caso.etapa === 'cerrado' && caso.fecha_cierre ? (
              <TextoSuave chico>Cerrado el {formatoCorto(caso.fecha_cierre)}. Tocá otra etapa para reabrirlo.</TextoSuave>
            ) : null}
            {cerrando ? (
              <FormCierre
                onCancelar={() => setCerrando(false)}
                onCerrar={async (c) => {
                  await accion(() => cambiarEtapa(casoId, 'cerrado', c));
                  setCerrando(false);
                }}
              />
            ) : null}
          </Seccion>

          <Seccion titulo="Situación">
            {caso.descripcion ? <Parrafo texto={caso.descripcion} /> : null}
            {problema?.hechos ? <Parrafo titulo="Qué pasó" texto={problema.hechos} /> : null}
            {problema?.pretension ? <Parrafo titulo="Qué quiere el cliente" texto={problema.pretension} /> : null}
            {!caso.descripcion && !problema?.hechos && !problema?.pretension ? (
              <TextoSuave>Todavía no hay un relato. Podés escribirlo en «Editar datos» o analizar el caso.</TextoSuave>
            ) : null}
          </Seccion>

          {problema ? (
            <Seccion titulo="Problema jurídico">
              <Text selectable style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>
                {problema.titulo}
              </Text>
              <Etiqueta texto={NOMBRE_CAMINO[problema.camino]} tono="primario" />
              {problema.por_que_camino ? <Parrafo texto={problema.por_que_camino} /> : null}
              <Enlace texto="Ver el análisis y las fuentes" onPress={() => irA('analisis')} />
            </Seccion>
          ) : null}

          <Seccion titulo="Tiempo">
            <Cronometro
              clienteId={clienteId}
              casoId={casoId}
              enMarcha={datos.cronometro?.cliente_id === clienteId ? datos.cronometro : null}
              onCambio={recargar}
            />
            <Enlace
              texto="Ver honorarios y tiempo del cliente"
              onPress={() => router.push({ pathname: '/clientes/[clienteId]/honorarios', params: { clienteId } })}
            />
          </Seccion>

          <View style={{ marginTop: 16, gap: 6 }}>
            <TextoSuave chico>Borrar el caso elimina también sus expedientes, vencimientos, notas, audios y archivos.</TextoSuave>
            <BotonBorrar
              titulo="Borrar caso"
              onConfirmar={async () => {
                try {
                  await borrarCaso(casoId);
                  router.back();
                } catch (e) {
                  onError(e instanceof Error ? e.message : String(e));
                }
              }}
            />
          </View>
        </>
      }
      derecha={
        <>
          <ProximoVencimiento datos={datos} irA={irA} />
          <ProximosPasos datos={datos} irA={irA} />
          <EstadoDelAnalisis datos={datos} irA={irA} />
          {problema?.preguntas ? (
            <Seccion titulo="Falta saber">
              <FaltaSaber p={problema} maximo={3} onCambio={recargar} onError={onError} />
              <Enlace texto="Ver la lista completa" onPress={() => irA('analisis')} />
            </Seccion>
          ) : null}
        </>
      }
    />
  );
}

function ProximoVencimiento({ datos, irA }: { datos: DatosFicha; irA: (v: VistaCaso) => void }) {
  const hoy = hoyISO();
  const pendientes = datos.vencimientos.filter((v) => !v.cumplido);
  const v = pendientes[0];
  const urgente = !!v && v.fecha <= hoy;
  return (
    <Seccion titulo="Próximo vencimiento" urgente={urgente}>
      {v ? (
        <View style={{ gap: 6 }}>
          <Etiqueta texto={cuantoFalta(hoy, v.fecha)} tono={urgente ? 'urgente' : 'neutro'} />
          <Text style={{ fontSize: 16, fontWeight: '600', color: color.texto }}>{v.titulo}</Text>
          <TextoSuave>
            {formatoLargo(v.fecha)} ({formatoCorto(v.fecha)}){v.norma ? ` · ${v.norma}` : ''}
          </TextoSuave>
        </View>
      ) : (
        <TextoSuave>No hay vencimientos pendientes.</TextoSuave>
      )}
      <Enlace
        texto={pendientes.length > 1 ? `Ver los ${pendientes.length} vencimientos pendientes` : 'Ir a tareas y plazos'}
        onPress={() => irA('plazos')}
      />
    </Seccion>
  );
}

function ProximosPasos({ datos, irA }: { datos: DatosFicha; irA: (v: VistaCaso) => void }) {
  const pendientes = datos.tareas.filter((t) => !t.hecha);
  if (pendientes.length === 0) return null;
  const quedan = pendientes.length - 3;
  return (
    <Seccion titulo="Próximos pasos">
      {pendientes.slice(0, 3).map((t) => (
        <Item key={t.id}>
          <Text style={{ fontSize: 14, color: color.texto }}>{t.titulo}</Text>
        </Item>
      ))}
      <Enlace
        texto={quedan > 0 ? `Ver ${quedan === 1 ? 'una tarea más' : `${quedan} tareas más`}` : 'Ver las tareas'}
        onPress={() => irA('plazos')}
      />
    </Seccion>
  );
}

function EstadoDelAnalisis({ datos, irA }: { datos: DatosFicha; irA: (v: VistaCaso) => void }) {
  // Las citas del tablero; si todavía no se armó, las normas y fallos que se vincularon a mano.
  const delTablero = cuentaDeCotejo(datos.citas);
  const vinculadas = datos.fuentes.filter((f) => f.fuentes);
  const { total, cotejadas } =
    delTablero.total > 0
      ? delTablero
      : { total: vinculadas.length, cotejadas: vinculadas.filter((f) => f.fuentes?.verificada).length };
  const listos = datos.argumentos.filter((a) => estadoDelArgumento(a, datos.citas).listo).length;
  return (
    <Seccion titulo="Análisis">
      {total > 0 ? (
        <>
          <Text style={{ fontSize: 14, color: color.texto }}>
            {cotejadas} de {total} {total === 1 ? 'cita cotejada' : 'citas cotejadas'}
          </Text>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: color.linea, overflow: 'hidden' }}>
            <View style={{ height: 6, width: `${(cotejadas / total) * 100}%`, backgroundColor: color.ok }} />
          </View>
        </>
      ) : (
        <TextoSuave>
          {datos.problema ? 'Todavía no agregaste normas ni fallos al caso.' : 'Este caso todavía no tiene un análisis.'}
        </TextoSuave>
      )}
      {datos.argumentos.length > 0 ? (
        <TextoSuave>
          {listos} de {datos.argumentos.length} {datos.argumentos.length === 1 ? 'argumento listo' : 'argumentos listos'}
        </TextoSuave>
      ) : null}
      <Enlace texto="Ir al análisis" onPress={() => irA('analisis')} />
    </Seccion>
  );
}

function Parrafo({ titulo, texto }: { titulo?: string; texto: string }) {
  return (
    <View style={{ gap: 2 }}>
      {titulo ? <Text style={{ fontSize: 13, fontWeight: '600', color: color.textoSuave }}>{titulo}</Text> : null}
      <Text selectable style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>
        {texto}
      </Text>
    </View>
  );
}

/** Etapas en fila: las anteriores a la actual se ven como recorridas. */
function Etapas({ actual, onElegir }: { actual: EtapaCaso; onElegir: (e: EtapaCaso) => void }) {
  const iActual = ETAPAS.indexOf(actual);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {ETAPAS.map((e, i) => {
        const activa = e === actual;
        const pasada = i < iActual && actual !== 'cerrado';
        return (
          <Pressable
            key={e}
            accessibilityRole="radio"
            accessibilityState={{ selected: activa }}
            onPress={() => onElegir(e)}
            style={{
              borderRadius: radio.chico,
              borderWidth: 1,
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderColor: activa ? color.primario : color.bordeFuerte,
              backgroundColor: activa ? color.primario : pasada ? color.primarioSuave : color.superficie,
            }}>
            <Text
              style={{
                fontSize: 13,
                fontWeight: activa ? '700' : '500',
                color: activa ? '#FFFFFF' : pasada ? color.primario : color.texto,
              }}>
              {pasada ? '✓ ' : ''}
              {NOMBRE_ETAPA[e]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function FormCierre({
  onCerrar,
  onCancelar,
}: {
  onCerrar: (c: { resultado: ResultadoCaso; detalle: string | null; fecha: string }) => Promise<void>;
  onCancelar: () => void;
}) {
  const [resultado, setResultado] = useState<ResultadoCaso | null>(null);
  const [detalle, setDetalle] = useState('');
  const [fecha, setFecha] = useState(formatoCorto(hoyISO()));
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  return (
    <View style={{ gap: 10, backgroundColor: color.neutroSuave, borderRadius: radio.chico, padding: 12 }}>
      <Selector etiqueta="¿Cómo terminó?" opciones={opciones(NOMBRE_RESULTADO)} valor={resultado} onCambio={setResultado} />
      <Campo
        etiqueta="Detalle (opcional)"
        value={detalle}
        onChangeText={setDetalle}
        multiline
        placeholder="Ej.: acuerdo por el 80 % del reclamo, en tres cuotas"
      />
      <Campo
        etiqueta="Fecha de cierre"
        value={fecha}
        onChangeText={setFecha}
        placeholder="dd/mm/aaaa"
        keyboardType="numbers-and-punctuation"
      />
      {error ? <Aviso texto={error} /> : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Boton
          titulo="Cerrar caso"
          chico
          cargando={guardando}
          onPress={async () => {
            if (!resultado) return setError('Elegí cómo terminó el caso.');
            const iso = leerFecha(fecha);
            if (!iso) return setError('La fecha no es válida. Usá dd/mm/aaaa.');
            setGuardando(true);
            await onCerrar({ resultado, detalle: detalle.trim() || null, fecha: iso });
            setGuardando(false);
          }}
        />
        <Boton titulo="Cancelar" variante="texto" chico onPress={onCancelar} />
      </View>
      <TextoSuave chico>Al cerrar el caso, sus expedientes pasan a archivados.</TextoSuave>
    </View>
  );
}
