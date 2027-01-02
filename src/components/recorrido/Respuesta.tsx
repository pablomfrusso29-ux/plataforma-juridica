// Contestar una pregunta: se elige una opción o se escribe, y los avisos salen
// en el momento. Lo que no coincide con un papel no se corrige solo: quedan las
// dos versiones y el abogado decide en la revisión.
import { Text, View } from 'react-native';

import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Selector, TextoSuave, estilos } from '@/components/ui';
import { anotarDuda, controlarRespuesta, type ControlDeRespuesta } from '@/lib/datos';
import { esPreguntaDeGastos, hayDetalle, partirGastos } from '@/lib/gastos-del-hijo';
import type { RespuestaProblema } from '@/lib/tipos';

import type { OpcionDeRespuesta } from '../../../supabase/functions/_shared/preguntas';
import { NO_CONTESTA, partirRespuesta, unirRespuesta } from '../../../supabase/functions/_shared/revision';

import { RespuestaDeGastos } from './GastosPorRubro';
import { Negrita, Parrafo } from './piezas';

const NO_SE_SABE = 'No se sabe';

/** Lo que se anota al elegir una opción que no coincide con un papel. */
export const dudaDeLaOpcion = (respuesta: string, opciones: OpcionDeRespuesta[]) => partirRespuesta(respuesta, opciones).opcion?.choca.slice(0, 500) || null;

/** Controla lo escrito y anota lo que encuentra. Null si no hay nada para avisar. Una opción sola no usa IA: sus avisos ya están. */
export async function controlar(problemaId: string, pregunta: string, respuesta: string, opciones: OpcionDeRespuesta[]): Promise<ControlDeRespuesta | null> {
  const { opcion, detalle } = partirRespuesta(respuesta, opciones);
  if (opcion && !detalle.trim()) return null;
  // Los rubros, sin nada más escrito, contestan la pregunta: no hay qué controlar.
  const gastos = esPreguntaDeGastos(pregunta) ? partirGastos(respuesta) : null;
  if (gastos && hayDetalle(gastos.detalle) && !gastos.resto.trim()) return null;
  try {
    const c = await controlarRespuesta(problemaId, { pregunta, respuesta });
    // Con una opción elegida, ya contestó: el detalle puede hablar de otra cosa.
    const duda = !c ? null : !c.contesta && !opcion ? NO_CONTESTA : c.choca && !opcion?.choca ? c.choca : null;
    if (!c || !duda) return null;
    await anotarDuda(problemaId, { pregunta, respuesta }, duda);
    return c;
  } catch {
    // La respuesta ya está guardada.
    return null;
  }
}

export function CampoDeRespuesta({
  pregunta,
  porque,
  queCambia,
  opciones,
  valor,
  sinDato,
  editable = true,
  grande,
  onValor,
  onListo,
  onSinDato,
}: {
  pregunta: string;
  /** Qué dicen los papeles y qué falta. */
  porque?: string;
  queCambia?: string | null;
  opciones: OpcionDeRespuesta[];
  valor: string;
  sinDato: boolean;
  editable?: boolean;
  grande?: boolean;
  onValor: (t: string) => void;
  /** Al elegir una opción o al salir del campo. */
  onListo: (t: string) => void;
  onSinDato: () => void;
}) {
  const { opcion, detalle } = partirRespuesta(valor, opciones);
  const conOpciones = opciones.length > 0;
  const porRubro = !conOpciones && esPreguntaDeGastos(pregunta);
  const cabeza = conOpciones || grande || porRubro;
  return (
    <View style={{ gap: 6 }}>
      {cabeza ? <Text style={grande ? { fontSize: 17, lineHeight: 24, fontWeight: '700', color: color.texto } : { fontSize: 15, lineHeight: 21, fontWeight: '600', color: color.texto }}>{pregunta}</Text> : null}
      {queCambia ? (
        <Parrafo>
          <Negrita>Qué cambia: </Negrita>
          {queCambia}
        </Parrafo>
      ) : null}
      {cabeza && porque ? <TextoSuave>{porque}</TextoSuave> : null}
      {conOpciones ? (
        <View role="radiogroup" aria-label={pregunta}>
          <Selector
            opciones={[...opciones.map((o) => o.texto), NO_SE_SABE].map((t) => ({ valor: t, etiqueta: t }))}
            valor={opcion?.texto ?? (sinDato ? NO_SE_SABE : null)}
            onCambio={(v) => {
              if (!v || !editable) return;
              if (v === NO_SE_SABE) {
                onValor('');
                return onSinDato();
              }
              const t = unirRespuesta(v, detalle);
              onValor(t);
              onListo(t);
            }}
          />
        </View>
      ) : null}
      {porRubro ? <RespuestaDeGastos pregunta={pregunta} valor={valor} editable={editable} onValor={onValor} onListo={onListo} /> : <Campo
        etiqueta={conOpciones ? 'Detalle (opcional)' : grande ? 'Respuesta' : pregunta}
        accessibilityLabel={conOpciones ? `Detalle: ${pregunta}` : grande ? `Respuesta: ${pregunta}` : pregunta}
        value={detalle}
        onChangeText={(t) => onValor(unirRespuesta(opcion?.texto ?? null, t))}
        onBlur={() => onListo(valor)}
        editable={editable}
        multiline
        maxLength={4800}
        style={{ minHeight: 48 }}
      />}
      {!cabeza && porque ? <TextoSuave>{porque}</TextoSuave> : null}
    </View>
  );
}

export function AvisosDeRespuesta({
  respuesta,
  opciones,
  otra,
  ocupado,
  onPasar,
  onDejar,
}: {
  respuesta: Pick<RespuestaProblema, 'respuesta' | 'duda' | 'sin_dato'>;
  opciones: OpcionDeRespuesta[];
  /** La pregunta sin contestar a la que parece corresponder. */
  otra?: string | null;
  ocupado?: boolean;
  onPasar?: (otra: string) => void;
  onDejar: () => void;
}) {
  const { duda } = respuesta;
  if (duda === NO_CONTESTA) {
    return (
      <View style={{ gap: 6 }}>
        <Aviso texto={otra ? `Esto no contesta la pregunta. Parece ser la respuesta de «${otra}»` : 'Esto no parece contestar la pregunta. Si la dejás así, te la muestro en la revisión.'} />
        <View style={estilos.fila}>
          {otra && onPasar ? <Boton titulo="Pasarla a esa pregunta" variante="secundario" chico deshabilitado={ocupado} onPress={() => onPasar(otra)} /> : null}
          <Boton titulo="Está bien así" variante="suave" chico deshabilitado={ocupado} onPress={onDejar} />
        </View>
      </View>
    );
  }
  if (duda) return <Aviso texto={`Para mirar: ${duda.replace(/\.$/, '')}. Guardo las dos cosas y lo decidís en la revisión, antes del escrito.`} />;
  if (!respuesta.sin_dato && partirRespuesta(respuesta.respuesta, opciones).opcion?.perjudica) return <Aviso texto="Puede perjudicar al cliente. No lo reconozco en el escrito sin que vos lo confirmes en la revisión." />;
  return null;
}
