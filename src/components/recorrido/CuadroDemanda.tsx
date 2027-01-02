// «Qué dice la demanda / Qué le contestamos»: en Evaluar y en «Lo voy a hacer
// así» va el resumen; el cuadro se abre entero, en dos columnas en la
// computadora y uno debajo del otro en el celular.
import { useState } from 'react';
import { Modal, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BotonSuave } from '@/components/secciones';
import { color, radio } from '@/components/tema';
import { Aviso, Boton, Campo, Casilla, Etiqueta, Selector, TextoSuave, estilos, useEscritorio } from '@/components/ui';
import { nombreConFecha } from '@/lib/citas';
import { cuadroEnCurso, cuadroViejo, NOMBRE_POSTURA, resumenDelCuadro, TITULO_PESO } from '@/lib/cuadro';
import { LEYENDA_IA } from '@/lib/tablero';
import type { CuadroProblema, DocumentoConsulta, FuenteProblema, Problema } from '@/lib/tipos';

import {
  conCambio,
  conEleccion,
  fuenteDelCuadro,
  documentosDeLaDemanda,
  LARGO_RESPUESTA,
  puntosDelCuadro,
  type CambiosDelCuadro,
  type Cuadro,
  type Peso,
  type Postura,
  type Tramo,
} from '../../../supabase/functions/_shared/cuadro';

import { Caja, Negrita, Parrafo, semaforo } from './piezas';

const TITULO = 'Qué dice la demanda y qué le contestamos';
const POSTURAS: Postura[] = ['niega', 'reconoce', 'discute'];

type PuntoAMostrar = ReturnType<typeof puntosDelCuadro>[number];

