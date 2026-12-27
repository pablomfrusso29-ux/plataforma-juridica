// Antes de redactar: qué argumentos de la matriz van en el escrito, en qué
// orden, y si se contesta la objeción de cada uno.
import { Pressable, Text, View } from 'react-native';

import { argumentosAfuera, estadoDelArgumento, fuentesDeArgumento, moverArgumento, nombreDeArgumento, puedeContestar, recorte, type Seleccion } from '@/lib/argumentos';
import { nombreConFecha } from '@/lib/citas';
import type { Argumento, FuenteProblema } from '@/lib/tipos';

import { color, radio } from './tema';
import { Boton, Casilla, Etiqueta, Selector, TextoSuave, estilos } from './ui';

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
  const afuera = argumentosAfuera(seleccion, argumentos);
  const filas = seleccion.orden.flatMap((id) => argumentos.find((a) => a.id === id) ?? []);
  return (
    <View style={{ gap: 10 }}>
      <Text style={estilos.etiqueta}>Argumentos que van en el escrito</Text>
      <TextoSuave chico>Tildá los que van. El escrito los desarrolla en el orden de los números: con «Subir» y «Bajar» poné primero el más fuerte.</TextoSuave>
      {filas.map((a) => {
        const va = seleccion.elegidos.includes(a.id);
        const n = argumentos.indexOf(a) + 1;
        const nombre = a.titulo.trim() || `Argumento ${n} (sin título)`;
        const lugar = enOrden.indexOf(a.id);
        const estado = estadoDelArgumento(a, fuentes);
        const contesta = seleccion.contestan.includes(a.id);
        return (
          <View
            key={a.id}
            style={{ borderWidth: 1, borderColor: va ? color.primario : color.borde, borderRadius: radio.medio, padding: 12, gap: 8 }}>
            {va ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                <View
                  style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: color.primario }}>
                  <Text accessibilityLabel={`Lugar ${lugar + 1} en el escrito`} style={{ fontSize: 16, fontWeight: '700', color: color.superficie }}>
                    {lugar + 1}
                  </Text>
                </View>
                <View style={{ flex: 1 }} />
                {enOrden.length > 1 ? (
                  <>
                    <Mover hacia="arriba" nombre={nombre} tope={lugar === 0} onPress={() => onCambio(moverArgumento(seleccion, a.id, -1))} />
                    <Mover
                      hacia="abajo"
                      nombre={nombre}
                      tope={lugar === enOrden.length - 1}
                      onPress={() => onCambio(moverArgumento(seleccion, a.id, 1))}
                    />
                  </>
                ) : null}
              </View>
            ) : null}
            <Casilla
              marcada={va}
              texto={nombre}
              onCambio={() => onCambio({ ...seleccion, elegidos: alternar(seleccion.elegidos, a.id) })}
            />
            {a.titulo.trim() ? null : (
              <TextoSuave chico>
                {a.objecion.trim() && !(va && puedeContestar(a)) ? `Contesta esta objeción: «${recorte(a.objecion)}». ` : ''}
                Si lo incluís, la IA propone un título y vos lo corregís.
              </TextoSuave>
            )}
            <View style={estilos.fila}>
              {(['fundamento', 'objecion'] as const).flatMap((papel) =>
                fuentesDeArgumento(a, fuentes, papel).map((f) => (
                  <Etiqueta
                    key={f.id}
                    tono={f.cotejada_el ? 'ok' : 'urgente'}
                    texto={`${nombreConFecha(f)} · ${papel === 'objecion' ? 'en contra, ' : ''}${f.cotejada_el ? 'cotejada' : 'sin cotejar'}`}
                  />
                )),
              )}
              {a.sugeridos.length > 0 ? <Etiqueta texto="Con texto sugerido, sin revisar" /> : null}
              {estado.texto === 'Falta una fuente que lo sostenga' || (!a.titulo.trim() && fuentesDeArgumento(a, fuentes, 'fundamento').length === 0) ? (
                <Etiqueta tono="urgente" texto="Sin una fuente que lo sostenga" />
              ) : null}
            </View>
            {va && puedeContestar(a) ? (
              <View style={{ borderTopWidth: 1, borderTopColor: color.linea, paddingTop: 10, gap: 6 }}>
                <Selector
                  etiqueta={`Si la otra parte dice: «${recorte(a.objecion)}»`}
                  opciones={[
                    { valor: 'contestar', etiqueta: 'Contestarlo en el escrito' },
                    { valor: 'callar', etiqueta: 'No mencionarlo' },
                  ]}
                  valor={contesta ? 'contestar' : 'callar'}
                  onCambio={(v) => {
                    const otros = seleccion.contestan.filter((x) => x !== a.id);
                    onCambio({ ...seleccion, contestan: v === 'contestar' ? [...otros, a.id] : otros });
                  }}
                />
                <TextoSuave chico>
                  {contesta
                    ? 'Conviene si es probable que lo planteen: el escrito se adelanta con la respuesta que cargaste.'
                    : 'Conviene para no darle la idea a la otra parte: el escrito no lo nombra. Tu respuesta queda guardada en «Argumentos».'}
                </TextoSuave>
              </View>
            ) : null}
            {va && a.objecion.trim() && !a.respuesta.trim() ? (
              <TextoSuave chico>Falta tu respuesta a la objeción: el escrito no la nombra.</TextoSuave>
            ) : null}
          </View>
        );
      })}
      {enOrden.length > 0 && afuera.length > 0 ? (
        <View style={{ backgroundColor: color.urgenteSuave, borderRadius: radio.chico, padding: 12, gap: 8 }}>
          <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: '600', color: color.urgente }}>
            {afuera.length === 1 ? 'Queda un argumento afuera del escrito' : `Quedan ${afuera.length} argumentos afuera del escrito`}
          </Text>
          {afuera.map((a) => (
            <Text key={a.id} style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>{`• ${nombreDeArgumento(a, argumentos.indexOf(a) + 1)}`}</Text>
          ))}
          <Text style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>
            Si alguno discute el fondo, sumalo: la IA desarrolla solo los tildados, y esa parte quedaría vacía. Si no tiene fuentes, las busca entre las del
            análisis.
          </Text>
          <Boton
            titulo={afuera.length === 1 ? 'Sumarlo' : `Sumar los ${afuera.length}`}
            variante="secundario"
            chico
            onPress={() => onCambio({ ...seleccion, elegidos: [...seleccion.elegidos, ...afuera.map((a) => a.id)] })}
          />
        </View>
      ) : null}
      {enOrden.length > 0 ? (
        <Casilla
          marcada={seleccion.otrasFuentes}
          texto="Usar también las otras fuentes si hacen falta (por ejemplo, para el plazo)"
          onCambio={(v) => onCambio({ ...seleccion, otrasFuentes: v })}
        />
      ) : (
        <TextoSuave chico>Sin argumentos tildados, el escrito se arma con los hechos y todas las fuentes.</TextoSuave>
      )}
    </View>
  );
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
        minHeight: 44,
        paddingHorizontal: 12,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: color.primario,
        borderRadius: radio.chico,
        backgroundColor: color.superficie,
        opacity: tope ? 0.35 : pressed ? 0.6 : 1,
      })}>
      <Text style={{ fontSize: 15, fontWeight: '600', color: color.primario }}>{hacia === 'arriba' ? '↑ Subir' : '↓ Bajar'}</Text>
    </Pressable>
  );
}
