// El proyecto de escrito para leer: las citas se tocan para ver el pasaje y,
// si se redactó con argumentos, se ve de cuál sale cada parte.
import { useState } from 'react';
import { Text, View } from 'react-native';

import { leerEscrito } from '@/lib/argumentos';
import type { ArgumentosDelEscrito, FuenteProblema } from '@/lib/tipos';

import { color, radio } from './tema';
import { Boton, Casilla, Etiqueta, TextoSuave } from './ui';

export function LeerEscrito({
  texto,
  citadas,
  argumentos,
  onVer,
}: {
  texto: string;
  citadas: FuenteProblema[];
  argumentos?: ArgumentosDelEscrito | null;
  /** Abre el documento de la fuente. */
  onVer: (f: FuenteProblema) => void;
}) {
  const [conOrigen, setConOrigen] = useState(true);
  const [abierta, setAbierta] = useState<{ parrafo: number; fuente: FuenteProblema } | null>(null);
  const parrafos = leerEscrito(texto, citadas, argumentos);
  const hayOrigen = parrafos.some((p) => p.origen);
  return (
    <View style={{ gap: 12 }}>
      {hayOrigen ? (
        <Casilla marcada={conOrigen} onCambio={setConOrigen} texto="Mostrar de dónde sale cada parte (no va al Word ni al PDF)" />
      ) : null}
      <View style={{ borderWidth: 1, borderColor: color.borde, borderRadius: radio.chico, padding: 16, gap: 12 }}>
        {parrafos.map((p, i) => (
          <View key={i} style={{ gap: 6 }}>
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
                  return (
                    <Text key={j} style={{ backgroundColor: color.urgenteSuave }}>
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
        <TextoSuave>No hay un pasaje guardado de esta fuente.</TextoSuave>
      )}
      <Etiqueta tono={f.cotejada_el ? 'ok' : 'urgente'} texto={f.cotejada_el ? 'Cotejada' : 'Sin cotejar'} />
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <Boton titulo="Ver documento" variante="secundario" chico onPress={() => onVer(f)} />
        <Boton titulo="Cerrar" variante="texto" chico onPress={onCerrar} />
      </View>
    </View>
  );
}
