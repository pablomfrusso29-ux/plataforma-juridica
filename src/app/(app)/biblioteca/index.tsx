import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { InsigniaTipo } from '@/components/InsigniaTipo';
import { MisFuentes } from '@/components/MisFuentes';
import { ListaVoces } from '@/components/SelectorVoces';
import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Cargando, ControlSegmentado, Pantalla, PantallaConFijo, Selector, Tarjeta, TextoSuave, Titulo, estilos } from '@/components/ui';
import { abrirResultado } from '@/lib/abrir-resultado';
import { buscarBiblioteca, CLASES, type NombreClase, type Resultado } from '@/lib/biblioteca';
import { useEsEditor } from '@/lib/editor';
import { formatoCorto } from '@/lib/fechas';
import { useCarga } from '@/lib/useCarga';
import { buscarVoces, cantidadPorVoz, useVoces, vozPorNombre, type Voz } from '@/lib/voces';

type Vista = 'general' | 'mias';

/** Desde este ancho, en la web, el árbol de voces va en una columna al costado. */
const ANCHO_CON_ARBOL = 1000;
const POR_PAGINA = 30;

export default function Biblioteca() {
  const [vista, setVista] = useState<Vista>('general');
  const { width } = useWindowDimensions();
  const conArbol = Platform.OS === 'web' && width >= ANCHO_CON_ARBOL && vista === 'general';

  const encabezado = (
    <>
      <Titulo>Biblioteca</Titulo>
      <Selector<Vista>
        opciones={[
          { valor: 'general', etiqueta: 'Normas, precedentes, fallos y doctrina' },
          { valor: 'mias', etiqueta: 'Mis fuentes' },
        ]}
        valor={vista}
        onCambio={(v) => v && setVista(v)}
      />
    </>
  );

  if (vista === 'mias') {
    return (
      <Pantalla>
        {encabezado}
        <MisFuentes />
      </Pantalla>
    );
  }
  const general = <BibliotecaGeneral encabezado={encabezado} />;
  if (!conArbol) return general;
  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: color.fondo }}>
      <ScrollView
        style={{ width: 300, flexGrow: 0, borderRightWidth: 1, borderRightColor: color.borde }}
        contentContainerStyle={{ padding: 20, gap: 4 }}>
        <ArbolDeVoces />
      </ScrollView>
      <View style={{ flex: 1 }}>{general}</View>
    </View>
  );
}

/** Lee la voz elegida de la dirección: un id, o un nombre (enlaces viejos y chips de sumarios). */
function useVozElegida(voces: Voz[]) {
  const params = useLocalSearchParams<{ voz?: string }>();
  const crudo = params.voz || '';
  const voz = /^\d+$/.test(crudo) ? (voces.find((v) => v.id === Number(crudo)) ?? null) : crudo ? vozPorNombre(voces, crudo) : null;
  const setVoz = (v: Voz | null) => router.setParams({ voz: v ? String(v.id) : '' });
  return { voz, setVoz, nombreSinVoz: crudo && !/^\d+$/.test(crudo) && !voz && voces.length ? crudo : null };
}

