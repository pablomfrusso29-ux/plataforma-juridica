// Lo primero de Evaluar: lo que falta saber, para contestarlo todo de una vez.
// Arriba van las dos que pueden cambiar lo que conviene hacer. Cada respuesta se
// guarda sola y sin IA; la conclusión se actualiza una vez, con todas juntas.
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { Item } from '@/components/secciones';
import { Boton, TextoSuave } from '@/components/ui';
import type { PreguntaDecisiva } from '@/lib/clases-preguntas';
import { anotarDuda, guardarRespuestas } from '@/lib/datos';
import { esperaALaConclusion } from '@/lib/respuestas';
import type { Problema, RespuestaProblema } from '@/lib/tipos';

import type { DefensaDelCaso } from '../../../supabase/functions/_shared/defensas';
import { claseDe, opcionesDe } from '../../../supabase/functions/_shared/preguntas';

import { DecidirDefensa } from './Defensas';
import { Caja, Parrafo } from './piezas';
import { AvisosDeRespuesta, CampoDeRespuesta, controlar, dudaDeLaOpcion } from './Respuesta';

export function Decisivas({
  p,
  decisivas,
  otras,
  porDecidir,
  onDecidirDefensa,
  respuestas,
  sinUsar,
  actualizando,
  onActualizar,
  onContarTodo,
  recargar,
  onError,
}: {
  p: Problema;
  decisivas: PreguntaDecisiva[];
  otras: PreguntaDecisiva[];
  /** Defensas que admiten deber algo. Elegir no usa IA: el escrito sigue lo elegido. */
  porDecidir: DefensaDelCaso[];
  onDecidirDefensa: (titulo: string, va: boolean) => Promise<unknown>;
  respuestas: RespuestaProblema[];
  /** Las guardadas que la conclusión no usó, también las que llegaron por otro lado. */
  sinUsar: number;
  actualizando: boolean;
  onActualizar: () => Promise<void>;
  onContarTodo: () => void;
  recargar: () => Promise<void>;
  onError: (e: string | null) => void;
}) {
  const [textos, setTextos] = useState<Record<string, string>>({});
  const [verOtras, setVerOtras] = useState(false);
  /** Los guardados van de a uno: la conclusión se pide recién con todo guardado. */
  const cola = useRef<Promise<boolean>>(Promise.resolve(true));

  const opcionesDeEsta = (q: string) => opcionesDe(p.clases_preguntas ?? [], q);
  const todas = [...decisivas, ...otras];
  const de = (q: string) => respuestas.find((r) => r.pregunta === q);
  const textoDe = (q: string) => textos[q] ?? de(q)?.respuesta ?? '';
  const cambio = (d: PreguntaDecisiva) => {
    const t = textoDe(d.pregunta).trim();
    return !!t && t !== (de(d.pregunta)?.respuesta ?? '').trim();
  };
  const sinGuardar = todas.filter((d) => {
    const r = de(d.pregunta);
    return cambio(d) && !(r && esperaALaConclusion(r));
  }).length;
  const listas = sinUsar + sinGuardar;

  function guardar(d: PreguntaDecisiva, respuesta: string, sinDato = false): Promise<boolean> {
    cola.current = cola.current.then(async () => {
      try {
        await guardarRespuestas(p.id, [{ pregunta: d.pregunta, respuesta, // Es la palabra de quien contesta: decir que sale de un documento haría que el escrito lo ofrezca como prueba.
        origen: sinDato ? null : 'cliente', ...(sinDato ? { sin_dato: true } : { duda: dudaDeLaOpcion(respuesta, opcionesDeEsta(d.pregunta)) }) }]);
        return true;
      } catch (e) {
        onError(e instanceof Error ? e.message : String(e));
        return false;
      }
    });
    return cola.current;
  }

  async function actualizar() {
    onError(null);
    const bien = await Promise.all([cola.current, ...todas.filter(cambio).map((d) => guardar(d, textoDe(d.pregunta).trim()))]);
    if (bien.every(Boolean)) await onActualizar();
  }

  /** Guarda y después controla lo escrito, sin frenar lo demás. */
  async function contestar(d: PreguntaDecisiva, t: string) {
    const respuesta = t.trim();
    if (!respuesta || respuesta === (de(d.pregunta)?.respuesta ?? '').trim() || !(await guardar(d, respuesta))) return;
    await recargar();
    if (await controlar(p.id, d.pregunta, respuesta, opcionesDeEsta(d.pregunta))) await recargar();
  }

  const pregunta = (d: PreguntaDecisiva) => {
    const r = de(d.pregunta);
    const opciones = opcionesDeEsta(d.pregunta);
    const vacia = !textoDe(d.pregunta).trim();
    return (
      <View key={d.pregunta} style={{ gap: 6 }}>
        <CampoDeRespuesta
          grande
          pregunta={d.pregunta}
          porque={claseDe(p.clases_preguntas ?? [], d.pregunta)?.porque}
          queCambia={d.decide}
          opciones={opciones}
          valor={textoDe(d.pregunta)}
          sinDato={vacia && !!r?.sin_dato}
          editable={!actualizando}
          onValor={(t) => setTextos((ya) => ({ ...ya, [d.pregunta]: t }))}
          onListo={(t) => contestar(d, t)}
          onSinDato={async () => {
            if (await guardar(d, '', true)) await recargar();
          }}
        />
        {r && !cambio(d) ? (
          <AvisosDeRespuesta
            respuesta={r}
            opciones={opciones}
            onDejar={async () => {
              await anotarDuda(p.id, { pregunta: d.pregunta, respuesta: r.respuesta }, null).catch((e) => onError(e instanceof Error ? e.message : String(e)));
              await recargar();
            }}
          />
        ) : null}
        {!vacia || opciones.length ? null : r?.sin_dato ? (
          <TextoSuave>No se sabe</TextoSuave>
        ) : (
          <View style={{ flexDirection: 'row' }}>
            <Boton
              titulo="No se sabe"
              accesible={`No se sabe: ${d.pregunta}`}
              variante="suave"
              chico
              onPress={async () => {
                if (await guardar(d, '', true)) await recargar();
              }}
            />
          </View>
        )}
      </View>
    );
  };

  const hayParaActualizar = todas.length > 0 || sinUsar > 0;
  const titulo =
    decisivas.length === 1
      ? 'La pregunta que puede cambiar la decisión'
      : decisivas.length > 1
        ? 'Las dos preguntas que pueden cambiar la decisión'
        : otras.length > 0
          ? 'Lo que falta saber'
          : hayParaActualizar
            ? 'Hay datos nuevos para la conclusión'
            : 'Antes de redactar, decidí esto';
  const cuantas = otras.length === 1 ? 'la otra pregunta' : `las otras ${otras.length} preguntas`;

  return (
    <Caja
      titulo={titulo}
      detalle={todas.length > 0 ? 'Contestá todas las que sepas y actualizá una sola vez, al final. Se guardan solas; la IA se usa recién con el botón.' : hayParaActualizar ? 'Llegaron después del análisis.' : 'El escrito sigue lo que elijas.'}
      tono="elegido">
      {porDecidir.map((d) => (
        <DecidirDefensa key={d.titulo} defensa={d} onDecidir={onDecidirDefensa} />
      ))}
      {decisivas.map(pregunta)}
      {otras.length > 0 ? (
        <View style={{ flexDirection: 'row' }}>
          <Boton
            titulo={decisivas.length > 0 ? `${verOtras ? '▾ Cerrar' : '▸ Contestar también'} ${cuantas}` : `${verOtras ? '▾ Cerrar' : '▸ Contestar'} ${otras.length === 1 ? 'la pregunta' : `las ${otras.length} preguntas`}`}
            variante="suave"
            chico
            onPress={() => setVerOtras(!verOtras)}
          />
        </View>
      ) : null}
      {verOtras ? otras.map(pregunta) : null}
      {todas.length > 1 ? (
        <View style={{ flexDirection: 'row' }}>
          <Boton titulo="Contestar todas con un audio o un texto" variante="secundario" chico deshabilitado={actualizando} onPress={onContarTodo} />
        </View>
      ) : null}
      {hayParaActualizar ? (
        <View style={{ flexDirection: 'row' }}>
          <Boton titulo={listas > 1 ? `Actualizar con las ${listas} respuestas` : 'Actualizar la conclusión'} variante="secundario" cargando={actualizando} deshabilitado={listas === 0} onPress={actualizar} />
        </View>
      ) : null}
      {actualizando ? <TextoSuave>Revisando la conclusión con tus respuestas. Suele tardar alrededor de un minuto.</TextoSuave> : null}
    </Caja>
  );
}

/** Qué cambió en la conclusión con cada respuesta: va arriba de todo. */
export function QueCambio({ cambios }: { cambios: Problema['cambios'] }) {
  if (!cambios?.length) return null;
  return (
    <Caja titulo="Qué cambió con lo que respondiste" tono="elegido">
      {cambios.map((c, i) => (
        <Item key={i}>
          <Parrafo>{c.cambio}</Parrafo>
          <TextoSuave>
            {c.pregunta ? `${c.pregunta} ` : ''}
            {c.respuesta || 'No se pudo saber.'}
          </TextoSuave>
        </Item>
      ))}
    </Caja>
  );
}
