import { useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { color, radio } from '@/components/tema';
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
    <View style={{ gap: 14 }}>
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
    <View role="radiogroup" aria-label={titulo}>
      <Text accessibilityRole="header" style={{ fontSize: 14, fontWeight: '700', color: color.texto, paddingHorizontal: 8, paddingBottom: 4 }}>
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
      <Text style={{ flex: 1, fontSize: escritorio ? 14 : 15, color: activa ? color.primario : color.texto, fontWeight: activa ? '600' : '400' }}>
        {nombre}
      </Text>
      <Text style={{ fontSize: 13, color: activa ? color.primario : color.textoSuave, fontVariant: ['tabular-nums'] }}>{miles(cantidad)}</Text>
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