function BibliotecaGeneral({ encabezado }: { encabezado: ReactNode }) {
  const editor = useEsEditor();
  const { voces } = useVoces();
  const { voz, setVoz, nombreSinVoz } = useVozElegida(voces);
  const [busqueda, setBusqueda] = useState('');
  const [q, setQ] = useState('');
  const [clase, setClase] = useState<NombreClase>('Normativa');
  const [soloConEnlace, setSoloConEnlace] = useState(false);
  // Órgano, año y página valen para una clase y una búsqueda: al cambiar, vuelven a cero.
  const [filtros, setFiltros] = useState<{ para: string; organo: string | null; anio: string | null; mostrar: number }>({
    para: '',
    organo: null,
    anio: null,
    mostrar: POR_PAGINA,
  });

  // Espera a que se termine de escribir antes de buscar.
  useEffect(() => {
    const t = setTimeout(() => setQ(busqueda.trim()), 350);
    return () => clearTimeout(t);
  }, [busqueda]);

  const clave = `${q}|${voz?.id ?? ''}`;
  const { datos, error, cargando } = useCarga(() => buscarBiblioteca(q || nombreSinVoz || '', voz ? [voz.id] : [], 200), clave);
  const frecuentes = useCarga(cantidadPorVoz);

  const para = `${clase}|${clave}`;
  const vigentes = filtros.para === para ? filtros : { para, organo: null, anio: null, mostrar: POR_PAGINA };
  const { organo, anio, mostrar } = vigentes;
  const cambiar = (c: Partial<typeof vigentes>) => setFiltros({ ...vigentes, ...c });
  const setOrgano = (o: string | null) => cambiar({ organo: o });
  const setAnio = (a: string | null) => cambiar({ anio: a });
  const setMostrar = (n: number) => cambiar({ mostrar: n });

  const resultados = useMemo(() => datos ?? [], [datos]);
  const deLaClase = resultados.filter((r) => r.clase === clase);
  const organos = contar(deLaClase.map((r) => r.organo).filter((o): o is string => !!o));
  const anios = contar(deLaClase.map((r) => r.fecha?.slice(0, 4)).filter((a): a is string => !!a));
  const lista = deLaClase.filter(
    (r) => (!organo || r.organo === organo) && (!anio || r.fecha?.startsWith(anio)) && (!soloConEnlace || r.enlace_publico),
  );

  const vocesSugeridas = busqueda.trim().length >= 3 ? buscarVoces(voces, busqueda, 5).filter((v) => v.id !== voz?.id) : [];
  const masFrecuentes = useMemo(() => {
    const m = frecuentes.datos;
    if (!m) return [];
    return [...m.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([id, n]) => ({ v: voces.find((x) => x.id === id), n }))
      .filter((x): x is { v: Voz; n: number } => !!x.v);
  }, [frecuentes.datos, voces]);

  return (
    <PantallaConFijo
      antes={
        <>
          {encabezado}
          <Tarjeta onPress={() => router.push({ pathname: '/biblioteca/ccyc/[articulo]', params: { articulo: '1' } })}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
              <InsigniaTipo tipo="doctrina" chica />
              <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: color.texto }}>Código Civil y Comercial comentado</Text>
            </View>
            <TextoSuave chico>Texto oficial de la Ley 26.994 y el comentario de Infojus (ed. 2022), artículo por artículo.</TextoSuave>
          </Tarjeta>
          <Tarjeta onPress={() => router.push('/biblioteca/fallos')}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
              <InsigniaTipo tipo="fallo" chica />
              <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: color.texto }}>Fallos de Tierra del Fuego</Text>
            </View>
            <TextoSuave chico>Índice propio de los fallos que publica el Poder Judicial, con sumario y enlace oficial.</TextoSuave>
          </Tarjeta>
          {editor ? <Boton titulo="Revisar voces sugeridas" variante="secundario" onPress={() => router.push('/biblioteca/revisar')} /> : null}

          <Campo
            etiqueta="Buscar"
            ayuda="Palabras, carátula, número o una voz del tesauro. Para dictar, usá el micrófono del teclado."
            value={busqueda}
            onChangeText={setBusqueda}
            placeholder="Ej.: contratación directa por urgencia"
            autoCorrect={false}
            returnKeyType="search"
            onSubmitEditing={() => setQ(busqueda.trim())}
          />
          {vocesSugeridas.length > 0 ? (
            <View style={{ gap: 4 }}>
              <TextoSuave chico>Buscar por voz</TextoSuave>
              <ListaVoces
                voces={vocesSugeridas}
                texto={busqueda}
                onElegir={(v) => {
                  setVoz(v);
                  setBusqueda('');
                }}
              />
            </View>
          ) : null}

          {voz ? (
            <View style={[estilos.fila, { alignItems: 'center' }]}>
              <TextoSuave>Voz:</TextoSuave>
              <ChipConCantidad nombre={voz.nombre} activo onPress={() => setVoz(null)} />
              <Pressable
                accessibilityRole="link"
                onPress={() => router.push({ pathname: '/biblioteca/voz/[id]', params: { id: String(voz.id) } })}
                style={{ paddingVertical: 10, paddingHorizontal: 4 }}>
                <Text style={{ fontSize: 14, color: color.primario, fontWeight: '600' }}>Ver la voz ›</Text>
              </Pressable>
            </View>
          ) : masFrecuentes.length > 0 && !busqueda ? (
            <View style={{ gap: 6 }}>
              <TextoSuave chico>Voces más frecuentes</TextoSuave>
              <View style={estilos.fila}>
                {masFrecuentes.map(({ v, n }) => (
                  <ChipConCantidad key={v.id} nombre={v.nombre} cantidad={n} onPress={() => setVoz(v)} />
                ))}
              </View>
            </View>
          ) : null}
        </>
      }
      fijo={
        <ControlSegmentado<NombreClase>
          opciones={CLASES.map((c) => ({
            valor: c,
            etiqueta: c,
            cantidad: datos ? String(resultados.filter((r) => r.clase === c).length) : '…',
          }))}
          valor={clase}
          onCambio={setClase}
        />
      }>
      {datos && deLaClase.length > 0 ? (
        <View style={{ gap: 8 }}>
          {organos.size > 1 ? (
            <Selector<string>
              etiqueta="Órgano"
              opciones={[...organos.entries()]
                .sort((a, b) => b[1] - a[1])
                .slice(0, 8)
                .map(([o, n]) => ({ valor: o, etiqueta: `${o} · ${n}` }))}
              valor={organo}
              onCambio={setOrgano}
              permitirVacio
            />
          ) : null}
          {anios.size > 1 ? (
            <Selector<string>
              etiqueta="Año"
              opciones={[...anios.keys()]
                .sort((a, b) => b.localeCompare(a))
                .slice(0, 12)
                .map((a) => ({ valor: a, etiqueta: a }))}
              valor={anio}
              onCambio={setAnio}
              permitirVacio
            />
          ) : null}
          <Selector<'si'>
            opciones={[{ valor: 'si', etiqueta: 'Solo con enlace público' }]}
            valor={soloConEnlace ? 'si' : null}
            onCambio={(v) => setSoloConEnlace(v === 'si')}
            permitirVacio
          />
        </View>
      ) : null}

      {error ? <Aviso texto={`No se pudo buscar: ${error}`} /> : null}
      {cargando ? <TextoSuave chico>{`Buscando ${clase.toLowerCase()}…`}</TextoSuave> : null}
      {!datos && cargando ? <Cargando /> : null}

      {datos && lista.length === 0 && !cargando ? (
        <Tarjeta>
          <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>Sin fuente encontrada en {clase.toLowerCase()}</Text>
          {clase === 'Precedentes' ? (
            <TextoSuave>Las resoluciones plenarias están en revisión y todavía no se muestran.</TextoSuave>
          ) : null}
        </Tarjeta>
      ) : null}

      {lista.slice(0, mostrar).map((r) => (
        <TarjetaResultado key={`${r.tipo}-${r.fuente_id}`} r={r} />
      ))}
      {lista.length > mostrar ? (
        <Boton titulo={`Mostrar más (${lista.length - mostrar})`} variante="secundario" onPress={() => setMostrar(mostrar + POR_PAGINA)} />
      ) : null}
    </PantallaConFijo>
  );
}

