import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { color, colorVia, radio, rotuloChico } from '@/components/tema';
import { Casilla, useEscritorio } from '@/components/ui';
import { NOMBRE_CORTO, PROVINCIAS, type Lugar } from '@/lib/gruposNormas';
import { SECCIONES, type Conteo, type Filtros, type Seccion } from '@/lib/ordenBiblioteca';

const LUGARES: Lugar[] = ['nacion', ...PROVINCIAS];
/** Materias a la vista antes de «Ver todas». */
const MATERIAS_CORTAS = 7;

export const miles = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');

/** Jurisdicción, tipo de fuente y materia, cada opción con lo que se va a ver al elegirla. */
export function PanelFiltros({
  filtros,
  cambiar,
  porLugar,
  porSeccion,
  porMateria,
}: {
  filtros: Filtros;
  cambiar: (cambio: Partial<Filtros>) => void;
  porLugar: Conteo<Lugar>;
  porSeccion: Conteo<Seccion>;
  porMateria: Conteo<string>;
}) {
  const [todas, setTodas] = useState(false);
  const { lugar, conNacional, seccion, materia } = filtros;
  const materias = [...porMateria.de.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  // La elegida queda a la vista aunque no esté entre las primeras.
  const visibles = todas ? materias : materias.filter(([m], i) => i < MATERIAS_CORTAS || m === materia);
  if (materia && !porMateria.de.has(materia)) visibles.push([materia, 0]);

  return (
    <View style={{ gap: 16 }}>
      <Grupo titulo="Jurisdicción">
        <Opcion nombre="Todas" cantidad={porLugar.total} activa={!lugar} onPress={() => cambiar({ lugar: null })} />
        {LUGARES.map((l) => (
          <Opcion
            key={l}
            nombre={l === 'nacion' ? 'Nación' : NOMBRE_CORTO[l]}
            cantidad={porLugar.de.get(l) ?? 0}
            activa={l === lugar}
            onPress={() => cambiar({ lugar: l })}
          />
        ))}
        {lugar && lugar !== 'nacion' ? (
          <View style={{ paddingHorizontal: 8 }}>
            <Casilla marcada={conNacional} onCambio={(v) => cambiar({ conNacional: v })} texto="Sumar lo nacional, que también rige ahí" />
          </View>
        ) : null}
      </Grupo>
      <Grupo titulo="Tipo de fuente">
        <Opcion nombre="Todos" cantidad={porSeccion.total} activa={!seccion} onPress={() => cambiar({ seccion: null })} />
        {SECCIONES.filter((s) => s.id === seccion || porSeccion.de.has(s.id)).map((s) => (
          <Opcion
            key={s.id}
            nombre={s.nombre}
            cantidad={porSeccion.de.get(s.id) ?? 0}
            activa={s.id === seccion}
            onPress={() => cambiar({ seccion: s.id })}
          />
        ))}
      </Grupo>
      <Grupo titulo="Materia">
        <Opcion nombre="Todas" cantidad={porMateria.total} activa={!materia} onPress={() => cambiar({ materia: null })} />
        {visibles.map(([m, n]) => (
          <Opcion key={m} nombre={m} cantidad={n} activa={m === materia} onPress={() => cambiar({ materia: m })} />
        ))}
        {materias.length > MATERIAS_CORTAS ? (
          <Enlace titulo={todas ? 'Ver menos materias' : 'Ver todas las materias'} onPress={() => setTodas(!todas)} />
        ) : null}
      </Grupo>
    </View>
  );
}

function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <View
      role="radiogroup"
      aria-label={titulo}
      style={{ padding: 10, paddingTop: 14, gap: 2, borderWidth: 1, borderColor: color.borde, borderRadius: radio.medio, backgroundColor: color.superficie }}>
      <Text accessibilityRole="header" style={[rotuloChico, { paddingHorizontal: 8, paddingBottom: 6 }]}>
        {titulo}
      </Text>
      {children}
    </View>
  );
}

