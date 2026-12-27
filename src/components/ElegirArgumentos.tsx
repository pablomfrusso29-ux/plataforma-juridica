// Antes de redactar: qué argumentos de la matriz van en el escrito, en qué
// orden, y si se contesta la objeción de cada uno.
import { Pressable, Text, View } from 'react-native';

import { estadoDelArgumento, fuentesDeArgumento, moverArgumento, puedeContestar, type Seleccion } from '@/lib/argumentos';
import { nombreCorto } from '@/lib/citas';
import type { Argumento, FuenteProblema } from '@/lib/tipos';

import { color, radio } from './tema';
import { Casilla, Etiqueta, TextoSuave, estilos } from './ui';

export function ElegirArgumentos({
  argumentos,
  fuentes,
  seleccion,
  onCambio,
}: {
  argumentos: Argumento[];
  fuentes: FuenteProblema[];
  seleccion: Seleccion;
  onCambio: (s: Seleccion) => void;
}) {
  const alternar = (lista: string[], id: string) => (lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id]);
  const enOrden = seleccion.orden.filter((id) => seleccion.elegidos.includes(id));
  const filas = seleccion.orden.flatMap((id) => argumentos.find((a) => a.id === id) ?? []);
  return (
    <View style={{ gap: 10 }}>
      <Text style={estilos.etiqueta}>Argumentos que van en el escrito</Text>
      <TextoSuave chico>Tildá los que van. Se desarrollan en este orden.</TextoSuave>
      {filas.map((a) => {
        const va = seleccion.elegidos.includes(a.id);
        const n = argumentos.indexOf(a) + 1;
        const nombre = a.titulo.trim() || `Argumento ${n} (sin título)`;
        const lugar = enOrden.indexOf(a.id);
        const estado = estadoDelArgumento(a, fuentes);
        return (
          <View
            key={a.id}
            style={{ borderWidth: 1, borderColor: va ? color.primario : color.borde, borderRadius: radio.medio, padding: 12, gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Casilla
                  marcada={va}
                  texto={nombre}
                  onCambio={() => onCambio({ ...seleccion, elegidos: alternar(seleccion.elegidos, a.id) })}
                />
              </View>
              {va && enOrden.length > 1 ? (
                <View style={{ flexDirection: 'row', gap: 4 }}>
                  <Mover hacia="arriba" nombre={nombre} tope={lugar === 0} onPress={() => onCambio(moverArgumento(seleccion, a.id, -1))} />
                  <Mover
                    hacia="abajo"
                    nombre={nombre}
                    tope={lugar === enOrden.length - 1}
                    onPress={() => onCambio(moverArgumento(seleccion, a.id, 1))}
                  />
                </View>
              ) : null}
            </View>
            {a.titulo.trim() ? null : (
              <TextoSuave chico>
                {a.objecion.trim() ? `Contesta esta objeción: «${recorte(a.objecion)}». ` : ''}
                Si lo incluís, la IA propone un título y vos lo corregís.
              </TextoSuave>
            )}
            <View style={estilos.fila}>
              {(['fundamento', 'objecion'] as const).flatMap((papel) =>
                fuentesDeArgumento(a, fuentes, papel).map((f) => (
                  <Etiqueta
                    key={f.id}
                    tono={f.cotejada_el ? 'ok' : 'urgente'}
                    texto={`${nombreCorto(f.titulo).corto} · ${papel === 'objecion' ? 'en contra, ' : ''}${f.cotejada_el ? 'cotejada' : 'sin cotejar'}`}
                  />
                )),
              )}
              {estado.texto === 'Falta una fuente que lo sostenga' || (!a.titulo.trim() && fuentesDeArgumento(a, fuentes, 'fundamento').length === 0) ? (
                <Etiqueta tono="urgente" texto="Sin una fuente que lo sostenga" />
              ) : null}
            </View>
            {va && puedeContestar(a) ? (
              <View style={{ borderTopWidth: 1, borderTopColor: color.linea, paddingTop: 4 }}>
                <Casilla
                  marcada={seleccion.contestan.includes(a.id)}
                  texto={`Contestar la objeción: «${recorte(a.objecion)}»`}
                  onCambio={() => onCambio({ ...seleccion, contestan: alternar(seleccion.contestan, a.id) })}
                />
              </View>
            ) : null}
            {va && a.objecion.trim() && !a.respuesta.trim() ? (
              <TextoSuave chico>Falta tu respuesta a la objeción: el escrito no la nombra.</TextoSuave>
            ) : null}
          </View>
        );
      })}
      {enOrden.length > 0 ? (
        <>
          <TextoSuave chico>Si no querés anticiparle una objeción a la otra parte, destildala: el escrito no la nombra.</TextoSuave>
          <Casilla
            marcada={seleccion.otrasFuentes}
            texto="Usar también las otras fuentes si hacen falta (por ejemplo, para el plazo)"
            onCambio={(v) => onCambio({ ...seleccion, otrasFuentes: v })}
          />
        </>
      ) : (
        <TextoSuave chico>Sin argumentos tildados, el escrito se arma con los hechos y todas las fuentes.</TextoSuave>
      )}
    </View>
  );
}

function recorte(t: string): string {
  const limpio = t.trim().replace(/\s+/g, ' ').replace(/\.$/, '');
  return limpio.length > 110 ? `${limpio.slice(0, 110).replace(/\s\S*$/, '')}…` : limpio;
}

function Mover({ hacia, nombre, tope, onPress }: { hacia: 'arriba' | 'abajo'; nombre: string; tope: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${hacia === 'arriba' ? 'Subir' : 'Bajar'} «${nombre}»`}
      accessibilityState={{ disabled: tope }}
      disabled={tope}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: color.borde,
        borderRadius: radio.chico,
        backgroundColor: color.superficie,
        opacity: tope ? 0.35 : pressed ? 0.6 : 1,
      })}>
      <Text style={{ fontSize: 18, lineHeight: 22, color: color.primario }}>{hacia === 'arriba' ? '↑' : '↓'}</Text>
    </Pressable>
  );
}
