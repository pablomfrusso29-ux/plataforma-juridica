// Un problema jurídico propuesto por el análisis de la consulta, con su
// camino sugerido y lo que falta averiguar.
import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';

import { separarPreguntas } from '@/lib/caso';
import { guardarAveriguadas, guardarEnBiblioteca, listarRespuestas } from '@/lib/datos';
import { estadoDeFaltaSaber } from '@/lib/respuestas';
import { NOMBRE_CAMINO, NOMBRE_USO, type FuenteEncontrada, type Problema } from '@/lib/tipos';

import { useCarga } from '@/lib/useCarga';

import { color, radio } from './tema';
import { Boton, Etiqueta, Subtitulo, Tarjeta, TextoSuave } from './ui';

export function TarjetaProblema({
  p,
  acciones,
  onCambio,
  onError,
}: {
  p: Problema;
  /** Botones de aceptar, descartar o ver el caso. */
  acciones?: ReactNode;
  onCambio: () => Promise<void> | void;
  onError: (e: string) => void;
}) {
  const urgente = p.urgencia === 'alta';
  return (
    <Tarjeta urgente={urgente && p.estado === 'propuesto'} style={{ gap: 10 }}>
      <View style={{ gap: 6 }}>
        <Subtitulo>{p.titulo}</Subtitulo>
        <EtiquetasProblema p={p} />
      </View>

      {p.estado !== 'descartado' ? (
        <>
          <Bloque titulo="Qué pasó" texto={p.hechos} />
          <Bloque titulo="Qué quiere el cliente" texto={p.pretension} />
          <Bloque titulo="Contraparte" texto={p.contraparte} />
          <Bloque titulo="Por qué este camino" texto={p.por_que_camino} />
          <Bloque titulo="Plazos" texto={p.plazos} urgente={urgente} />
          <Bloque titulo="Documentos" texto={p.documentos} />
          {p.preguntas?.trim() ? (
            <View style={{ gap: 2 }}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: color.textoSuave }}>Falta saber</Text>
              <FaltaSaber p={p} onCambio={onCambio} onError={onError} />
            </View>
          ) : null}
          {hayBusquedaGuardada(p) ? (
            <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: color.linea, paddingTop: 10 }}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>Normas y dictámenes ya buscados</Text>
              <BusquedaGuardada p={p} onError={onError} />
            </View>
          ) : null}
        </>
      ) : null}

      {acciones}
    </Tarjeta>
  );
}

export function EtiquetasProblema({ p }: { p: Problema }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      <Etiqueta texto={NOMBRE_CAMINO[p.camino]} tono="primario" />
      {p.urgencia === 'alta' ? <Etiqueta texto="Urgente" tono="urgente" /> : null}
      {p.materia ? <Etiqueta texto={p.materia} /> : null}
      {p.estado === 'aceptado' ? <Etiqueta texto="Caso abierto" tono="ok" /> : null}
      {p.estado === 'descartado' ? <Etiqueta texto="Descartado" /> : null}
    </View>
  );
}

/** Lo que falta averiguar, para ir tildando. Las respuestas se cargan en el tablero. */
export function FaltaSaber({
  p,
  maximo,
  onCambio,
  onError,
}: {
  p: Problema;
  /** Muestra solo las primeras que siguen pendientes. */
  maximo?: number;
  onCambio: () => Promise<void> | void;
  onError: (e: string) => void;
}) {
  const { clienteId } = useLocalSearchParams<{ clienteId: string }>();
  const [guardando, setGuardando] = useState(false);
  const { datos: respuestas } = useCarga(() => listarRespuestas([p.id]), p.id);
  const respuestaDe = new Map(estadoDeFaltaSaber(p, respuestas ?? []).respondidas.map((x) => [x.pregunta, x.respuesta]));
  const todas = separarPreguntas(p.preguntas);
  // Sin la migración no hay dónde guardar: la lista se lee, pero no se tilda.
  const seTilda = p.preguntas_averiguadas !== undefined;
  const hechas = new Set(p.preguntas_averiguadas ?? []);
  const averiguadas = respuestaDe.size;
  const visibles = maximo ? todas.filter((q) => !respuestaDe.has(q)).slice(0, maximo) : todas;

  async function tildar(q: string) {
    if (guardando) return;
    setGuardando(true);
    try {
      // Solo se guardan las que siguen en la lista.
      await guardarAveriguadas(p.id, todas.filter((x) => (x === q ? !hechas.has(x) : hechas.has(x))));
      await onCambio();
    } catch (e) {
      onError(e instanceof Error ? e.message : String(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <View>
      {seTilda ? (
        <TextoSuave chico>
          {averiguadas === todas.length ? 'Ya averiguaste todo.' : `Averiguaste ${averiguadas} de ${todas.length}.`}
        </TextoSuave>
      ) : null}
      {visibles.map((q) => {
        const hecha = respuestaDe.has(q);
        const respuesta = respuestaDe.get(q);
        // La que tiene respuesta se cambia en el tablero.
        const fija = !seTilda || guardando || !!respuesta;
        return (
          <Pressable
            key={q}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: hecha, disabled: fija }}
            aria-checked={hecha}
            accessibilityLabel={respuesta ? `${q} ${respuesta.sin_dato ? 'No se pudo saber.' : respuesta.respuesta}` : q}
            disabled={fija}
            onPress={() => tildar(q)}
            style={({ pressed }) => ({
              flexDirection: 'row',
              gap: 10,
              minHeight: 44,
              paddingVertical: 10,
              borderTopWidth: 1,
              borderTopColor: color.linea,
              opacity: pressed ? 0.6 : 1,
            })}>
            {seTilda ? (
              <View
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 4,
                  borderWidth: 1.5,
                  borderColor: hecha ? color.primario : color.bordeFuerte,
                  backgroundColor: hecha ? color.primario : color.superficie,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                {hecha ? <Text style={{ fontSize: 13, lineHeight: 16, fontWeight: '700', color: '#FFFFFF' }}>✓</Text> : null}
              </View>
            ) : null}
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontSize: 14, lineHeight: 20, color: hecha ? color.textoSuave : color.texto }}>{q}</Text>
              {respuesta ? (
                <Text style={{ fontSize: 14, lineHeight: 20, fontWeight: '600', color: color.texto }}>
                  {respuesta.sin_dato ? 'No se pudo saber.' : respuesta.respuesta}
                </Text>
              ) : null}
            </View>
          </Pressable>
        );
      })}
      {respuestas && clienteId ? (
        <Boton
          titulo="Cargar respuestas"
          variante="secundario"
          chico
          onPress={() =>
            router.push({
              pathname: '/clientes/[clienteId]/consultas/[consultaId]/tablero',
              params: { clienteId, consultaId: p.consulta_id, apartado: 'saber', problemaId: p.id },
            })
          }
        />
      ) : null}
    </View>
  );
}