export function CuadroDemanda({
  p,
  guardado,
  documentos,
  fuentes,
  ahora,
  onArmar,
  onCambios,
}: {
  p: Problema;
  guardado: CuadroProblema | null;
  documentos: DocumentoConsulta[];
  fuentes: FuenteProblema[];
  ahora: number;
  onArmar: (documentos: string[]) => Promise<boolean>;
  onCambios: (cambios: CambiosDelCuadro) => Promise<boolean>;
}) {
  const [abierto, setAbierto] = useState(false);
  const [rehaciendo, setRehaciendo] = useState(false);
  const [pidiendo, setPidiendo] = useState(false);
  const [elegidos, setElegidos] = useState<string[] | null>(null);

  if (guardado && cuadroEnCurso(guardado, ahora)) {
    return (
      <Caja titulo={TITULO}>
        <Aviso tono="primario" texto="Leyendo la demanda punto por punto. Tarda unos tres minutos y esta pantalla se actualiza sola." />
      </Caja>
    );
  }

  const cuadro = guardado?.estado === 'listo' ? guardado.cuadro : null;
  if (!cuadro || !guardado || rehaciendo) {
    const leidos = documentos.filter((d) => d.estado === 'listo');
    // Con un solo documento no hay nada que preguntar.
    const propuestos = leidos.length === 1 ? [leidos[0].id] : documentosDeLaDemanda(leidos);
    const marcados = (elegidos ?? (rehaciendo && guardado ? guardado.documentos : propuestos)).filter((id) => leidos.some((d) => d.id === id));
    const corregidos = Object.keys(guardado?.cambios ?? {}).length;
    return (
      <Caja titulo={TITULO} detalle="Un cuadro con cada reclamo de la demanda: si se niega, se reconoce o se discute, con qué prueba y con qué norma. Lo sigue el escrito y sirve para que no quede nada sin responder.">
        {guardado?.estado === 'error' && guardado.error ? <Aviso texto={guardado.error} /> : null}
        {guardado?.estado === 'generando' ? <Aviso texto="El armado del cuadro se cortó. Probá de nuevo." /> : null}
        {leidos.length === 0 ? (
          <Parrafo>Para armarlo hace falta la demanda. Subila en el paso 1.</Parrafo>
        ) : (
          <>
            {leidos.length > 1 ? (
              <View style={{ gap: 4 }}>
                <Parrafo>
                  <Negrita>¿Cuál es la demanda?</Negrita> Marcá también la ampliación, si hay. La prueba no hace falta.
                </Parrafo>
                {leidos.map((d) => (
                  <Casilla key={d.id} texto={d.nombre} marcada={marcados.includes(d.id)} onCambio={(v) => setElegidos(v ? [...marcados, d.id] : marcados.filter((x) => x !== d.id))} />
                ))}
              </View>
            ) : null}
            {rehaciendo && corregidos > 0 ? (
              <Parrafo tinta={semaforo.amarillo.texto}>{corregidos === 1 ? 'Se pierde el punto que corregiste.' : `Se pierden los ${corregidos} puntos que corregiste.`}</Parrafo>
            ) : null}
            <View style={estilos.fila}>
              <Boton
                titulo={rehaciendo ? 'Armarlo de nuevo' : 'Armar el cuadro'}
                variante="secundario"
                chico
                cargando={pidiendo}
                onPress={async () => {
                  setPidiendo(true);
                  const bien = await onArmar(marcados);
                  setPidiendo(false);
                  if (bien) setRehaciendo(false);
                }}
              />
              {rehaciendo ? <Boton titulo="Cancelar" variante="suave" chico onPress={() => setRehaciendo(false)} /> : null}
            </View>
          </>
        )}
      </Caja>
    );
  }

  const puntos = puntosDelCuadro(cuadro, guardado.cambios);
  const porConfirmar = puntos.filter((x) => x.confirmar).length;
  const preguntas = puntos.filter((x) => x.pendiente);
  return (
    <Caja titulo={TITULO}>
      <Parrafo>{resumenDelCuadro(puntos)} El escrito los sigue y te avisa si alguno queda sin contestar.</Parrafo>
      {preguntas.length > 0 ? (
        <View style={{ gap: 14 }}>
          <Parrafo tinta={semaforo.amarillo.texto}>
            {preguntas.length === 1 ? 'Antes de redactar, contestá esta pregunta.' : `Antes de redactar, contestá estas ${preguntas.length} preguntas.`} Cada una ya trae la respuesta para el sí y para el no. No usan IA. Lo que no contestes queda para completar en el escrito.
          </Parrafo>
          {preguntas.map((x) => (
            <PreguntaDelPunto key={x.id} x={x} onElegir={(e) => onCambios(conEleccion(cuadro, guardado.cambios, x.id, e))} />
          ))}
        </View>
      ) : null}
      {porConfirmar > 0 ? <Parrafo tinta={semaforo.amarillo.texto}>{porConfirmar === 1 ? 'Hay 1 punto con algo para confirmar.' : `Hay ${porConfirmar} puntos con algo para confirmar.`}</Parrafo> : null}
      {cuadro.sueltos.length > 0 ? (
        <Parrafo tinta={semaforo.amarillo.texto}>{cuadro.sueltos.length === 1 ? 'Una parte de la demanda no quedó en ningún punto.' : `${cuadro.sueltos.length} partes de la demanda no quedaron en ningún punto.`}</Parrafo>
      ) : null}
      {cuadroViejo(guardado, p) ? <Parrafo tinta={semaforo.amarillo.texto}>El análisis cambió después de armarlo. Si cambiaron las defensas, armalo de nuevo.</Parrafo> : null}
      <View style={estilos.fila}>
        <Boton titulo="Ver el cuadro" chico variante="secundario" onPress={() => setAbierto(true)} />
        <Boton titulo="Armarlo de nuevo" chico variante="suave" onPress={() => setRehaciendo(true)} />
      </View>
      <Modal visible={abierto} animationType="slide" onRequestClose={() => setAbierto(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: color.fondo }}>
          <CuadroEntero cuadro={cuadro} cambios={guardado.cambios} fuentes={fuentes} onCambios={onCambios} onCerrar={() => setAbierto(false)} />
        </SafeAreaView>
      </Modal>
    </Caja>
  );
}

