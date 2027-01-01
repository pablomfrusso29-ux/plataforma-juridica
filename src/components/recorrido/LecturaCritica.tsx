// La lectura crítica: antes de firmar, la IA lee el escrito como si fuera el abogado
// de la otra parte y marca por dónde lo atacaría. No cambia nada: lo que el abogado
// elige corregir pasa a la charla, que propone los cambios de a uno.
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Text, View } from 'react-native';

import { Icono } from '@/components/Icono';
import { BotonSuave } from '@/components/secciones';
import { color, radio, rotuloChico } from '@/components/tema';
import { Aviso, Boton, TextoSuave, estilos } from '@/components/ui';
import { guardarDecisionesDeLectura, listarLecturas, pedirLecturaCritica } from '@/lib/datos';
import { creditosDe, GASTOS } from '@/lib/saldoIA';
import type { LecturaDelEscrito } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';
import { confirmarGasto, refrescarSaldo } from '@/lib/useSaldoIA';

import { CLASES, MINUTOS_LEYENDO, type DecisionDePunto, type PuntoCritico } from '../../../supabase/functions/_shared/lectura-critica';

import { Caja, Negrita, Parrafo } from './piezas';

/** La última lectura del escrito. `disponible` es false si falta la migración o no cargó. */
export function useLecturaCritica(escritoId: string) {
  const { datos, recargar } = useCarga(() => listarLecturas(escritoId), `lecturas-${escritoId}`);
  const [ahora, setAhora] = useState(() => Date.now());
  const ultima = datos?.[0] ?? null;
  const leyendo = ultima?.estado === 'leyendo' && ahora - Date.parse(ultima.created_at) < MINUTOS_LEYENDO * 60_000;
  useEffect(() => {
    if (!leyendo) return;
    const t = setInterval(() => {
      setAhora(Date.now());
      recargar();
    }, 4000);
    return () => {
      clearInterval(t);
      refrescarSaldo();
    };
  }, [leyendo, recargar]);
  /** La que se muestra: si la nueva falló, sigue a la vista la anterior. */
  const lista = datos?.find((l) => l.estado === 'listo') ?? null;
  return { disponible: !!datos, ultima, lista, leyendo, recargar, empezo: () => setAhora(Date.now()) };
}
export type LecturaCriticaDelEscrito = ReturnType<typeof useLecturaCritica>;

const DECIDIDO: Record<DecisionDePunto, string> = { pedido: 'Se lo pediste a la IA', corregido: 'Corregido', descartado: 'Descartado' };

export function LecturaCritica({
  escritoId,
  lectura,
  avisos,
  antesDeLeer,
  parrafoDe,
  onVer,
  onCorregir,
}: {
  escritoId: string;
  lectura: LecturaCriticaDelEscrito;
  /** Lo que la app ya avisó sin IA, para que no lo repita. */
  avisos: string[];
  /** Guarda lo corregido a mano, para que la IA lea lo mismo que está a la vista. */
  antesDeLeer: () => Promise<void>;
  /** El lugar del párrafo en el texto de ahora. Null: cambió después de la lectura. */
  parrafoDe: (texto: string) => number | null;
  /** Lleva el texto hasta un párrafo. */
  onVer: (parrafo: number) => void;
  /** Pasa los puntos a la charla. Falta si no hay charla. */
  onCorregir?: (lectura: LecturaDelEscrito, indices: number[]) => void;
}) {
  const [pidiendo, setPidiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { ultima, lista, leyendo, recargar, empezo } = lectura;
  if (!lectura.disponible) return null;

  async function hacer(f: () => Promise<unknown>) {
    setError(null);
    try {
      await f();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  async function leer() {
    if (!(await confirmarGasto(GASTOS.lecturaCritica))) return;
    setPidiendo(true);
    await hacer(async () => {
      await antesDeLeer();
      await pedirLecturaCritica(escritoId, avisos);
      empezo();
      await recargar();
    });
    setPidiendo(false);
  }
  const decidir = (i: number, que: DecisionDePunto | null) =>
    hacer(async () => {
      const { [String(i)]: _, ...otras } = lista!.decisiones;
      await guardarDecisionesDeLectura(lista!.id, que ? { ...otras, [String(i)]: que } : otras);
      await recargar();
    });

  const pendientes = lista ? lista.puntos.flatMap((_, i) => (lista.decisiones[String(i)] ? [] : [i])) : [];
  const cortada = ultima && !leyendo && ultima.estado !== 'listo';
  const gasto = lista ? creditosDe({ ...lista, tipo: 'analisis', cantidad: 0, busquedas_web: null }) : 0;
  return (
    <Caja titulo="Lectura crítica" detalle="La IA lee el escrito como si fuera el abogado de la otra parte y te marca por dónde lo atacaría. No cambia nada.">
      {error ? <Aviso texto={error} /> : null}
      {leyendo ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }} accessibilityLiveRegion="polite">
          <ActivityIndicator color={color.primario} />
          <View style={{ flex: 1 }}>
            <TextoSuave>Lo está leyendo entero, con el caso y la Biblioteca a la vista. Tarda de uno a tres minutos. Podés seguir trabajando o salir.</TextoSuave>
          </View>
        </View>
      ) : null}
      {cortada ? <Aviso texto={ultima.error ?? 'Se cortó antes de terminar.'} /> : null}
      {lista && !leyendo ? (
        <>
          <Parrafo>{lista.resumen}</Parrafo>
          {lista.puntos.map((p, i) => (
            <Punto key={`${lista.id}-${i}`} p={p} decision={lista.decisiones[String(i)]} parrafo={p.antes === null ? null : parrafoDe(p.antes)} onVer={onVer} onCorregir={onCorregir && (() => onCorregir(lista, [i]))} onDecidir={(que) => decidir(i, que)} />
          ))}
          {onCorregir && pendientes.length > 1 ? (
            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row' }}>
                <Boton titulo={`Corregir los ${pendientes.length} con la IA`} icono="mensaje" chico onPress={() => onCorregir(lista, pendientes)} />
              </View>
              <TextoSuave chico>Juntos gastan menos que de a uno. Antes de mandarlo podés cambiar el mensaje, y cada cambio lo aceptás vos.</TextoSuave>
            </View>
          ) : null}
        </>
      ) : null}
      {!leyendo ? (
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row' }}>
            <Boton titulo={lista ? 'Leerlo de nuevo' : 'Hacer la lectura crítica'} icono={lista ? 'reiterar' : 'ia'} variante="secundario" chico cargando={pidiendo} onPress={leer} />
          </View>
          <TextoSuave chico>
            {lista ? `Esta lectura gastó ${Math.max(0.1, gasto).toLocaleString('es-AR', { maximumFractionDigits: 1 })} créditos. ` : ''}
            {lista ? 'Es una opinión de la IA: puede equivocarse o no ver algo.' : 'Conviene hacerla al final, cuando ya completaste los datos.'}
          </TextoSuave>
        </View>
      ) : null}
    </Caja>
  );
}