function Opcion({ nombre, cantidad, activa, onPress }: { nombre: string; cantidad: number; activa: boolean; onPress: () => void }) {
  const escritorio = useEscritorio();
  return (
    <Pressable
      accessibilityRole="radio"
      aria-checked={activa}
      accessibilityLabel={`${nombre}, ${miles(cantidad)} ${cantidad === 1 ? 'fuente' : 'fuentes'}`}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        minHeight: escritorio ? 36 : 44,
        paddingHorizontal: 8,
        paddingVertical: 5,
        borderRadius: radio.chico,
        backgroundColor: activa || pressed ? color.primarioSuave : 'transparent',
      })}>
      <Text style={{ flex: 1, fontSize: escritorio ? 14 : 15, color: activa ? color.primario : color.textoSuave, fontWeight: activa ? '700' : '600' }}>
        {nombre}
      </Text>
      <View style={{ borderRadius: radio.pildora, paddingHorizontal: 8, paddingVertical: 1, backgroundColor: activa ? colorVia.judicial.fondo : color.neutroSuave }}>
        <Text style={{ fontSize: 12, lineHeight: 17, color: activa ? color.primario : color.textoSuave, fontVariant: ['tabular-nums'] }}>{miles(cantidad)}</Text>
      </View>
    </Pressable>
  );
}

/** Los dos filtros principales, para deslizar con el dedo cuando no entra la columna. */
export function FiltrosDeslizables({
  filtros,
  cambiar,
  porLugar,
  porSeccion,
}: {
  filtros: Filtros;
  cambiar: (cambio: Partial<Filtros>) => void;
  porLugar: Conteo<Lugar>;
  porSeccion: Conteo<Seccion>;
}) {
  const { lugar, seccion } = filtros;
  return (
    <View style={{ gap: 8 }}>
      <Tira etiqueta="Jurisdicción">
        <Pildora opcion texto="Todas" activa={!lugar} onPress={() => cambiar({ lugar: null })} />
        {LUGARES.map((l) => (
          <Pildora
            key={l}
            opcion
            texto={l === 'nacion' ? 'Nación' : NOMBRE_CORTO[l]}
            cantidad={porLugar.de.get(l) ?? 0}
            activa={l === lugar}
            onPress={() => cambiar({ lugar: l })}
          />
        ))}
      </Tira>
      <Tira etiqueta="Tipo de fuente">
        <Pildora opcion texto="Todos los tipos" activa={!seccion} onPress={() => cambiar({ seccion: null })} />
        {SECCIONES.filter((s) => s.id === seccion || porSeccion.de.has(s.id)).map((s) => (
          <Pildora
            key={s.id}
            opcion
            texto={s.nombre}
            cantidad={porSeccion.de.get(s.id) ?? 0}
            activa={s.id === seccion}
            onPress={() => cambiar({ seccion: s.id })}
          />
        ))}
      </Tira>
    </View>
  );
}

function Tira({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <ScrollView
      horizontal
      role="radiogroup"
      aria-label={etiqueta}
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ flexGrow: 0 }}
      contentContainerStyle={{ gap: 6 }}>
      {children}
    </ScrollView>
  );
}

/** Botón redondeado: un filtro (`opcion`), una voz o una búsqueda frecuente. */
export function Pildora({
  texto,
  cantidad,
  activa,
  opcion,
  accesible,
  onPress,
}: {
  texto: string;
  cantidad?: number;
  activa?: boolean;
  opcion?: boolean;
  accesible?: string;
  onPress: () => void;
}) {
  const escritorio = useEscritorio();
  // Los filtros sin elegir van en blanco; lo demás, en celeste.
  const blanca = opcion && !activa;
  return (
    <Pressable
      accessibilityRole={opcion ? 'radio' : 'button'}
      aria-checked={opcion ? !!activa : undefined}
      accessibilityLabel={accesible}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: escritorio ? 32 : 44,
        maxWidth: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: radio.pildora,
        borderWidth: 1,
        borderColor: activa ? color.primario : blanca ? color.borde : color.primarioBorde,
        backgroundColor: activa ? color.primario : blanca ? color.superficie : color.primarioSuave,
        opacity: pressed ? 0.6 : 1,
      })}>
      <Text style={{ flexShrink: 1, fontSize: 13, lineHeight: 18, fontWeight: '600', color: activa ? '#FFFFFF' : blanca ? color.textoSuave : color.primario }}>{texto}</Text>
      {cantidad === undefined ? null : (
        <Text style={{ fontSize: 12, color: activa ? '#FFFFFF' : color.textoAyuda, fontVariant: ['tabular-nums'] }}>{miles(cantidad)}</Text>
      )}
    </Pressable>
  );
}

/** Acción de texto dentro de un panel. */
export function Enlace({ titulo, onPress, accesible, tinta = color.primario }: { titulo: string; onPress: () => void; accesible?: string; tinta?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accesible}
      onPress={onPress}
      style={({ pressed }) => [{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8, alignSelf: 'flex-start' }, pressed && { opacity: 0.6 }]}>
      <Text style={{ fontSize: 14, fontWeight: '600', color: tinta }}>{titulo}</Text>
    </Pressable>
  );
}