function TarjetaResultado({ r }: { r: Resultado }) {
  return (
    <Tarjeta onPress={() => abrirResultado(r)}>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
        <InsigniaTipo tipo={r.subtipo} chica />
        <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: color.texto }}>{r.titulo.trim()}</Text>
      </View>
      <TextoSuave chico>
        {[r.organo, r.fecha && formatoCorto(r.fecha), !r.enlace_publico && 'Sin enlace público'].filter(Boolean).join(' · ')}
      </TextoSuave>
      {r.resumen ? (
        <Text numberOfLines={2} style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>
          {r.resumen.replace(/\s+/g, ' ').trim()}
        </Text>
      ) : null}
    </Tarjeta>
  );
}

/** Columna de escritorio: las voces del tesauro agrupadas por materia. */
function ArbolDeVoces() {
  const { voces } = useVoces();
  const [abierta, setAbierta] = useState<string | null>(null);
  const porMateria = useMemo(() => {
    const m = new Map<string, Voz[]>();
    for (const v of voces) {
      const k = v.materia ?? 'Otras materias';
      m.set(k, [...(m.get(k) ?? []), v]);
    }
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [voces]);
  return (
    <>
      <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto, paddingBottom: 6 }}>Voces del tesauro</Text>
      {porMateria.map(([materia, lista]) => (
        <View key={materia}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: abierta === materia }}
            onPress={() => setAbierta(abierta === materia ? null : materia)}
            style={{ paddingVertical: 8, flexDirection: 'row', gap: 6 }}>
            <Text style={{ fontSize: 12, color: color.primario, width: 12 }}>{abierta === materia ? '▼' : '▶'}</Text>
            <Text style={{ flex: 1, fontSize: 14, color: color.texto }}>
              {materia} <Text style={{ color: color.textoSuave }}>{lista.length}</Text>
            </Text>
          </Pressable>
          {abierta === materia
            ? lista.map((v) => (
                <Pressable
                  key={v.id}
                  accessibilityRole="link"
                  onPress={() => router.setParams({ voz: String(v.id) })}
                  style={({ pressed }) => [{ paddingVertical: 5, paddingLeft: 18 }, pressed && { opacity: 0.6 }]}>
                  <Text style={{ fontSize: 13, color: color.texto }}>{v.nombre}</Text>
                </Pressable>
              ))
            : null}
        </View>
      ))}
    </>
  );
}

function ChipConCantidad({ nombre, cantidad, activo, onPress }: { nombre: string; cantidad?: number; activo?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={activo ? `Quitar la voz ${nombre}` : `Buscar por la voz ${nombre}`}
      onPress={onPress}
      style={[estilos.opcion, { minHeight: 44, paddingVertical: 8 }, activo && estilos.opcionActiva]}>
      <Text style={[estilos.opcionTexto, { fontSize: 14 }, activo && { color: color.primario, fontWeight: '600' }]}>
        {nombre}
        {cantidad != null ? <Text style={{ color: color.textoSuave }}> {cantidad}</Text> : null}
        {activo ? '  ✕' : ''}
      </Text>
    </Pressable>
  );
}

function contar(valores: string[]) {
  const m = new Map<string, number>();
  for (const v of valores) m.set(v, (m.get(v) ?? 0) + 1);
  return m;
}