function Punto({
  p,
  decision,
  parrafo,
  onVer,
  onCorregir,
  onDecidir,
}: {
  p: PuntoCritico;
  decision?: DecisionDePunto;
  parrafo: number | null;
  onVer: (parrafo: number) => void;
  onCorregir?: () => void;
  onDecidir: (que: DecisionDePunto | null) => void;
}) {
  if (decision) {
    const si = decision !== 'descartado';
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderRadius: radio.chico, borderWidth: 1, borderColor: si ? color.okBorde : color.borde, backgroundColor: si ? color.okFondo : color.superficieSuave }}>
        <Icono nombre={si ? 'bien' : 'cerrar'} tam={16} tinta={si ? color.okFuerte : color.textoAyuda} />
        <Text style={{ flex: 1, fontSize: 14, lineHeight: 20, paddingVertical: 8, color: si ? color.ok : color.textoSuave }}>
          <Text style={{ fontWeight: '700' }}>{DECIDIDO[decision]}. </Text>
          {p.titulo}
        </Text>
        <Boton titulo="Deshacer" accesible={`Volver a ver: ${p.titulo}`} variante="suave" chico onPress={() => onDecidir(null)} />
      </View>
    );
  }
  const alta = p.importancia === 'alta';
  return (
    <View style={{ gap: 8, padding: 12, borderRadius: radio.chico, borderWidth: 1, borderLeftWidth: 4, borderColor: color.borde, borderLeftColor: alta ? color.peligro : color.urgenteFuerte }}>
      <Text style={[rotuloChico, { color: alta ? color.peligro : color.urgente }]}>
        {alta ? 'Importante · ' : ''}
        {CLASES[p.clase]}
      </Text>
      <Text accessibilityRole="header" style={{ fontSize: 15, lineHeight: 22, fontWeight: '700', color: color.texto }}>
        {p.titulo}
      </Text>
      {p.cita ? <TextoSuave>«{p.cita}»</TextoSuave> : null}
      <Parrafo>
        <Negrita>Qué te pueden decir: </Negrita>
        {p.ataque}
      </Parrafo>
      <Parrafo>
        <Negrita>Qué conviene: </Negrita>
        {p.sugerencia}
      </Parrafo>
      {p.antes !== null && parrafo === null ? <TextoSuave chico>Ese párrafo cambió después de la lectura: fijate si sigue igual.</TextoSuave> : null}
      <View style={estilos.fila}>
        {onCorregir ? <Boton titulo="Corregir con la IA" accesible={`Corregir con la IA: ${p.titulo}`} variante="secundario" chico onPress={onCorregir} /> : null}
        <Boton titulo="Ya lo corregí" accesible={`Ya lo corregí: ${p.titulo}`} variante="suave" chico onPress={() => onDecidir('corregido')} />
        <Boton titulo="No va" accesible={`Descartar: ${p.titulo}`} variante="suave" chico onPress={() => onDecidir('descartado')} />
      </View>
      {/* En el teléfono la app no puede llevar la pantalla hasta un párrafo. */}
      {parrafo !== null && Platform.OS === 'web' ? <BotonSuave texto="Ver en el escrito" onPress={() => onVer(parrafo)} /> : null}
    </View>
  );
}
