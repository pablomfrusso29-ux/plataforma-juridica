import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { InsigniaTipo } from '@/components/InsigniaTipo';
import { MisFuentes } from '@/components/MisFuentes';
import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Cargando, Fila, Lista, Pantalla, Selector, Tarjeta, TextoSuave, estilos } from '@/components/ui';
import { listarBiblioteca, NOMBRE_TIPO_BIBLIOTECA, type ItemBiblioteca, type TipoBiblioteca } from '@/lib/biblioteca';
import { veoLaPrueba } from '@/lib/fallosPrueba';
import { formatoCorto } from '@/lib/fechas';
import { useEsEditor } from '@/lib/editor';
import { normalizar } from '@/lib/tesauro';
import { buscarVoces, useVoces, vozPorNombre } from '@/lib/voces';
import { useCarga } from '@/lib/useCarga';

type Vista = 'general' | 'mias';

const TIPOS = Object.keys(NOMBRE_TIPO_BIBLIOTECA) as TipoBiblioteca[];
const POR_PAGINA = 40;

export default function Biblioteca() {
  // La voz elegida va en la dirección, así los chips de una ficha llevan a la búsqueda.
  const params = useLocalSearchParams<{ voz?: string }>();
  const voz = params.voz || null;
  const setVoz = (v: string | null) => router.setParams({ voz: v ?? '' });

  const [vista, setVista] = useState<Vista>('general');
  const { datos, error, cargando } = useCarga(listarBiblioteca);
  const { voces: tesauro } = useVoces();
  const editor = useEsEditor();
  const { datos: enPrueba } = useCarga(veoLaPrueba);
  const vozActual = voz ? vozPorNombre(tesauro, voz) : null;
  const [busqueda, setBusqueda] = useState('');
  const [tipo, setTipo] = useState<TipoBiblioteca | null>(null);
  const [mostrar, setMostrar] = useState(POR_PAGINA);

  const q = normalizar(busqueda);
  const todos = useMemo(() => datos ?? [], [datos]);
  const porVoz = voz ? todos.filter((i) => i.voces.some((v) => v.nombre === voz)) : todos;
  const porTexto = q ? porVoz.filter((i) => coincide(i, q)) : porVoz;
  const lista = tipo ? porTexto.filter((i) => i.tipo === tipo) : porTexto;

  // Cantidades por tipo y por voz, sobre lo que queda con los otros filtros.
  const cantidadTipo = contar(porTexto.map((i) => i.tipo));
  const cantidadVoz = contar(
    (tipo ? porTexto.filter((i) => i.tipo === tipo) : porTexto).flatMap((i) => i.voces.map((v) => v.nombre)),
  );
  const vocesFrecuentes = [...cantidadVoz.entries()]
    .filter(([v]) => v !== voz)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 12);

  // Voces que coinciden con lo que se escribe: las que tienen fuentes primero
  // y después las del tesauro que todavía no tienen ninguna.
  const todasLasVoces = useMemo(() => contar(todos.flatMap((i) => i.voces.map((v) => v.nombre))), [todos]);
  const sugeridas = useMemo(() => {
    if (q.length < 3) return [];
    const conFuentes = [...todasLasVoces.entries()]
      .filter(([v]) => normalizar(v).includes(q))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
    const ya = new Set(conFuentes.map(([v]) => normalizar(v)));
    // Las del tesauro también coinciden por sinónimo.
    const delTesauro = buscarVoces(tesauro, busqueda, 6)
      .filter((v) => !ya.has(normalizar(v.nombre)))
      .slice(0, Math.max(0, 6 - conFuentes.length))
      .map((v) => [v.nombre, todasLasVoces.get(v.nombre) ?? 0] as [string, number]);
    return [...conFuentes, ...delTesauro].filter(([v]) => v !== voz);
  }, [q, busqueda, todasLasVoces, voz, tesauro]);

  const hayFiltro = !!(q || tipo || voz);

  return (
    <Pantalla doble titulo="Biblioteca">
      <Selector<Vista>
        opciones={[
          { valor: 'general', etiqueta: 'Normas, fallos y dictámenes' },
          { valor: 'mias', etiqueta: 'Mis fuentes' },
        ]}
        valor={vista}
        onCambio={(v) => v && setVista(v)}
      />

      {vista === 'mias' ? (
        <MisFuentes />
      ) : (
        <>
          <Lista>
            <Fila onPress={() => router.push({ pathname: '/biblioteca/ccyc/[articulo]', params: { articulo: '1' } })}>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
                <InsigniaTipo tipo="norma" chica />
                <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: color.texto }}>
                  Código Civil y Comercial comentado
                </Text>
              </View>
              <TextoSuave chico>Texto oficial de la Ley 26.994 y el comentario de Infojus (ed. 2022), artículo por artículo.</TextoSuave>
            </Fila>
            <Fila onPress={() => router.push('/biblioteca/codigos-nacionales')}>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
                <InsigniaTipo tipo="norma" chica />
                <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: color.texto }}>Códigos nacionales</Text>
              </View>
              <TextoSuave chico>Penal, procesales, Aduanero, Aeronáutico, de Minería, Electoral y otros, con su texto por artículo.</TextoSuave>
            </Fila>
            <Fila onPress={() => router.push('/biblioteca/leyes-tdf')}>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
                <InsigniaTipo tipo="norma" chica />
                <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: color.texto }}>Leyes de Tierra del Fuego</Text>
              </View>
              <TextoSuave chico>Todas las leyes provinciales y territoriales, por número o tema, y si están vigentes.</TextoSuave>
            </Fila>
            <Fila onPress={() => router.push('/biblioteca/otras-provincias')}>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
                <InsigniaTipo tipo="norma" chica />
                <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: color.texto }}>Leyes de otras provincias</Text>
              </View>
              <TextoSuave chico>Las principales de Mendoza, Buenos Aires, CABA y Córdoba, con su texto por artículo.</TextoSuave>
            </Fila>
            <Fila onPress={() => router.push('/biblioteca/fallos')}>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
                <InsigniaTipo tipo="fallo" chica />
                <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: color.texto }}>Fallos de Tierra del Fuego</Text>
              </View>
              <TextoSuave chico>Índice propio de los fallos que publica el Poder Judicial, con sumario y enlace oficial.</TextoSuave>
            </Fila>
            {enPrueba ? (
              <Fila onPress={() => router.push('/biblioteca/fallos-prueba')}>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
                  <InsigniaTipo tipo="fallo" chica />
                  <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: color.texto }}>Fallos de despido (prueba)</Text>
                </View>
                <TextoSuave chico>Fallos de Córdoba con su texto completo. Se buscan por nombre, aunque esté mal escrito, o por palabras.</TextoSuave>
              </Fila>
            ) : null}
          </Lista>
          {editor ? (
            <Boton titulo="Revisar voces sugeridas" variante="secundario" onPress={() => router.push('/biblioteca/revisar')} />
          ) : null}
          <Campo
            etiqueta="Buscar"
            value={busqueda}
            onChangeText={(t) => {
              setBusqueda(t);
              setMostrar(POR_PAGINA);
            }}
            placeholder="Palabra, carátula o voz del tesauro"
            autoCorrect={false}
          />
          {sugeridas.length > 0 ? (
            <View style={{ gap: 6 }}>
              <TextoSuave chico>Buscar por voz</TextoSuave>
              <View style={estilos.fila}>
                {sugeridas.map(([v, n]) => (
                  <ChipConCantidad
                    key={v}
                    voz={v}
                    cantidad={n}
                    onPress={() => {
                      setVoz(v);
                      setBusqueda('');
                    }}
                  />
                ))}
              </View>
            </View>
          ) : null}

          {voz ? (
            <View style={[estilos.fila, { gap: 6 }]}>
              <TextoSuave>Voz:</TextoSuave>
              <ChipConCantidad voz={voz} cantidad={porVoz.length} activo onPress={() => setVoz(null)} />
              {vozActual ? (
                <Pressable
                  accessibilityRole="link"
                  onPress={() => router.push({ pathname: '/biblioteca/voz/[id]', params: { id: String(vozActual.id) } })}
                  style={{ paddingVertical: 10, paddingHorizontal: 4 }}>
                  <Text style={{ fontSize: 14, color: color.primario, fontWeight: '600' }}>Ver la voz por clase ›</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {datos ? (
            <Selector<TipoBiblioteca>
              opciones={TIPOS.map((t) => ({
                valor: t,
                etiqueta: `${NOMBRE_TIPO_BIBLIOTECA[t]} · ${cantidadTipo.get(t) ?? 0}`,
              }))}
              valor={tipo}
              onCambio={(t) => {
                setTipo(t);
                setMostrar(POR_PAGINA);
              }}
              permitirVacio
            />
          ) : null}

          {vocesFrecuentes.length > 0 ? (
            <View style={{ gap: 6 }}>
              <TextoSuave chico>Voces más frecuentes</TextoSuave>
              <View style={estilos.fila}>
                {vocesFrecuentes.map(([v, n]) => (
                  <ChipConCantidad key={v} voz={v} cantidad={n} onPress={() => setVoz(v)} />
                ))}
              </View>
            </View>
          ) : null}

          {error ? <Aviso texto={`No se pudo cargar la biblioteca: ${error}`} /> : null}
          {cargando && !datos ? <Cargando /> : null}

          {datos ? (
            <TextoSuave chico>
              {hayFiltro ? `${lista.length} de ${todos.length}` : todos.length}{' '}
              {todos.length === 1 ? 'fuente' : 'fuentes'}
            </TextoSuave>
          ) : null}

          {datos && lista.length === 0 ? (
            <Tarjeta>
              <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>No hay fuentes que coincidan</Text>
              {tipo === 'plenaria' ? (
                <TextoSuave>Las resoluciones plenarias están en revisión y todavía no se muestran.</TextoSuave>
              ) : null}
            </Tarjeta>
          ) : null}

          {lista.length > 0 ? (
            <Lista>
              {lista.slice(0, mostrar).map((i) => (
                <Fila key={i.id} onPress={() => router.push({ pathname: '/biblioteca/[id]', params: { id: i.id } })}>
                  <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
                    <InsigniaTipo tipo={i.tipo} chica />
                    <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: color.texto }}>{i.titulo}</Text>
                  </View>
                  <TextoSuave chico>{[i.categoria, i.fecha && formatoCorto(i.fecha)].filter(Boolean).join(' · ')}</TextoSuave>
                  {i.voces.length > 0 ? (
                    <Text numberOfLines={1} style={{ fontSize: 13, color: color.primario }}>
                      {i.voces
                        .slice(0, 3)
                        .map((v) => v.nombre)
                        .join(' · ')}
                      {i.voces.length > 3 ? ` y ${i.voces.length - 3} más` : ''}
                    </Text>
                  ) : null}
                </Fila>
              ))}
            </Lista>
          ) : null}
          {lista.length > mostrar ? (
            <Boton titulo={`Mostrar más (${lista.length - mostrar})`} variante="secundario" onPress={() => setMostrar(mostrar + POR_PAGINA)} />
          ) : null}
        </>
      )}
    </Pantalla>
  );
}

function ChipConCantidad({
  voz,
  cantidad,
  activo,
  onPress,
}: {
  voz: string;
  cantidad: number;
  activo?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={activo ? `Quitar la voz ${voz}` : `Buscar por la voz ${voz}`}
      onPress={onPress}
      style={[estilos.opcion, { minHeight: 44, paddingVertical: 8 }, activo && estilos.opcionActiva]}>
      <Text style={[estilos.opcionTexto, { fontSize: 14 }, activo && { color: color.primario, fontWeight: '600' }]}>
        {voz} <Text style={{ color: color.textoSuave }}>{cantidad}</Text>
        {activo ? '  ✕' : ''}
      </Text>
    </Pressable>
  );
}

function contar<T>(valores: T[]) {
  const m = new Map<T, number>();
  for (const v of valores) m.set(v, (m.get(v) ?? 0) + 1);
  return m;
}

function coincide(i: ItemBiblioteca, q: string) {
  return [i.titulo, i.categoria, ...i.voces.map((v) => v.nombre)].some((t) => normalizar(t).includes(q));
}
