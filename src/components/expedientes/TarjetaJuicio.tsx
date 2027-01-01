// Un juicio en la vista «Expedientes»: el semáforo, de qué se trata y qué sigue.
import { Linking, Pressable, Text, View } from 'react-native';

import { PreguntaImpulso } from '@/components/Movimientos';
import { color, radio, rotuloChico, sombra } from '@/components/tema';
import { Boton, Etiqueta, TextoSuave, useEscritorio } from '@/components/ui';
import { formatoCorto } from '@/lib/fechas';
import { NOMBRE_TIPO_PROCESO, procesoParaCaducidad } from '@/lib/plazos/caducidad';
import { NOMBRE_JURISDICCION } from '@/lib/portales/portales';
import { NOMBRE_LUZ, type FilaDeSeguimiento } from '@/lib/seguimiento';
import { NOMBRE_ROL } from '@/lib/tipos';

import type { Dialogo } from './Dialogos';
import { irALaFicha, irAlEscrito } from './ir';
import { LUZ } from './luces';
import { ProximoPaso } from './ProximoPaso';

export function TarjetaJuicio({
  fila,
  onDialogo,
  onImpulso,
}: {
  fila: FilaDeSeguimiento;
  onDialogo: (d: Dialogo) => void;
  onImpulso: (movimientoId: string, impulsa: boolean) => Promise<void>;
}) {
  const ancha = useEscritorio();
  const { juicio: j } = fila;
  return (
    <View
      role="article"
      aria-label={j.caratula}
      style={{
        flexDirection: ancha ? 'row' : 'column',
        borderRadius: radio.medio,
        borderWidth: 1,
        borderColor: color.borde,
        borderLeftWidth: 5,
        borderLeftColor: LUZ[fila.s.luz].fuerte,
        backgroundColor: color.superficie,
        overflow: 'hidden',
        ...sombra,
      }}>
      <View style={{ width: ancha ? 270 : '100%', padding: 16, gap: 8, backgroundColor: LUZ[fila.s.luz].fondo }}>
        <Semaforo fila={fila} onDialogo={onDialogo} />
      </View>
      <View style={{ flexGrow: ancha ? 1 : 0, flexShrink: 1, flexBasis: ancha ? 0 : 'auto', minWidth: 0, padding: 16, gap: 8 }}>
        <Juicio fila={fila} onImpulso={onImpulso} />
      </View>
      <View
        style={{
          flexGrow: ancha ? 1 : 0,
          flexShrink: 1,
          flexBasis: ancha ? 0 : 'auto',
          minWidth: 0,
          padding: 16,
          gap: 8,
          borderColor: color.linea,
          borderLeftWidth: ancha ? 1 : 0,
          borderTopWidth: ancha ? 0 : 1,
        }}>
        <Text style={rotuloChico}>Próximo paso</Text>
        <ProximoPaso fila={fila} onDialogo={onDialogo} />
      </View>
    </View>
  );
}

