// Lo primero de Evaluar: las dos preguntas que pueden cambiar lo que conviene
// hacer. Al contestarlas se actualiza solo la conclusión, sin buscar de nuevo.
import { useRef, useState } from 'react';
import { Text, View } from 'react-native';

import { Item } from '@/components/secciones';
import { color } from '@/components/tema';
import { Boton, Campo, TextoSuave } from '@/components/ui';
import type { PreguntaDecisiva } from '@/lib/clases-preguntas';
import { guardarRespuestas } from '@/lib/datos';
import type { Problema, RespuestaProblema } from '@/lib/tipos';

import { Caja, Negrita, Parrafo } from './piezas';

export function Decisivas({
  p,
  preguntas,
  respuestas,
  actualizando,
  onActualizar,
  recargar,
  onError,
}: {
  p: Problema;
  preguntas: PreguntaDecisiva[];
  respuestas: RespuestaProblema[];
  actualizando: boolean;
  onActualizar: () => Promise<void>;
  recargar: () => Promise<void>;
  onError: (e: string | null) => void;
}) {
  const [textos, setTextos] = useState<Record<string, string>>({});
  /** Los guardados van de a uno: la conclusión se pide recién con todo guardado. */
  const cola = useRef<Promise<boolean>>(Promise.resolve(true));

  const de = (q: string) => respuestas.find((r) => r.pregunta === q);
  const textoDe = (q: string) => textos[q] ?? de(q)?.respuesta ?? '';
  const hayAlgo = preguntas.some((d) => !!de(d.pregunta) || !!textoDe(d.pregunta).trim());

  function guardar(d: PreguntaDecisiva, respuesta: string, sinDato = false): Promise<boolean> {
    cola.current = cola.current.then(async () => {
      try {
        await guardarRespuestas(p.id, [{ pregunta: d.pregunta, respuesta, origen: sinDato ? null : d.quien === 'cliente' ? 'cliente' : 'documento', ...(sinDato ? { sin_dato: true } : {}) }]);
        return true;
      } catch (e) {
        onError(e instanceof Error ? e.message : String(e));
        return false;
      }
    });
    return cola.current;
  }
  const cambio = (d: PreguntaDecisiva) => {
    const t = textoDe(d.pregunta).trim();
    return !!t && t !== (de(d.pregunta)?.respuesta ?? '').trim();
  };

  async function actualizar() {
    onError(null);
    const bien = await Promise.all([cola.current, ...preguntas.filter(cambio).map((d) => guardar(d, textoDe(d.pregunta).trim()))]);
    if (bien.every(Boolean)) await onActualizar();
  }

  return (
    <Caja
      titulo={preguntas.length === 1 ? 'La pregunta que puede cambiar la decisión' : 'Las dos preguntas que pueden cambiar la decisión'}
      detalle="Contestá la que sepas. La IA revisa lo que conviene hacer y te dice qué cambió."
      tono="elegido">
      {preguntas.map((d) => (
        <View key={d.pregunta} style={{ gap: 6 }}>
          <Text style={{ fontSize: 17, lineHeight: 24, fontWeight: '700', color: color.texto }}>{d.pregunta}</Text>
          {d.decide ? (
            <Parrafo>
              <Negrita>Qué cambia: </Negrita>
              {d.decide}
            </Parrafo>
          ) : null}
          <Campo
            etiqueta="Respuesta"
            accessibilityLabel={`Respuesta: ${d.pregunta}`}
            value={textoDe(d.pregunta)}
            onChangeText={(t) => setTextos({ ...textos, [d.pregunta]: t })}
            onBlur={async () => {
              if (cambio(d) && (await guardar(d, textoDe(d.pregunta).trim()))) await recargar();
            }}
            editable={!actualizando}
            multiline
            maxLength={5000}
            style={{ minHeight: 48 }}
          />
          {de(d.pregunta)?.sin_dato && !textoDe(d.pregunta).trim() ? (
            <TextoSuave>No se sabe</TextoSuave>
          ) : !textoDe(d.pregunta).trim() ? (
            <View style={{ flexDirection: 'row' }}>
              <Boton
                titulo="No se sabe"
                accesible={`No se sabe: ${d.pregunta}`}
                variante="texto"
                chico
                onPress={async () => {
                  if (await guardar(d, '', true)) await recargar();
                }}
              />
            </View>
          ) : null}
        </View>
      ))}
      <View style={{ flexDirection: 'row' }}>
        <Boton titulo="Actualizar la conclusión" cargando={actualizando} deshabilitado={!hayAlgo} onPress={actualizar} />
      </View>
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
