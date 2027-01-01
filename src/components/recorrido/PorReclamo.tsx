// «Evaluar» cuando el caso reúne varios reclamos: cómo combinarlos, los pasos que
// comparten y, en un recuadro por reclamo, lo que conviene hacer en ese.
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { PasosDeOpcion } from '@/components/PasosDeOpcion';
import { BotonSuave, Item } from '@/components/secciones';
import { color } from '@/components/tema';
import { Etiqueta, TextoSuave } from '@/components/ui';
import { loQueSigue, NOMBRE_CUANDO, type PasoAMostrar } from '@/lib/que-hacer';
import { COMO_SE_COMBINAN, escritoDelReclamo, plazosDelReclamo, type EstrategiaPorReclamo, type PasoConCuando } from '@/lib/reclamos';
import { buscarRedaccion } from '@/lib/redaccion';
import { huecosDelTablero } from '@/lib/tablero';
import type { Problema } from '@/lib/tipos';

import { avisosDelReclamo } from '../../../supabase/functions/_shared/control-de-reclamos';

import type { Camino } from './Evaluar';
import { Caja, Negrita, Parrafo } from './piezas';

type Acciones = { camino: Camino | null; onCamino: (c: Camino) => void; /** Para elegir entre los caminos de un paso. */ opcionesDe: (x: PasoAMostrar) => ReactNode };

export function PorReclamo({ p, separada, plazo, fondo, faltaEste, ...acciones }: { /** El botón «Falta este», al pie de cada reclamo. */ faltaEste: (reclamo: string) => ReactNode; p: Problema; separada: EstrategiaPorReclamo; /** El plazo del análisis, ya dibujado. */ plazo: ReactNode; /** Los plazos para iniciar cada reclamo. */ fondo: { reclamo: string; nodo: ReactNode }[] } & Acciones) {
  const { combinar, compartidos, reclamos, delPlazo } = separada;
  const nombres = reclamos.map((r) => r.nombre);
  const porDefecto = escritoDelReclamo(p);
  const huecos = huecosDelTablero(p);
  return (
    <>
      <Caja titulo="Cómo conviene combinar los reclamos" tono="elegido">
        {COMO_SE_COMBINAN.map(([clave, nombre]) =>
          combinar[clave] ? (
            <Parrafo key={clave}>
              <Negrita>{nombre}: </Negrita>
              {combinar[clave]}
            </Parrafo>
          ) : null,
        )}
        {delPlazo ? null : plazo}
        {plazosDelReclamo(fondo, null, nombres).map((f) => f.nodo)}
      </Caja>

      {compartidos.length > 0 ? (
        <Caja titulo="Pasos compartidos" detalle="Se hacen una sola vez y sirven para más de un reclamo.">
          {compartidos.map((x) => (
            <Item key={x.paso.paso}>
              <UnPaso x={x} deQuien={x.paso.reclamos} {...acciones} />
            </Item>
          ))}
        </Caja>
      ) : null}

      {reclamos.map((r) => {
        const suyos = plazosDelReclamo(fondo, r.nombre, nombres);
        return (
          <Caja key={r.nombre} titulo={r.nombre}>
            {r.conviene ? <Parrafo>{r.conviene}</Parrafo> : null}
            {delPlazo === r.nombre ? plazo : null}
            {suyos.map((f) => f.nodo)}
            {r.plazo && suyos.length === 0 ? (
              <Parrafo>
                <Negrita>Su plazo: </Negrita>
                {r.plazo}
              </Parrafo>
            ) : null}
            {avisosDelReclamo(huecos, r.nombre).map((a) => (
              <TextoSuave key={a}>{a}</TextoSuave>
            ))}
            {r.pasos.length > 0 ? <TextoSuave>Lo que conviene hacer ahora</TextoSuave> : null}
            {r.pasos.map((x, i) =>
              i === 0 ? (
                <View key={x.paso.paso} style={{ gap: 4 }}>
                  <UnPaso x={x} primero {...acciones} />
                </View>
              ) : (
                <Item key={x.paso.paso}>
                  <UnPaso x={x} {...acciones} />
                </Item>
              ),
            )}
            {r.compartidos.length > 0 ? (
              <Parrafo>
                <Negrita>{r.compartidos.length === 1 ? 'También lleva un paso compartido: ' : 'También lleva pasos compartidos: '}</Negrita>
                {r.compartidos.map((x) => loQueSigue(x.paso).paso).join('; ')}.
              </Parrafo>
            ) : null}
            {!r.tieneEscrito && porDefecto ? (
              <BotonSuave
                texto={`Preparar el escrito de este reclamo: ${buscarRedaccion(porDefecto)?.titulo}`}
                onPress={() => acciones.onCamino({ escrito: porDefecto, paso: `${buscarRedaccion(porDefecto)?.titulo}: ${r.nombre}`, reclamos: [r.nombre] })}
              />
            ) : null}
            {faltaEste(r.nombre)}
          </Caja>
        );
      })}
    </>
  );
}

function UnPaso({ x: { paso: x, cuando }, primero, deQuien, camino, onCamino, opcionesDe }: { x: PasoConCuando; primero?: boolean; deQuien?: string[] } & Acciones) {
  const { paso, detalle, pasos, escrito } = loQueSigue(x);
  const elegido = camino?.paso === paso;
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {cuando ? <Etiqueta texto={NOMBRE_CUANDO[cuando]} tono={cuando === 'ya' ? 'urgente' : 'neutro'} /> : null}
        {deQuien?.map((n) => <Etiqueta key={n} texto={n} tono="primario" />)}
        {elegido ? <Etiqueta texto="Es el que vas a preparar" tono="ok" /> : null}
      </View>
      <Text selectable style={{ fontSize: primero ? 19 : 16, lineHeight: primero ? 26 : 23, fontWeight: '700', color: color.texto }}>
        {paso}
      </Text>
      {detalle ? primero ? <Parrafo>{detalle}</Parrafo> : <Text selectable style={{ fontSize: 15, lineHeight: 22, color: color.textoSuave }}>{detalle}</Text> : null}
      <PasosDeOpcion pasos={pasos} />
      {x.opciones.length > 0 ? opcionesDe(x) : null}
      {escrito && !elegido && (x.opciones.length === 0 || x.elegida) ? (
        <BotonSuave texto={`Elegir este: ${buscarRedaccion(escrito)?.titulo ?? 'escrito'}`} onPress={() => onCamino({ escrito, paso, reclamos: x.reclamos })} />
      ) : null}
    </>
  );
}
