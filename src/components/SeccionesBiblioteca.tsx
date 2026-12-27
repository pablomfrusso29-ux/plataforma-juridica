import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import type { TipoBiblioteca } from '@/lib/biblioteca';
import { CONSTITUCION, LUGARES, NOMBRE_CORTO, NOMBRE_GRUPO, PROVINCIAS, valeEn, type Grupo, type Lugar } from '@/lib/gruposNormas';

import { Tarjeta, estilos, useEscritorio } from './ui';

type Entrada = { texto: string; onPress: () => void };

/** Provincias con fallos en la prueba de despido. */
const EN_PRUEBA: Lugar[] = ['mendoza', 'cordoba', 'pba'];

function abrir(grupo: Grupo, lugar: Lugar) {
  const constitucion = grupo === 'constituciones' ? CONSTITUCION[lugar] : null;
  if (constitucion) return router.push({ pathname: '/biblioteca/[id]', params: { id: `n-${constitucion}` } });
  // Las leyes de Tierra del Fuego tienen su índice completo, con el estado de cada una.
  if (grupo === 'leyes' && lugar === 'tdf') return router.push('/biblioteca/leyes-tdf');
  router.push({ pathname: '/biblioteca/normas/[grupo]/[lugar]', params: { grupo, lugar } });
}

/** El índice de la Biblioteca: qué hay, por clase y por jurisdicción. */
export function SeccionesBiblioteca({
  elegida,
  cantidadTipo,
  fallosPorLugar,
  fallosEnPrueba,
  verTipo,
}: {
  elegida: Lugar | null;
  cantidadTipo: Map<TipoBiblioteca, number>;
  /** Fallos citados de cada lugar; null, los de provincias que no están cargadas. */
  fallosPorLugar: Map<Lugar | null, number>;
  fallosEnPrueba: boolean;
  /** Muestra en la lista las fuentes de un tipo; `citadas`, solo las que no tienen el texto por artículo. */
  verTipo: (tipo: TipoBiblioteca, citadas?: boolean) => void;
}) {
  const escritorio = useEscritorio();

  const normas = (grupo: Grupo) => ({
    titulo: NOMBRE_GRUPO[grupo],
    entradas: LUGARES[grupo]
      .filter((l) => valeEn(l, elegida))
      .map((l) => ({ texto: l === 'nacion' && grupo === 'constituciones' ? 'Nacional' : NOMBRE_CORTO[l], onPress: () => abrir(grupo, l) })),
  });
  const verFallos = (lugar: Lugar | 'otras') => router.push({ pathname: '/biblioteca/jurisprudencia/[lugar]', params: { lugar } });
  const deTipo = (t: TipoBiblioteca, texto: string): Entrada[] => (cantidadTipo.get(t) ? [{ texto, onPress: () => verTipo(t) }] : []);

  const fallos: Entrada[] = [
    ...(['nacion', ...PROVINCIAS] as Lugar[])
      .filter((l) => valeEn(l, elegida))
      .filter((l) => l === 'tdf' || fallosPorLugar.has(l) || (fallosEnPrueba && EN_PRUEBA.includes(l)))
      .map((l) => ({ texto: l === 'nacion' ? 'Federales y nacionales' : NOMBRE_CORTO[l], onPress: () => verFallos(l) })),
    ...(!elegida && fallosPorLugar.has(null) ? [{ texto: 'Otras provincias', onPress: () => verFallos('otras') }] : []),
  ];

  const secciones = [
    normas('constituciones'),
    normas('codigos'),
    normas('leyes'),
    normas('decretos'),
    normas('resoluciones'),
    { titulo: 'Fallos', entradas: fallos },
    {
      titulo: 'Dictámenes y doctrina',
      entradas: [...deTipo('dictamen', 'Dictámenes'), ...deTipo('doctrina', 'Doctrina'), ...deTipo('plenaria', 'Resoluciones plenarias')],
    },
    normas('otras'),
    { titulo: 'Normas citadas', entradas: [{ texto: 'Citas y antecedentes, sin texto completo', onPress: () => verTipo('norma', true) }] },
  ].filter((s) => s.entradas.length > 0);

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      {secciones.map((s) => (
        <Tarjeta key={s.titulo} style={{ gap: 10, flexGrow: 1, flexBasis: escritorio ? '30%' : '100%' }}>
          <Text accessibilityRole="header" style={estilos.subtitulo}>
            {s.titulo}
          </Text>
          <View style={estilos.fila}>
            {s.entradas.map((e) => (
              <Pressable
                key={e.texto}
                accessibilityRole="button"
                accessibilityLabel={`${s.titulo}: ${e.texto}`}
                onPress={e.onPress}
                style={({ pressed }) => [estilos.opcion, { minHeight: 44, paddingVertical: 8 }, pressed && estilos.opcionActiva]}>
                <Text style={[estilos.opcionTexto, { fontSize: 14 }]}>{e.texto}</Text>
              </Pressable>
            ))}
          </View>
        </Tarjeta>
      ))}
    </View>
  );
}
