// Lo que falta saber, separado por quién lo contesta: el cliente en la
// entrevista (paso 1), y los papeles y el control del abogado al reunir (paso 3).
import { useState } from 'react';
import { View } from 'react-native';

import { color } from '@/components/tema';
import { Boton, Etiqueta, TextoSuave } from '@/components/ui';
import { separarPreguntas } from '@/lib/caso';
import { gruposDePreguntas, type PreguntaDeGrupo, type QuienContesta } from '@/lib/clases-preguntas';
import { anotarDuda, borrarRespuesta, guardarAveriguadas, guardarRespuestas } from '@/lib/datos';
import type { EstadoFaltaSaber } from '@/lib/respuestas';
import type { Problema, RespuestaProblema } from '@/lib/tipos';

import { claseDe, opcionesDe } from '../../../supabase/functions/_shared/preguntas';

import { Caja } from './piezas';
import { AvisosDeRespuesta, CampoDeRespuesta, controlar, dudaDeLaOpcion } from './Respuesta';

type ParaGuardar = { recargar: () => Promise<void>; onError: (e: string) => void };

const pendientesDe = (lista: PreguntaDeGrupo[], estado: EstadoFaltaSaber) => lista.filter((x) => estado.pendientes.includes(x.pregunta)).length;
const faltan = (n: number) => (n === 0 ? 'todo listo' : n === 1 ? 'falta 1' : `faltan ${n}`);

/** Las preguntas que el relato no respondió. Se guardan al salir de cada campo. */
export function LoQueFaltaPreguntar({
  problemas,
  estadoDe,
  onContarTodo,
  ...guardar
}: ParaGuardar & {
  problemas: Problema[];
  estadoDe: (p: Problema) => EstadoFaltaSaber | null;
  onContarTodo: (p: Problema) => void;
}) {
  return problemas.map((p) => {
    const estado = estadoDe(p);
    if (!estado || estado.total + estado.sueltas.length === 0) return null;
    const { cliente, papel, abogado } = gruposDePreguntas(p);
    const claves = cliente.filter((x) => x.clave);
    // Sin ninguna marcada como clave (un caso anterior, por ejemplo) van todas a la vista.
    const aLaVista = claves.length ? claves : cliente;
    const resto = claves.length ? cliente.filter((x) => !x.clave) : [];
    const lista = { p, estado, ...guardar };
    return (
      <Caja
        key={p.id}
        titulo={problemas.length > 1 ? `Para preguntar: ${p.titulo}` : 'Lo que falta preguntar'}
        detalle={`${cliente.length - pendientesDe(cliente, estado)} de ${cliente.length} respondidas. Lo que ya estaba en el relato no se vuelve a preguntar.`}>
        <Lista {...lista} preguntas={aLaVista} quien="cliente" />
        <Plegado titulo="Otras preguntas para el cliente" preguntas={resto} {...lista} quien="cliente" />
        <Plegado titulo="Salen de un papel" ayuda="No hace falta preguntarlas: en el paso 3, Reunir, subís el papel y la IA lo lee." preguntas={papel} {...lista} quien="papel" />
        <Plegado titulo="Para controlar vos" ayuda="También las tenés en el paso 3, Reunir." preguntas={abogado} {...lista} quien="abogado" />
        <View style={{ flexDirection: 'row' }}>
          <Boton titulo="Contestar todas con un audio o un texto" variante="secundario" chico onPress={() => onContarTodo(p)} />
        </View>
      </Caja>
    );
  });
}

