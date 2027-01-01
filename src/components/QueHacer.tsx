// Los pasos de «Qué hacer»: el más urgente destacado arriba, con sus fechas, y
// los demás en grupos según para cuándo son. Si el paso es una decisión, muestra
// lo que hay a favor y en contra de cada opción.
import { useState } from 'react';
import { Text, View } from 'react-native';

import { formatoLargo, hoyISO } from '@/lib/fechas';
import { fechasLimite, loQueSigue, ordenarQueHacer, type FechaLimite, type PasoAMostrar, yaAgendado } from '@/lib/que-hacer';
import { buscarRedaccion } from '@/lib/redaccion';
import type { EscritoProblema, OpcionDePaso, Problema } from '@/lib/tipos';

import { Icono } from '@/components/Icono';
import { PasosDeOpcion } from './PasosDeOpcion';
import { color, radio } from './tema';
import { Boton, Etiqueta, TextoSuave } from './ui';

/** Lo que hace falta para redactar escritos desde la estrategia. */
export type AccionesRedaccion = {
  escritos: EscritoProblema[];
  /** Abre la pantalla de redacción del tipo elegido (no consume IA hasta confirmar). */
  onRedactar: (tipo: string, paso: string | null) => void;
  onAbrir: (e: EscritoProblema) => void;
};

export type AccionesPasos = {
  /** Títulos ya agendados en el caso; null si el problema todavía no tiene caso. */
  agendados: string[] | null;
  /** Pasa el paso a «Tareas y plazos» del caso. */
  onAgendar: (x: PasoAMostrar) => Promise<void>;
  /** Guarda la opción elegida, o la quita con null. Null si la base no tiene la migración. */
  onElegir: ((paso: string, opcion: string | null) => Promise<void>) | null;
};

type Acciones = { redaccion?: AccionesRedaccion; acciones: AccionesPasos };