export function hayBusquedaGuardada(p: Problema): boolean {
  return p.fuentes.length > 0 || !!p.fuentes_huecos;
}

/** Lo que se buscó antes de que existiera el tablero: se sigue viendo, pero ya no se busca desde acá. */
export function BusquedaGuardada({ p, onError }: { p: Problema; onError: (e: string) => void }) {
  return (
    <>
      {p.fuentes.map((f, i) => (
        <FilaFuente key={`${f.url}-${i}`} f={f} onError={onError} />
      ))}
      {p.fuentes_huecos ? <TextoSuave>Lo que falta: {p.fuentes_huecos}</TextoSuave> : null}
      <TextoSuave chico>Abrí cada enlace y cotejá el texto antes de citarlo.</TextoSuave>
    </>
  );
}

export function Bloque({ titulo, texto, urgente }: { titulo?: string; texto: string | null; urgente?: boolean }) {
  if (!texto?.trim()) return null;
  return (
    <View style={{ gap: 2 }}>
      {titulo ? (
        <Text style={{ fontSize: 13, fontWeight: '600', color: urgente ? color.urgente : color.textoSuave }}>{titulo}</Text>
      ) : null}
      <Text selectable style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>
        {texto}
      </Text>
    </View>
  );
}

function FilaFuente({ f, onError }: { f: FuenteEncontrada; onError: (e: string) => void }) {
  const [guardada, setGuardada] = useState(f.de_biblioteca);
  const [guardando, setGuardando] = useState(false);
  return (
    <View style={{ gap: 4, backgroundColor: color.neutroSuave, borderRadius: radio.chico, padding: 10 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        <Etiqueta texto={f.tipo.charAt(0).toUpperCase() + f.tipo.slice(1)} />
        <Etiqueta
          texto={NOMBRE_USO[f.uso]}
          tono={f.uso === 'a_favor' ? 'ok' : f.uso === 'en_contra' ? 'urgente' : 'neutro'}
        />
        {f.de_biblioteca ? <Etiqueta texto="De tu biblioteca" tono="primario" /> : null}
      </View>
      <Text selectable style={{ fontSize: 14, fontWeight: '600', color: color.texto }}>
        {f.cita}
      </Text>
      <Text selectable style={{ fontSize: 13, color: color.texto }}>
        {f.sumario}
      </Text>
      {f.extracto ? (
        <Text selectable style={{ fontSize: 12, color: color.textoSuave, fontStyle: 'italic' }}>
          «{f.extracto}»
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
        <Pressable
          accessibilityRole="link"
          onPress={() => Linking.openURL(f.url).catch(() => onError('No se pudo abrir el enlace.'))}>
          <Text style={{ fontSize: 13, color: color.primario, textDecorationLine: 'underline' }}>Abrir la fuente</Text>
        </Pressable>
        {guardada ? (
          <TextoSuave chico>En la biblioteca</TextoSuave>
        ) : (
          <Boton
            titulo="Guardar en la biblioteca"
            variante="texto"
            chico
            cargando={guardando}
            onPress={async () => {
              setGuardando(true);
              try {
                await guardarEnBiblioteca(f);
                setGuardada(true);
              } catch (e) {
                onError(e instanceof Error ? e.message : String(e));
              } finally {
                setGuardando(false);
              }
            }}
          />
        )}
      </View>
    </View>
  );
}