export function CuadroEntero({
  cuadro,
  cambios,
  fuentes,
  onCambios,
  onCerrar,
}: {
  cuadro: Cuadro;
  cambios: CambiosDelCuadro;
  fuentes: FuenteProblema[];
  onCambios: (cambios: CambiosDelCuadro) => Promise<boolean>;
  onCerrar: () => void;
}) {
  const ancha = useEscritorio();
  const [editando, setEditando] = useState<string | null>(null);
  const [verAparte, setVerAparte] = useState(false);
  const puntos = puntosDelCuadro(cuadro, cambios);
  return (
    <ScrollView contentContainerStyle={{ width: '100%', maxWidth: 1180, alignSelf: 'center', padding: ancha ? 28 : 16, gap: 16 }} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: 'row' }}>
        <Boton titulo="Volver al caso" variante="secundario" chico onPress={onCerrar} />
      </View>
      <View style={{ gap: 4 }}>
        <Text accessibilityRole="header" style={{ fontSize: ancha ? 28 : 24, lineHeight: ancha ? 35 : 30, fontWeight: '700', color: color.texto }}>
          {TITULO}
        </Text>
        <TextoSuave>{resumenDelCuadro(puntos)} Lo que está en amarillo es solo para vos: no va al escrito.</TextoSuave>
      </View>
      {cuadro.avisos.length > 0 ? (
        <Caja titulo="No se leyó toda la demanda" tono="amarillo">
          {cuadro.avisos.map((x) => (
            <Parrafo key={x} tinta={semaforo.amarillo.texto}>
              {x}
            </Parrafo>
          ))}
        </Caja>
      ) : null}
      {cuadro.sueltos.length > 0 ? (
        <Caja titulo="Partes de la demanda sin respuesta" detalle="No quedaron en ningún punto. Si alguna hay que contestarla, sumala en «Algo más» antes de redactar." tono="amarillo">
          {cuadro.sueltos.map((t, i) => (
            <Pasaje key={i} t={t} />
          ))}
        </Caja>
      ) : null}
      {(['decisivo', 'importante', 'menor'] as Peso[]).map((peso) => {
        const suyos = puntos.filter((x) => x.peso === peso);
        if (suyos.length === 0) return null;
        return (
          <View key={peso} style={{ gap: 12 }}>
            <Text accessibilityRole="header" style={{ fontSize: 20, lineHeight: 26, fontWeight: '700', color: color.texto }}>
              {TITULO_PESO[peso]} ({suyos.length})
            </Text>
            {suyos.map((x) => (
              <Punto
                key={x.id}
                x={x}
                numero={puntos.indexOf(x) + 1}
                ancha={ancha}
                fuentes={textoDeFuentes(cuadro, x.fuentes, fuentes)}
                editando={editando === x.id}
                onEditar={(si) => setEditando(si ? x.id : null)}
                onElegir={(e) => onCambios(conEleccion(cuadro, cambios, x.id, e))}
                onGuardar={async (nuevo) => {
                  if (await onCambios(conCambio(cuadro, cambios, x.id, nuevo))) setEditando(null);
                }}
              />
            ))}
          </View>
        );
      })}
      {cuadro.fallas.length > 0 ? (
        <Caja titulo="Lo que la demanda omite o contradice">
          {cuadro.fallas.map((f) => (
            <View key={f.que} style={{ gap: 2 }}>
              <Parrafo>
                <Negrita>{f.que}</Negrita>
                {f.pagina ? ` (pág. ${f.pagina})` : ''}
              </Parrafo>
              {f.sirve ? <Parrafo>{f.sirve}</Parrafo> : null}
            </View>
          ))}
        </Caja>
      ) : null}
      {cuadro.aparte.length > 0 ? (
        <Caja>
          <Parrafo>{cuadro.aparte.length === 1 ? 'Una parte de la demanda se dio por formal y no se contesta.' : `${cuadro.aparte.length} partes de la demanda se dieron por formales y no se contestan.`}</Parrafo>
          <BotonSuave texto={verAparte ? 'Ocultarlas' : 'Controlarlas'} onPress={() => setVerAparte(!verAparte)} />
          {verAparte ? cuadro.aparte.map((t, i) => <Pasaje key={i} t={t} motivo={t.motivo} />) : null}
        </Caja>
      ) : null}
      <TextoSuave>{LEYENDA_IA}</TextoSuave>
    </ScrollView>
  );
}