function Semaforo({ fila: { juicio: j, estado: e, s }, onDialogo }: { fila: FilaDeSeguimiento; onDialogo: (d: Dialogo) => void }) {
  const luz = LUZ[s.luz];
  const fuente = e && 'fuente' in e ? e.fuente : null;
  // Con el tipo de proceso cargado, lo que falta es un movimiento: se carga en la ficha.
  const faltaMovimiento = e?.clase === 'falta' && e.que === 'inicio';
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
        <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: luz.fuerte }} />
        <Text style={{ fontSize: 13, lineHeight: 18, fontWeight: '700', color: luz.tinta }}>{NOMBRE_LUZ[s.luz]}</Text>
      </View>
      <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '700', color: color.texto }}>{s.titulo}</Text>
      <TextoSuave chico>{s.detalle}</TextoSuave>
      {e?.clase === 'corre' && s.avance !== null ? (
        <View style={{ gap: 4 }}>
          <View style={{ height: 7, borderRadius: 4, overflow: 'hidden', backgroundColor: color.borde }}>
            <View style={{ height: 7, width: `${Math.round(s.avance * 100)}%`, backgroundColor: luz.fuerte }} />
          </View>
          <TextoSuave chico>
            {e.plazo[0].toUpperCase() + e.plazo.slice(1)}, del {formatoCorto(e.desde.fecha)} al {formatoCorto(e.vencimiento)}
          </TextoSuave>
        </View>
      ) : null}
      {fuente ? (
        <Pressable accessibilityRole="link" onPress={() => Linking.openURL(fuente.url)}>
          <Text style={{ fontSize: 13, lineHeight: 18, color: color.primario, textDecorationLine: 'underline' }}>{fuente.norma}</Text>
        </Pressable>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {s.completar && !(faltaMovimiento && e.sinConfirmar.length) ? (
          <Boton titulo={faltaMovimiento ? 'Cargar el movimiento' : 'Completar el dato'} chico onPress={() => (faltaMovimiento ? irALaFicha(j) : onDialogo('completar'))} />
        ) : null}
        {s.luz === 'rojo' || s.luz === 'amarillo' ? <Boton titulo="Escrito de impulso" icono="documento" chico onPress={() => irAlEscrito(j, 'impulsa-proceso')} /> : null}
        {s.pedir ? <Boton titulo="Pedir la caducidad" icono="documento" chico onPress={() => irAlEscrito(j, 'pide-caducidad')} /> : null}
      </View>
    </>
  );
}

function Juicio({ fila: { juicio: j, estado: e, ultimo }, onImpulso }: { fila: FilaDeSeguimiento; onImpulso: (movimientoId: string, impulsa: boolean) => Promise<void> }) {
  const dudas = e?.clase === 'corre' || e?.clase === 'falta' ? e.sinConfirmar : [];
  const duda = dudas[0];
  const proceso = procesoParaCaducidad(j);
  return (
    <>
      <Pressable accessibilityRole="link" accessibilityHint="Abre la ficha del expediente" onPress={() => irALaFicha(j)}>
        <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '700', color: color.primario }}>{j.caratula}</Text>
      </Pressable>
      <TextoSuave chico>{[j.numero && `Exp. ${j.numero}`, j.organismo].filter(Boolean).join(' · ') || 'Sin número ni juzgado cargados'}</TextoSuave>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        <Etiqueta texto={NOMBRE_JURISDICCION[j.jurisdiccion]} />
        {proceso ? <Etiqueta texto={NOMBRE_TIPO_PROCESO[proceso].replace(/ \(.*\)$/, '')} /> : null}
        {j.rol_cliente ? <Etiqueta texto={`Cliente: ${NOMBRE_ROL[j.rol_cliente]}`} /> : null}
      </View>
      {j.casos.clientes ? <TextoSuave chico>{[j.casos.clientes.nombre, j.casos.titulo].filter(Boolean).join(' · ')}</TextoSuave> : null}
      {duda ? (
        <View style={{ gap: 6, padding: 10, borderRadius: radio.chico, backgroundColor: color.superficieSuave, borderWidth: 1, borderColor: color.borde }}>
          <Text style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>
            {formatoCorto(duda.fecha)}, {duda.titulo}
          </Text>
          <PreguntaImpulso onElegir={(v) => onImpulso(duda.id, v)} />
          {dudas.length > 1 ? <TextoSuave chico>{dudas.length === 2 ? 'Y falta confirmar uno más.' : `Y falta confirmar ${dudas.length - 1} más.`}</TextoSuave> : null}
        </View>
      ) : ultimo ? (
        <TextoSuave chico>
          Último movimiento: {formatoCorto(ultimo.fecha)}, {ultimo.titulo}
        </TextoSuave>
      ) : (
        <TextoSuave chico>Sin movimientos cargados</TextoSuave>
      )}
    </>
  );
}