const fila = { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' } as const;

export function PasosQueHacer({ p, redaccion, acciones }: { p: Problema } & Acciones) {
  const hoy = hoyISO();
  const { primero, grupos, sinOrden } = ordenarQueHacer(p, hoy);
  // Una vez elegida la opción, ya no hace falta aclarar de cuál depende cada paso.
  const decidido = !!primero?.elegida || grupos.some((g) => g.pasos.some((x) => x.elegida));
  return (
    <View style={{ gap: 20 }}>
      {primero ? <Destacado x={primero} fechas={fechasLimite(p, hoy)} hoy={hoy} redaccion={redaccion} acciones={acciones} /> : null}
      {grupos.map((g) => (
        <View key={g.id} style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10 }}>
            <Text accessibilityRole="header" style={{ fontSize: 18, lineHeight: 26, fontWeight: '700', color: color.texto }}>
              {g.titulo}
            </Text>
            <TextoSuave chico>{g.nota}</TextoSuave>
          </View>
          {g.pasos.map((x) => (
            <Paso key={x.paso} x={x} conCondicion={!decidido} agendable={g.id === 'ya'} redaccion={redaccion} acciones={acciones} />
          ))}
        </View>
      ))}
      {sinOrden.length ? (
        <View style={{ gap: 10 }}>
          {sinOrden.map((x, i) => (
            <Paso key={i} x={x} numero={i + 1} agendable={false} redaccion={redaccion} acciones={acciones} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Destacado({ x, fechas, hoy, redaccion, acciones }: { x: PasoAMostrar; fechas: FechaLimite[]; hoy: string } & Acciones) {
  const { paso, detalle, pasos } = loQueSigue(x);
  return (
    <View style={{ borderWidth: 2, borderColor: color.urgenteFuerte, borderRadius: radio.medio, overflow: 'hidden' }}>
      <View style={{ backgroundColor: color.urgenteSuave, padding: 16, gap: 10 }}>
        <View style={fila}>
          <View style={{ backgroundColor: color.urgenteFuerte, borderRadius: radio.chico, paddingHorizontal: 8, paddingVertical: 3 }}>
            <Text style={{ fontSize: 14, lineHeight: 20, fontWeight: '700', color: '#FFFFFF' }}>Hacer ya</Text>
          </View>
          {x.decision && !x.elegida ? <Etiqueta texto="Decisión" tono="primario" /> : null}
        </View>
        <Text accessibilityRole="header" selectable style={{ fontSize: 21, lineHeight: 28, fontWeight: '700', color: color.texto }}>
          {paso}
        </Text>
        {fechas.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, columnGap: 16 }}>
            {fechas.map((f, i) => (
              <View key={f.fecha + f.origen} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 220 }}>
                <Text style={{ fontSize: i === 0 ? 17 : 15, lineHeight: 24, fontWeight: '700', color: color.urgente }}>
                  {f.fecha === hoy ? 'Vence hoy, ' : f.vencida ? 'Venció el ' : 'Vence el '}
                  {formatoLargo(f.fecha).toLowerCase()}
                </Text>
                <Text selectable style={{ fontSize: 14, lineHeight: 20, color: color.urgente }}>
                  {f.origen}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
      <View style={{ padding: 16, gap: 12 }}>
        {detalle ? (
          <Text selectable style={{ fontSize: 16, lineHeight: 23, color: color.texto }}>
            {detalle}
          </Text>
        ) : null}
        <PasosDeOpcion pasos={pasos} />
        <Decision x={x} acciones={acciones} />
        <Botones x={x} agendable principal redaccion={redaccion} acciones={acciones} />
        <Elegida x={x} acciones={acciones} />
      </View>
    </View>
  );
}

function Paso({
  x,
  numero,
  conCondicion,
  agendable,
  redaccion,
  acciones,
}: { x: PasoAMostrar; numero?: number; conCondicion?: boolean; agendable: boolean } & Acciones) {
  const { paso, detalle, pasos } = loQueSigue(x);
  const pendiente = x.decision && !x.elegida;
  const condicion = conCondicion ? x.solo_con : null;
  return (
    <View style={{ flexDirection: 'row', gap: 12, borderTopWidth: 1, borderTopColor: color.linea, paddingTop: 12 }}>
      {numero ? (
        <Text style={{ fontSize: 16, lineHeight: 23, color: color.textoSuave, fontWeight: '700', minWidth: 18 }}>{numero}</Text>
      ) : null}
      <View style={{ flex: 1, gap: 6 }}>
        {pendiente || condicion ? (
          <View style={fila}>
            {pendiente ? <Etiqueta texto="Decisión" tono="primario" /> : null}
            {condicion ? <Etiqueta texto={`Si elegís «${condicion}»`} /> : null}
          </View>
        ) : null}
        <Text selectable style={{ fontSize: 16, lineHeight: 23, fontWeight: numero ? '400' : '600', color: color.texto }}>
          {paso}
        </Text>
        {detalle ? (
          <Text selectable style={{ fontSize: 15, lineHeight: 22, color: color.textoSuave }}>
            {detalle}
          </Text>
        ) : null}
        <PasosDeOpcion pasos={pasos} />
        <Decision x={x} acciones={acciones} />
        <Botones x={x} agendable={agendable} redaccion={redaccion} acciones={acciones} />
        <Elegida x={x} acciones={acciones} />
      </View>
    </View>
  );
}

/** Las opciones con lo que hay a favor y en contra, mientras no se eligió ninguna. */
function Decision({ x, acciones }: { x: PasoAMostrar; acciones: AccionesPasos }) {
  const [guardando, setGuardando] = useState<string | null>(null);
  if (x.elegida || x.opciones.length === 0) return null;
  const { onElegir } = acciones;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      {x.opciones.map((o) => (
        <View
          key={o.titulo}
          style={{
            flexGrow: 1,
            flexShrink: 1,
            flexBasis: 220,
            gap: 8,
            padding: 14,
            borderWidth: 1,
            borderColor: color.bordeFuerte,
            borderRadius: radio.medio,
            backgroundColor: color.superficie,
          }}>
          <Text selectable style={{ fontSize: 17, lineHeight: 23, fontWeight: '700', color: color.texto }}>
            {o.titulo}
          </Text>
          {o.requiere ? (
            <Text selectable style={{ fontSize: 15, lineHeight: 21, color: color.textoSuave }}>
              {o.requiere}
            </Text>
          ) : null}
          <Lado titulo="A favor:" texto={o.a_favor} />
          <Lado titulo="En contra:" texto={o.en_contra} />
          <Lado titulo="Cómo:" texto={o.detalle} />
          <PasosDeOpcion pasos={o.pasos} titulo={o.titulo} />
          {onElegir ? (
            <View style={{ marginTop: 'auto', alignItems: 'flex-start' }}>
              <Boton
                titulo="Elegir esta"
                accesible={`Elegir: ${o.titulo}`}
                variante="secundario"
                chico
                cargando={guardando === o.titulo}
                deshabilitado={!!guardando}
                onPress={async () => {
                  setGuardando(o.titulo);
                  await onElegir(x.paso, o.titulo);
                  setGuardando(null);
                }}
              />
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
}

function Lado({ titulo, texto }: { titulo: string; texto: OpcionDePaso['a_favor'] }) {
  if (!texto) return null;
  return (
    <Text selectable style={{ fontSize: 15, lineHeight: 21, color: color.texto }}>
      <Text style={{ fontWeight: '700' }}>{titulo}</Text> {texto}
    </Text>
  );
}

/** Qué se decidió, con la forma de volver atrás. */
function Elegida({ x, acciones }: { x: PasoAMostrar; acciones: AccionesPasos }) {
  const [guardando, setGuardando] = useState(false);
  const { onElegir } = acciones;
  if (!x.elegida || !onElegir) return null;
  return (
    <View style={{ ...fila, columnGap: 12, borderTopWidth: 1, borderTopColor: color.linea, paddingTop: 8 }}>
      <Text style={{ fontSize: 15, lineHeight: 21, color: color.textoSuave }}>
        Decidido: <Text style={{ fontWeight: '700', color: color.texto }}>{x.elegida.titulo}</Text>
      </Text>
      <Boton
        titulo="Cambiar"
        accesible="Cambiar la decisión"
        variante="suave"
        chico
        cargando={guardando}
        onPress={async () => {
          setGuardando(true);
          await onElegir(x.paso, null);
          setGuardando(false);
        }}
      />
    </View>
  );
}

function Botones({ x, agendable, principal, redaccion, acciones }: { x: PasoAMostrar; agendable: boolean; principal?: boolean } & Acciones) {
  const [guardando, setGuardando] = useState(false);
  // Mientras falte elegir, primero va la decisión.
  if (x.opciones.length > 0 && !x.elegida) return null;
  const { paso, detalle, escrito } = loQueSigue(x);
  const r = escrito && redaccion ? buscarRedaccion(escrito) : undefined;
  const hecho = r ? redaccion?.escritos.find((e) => e.tipo === r.id && e.estado !== 'error') : undefined;
  const pedido = detalle ? `${paso.replace(/\.$/, '')}. ${detalle}` : paso;
  const variante = principal ? 'primario' : 'secundario';
  const agendado = !!acciones.agendados && yaAgendado(acciones.agendados, x);
  if (!r && !agendable) return null;
  return (
    <View style={fila}>
      {r && redaccion ? (
        hecho ? (
          <>
            <Boton titulo={`Ver ${r.titulo.toLowerCase()}`} variante={variante} chico onPress={() => redaccion.onAbrir(hecho)} />
            <Boton titulo="Redactar otro" variante="suave" chico onPress={() => redaccion.onRedactar(r.id, pedido)} />
          </>
        ) : (
          <Boton titulo={r.boton} variante={variante} chico onPress={() => redaccion.onRedactar(r.id, pedido)} />
        )
      ) : null}
      {!agendable ? null : acciones.agendados === null ? (
        principal ? <TextoSuave chico>Abrí el caso para poder pasarlo a «Tareas y plazos».</TextoSuave> : null
      ) : agendado ? (
        <Text style={{ fontSize: 15, lineHeight: 22, fontWeight: '600', color: color.ok }}><Icono nombre="bien" tinta={color.okFuerte} /> En «Tareas y plazos»</Text>
      ) : (
        <Boton
          titulo="Pasar a Tareas y plazos"
          accesible={`Pasar a Tareas y plazos: ${paso}`}
          variante="suave"
          chico
          cargando={guardando}
          onPress={async () => {
            setGuardando(true);
            await acciones.onAgendar(x);
            setGuardando(false);
          }}
        />
      )}
    </View>
  );
}