function Pasaje({ t, motivo }: { t: Tramo; motivo?: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Text selectable style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>
        «{t.texto}»
      </Text>
      {t.pagina || motivo ? <TextoSuave>{[t.pagina ? `Pág. ${t.pagina}` : '', motivo].filter(Boolean).join('. ')}</TextoSuave> : null}
    </View>
  );
}

/** Si el análisis cambió, la fuente se busca por su clave; la que ya no está se nombra igual y se avisa. */
function textoDeFuentes(cuadro: Cuadro, ids: string[], actuales: FuenteProblema[]): string {
  if (ids.length === 0) return 'ninguna del análisis lo sostiene';
  const nombres = ids.flatMap((id) => {
    const f = fuenteDelCuadro(cuadro, id, actuales);
    if (f) return nombreConFecha(f);
    const cita = cuadro.citadas?.find((c) => c.id === id)?.cita;
    return cita ? `${cita} (ya no está en el análisis)` : [];
  });
  return nombres.length > 0 ? nombres.join('; ') : 'cambiaron con el último análisis. Armá el cuadro de nuevo para verlas';
}

const TONO: Record<Postura, 'urgente' | 'ok' | 'primario'> = { niega: 'urgente', reconoce: 'ok', discute: 'primario' };

/** Lo que solo sabe el cliente: se elige y el punto toma la respuesta que ya está escrita. */
function PreguntaDelPunto({ x, onElegir }: { x: PuntoAMostrar; onElegir: (elegida: 'si' | 'no') => Promise<unknown> }) {
  const [guardando, setGuardando] = useState<'si' | 'no' | null>(null);
  if (!x.consulta) return null;
  const elegir = async (e: 'si' | 'no') => {
    setGuardando(e);
    await onElegir(e);
    setGuardando(null);
  };
  return (
    <View style={{ gap: 8 }}>
      <Text selectable style={{ fontSize: 17, lineHeight: 24, fontWeight: '700', color: color.texto }}>
        {x.consulta.texto}
      </Text>
      {(['si', 'no'] as const).map((e) => (
        <View key={e} style={{ gap: 6, padding: 12, borderRadius: radio.chico, borderWidth: 1, borderColor: color.borde }}>
          <Parrafo>
            <Negrita>
              {e === 'si' ? 'Si es que sí' : 'Si es que no'}, {NOMBRE_POSTURA[x.consulta![e].postura].toLowerCase()}:{' '}
            </Negrita>
            {x.consulta![e].respuesta}
          </Parrafo>
          <View style={{ flexDirection: 'row' }}>
            <Boton titulo={e === 'si' ? 'Sí' : 'No'} accesible={`${e === 'si' ? 'Sí' : 'No'}: ${x.consulta!.texto}`} variante="secundario" chico cargando={guardando === e} deshabilitado={!!guardando} onPress={() => elegir(e)} />
          </View>
        </View>
      ))}
    </View>
  );
}