/** En el paso 3: lo que se contesta leyendo un papel. */
export function PreguntasDePapeles({ p, estado, onSubir, ...guardar }: ParaGuardar & { p: Problema; estado: EstadoFaltaSaber; onSubir: () => void }) {
  const { papel } = gruposDePreguntas(p);
  if (papel.length === 0) return null;
  return (
    <Caja titulo="Lo que sale de esos papeles" detalle={`Subí el papel y la IA busca estas respuestas; vos las confirmás. ${mayuscula(faltan(pendientesDe(papel, estado)))}.`}>
      <View style={{ flexDirection: 'row' }}>
        <Boton titulo="Subir un papel" chico onPress={onSubir} />
      </View>
      <Lista p={p} estado={estado} preguntas={papel} quien="papel" {...guardar} />
    </Caja>
  );
}

/** En el paso 3: lo que verifica el abogado. */
export function ControlDelAbogado({ p, estado, ...guardar }: ParaGuardar & { p: Problema; estado: EstadoFaltaSaber }) {
  const { abogado } = gruposDePreguntas(p);
  if (abogado.length === 0) return null;
  return (
    <Caja titulo="Para controlar vos" detalle={`No hace falta preguntárselo al cliente. ${mayuscula(faltan(pendientesDe(abogado, estado)))}.`}>
      <Lista p={p} estado={estado} preguntas={abogado} quien="abogado" {...guardar} />
    </Caja>
  );
}

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

type ParaListar = ParaGuardar & { p: Problema; estado: EstadoFaltaSaber; preguntas: PreguntaDeGrupo[]; quien: QuienContesta };

function Plegado({ titulo, ayuda, ...lista }: ParaListar & { titulo: string; ayuda?: string }) {
  const [abierto, setAbierto] = useState(false);
  if (lista.preguntas.length === 0) return null;
  return (
    <View style={{ gap: 12, borderTopWidth: 1, borderTopColor: color.linea, paddingTop: 8 }}>
      <View style={{ flexDirection: 'row' }}>
        <Boton
          titulo={`${abierto ? '▾' : '▸'} ${titulo}: ${lista.preguntas.length} (${faltan(pendientesDe(lista.preguntas, lista.estado))})`}
          accesible={`${abierto ? 'Cerrar' : 'Ver'} ${titulo}, ${lista.preguntas.length}`}
          variante="suave"
          chico
          onPress={() => setAbierto(!abierto)}
        />
      </View>
      {abierto && ayuda ? <TextoSuave>{ayuda}</TextoSuave> : null}
      {abierto ? <Lista {...lista} /> : null}
    </View>
  );
}

/** Siempre en el mismo orden: al contestar una, las demás no se mueven. */
function Lista({ p, estado, preguntas, quien, recargar, onError }: ParaListar) {
  return preguntas.map(({ pregunta, clave }) => {
    const r = estado.respondidas.find((x) => x.pregunta === pregunta);
    return (
      <Pregunta
        key={pregunta}
        p={p}
        pregunta={pregunta}
        clave={clave}
        quien={quien}
        guardada={r?.respuesta ?? null}
        tildada={!!r && !r.respuesta}
        pendientes={estado.pendientes}
        recargar={recargar}
        onError={onError}
      />
    );
  });
}

