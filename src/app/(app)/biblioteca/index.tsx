import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { InsigniaTipo } from '@/components/InsigniaTipo';
import { MisFuentes } from '@/components/MisFuentes';
import { SeccionesBiblioteca } from '@/components/SeccionesBiblioteca';
import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Cargando, Fila, Lista, Pantalla, Selector, Tarjeta, TextoSuave, estilos } from '@/components/ui';
import { buscarArticulo, listarBiblioteca, NOMBRE_TIPO_BIBLIOTECA, type ItemBiblioteca, type TipoBiblioteca } from '@/lib/biblioteca';
import { coincideCon, entender, TITULO_CCYC } from '@/lib/busquedaBiblioteca';
import { ULTIMO_ARTICULO } from '@/lib/ccyc';
import { veoLaPrueba } from '@/lib/fallosPrueba';
import { formatoCorto } from '@/lib/fechas';
import { useEsEditor } from '@/lib/editor';
import { NOMBRE_CORTO, PROVINCIAS, valeEn, type Lugar } from '@/lib/gruposNormas';
import { normalizar } from '@/lib/tesauro';
import { buscarVoces, useVoces, vozPorNombre } from '@/lib/voces';
import { useCarga } from '@/lib/useCarga';
import { useJurisdiccion } from '@/lib/useJurisdiccion';

type Vista = 'general' | 'mias';

const TIPOS = Object.keys(NOMBRE_TIPO_BIBLIOTECA) as TipoBiblioteca[];
const POR_PAGINA = 40;
/** Normas en las que se busca un artículo cuando se escribe su número. */
const NORMAS_POR_ARTICULO = 6;

