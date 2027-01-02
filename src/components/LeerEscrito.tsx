// El proyecto de escrito para leer: las citas se tocan para ver el pasaje y,
// si se redactó con argumentos, se ve de cuál sale cada parte.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import { leerEscrito } from '@/lib/argumentos';
import { contenido } from '@/lib/escritos/completar';
import type { ArgumentosDelEscrito, FuenteProblema } from '@/lib/tipos';

import { comienzos } from '../../supabase/functions/_shared/dialogo';
import { fueLeida, SIN_LEER } from '../../supabase/functions/_shared/fuente-leida';

import { Icono } from './Icono';
import { color, radio } from './tema';
import { Boton, Casilla, Etiqueta, TextoSuave } from './ui';

export function LeerEscrito({
  texto,
  citadas,
  argumentos,
  onVer,
  onHablar,
  marcados,
  falta,
  irA,
}: {
  texto: string;
  citadas: FuenteProblema[];
  argumentos?: ArgumentosDelEscrito | null;
  /** Abre el documento de la fuente. */
  onVer: (f: FuenteProblema) => void;
  /** Para hablar con la IA de un punto: recibe el lugar de su título entre los párrafos con texto. */
  onHablar?: (parrafo: number) => void;
  /** Los párrafos del punto del que se está hablando. */
  marcados?: Set<number>;
  /** Para completar lo que falta tocándolo en el texto. */
  falta?: {
    /** El que se está completando. Sin párrafo, va en el primero que lo pide. */
    activo: { pendiente: string; parrafo: number | null } | null;
    onTocar: (pendiente: string, parrafo: number) => void;
    /** Avisa dónde quedó cada marca; null cuando se va. */
    onMarca?: (clave: string, pendiente: string, nodo: unknown) => void;
    /** Lo que se muestra debajo del párrafo del activo. */
    campo?: ReactNode;
  };
  /** En la web, lleva la lectura hasta un párrafo y lo resalta. `vez` cambia en cada pedido. */
  irA?: { parrafo: number; vez: number } | null;
}) {
  const destino = useRef<unknown>(null);
  useEffect(() => {
    if (irA && Platform.OS === 'web') (destino.current as HTMLElement | null)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [irA]);
  const [conOrigen, setConOrigen] = useState(true);
  const [abierta, setAbierta] = useState<{ parrafo: number; fuente: FuenteProblema } | null>(null);
  const parrafos = leerEscrito(texto, citadas, argumentos);
  const empieza = comienzos(parrafos.map((p) => p.trozos.map((t) => t.texto).join('')));
  const hayOrigen = parrafos.some((p) => p.origen);
  const activo = falta?.activo ?? null;
  const loPide = (p: (typeof parrafos)[number]) => p.trozos.some((t) => t.falta && contenido(t.texto) === activo?.pendiente);
  const conCampo = !activo || !falta?.campo ? -1 : activo.parrafo !== null && parrafos[activo.parrafo] && loPide(parrafos[activo.parrafo]) ? activo.parrafo : parrafos.findIndex(loPide);
  return (
    <View style={{ gap: 12 }}>
      {hayOrigen ? (
        <Casilla marcada={conOrigen} onCambio={setConOrigen} texto="Mostrar de dónde sale cada parte (no va al Word ni al PDF)" />
      ) : null}
      <View style={{ borderWidth: 1, borderColor: color.borde, borderRadius: radio.chico, padding: 16, gap: 12 }}>
        {parrafos.map((p, i) => (
          <View key={i} ref={irA?.parrafo === i ? (nodo) => void (destino.current = nodo) : undefined} style={[{ gap: 6 }, (marcados?.has(i) || irA?.parrafo === i) && { backgroundColor: color.primarioSuave, borderRadius: radio.chico, marginHorizontal: -8, paddingHorizontal: 8 }]}>
            {conOrigen && p.empieza && p.origen ? (
              <Etiqueta
                tono={p.origen.papel === 'objecion' ? 'urgente' : 'primario'}
                texto={
                  p.origen.papel === 'objecion'
                    ? 'Contesta la objeción con tu respuesta'
                    : argumentos?.lista[p.origen.argumento].titulo
                      ? 'Tu argumento'
                      : 'Tu argumento, con título propuesto por la IA'
                }
              />
            ) : null}
            <Text selectable style={{ fontSize: 16, lineHeight: 25, color: color.texto, fontWeight: p.titulo ? '700' : '400' }}>
              {p.trozos.map((t, j) => {
                if (t.falta) {
                  const pendiente = contenido(t.texto);
                  const esEste = activo?.pendiente === pendiente;
                  return (
                    <Text
                      key={j}
                      ref={falta?.onMarca ? (nodo) => falta.onMarca!(`${i}-${j}`, pendiente, nodo) : undefined}
                      accessibilityRole={falta ? 'link' : undefined}
                      accessibilityHint={falta ? 'Abre el campo para completarlo' : undefined}
                      onPress={falta ? () => falta.onTocar(pendiente, i) : undefined}
                      style={[{ backgroundColor: esEste ? color.urgenteBorde : color.urgenteSuave }, falta && { textDecorationLine: 'underline', textDecorationStyle: esEste ? 'solid' : 'dotted', textDecorationColor: color.urgenteFuerte }]}>
                      {t.texto}
                    </Text>
                  );
                }
                const f = t.fuente;
                if (!f) return t.texto;
                const esta = abierta?.parrafo === i && abierta.fuente.id === f.id;
                return (
                  <Text
                    key={j}
                    // En la web, un «button» no se corta entre renglones y deja el punto final suelto.
                    accessibilityRole="link"
                    accessibilityHint="Muestra el pasaje"
                    onPress={() => setAbierta(esta ? null : { parrafo: i, fuente: f })}
                    style={{ color: color.primario, fontWeight: '600', textDecorationLine: 'underline' }}>
                    {t.texto}
                  </Text>
                );
              })}
            </Text>
            {conCampo === i ? falta?.campo : null}
            {/* La carátula no es un punto. */}
            {empieza[i] && i > 0 && onHablar ? (
              <Pressable accessibilityRole="button" accessibilityLabel={`Hablar con la IA de este punto: ${p.trozos.map((t) => t.texto).join('')}`} onPress={() => onHablar(i)} hitSlop={8} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: 32, paddingHorizontal: 10, borderRadius: radio.chico, borderWidth: 1, borderColor: color.primarioBordeFuerte, backgroundColor: color.primarioSuave }, pressed && { opacity: 0.6 }]}>
                <Icono nombre="mensaje" tam={14} tinta={color.primario} />
                <Text style={{ fontSize: 13, lineHeight: 18, fontWeight: '600', color: color.primario }}>{marcados?.has(i) ? 'Hablando de este punto' : 'Hablar de este punto'}</Text>
              </Pressable>
            ) : null}
            {abierta?.parrafo === i ? <Pasaje f={abierta.fuente} onVer={onVer} onCerrar={() => setAbierta(null)} /> : null}
          </View>
        ))}
      </View>
    </View>
  );
}

function Pasaje({ f, onVer, onCerrar }: { f: FuenteProblema; onVer: (f: FuenteProblema) => void; onCerrar: () => void }) {
  return (
    <View style={{ backgroundColor: color.neutroSuave, borderRadius: radio.chico, padding: 12, gap: 8 }}>
      <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: '700', color: color.texto }}>{f.cita || f.titulo}</Text>
      {f.pasaje ? (
        <Text selectable style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>{`«${f.pasaje}»`}</Text>
      ) : (
        <TextoSuave>{fueLeida(f) ? 'No hay un pasaje guardado de esta fuente.' : SIN_LEER}</TextoSuave>
      )}
      <Etiqueta tono={f.cotejada_el ? 'ok' : 'urgente'} texto={f.cotejada_el ? 'Cotejada' : 'Sin cotejar'} />
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <Boton titulo="Ver documento" variante="secundario" chico onPress={() => onVer(f)} />
        <Boton titulo="Cerrar" variante="suave" chico onPress={onCerrar} />
      </View>
    </View>
  );
}
