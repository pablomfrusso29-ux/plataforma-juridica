// El historial de la ficha: cómo se carga una actuación y la línea de tiempo.
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { FilaAdjunto, PreguntaImpulso } from '@/components/Movimientos';
import { Seccion } from '@/components/secciones';
import { color, radio } from '@/components/tema';
import { Boton, BotonBorrar, Etiqueta, TextoSuave } from '@/components/ui';
import { formatoCorto, marcaDeEntrada } from '@/lib/fechas';
import { NOMBRE_TIPO_MOVIMIENTO, type Expediente, type Movimiento } from '@/lib/tipos';

import type { FormaDeCarga } from './AgregarActuacion';

type Recurso = 'aclaratoria' | 'reposicion';

export function Historial({
  expediente: exp,
  movimientos,
  onCargar,
  onImpulso,
  onRecurso,
  onBorrar,
  onError,
}: {
  expediente: Expediente;
  movimientos: Movimiento[];
  onCargar: (f: FormaDeCarga) => void;
  onImpulso: (m: Movimiento, impulsa: boolean) => Promise<void>;
  onRecurso: (r: Recurso, m: Movimiento) => void;
  onBorrar: (m: Movimiento) => Promise<void>;
  onError: (e: string) => void;
}) {
  const judicial = exp.tipo === 'judicial';
  const n = movimientos.length;
  return (
    <Seccion sobre="Seguimiento" titulo="Historial de actuaciones" accion={<TextoSuave chico>{n === 1 ? '1 actuación' : `${n} actuaciones`}</TextoSuave>}>
      <View style={{ gap: 8, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: color.borde, backgroundColor: color.superficieSuave }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <Boton titulo="Pegar proveído" icono="pegar" chico onPress={() => onCargar('pegar')} />
          <Boton titulo="Llegó una cédula" icono="documento" variante="secundario" chico onPress={() => router.push({ pathname: '/cedula', params: { expediente: exp.id, nueva: marcaDeEntrada() } })} />
          <Boton titulo="Subir PDF" icono="adjunto" variante="secundario" chico onPress={() => onCargar('pdf')} />
          <Boton titulo="Nuevo movimiento" icono="sumar" variante="suave" chico onPress={() => onCargar('mano')} />
        </View>
        <TextoSuave chico>Con el texto o el PDF, la IA propone el movimiento. Con la cédula, la app calcula el plazo.</TextoSuave>
      </View>
      {n === 0 ? <TextoSuave>Sin movimientos.</TextoSuave> : null}
      <View>
        {movimientos.map((m, i) => (
          <Actuacion
            key={m.id}
            m={m}
            ultima={i === n - 1}
            onImpulso={judicial ? (v) => onImpulso(m, v) : undefined}
            onRecurso={judicial && exp.estado === 'activo' && RECURRIBLES.includes(m.tipo) ? (r) => onRecurso(r, m) : undefined}
            onBorrar={() => onBorrar(m)}
            onError={onError}
          />
        ))}
      </View>
    </Seccion>
  );
}

const RECURRIBLES: Movimiento['tipo'][] = ['cedula', 'providencia', 'resolucion'];

function Actuacion({
  m,
  ultima,
  onImpulso,
  onRecurso,
  onBorrar,
  onError,
}: {
  m: Movimiento;
  ultima: boolean;
  onImpulso?: (impulsa: boolean) => Promise<void>;
  onRecurso?: (r: Recurso) => void;
  onBorrar: () => Promise<void>;
  onError: (e: string) => void;
}) {
  const punto = !onImpulso || m.impulsa === false ? { fuerte: color.bordeFuerte, suave: color.borde } : m.impulsa ? { fuerte: color.okFuerte, suave: color.okSuave } : { fuerte: color.urgenteFuerte, suave: color.urgenteSuave };
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={{ width: 16, alignItems: 'center' }}>
        <View style={{ width: 16, height: 16, marginTop: 14, borderRadius: 8, borderWidth: 3, borderColor: punto.suave, backgroundColor: punto.fuerte }} />
        {ultima ? null : <View style={{ flex: 1, width: 2, marginBottom: -14, backgroundColor: color.borde }} />}
      </View>
      <View
        style={{ flex: 1, minWidth: 0, gap: 6, marginBottom: ultima ? 0 : 12, paddingHorizontal: 14, paddingVertical: 12, borderRadius: radio.chico, borderWidth: 1, borderColor: color.borde, backgroundColor: color.superficieSuave }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12, rowGap: 2 }}>
          <Text style={{ flexShrink: 1, fontSize: 15, lineHeight: 21, fontWeight: '700', color: color.texto }}>
            {NOMBRE_TIPO_MOVIMIENTO[m.tipo]}: {m.titulo}
          </Text>
          <Text style={{ fontSize: 13, lineHeight: 21, fontWeight: '600', color: color.textoAyuda }}>{formatoCorto(m.fecha)}</Text>
        </View>
        {m.descripcion ? <Text style={{ fontSize: 14, lineHeight: 20, color: color.textoSuave }}>{m.descripcion}</Text> : null}
        {(m.adjuntos ?? []).map((a) => (
          <FilaAdjunto key={a.id} a={a} onError={onError} />
        ))}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 14, rowGap: 8, marginTop: 4, paddingTop: 10, borderTopWidth: 1, borderTopColor: color.borde }}>
          {onImpulso ? <Impulso valor={m.impulsa} onCambio={onImpulso} /> : <View />}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            {onRecurso ? (
              <>
                <Boton titulo="Aclaratoria" accesible={`Pedir aclaratoria de: ${m.titulo}`} variante="suave" chico onPress={() => onRecurso('aclaratoria')} />
                <Boton titulo="Reposición" accesible={`Interponer reposición contra: ${m.titulo}`} variante="suave" chico onPress={() => onRecurso('reposicion')} />
              </>
            ) : null}
            <BotonBorrar onConfirmar={onBorrar} />
          </View>
        </View>
      </View>
    </View>
  );
}

/** Lo dice siempre el abogado: de esto depende el plazo de caducidad. */
function Impulso({ valor, onCambio }: { valor: boolean | null; onCambio: (impulsa: boolean) => Promise<void> }) {
  const [cambiando, setCambiando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  async function elegir(v: boolean) {
    setGuardando(true);
    await onCambio(v);
    setGuardando(false);
    setCambiando(false);
  }
  if (cambiando) return <PreguntaImpulso onElegir={elegir} />;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, flexShrink: 1 }}>
      <View style={{ paddingVertical: 6 }}>
      <Etiqueta
        icono={valor ? 'hecho' : undefined}
        tono={valor === null ? 'urgente' : valor ? 'ok' : 'neutro'}
        texto={valor === null ? 'Sin confirmar si impulsa' : valor ? 'Impulsa el proceso' : 'No impulsa el proceso'}
      />
      </View>
      {valor === null ? (
        <>
          <Boton titulo="Confirmar impulso" variante="suave" chico deshabilitado={guardando} onPress={() => elegir(true)} />
          <Boton titulo="No impulsa" variante="suave" chico deshabilitado={guardando} onPress={() => elegir(false)} />
        </>
      ) : (
        <Boton titulo="Cambiar" accesible="Cambiar si impulsa el proceso" variante="suave" chico onPress={() => setCambiando(true)} />
      )}
    </View>
  );
}