function Punto({
  x,
  numero,
  ancha,
  fuentes,
  editando,
  onEditar,
  onElegir,
  onGuardar,
}: {
  x: PuntoAMostrar;
  numero: number;
  ancha: boolean;
  /** Las normas y fallos que la sostienen, ya escritos. */
  fuentes: string;
  editando: boolean;
  onEditar: (si: boolean) => void;
  onElegir: (elegida: 'si' | 'no' | null) => Promise<unknown>;
  onGuardar: (nuevo: { postura: Postura; respuesta: string }) => Promise<void>;
}) {
  const columna = { flex: ancha ? 1 : undefined, minWidth: 0, gap: 8, padding: 16 } as const;
  return (
    <View style={{ borderRadius: radio.medio, borderWidth: 1, borderColor: color.borde, backgroundColor: color.superficie, overflow: 'hidden' }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: color.linea }}>
        <Text selectable accessibilityRole="header" style={{ flexGrow: 1, flexShrink: 1, flexBasis: 200, fontSize: 17, lineHeight: 23, fontWeight: '700', color: color.texto }}>
          {numero}. {x.titulo}
        </Text>
        <Etiqueta texto={NOMBRE_POSTURA[x.postura]} tono={TONO[x.postura]} />
      </View>
      <View style={{ flexDirection: ancha ? 'row' : 'column' }}>
        <View style={[columna, { backgroundColor: color.fondo }]}>
          <TextoSuave>La demanda dice</TextoSuave>
          <Parrafo>{x.dice}</Parrafo>
          {x.cita ? (
            <Text selectable style={{ fontSize: 15, lineHeight: 22, color: color.textoSuave }}>
              «{x.cita}»{x.pagina ? ` (pág. ${x.pagina})` : ''}
            </Text>
          ) : x.pagina ? (
            <TextoSuave>Pág. {x.pagina}</TextoSuave>
          ) : null}
        </View>
        <View style={columna}>
          {editando ? (
            <Editar x={x} onCancelar={() => onEditar(false)} onGuardar={onGuardar} />
          ) : (
            <>
              {x.pendiente ? <PreguntaDelPunto x={x} onElegir={onElegir} /> : null}
              <TextoSuave>{x.pendiente ? 'Le contestamos, sin contar lo que falta que respondas' : x.elegida ? 'Le contestamos, según lo que respondiste' : x.corregido ? 'Le contestamos (lo corregiste vos)' : 'Le contestamos'}</TextoSuave>
              <Parrafo>{x.respuesta}</Parrafo>
              {x.prueba ? (
                <Parrafo>
                  <Negrita>Prueba: </Negrita>
                  {x.prueba}
                </Parrafo>
              ) : null}
              <Parrafo>
                <Negrita>Norma o fallo: </Negrita>
                {fuentes}
              </Parrafo>
              {x.confirmar || (x.norma_sin_fuente && (!x.corregido || x.elegida)) ? (
                <View style={{ gap: 4, padding: 12, borderRadius: radio.chico, borderWidth: 1, borderColor: semaforo.amarillo.borde, backgroundColor: semaforo.amarillo.fondo }}>
                  {x.confirmar ? (
                    <Parrafo tinta={semaforo.amarillo.texto}>
                      <Negrita>Solo para vos: </Negrita>
                      {x.confirmar}
                    </Parrafo>
                  ) : null}
                  {x.norma_sin_fuente && (!x.corregido || x.elegida) ? <Parrafo tinta={semaforo.amarillo.texto}>La respuesta nombra una norma que no está en el análisis ni en la demanda. Verificala o sacala.</Parrafo> : null}
                </View>
              ) : null}
              <View style={{ flexDirection: 'row' }}>
                <Boton titulo="Cambiar" accesible={`Cambiar la respuesta: ${x.titulo}`} variante="secundario" chico onPress={() => onEditar(true)} />
                {x.elegida ? <Boton titulo="Volver a la pregunta" accesible={`Volver a la pregunta: ${x.titulo}`} variante="suave" chico onPress={() => onElegir(null)} /> : null}
              </View>
            </>
          )}
        </View>
      </View>
    </View>
  );
}

function Editar({ x, onCancelar, onGuardar }: { x: PuntoAMostrar; onCancelar: () => void; onGuardar: (nuevo: { postura: Postura; respuesta: string }) => Promise<void> }) {
  const [postura, setPostura] = useState(x.postura);
  const [respuesta, setRespuesta] = useState(x.respuesta);
  const [guardando, setGuardando] = useState(false);
  return (
    <>
      <Selector etiqueta="¿Qué hacemos con este punto?" opciones={POSTURAS.map((v) => ({ valor: v, etiqueta: NOMBRE_POSTURA[v] }))} valor={postura} onCambio={(v) => v && setPostura(v)} />
      <Campo etiqueta="Qué le contestamos" value={respuesta} onChangeText={setRespuesta} multiline maxLength={LARGO_RESPUESTA} style={{ minHeight: 140 }} />
      <View style={estilos.fila}>
        <Boton
          titulo="Guardar"
          chico
          cargando={guardando}
          onPress={async () => {
            setGuardando(true);
            await onGuardar({ postura, respuesta });
            setGuardando(false);
          }}
        />
        <Boton titulo="Cancelar" variante="suave" chico onPress={onCancelar} />
      </View>
    </>
  );
}
