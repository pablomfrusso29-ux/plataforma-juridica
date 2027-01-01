// Paso 3: qué hay que reunir, separado en lo que trae el cliente y lo que
// consigue el abogado, con el mensaje para pedirlo todo junto.
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Item } from '@/components/secciones';
import { color } from '@/components/tema';
import { Boton, Etiqueta, TextoSuave } from '@/components/ui';
import { gruposDePreguntas } from '@/lib/clases-preguntas';
import { guardarDocumentosRecibidos } from '@/lib/datos';
import { fechaDeInstante, formatoCorto } from '@/lib/fechas';
import { documentosDelProblema, loConsigueElAbogado } from '@/lib/recorrido';
import type { EstadoFaltaSaber } from '@/lib/respuestas';
import type { Problema } from '@/lib/tipos';

import { Seccion } from './Guia';
import { Caja, Negrita, Parrafo } from './piezas';
import { ControlDelAbogado, PreguntasDePapeles } from './Preguntas';

export function Reunir({
  p,
  saber,
  accion,
  onPedir,
  onContesto,
  onVerPreguntas,
  onSubirPapel,
  recargar,
  onError,
}: {
  p: Problema;
  saber: EstadoFaltaSaber | null;
  accion: (f: () => Promise<unknown>) => Promise<unknown>;
  onPedir: () => void;
  onContesto: () => void;
  onVerPreguntas: () => void;
  onSubirPapel: () => void;
  recargar: () => Promise<void>;
  onError: (e: string) => void;
}) {
  const [guardando, setGuardando] = useState<string | null>(null);
  const { tiene, aPedir, nota } = documentosDelProblema(p.documentos);
  const ya = new Set(p.documentos_recibidos ?? []);
  const listas = [
    { titulo: 'Lo trae el cliente', docs: aPedir.filter((d) => !loConsigueElAbogado(d)) },
    { titulo: 'Lo conseguís vos', docs: aPedir.filter(loConsigueElAbogado) },
  ].filter((l) => l.docs.length > 0);
  // En el mensaje van las que sabe el cliente.
  const preguntas = saber ? gruposDePreguntas(p).cliente.filter((x) => saber.pendientes.includes(x.pregunta)).length : 0;

  async function alternar(d: string) {
    setGuardando(d);
    // Solo se guardan los que siguen en la lista.
    await accion(() => guardarDocumentosRecibidos(p.id, aPedir.filter((x) => (x === d ? !ya.has(x) : ya.has(x)))));
    setGuardando(null);
  }

  return (
    <>
      <Seccion de="marcar">
      {listas.length === 0 ? (
        <Caja titulo="Documentos">
          <TextoSuave>{nota ?? 'No surgió ningún documento para pedir.'}</TextoSuave>
        </Caja>
      ) : null}
      {listas.map((l) => (
        <Caja key={l.titulo} titulo={l.titulo}>
          {l.docs.map((d) => (
            <Item key={d}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, columnGap: 14 }}>
                <Text style={{ flexGrow: 1, flexShrink: 1, flexBasis: 220, fontSize: 16, lineHeight: 23, color: ya.has(d) ? color.textoSuave : color.texto }}>{d}</Text>
                <View>
                  <Etiqueta texto={ya.has(d) ? 'Lo tenés' : 'Falta'} tono={ya.has(d) ? 'ok' : 'urgente'} />
                </View>
                <Boton
                  titulo={ya.has(d) ? 'Deshacer' : 'Ya lo tengo'}
                  accesible={`${ya.has(d) ? 'Deshacer' : 'Ya lo tengo'}: ${d}`}
                  variante={ya.has(d) ? 'suave' : 'secundario'}
                  chico
                  cargando={guardando === d}
                  deshabilitado={!!guardando}
                  onPress={() => alternar(d)}
                />
              </View>
            </Item>
          ))}
        </Caja>
      ))}
      </Seccion>
      {tiene || (nota && listas.length > 0) ? (
        <Caja>
          {tiene ? (
            <Parrafo>
              <Negrita>Dice que ya tiene: </Negrita>
              {tiene}
            </Parrafo>
          ) : null}
          {nota && listas.length > 0 ? <TextoSuave>{nota}</TextoSuave> : null}
        </Caja>
      ) : null}
      {saber ? <PreguntasDePapeles p={p} estado={saber} onSubir={onSubirPapel} recargar={recargar} onError={onError} /> : null}
      {saber ? <ControlDelAbogado p={p} estado={saber} recargar={recargar} onError={onError} /> : null}
      <Seccion de="pedir">
      <Caja
        titulo="Mensaje para el cliente"
        detalle={
          p.mensaje_cliente_at
            ? `Se lo mandaste el ${formatoCorto(fechaDeInstante(p.mensaje_cliente_at))}. Cuando te conteste, pegá el mensaje o subí el audio.`
            : `Junta los documentos${preguntas ? ` y ${preguntas === 1 ? 'la pregunta que quedó' : `las ${preguntas} preguntas que quedaron`} sin responder` : ''}. Lo revisás antes de mandarlo.`
        }>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {p.mensaje_cliente_at ? <Boton titulo="Ya me contestó" chico onPress={onContesto} /> : null}
          {p.mensaje_cliente_at ? <Boton titulo="Mandarle otro" variante="secundario" chico onPress={onPedir} /> : null}
          {preguntas ? <Boton titulo="Ver las preguntas" variante="suave" chico onPress={onVerPreguntas} /> : null}
        </View>
      </Caja>
      </Seccion>
    </>
  );
}