function Pregunta({
  p,
  pregunta,
  clave,
  quien,
  guardada,
  tildada,
  pendientes,
  recargar,
  onError,
}: ParaGuardar & {
  p: Problema;
  pregunta: string;
  clave: boolean;
  quien: QuienContesta;
  guardada: RespuestaProblema | null;
  /** Dada por averiguada, sin escribir la respuesta. */
  tildada: boolean;
  /** Las que siguen sin contestar: a una de estas se puede pasar lo escrito. */
  pendientes: string[];
}) {
  const inicial = guardada?.respuesta ?? '';
  /** No se pudo saber: queda dicho, y se puede contestar después. */
  const sinDato = !!guardada?.sin_dato;
  const [texto, setTexto] = useState(inicial);
  const [vista, setVista] = useState(inicial);
  const [guardando, setGuardando] = useState(false);
  const [otra, setOtra] = useState<string | null>(null);
  // Si cambió por otro lado (se la pasó desde otra pregunta), se muestra; lo que se está escribiendo no se pisa.
  if (inicial !== vista) {
    setVista(inicial);
    if (texto.trim() === vista.trim()) setTexto(inicial);
  }
  const clases = p.clases_preguntas ?? [];
  const opciones = opcionesDe(clases, pregunta);
  const porque = claseDe(clases, pregunta)?.porque;

  async function guardar(f: () => Promise<unknown>) {
    setGuardando(true);
    try {
      await f();
      await recargar();
    } catch (e) {
      onError(e instanceof Error ? e.message : String(e));
    } finally {
      setGuardando(false);
    }
  }

  async function responder(respuesta: string) {
    setOtra(null);
    await guardar(() => guardarRespuestas(p.id, [{ pregunta, respuesta, origen: quien === 'cliente' ? 'cliente' : 'documento', duda: dudaDeLaOpcion(respuesta, opciones) }]));
    // Después de guardar y sin frenar: lo que vuelva se muestra debajo.
    const c = await controlar(p.id, pregunta, respuesta, opciones);
    if (!c) return;
    setOtra(c.otra);
    await recargar();
  }
  const sinSaber = () => guardar(() => guardarRespuestas(p.id, [{ pregunta, respuesta: '', origen: null, sin_dato: true }]));
  const tildar = () =>
    // Solo se guardan las que siguen en la lista.
    guardar(() => guardarAveriguadas(p.id, separarPreguntas(p.preguntas).filter((x) => x === pregunta || p.preguntas_averiguadas?.includes(x))));
  const pasar = (destino: string) =>
    guardar(async () => {
      if (!guardada) return;
      await guardarRespuestas(p.id, [{ pregunta: destino, respuesta: guardada.respuesta, origen: guardada.origen }]);
      await borrarRespuesta(guardada.id);
      setTexto('');
      setOtra(null);
    });

  const estado = sinDato
    ? clave || opciones.some((o) => o.perjudica)
      ? 'No se sabe. Queda sin confirmar y lo decidís en la revisión, antes del escrito.'
      : quien === 'cliente'
        ? 'No lo sabe'
        : 'No se pudo saber'
    : tildada
      ? 'Controlado'
      : inicial
        ? 'Guardada'
        : null;
  const rapido = quien === 'abogado' ? { titulo: 'Ya lo controlé', f: tildar } : quien === 'cliente' && !opciones.length ? { titulo: 'No lo sabe', f: sinSaber } : null;

  return (
    <View style={{ gap: 6 }}>
      {clave ? (
        <View style={{ flexDirection: 'row' }}>
          <Etiqueta texto="Clave para el caso" tono="urgente" />
        </View>
      ) : null}
      <CampoDeRespuesta
        pregunta={pregunta}
        porque={porque}
        opciones={opciones}
        valor={texto}
        sinDato={sinDato && !texto.trim()}
        onValor={setTexto}
        onListo={(t) => {
          if (t.trim() && t.trim() !== inicial.trim()) responder(t.trim());
        }}
        onSinDato={sinSaber}
      />
      {texto.trim() === inicial.trim() && guardada ? (
        <AvisosDeRespuesta
          respuesta={guardada}
          opciones={opciones}
          otra={otra && pendientes.includes(otra) ? otra : null}
          ocupado={guardando}
          onPasar={pasar}
          onDejar={() => guardar(() => anotarDuda(p.id, { pregunta, respuesta: guardada.respuesta }, null))}
        />
      ) : null}
      {guardando ? (
        <TextoSuave>Guardando…</TextoSuave>
      ) : estado ? (
        <TextoSuave>{estado}</TextoSuave>
      ) : rapido && !texto.trim() ? (
        <View style={{ flexDirection: 'row' }}>
          <Boton titulo={rapido.titulo} accesible={`${rapido.titulo}: ${pregunta}`} variante="suave" chico onPress={rapido.f} />
        </View>
      ) : null}
    </View>
  );
}