const OPCIONES_JURISDICCION: { valor: Lugar | 'todas'; etiqueta: string }[] = [
  { valor: 'todas', etiqueta: 'Todas' },
  { valor: 'nacion', etiqueta: 'Nación' },
  ...PROVINCIAS.map((p) => ({ valor: p, etiqueta: NOMBRE_CORTO[p] })),
];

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
  /** Solo las normas citadas en las fuentes, que tienen resumen o enlace y no el texto por artículo. */
  const [sueltas, setSueltas] = useState(false);
  const [mostrar, setMostrar] = useState(POR_PAGINA);

  const q = normalizar(busqueda);
  const [elegida, elegir] = useJurisdiccion();
  const buscado = useMemo(() => entender(busqueda), [busqueda]);
  const todos = useMemo(() => (datos ?? []).filter((i) => valeEn(i.lugar, elegida)), [datos, elegida]);
  const porVoz = voz ? todos.filter((i) => i.voces.some((v) => v.nombre === voz)) : todos;
  const porTexto = q ? porVoz.filter((i) => coincide(i, buscado.palabras)) : porVoz;
  const porTipo = tipo ? porTexto.filter((i) => i.tipo === tipo) : porTexto;
  const lista = sueltas ? porTipo.filter((i) => i.id.startsWith('r-')) : porTipo;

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
  const fallosPorLugar = contar(todos.filter((i) => i.tipo === 'fallo').map((i) => i.lugar));
  const verTipo = (t: TipoBiblioteca | null, citadas = false) => {
    setTipo(t);
    setSueltas(citadas);
    setMostrar(POR_PAGINA);
  };

  return (
    <Pantalla doble titulo="Biblioteca" vista={hayFiltro ? 'lista' : 'indice'}>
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
          <Campo
            etiqueta="Buscar"
            value={busqueda}
            onChangeText={(t) => {
              setBusqueda(t);
              setMostrar(POR_PAGINA);
            }}
            placeholder="Ej.: 24.240, ley de consumidor, art. 1757 código civil"
            autoCorrect={false}
          />
          <Selector<Lugar | 'todas'>
            etiqueta="Jurisdicción"
            opciones={OPCIONES_JURISDICCION}
            valor={elegida ?? 'todas'}
            onCambio={(l) => {
              elegir(l === 'todas' ? null : l);
              setMostrar(POR_PAGINA);
            }}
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

          {hayFiltro ? (
            <Boton
              titulo="‹ Volver al índice"
              variante="texto"
              onPress={() => {
                setBusqueda('');
                setVoz(null);
                verTipo(null);
              }}
            />
          ) : null}
          {q ? <Directos {...buscado} normas={lista.filter((i) => i.id.startsWith('n-'))} /> : null}
          {datos && hayFiltro ? (
            <Selector<TipoBiblioteca>
              opciones={TIPOS.filter((t) => t === tipo || cantidadTipo.get(t)).map((t) => ({
                valor: t,
                etiqueta: `${NOMBRE_TIPO_BIBLIOTECA[t]} · ${cantidadTipo.get(t) ?? 0}`,
              }))}
              valor={tipo}
              onCambio={(t) => verTipo(t)}
              permitirVacio
            />
          ) : null}

          {hayFiltro ? null : (
            <SeccionesBiblioteca
              elegida={elegida}
              cantidadTipo={cantidadTipo}
              fallosPorLugar={fallosPorLugar}
              fallosEnPrueba={!!enPrueba}
              verTipo={verTipo}
            />
          )}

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

          {datos && hayFiltro ? (
            <TextoSuave chico>
              {lista.length} de {todos.length} {todos.length === 1 ? 'fuente' : 'fuentes'}
            </TextoSuave>
          ) : null}

          {datos && hayFiltro && lista.length === 0 ? (
            <Tarjeta>
              <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>No hay fuentes que coincidan</Text>
              {tipo === 'plenaria' ? (
                <TextoSuave>Las resoluciones plenarias están en revisión y todavía no se muestran.</TextoSuave>
              ) : null}
            </Tarjeta>
          ) : null}

          {hayFiltro && lista.length > 0 ? (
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
          {hayFiltro && lista.length > mostrar ? (
            <Boton titulo={`Mostrar más (${lista.length - mostrar})`} variante="secundario" onPress={() => setMostrar(mostrar + POR_PAGINA)} />
          ) : null}
          {editor ? (
            <Boton titulo="Revisar voces sugeridas" variante="secundario" onPress={() => router.push('/biblioteca/revisar')} />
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

function coincide(i: ItemBiblioteca, palabras: string[]) {
  return coincideCon(palabras, [i.titulo, i.categoria, ...i.voces.map((v) => v.nombre)]);
}

/** Lo que se nombra de forma exacta: el Civil y Comercial, o un artículo de una norma. */
function Directos({ palabras, articulo, normas }: { palabras: string[]; articulo: string | null; normas: ItemBiblioteca[] }) {
  const ids = articulo && palabras.length > 0 ? normas.slice(0, NORMAS_POR_ARTICULO).map((n) => n.id.slice(2)) : [];
  const { datos } = useCarga(() => buscarArticulo(articulo ?? '', ids), `${articulo}|${ids.join()}`);
  const enCcyc = coincideCon(palabras, [TITULO_CCYC]) && (articulo ? Number(articulo) <= ULTIMO_ARTICULO : palabras.length > 0);
  const hallados = ids.flatMap((id) => (datos ?? []).filter((a) => a.norma_id === id));
  if (!enCcyc && hallados.length === 0) return null;
  return (
    <Lista>
      {enCcyc ? (
        <Fila onPress={() => router.push({ pathname: '/biblioteca/ccyc/[articulo]', params: { articulo: articulo ?? '1' } })}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>
            {articulo ? `Art. ${articulo} · ` : ''}
            {TITULO_CCYC}
          </Text>
          <TextoSuave chico>Con el comentario de Infojus, artículo por artículo.</TextoSuave>
        </Fila>
      ) : null}
      {hallados.map((a) => (
        <Fila key={a.id} onPress={() => router.push({ pathname: '/biblioteca/[id]', params: { id: `n-${a.norma_id}`, articulo: a.id } })}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>
            Art. {a.numero} · {normas.find((n) => n.id === `n-${a.norma_id}`)?.titulo}
          </Text>
          {a.epigrafe ? <TextoSuave chico>{a.epigrafe}</TextoSuave> : null}
        </Fila>
      ))}
    </Lista>
  );
}
