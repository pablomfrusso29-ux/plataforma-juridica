import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Directos } from '@/components/biblioteca/Directos';
import { FichaLateral } from '@/components/biblioteca/FichaLateral';
import { Enlace, miles, PanelFiltros } from '@/components/biblioteca/Filtros';
import { Resultados, type AccesoConDestino } from '@/components/biblioteca/Resultados';
import { MisFuentes } from '@/components/MisFuentes';
import { Pestanas } from '@/components/Pestanas';
import { color, radio } from '@/components/tema';
import { Aviso, Boton, Cargando, Pantalla, TextoSuave, estilos, useEscritorio } from '@/components/ui';
import { enlacePublico, listarBiblioteca, type ItemBiblioteca } from '@/lib/biblioteca';
import { coincideCon, entender, TITULO_CCYC } from '@/lib/busquedaBiblioteca';
import { listarFuentes } from '@/lib/datos';
import { useEsEditor } from '@/lib/editor';
import { LUGARES as LUGARES_DE_LA_PRUEBA, veoLaPrueba } from '@/lib/fallosPrueba';
import { NOMBRE_CORTO, PROVINCIAS } from '@/lib/gruposNormas';
import { filtrar, ID_CCYC, ordenar, SECCIONES, type Filtros, type Fuente } from '@/lib/ordenBiblioteca';
import { normalizar } from '@/lib/tesauro';
import { useCarga } from '@/lib/useCarga';
import { useJurisdiccion } from '@/lib/useJurisdiccion';
import { buscarVoces, useVoces, vozPorNombre } from '@/lib/voces';

type Vista = 'general' | 'mias';

/** Desde este ancho los filtros quedan siempre a la vista. */
const ANCHO_TRES_COLUMNAS = 1280;

const CCYC: ItemBiblioteca = {
  id: ID_CCYC,
  tipo: 'norma',
  titulo: TITULO_CCYC,
  categoria: 'Código',
  fecha: null,
  voces: [],
  url: null,
  lugar: 'nacion',
  ambito: 'Nacional',
};

export default function Biblioteca() {
  // La voz elegida va en la dirección, así los chips de una ficha llevan a la búsqueda.
  const params = useLocalSearchParams<{ voz?: string }>();
  const voz = params.voz || null;
  const setVoz = (v: string | null) => router.setParams({ voz: v ?? '' });

  const escritorio = useEscritorio();
  const tresColumnas = useWindowDimensions().width >= ANCHO_TRES_COLUMNAS;
  const insets = useSafeAreaInsets();
  const editor = useEsEditor();

  const { datos, error, cargando } = useCarga(listarBiblioteca);
  const { datos: enPrueba } = useCarga(veoLaPrueba);
  const { datos: mias, recargar: recargarMias } = useCarga(listarFuentes);
  const { voces: tesauro } = useVoces();

  const [vista, setVista] = useState<Vista>('general');
  const [busqueda, setBusqueda] = useState('');
  const [lugar, elegirLugar] = useJurisdiccion();
  const [otros, setOtros] = useState<Omit<Filtros, 'lugar'>>({ conNacional: true, seccion: null, materia: null });
  const [filtrando, setFiltrando] = useState(false);
  const [elegida, setElegida] = useState<string | null>(null);

  const filtros = useMemo(() => ({ ...otros, lugar }), [otros, lugar]);
  const cambiar = ({ lugar: otro, ...resto }: Partial<Filtros>) => {
    if (otro !== undefined) elegirLugar(otro);
    setOtros((o) => ({ ...o, ...resto }));
  };

  const guardadas = useMemo(() => new Set((mias ?? []).map((f) => enlacePublico(f.url) ?? f.url)), [mias]);
  const materiaDeVoz = useMemo(() => new Map(tesauro.flatMap((v) => (v.materia ? [[v.id, v.materia] as const] : []))), [tesauro]);
  const todas = useMemo(() => (datos ? ordenar([CCYC, ...datos], materiaDeVoz) : []), [datos, materiaDeVoz]);
  const buscado = useMemo(() => entender(busqueda), [busqueda]);
  const base = useMemo(
    () =>
      todas.filter(
        (f) =>
          (!voz || f.voces.some((v) => v.nombre === voz)) &&
          coincideCon(buscado.palabras, [f.titulo, f.categoria, ...f.voces.map((v) => v.nombre)]),
      ),
    [todas, voz, buscado],
  );
  const { lista, porLugar, porSeccion, porMateria, sinMateria } = useMemo(() => filtrar(base, filtros), [base, filtros]);

  // Voces que coinciden con lo que se escribe, también por sinónimo: primero las que tienen fuentes.
  const q = normalizar(busqueda);
  const porVoz = useMemo(() => {
    const m = new Map<string, number>();
    for (const f of todas) for (const v of f.voces) m.set(v.nombre, (m.get(v.nombre) ?? 0) + 1);
    return m;
  }, [todas]);
  const vocesParaBuscar = useMemo(
    () =>
      q.length < 3
        ? []
        : buscarVoces(tesauro, busqueda, 20)
            .map((v) => ({ nombre: v.nombre, cantidad: porVoz.get(v.nombre) ?? 0 }))
            .filter((v) => v.cantidad > 0 && v.nombre !== voz)
            .sort((a, b) => b.cantidad - a.cantidad)
            .slice(0, 6),
    [q, busqueda, tesauro, porVoz, voz],
  );
  const vozActual = voz ? vozPorNombre(tesauro, voz) : null;

  const elegirVoz = (v: string) => {
    setVoz(v);
    setBusqueda('');
    setVista('general');
  };
  const quitarTodo = () => {
    setBusqueda('');
    if (voz) setVoz(null);
    cambiar({ lugar: null, seccion: null, materia: null });
  };

  const abrir = (id: string) => {
    if (id === ID_CCYC) router.push({ pathname: '/biblioteca/ccyc/[articulo]', params: { articulo: '1' } });
    else if (escritorio) setElegida(id);
    else router.push({ pathname: '/biblioteca/ficha/[id]', params: { id } });
  };

  // Los índices completos se ofrecen en su lugar mientras se recorre la lista, no al buscar.
  const recorriendo = !buscado.palabras.length && !buscado.articulo && !voz && !filtros.materia;
  const accesos: AccesoConDestino[] = !datos || !recorriendo
    ? []
    : [
        {
          seccion: 'leyes' as const,
          lugar: 'tdf' as const,
          titulo: 'Índice completo, con las derogadas',
          onPress: () => router.push('/biblioteca/leyes-tdf'),
        },
        {
          seccion: 'fallos' as const,
          lugar: 'tdf' as const,
          titulo: 'Buscar en el índice del Poder Judicial',
          onPress: () => router.push('/biblioteca/fallos'),
        },
        ...(enPrueba
          ? [
              {
                seccion: 'fallos' as const,
                lugar: 'nacion' as const,
                titulo: 'Doctrina de la Corte por tema: recurso extraordinario (la ves solo vos)',
                onPress: () => router.push('/biblioteca/doctrina'),
              },
            ]
          : []),
        ...(enPrueba
          ? LUGARES_DE_LA_PRUEBA.flatMap((nombre) => {
              const l = nombre === 'Nación' ? ('nacion' as const) : PROVINCIAS.find((p) => NOMBRE_CORTO[p] === nombre);
              return l
                ? [
                    {
                      seccion: 'fallos' as const,
                      lugar: l,
                      titulo:
                        l === 'nacion'
                          ? 'Corte Suprema y Cámara Contencioso Administrativo Federal (prueba, los ves solo vos)'
                          : 'Fallos de despido (prueba, los ves solo vos)',
                      onPress: () => router.push({ pathname: '/biblioteca/fallos-prueba', params: { lugar: nombre } }),
                    },
                  ]
                : [];
            })
          : []),
      ].filter((a) => (!lugar || a.lugar === lugar) && (!filtros.seccion || a.seccion === filtros.seccion));

  const activos: { texto: string; quitar: () => void }[] = [
    ...(voz ? [{ texto: `Voz: ${voz}`, quitar: () => setVoz(null) }] : []),
    ...(lugar ? [{ texto: lugar === 'nacion' ? 'Nación' : NOMBRE_CORTO[lugar], quitar: () => cambiar({ lugar: null }) }] : []),
    ...(filtros.seccion
      ? [{ texto: SECCIONES.find((s) => s.id === filtros.seccion)!.nombre, quitar: () => cambiar({ seccion: null }) }]
      : []),
    ...(filtros.materia ? [{ texto: filtros.materia, quitar: () => cambiar({ materia: null }) }] : []),
  ];

  const cuantas = `${miles(lista.length)} ${lista.length === 1 ? 'fuente' : 'fuentes'}`;
  const sinMateriaTdf = sinMateria.filter((f: Fuente) => f.lugar === 'tdf').length;

  const buscador = (
    <TextInput
      accessibilityLabel="Buscar en la Biblioteca"
      value={busqueda}
      onChangeText={setBusqueda}
      placeholder={escritorio ? 'Ley, tema o artículo: art. 245 contrato de trabajo' : 'Ley, tema o artículo'}
      placeholderTextColor={color.textoAyuda}
      autoCorrect={false}
      style={estilos.campo}
    />
  );
  const pestanas = (
    <Pestanas<Vista>
      items={[
        { id: 'general', titulo: 'Todas las fuentes' },
        { id: 'mias', titulo: 'Mis fuentes' },
      ]}
      valor={vista}
      onCambio={setVista}
    />
  );
  const panelFiltros = <PanelFiltros filtros={filtros} cambiar={cambiar} porLugar={porLugar} porSeccion={porSeccion} porMateria={porMateria} />;

  const tope = (
    <View style={[estilos.fila, { paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: color.linea }]}>
      {tresColumnas ? null : <Boton titulo="Filtros" variante="secundario" chico onPress={() => setFiltrando(true)} />}
      <Text accessibilityLiveRegion="polite" style={{ fontSize: 15, fontWeight: '700', color: color.texto }}>
        {datos ? cuantas : 'Cargando…'}
      </Text>
      {activos.map((a) => (
        <Pressable
          key={a.texto}
          accessibilityRole="button"
          accessibilityLabel={`Quitar ${a.texto}`}
          onPress={a.quitar}
          style={({ pressed }) => [estilos.opcion, estilos.opcionActiva, { minHeight: escritorio ? 36 : 44, paddingVertical: 4, paddingHorizontal: 10 }, pressed && { opacity: 0.6 }]}>
          <Text style={{ fontSize: 14, fontWeight: '600', color: color.primario }}>{a.texto}  ✕</Text>
        </Pressable>
      ))}
    </View>
  );

  const resultados = (
    <View style={{ paddingBottom: 20 }}>
      {vocesParaBuscar.length > 0 ? (
        <View style={{ gap: 6, padding: 16, paddingBottom: 4 }}>
          <TextoSuave chico>Buscar por voz</TextoSuave>
          <View style={estilos.fila}>
            {vocesParaBuscar.map((v) => (
              <Pressable
                key={v.nombre}
                accessibilityRole="button"
                accessibilityLabel={`Buscar por la voz ${v.nombre}`}
                onPress={() => elegirVoz(v.nombre)}
                style={({ pressed }) => [estilos.opcion, { paddingVertical: 6, paddingHorizontal: 10 }, pressed && estilos.opcionActiva]}>
                <Text style={{ fontSize: 14, color: color.texto }}>
                  {v.nombre} <Text style={{ color: color.textoSuave }}>{v.cantidad}</Text>
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
      {vozActual ? (
        <View style={{ paddingHorizontal: 8, paddingTop: 6 }}>
          <Enlace
            titulo="Ver la voz por clase ›"
            onPress={() => router.push({ pathname: '/biblioteca/voz/[id]', params: { id: String(vozActual.id) } })}
          />
        </View>
      ) : null}
      {error ? (
        <View style={{ padding: 16 }}>
          <Aviso texto={`No se pudo cargar la Biblioteca: ${error}`} />
        </View>
      ) : null}
      {cargando && !datos ? <Cargando /> : null}
      {sinMateriaTdf > 0 ? (
        <View style={{ margin: 16, marginBottom: 0, paddingHorizontal: 6, paddingTop: 10, borderRadius: radio.medio, backgroundColor: color.urgenteSuave }}>
          <Text style={{ fontSize: 14, lineHeight: 20, color: color.urgente, paddingHorizontal: 8 }}>
            {sinMateriaTdf === 1
              ? '1 norma de Tierra del Fuego todavía no tiene materia y acá no aparece.'
              : `${miles(sinMateriaTdf)} normas de Tierra del Fuego todavía no tienen materia y acá no aparecen.`}
          </Text>
          <Enlace titulo="Buscar sin materia" tinta={color.urgente} onPress={() => cambiar({ materia: null, lugar: 'tdf', conNacional: false })} />
        </View>
      ) : null}
      {buscado.articulo ? (
        <Directos palabras={buscado.palabras} articulo={buscado.articulo} normas={lista.filter((f) => f.id.startsWith('n-'))} />
      ) : null}
      <Resultados
        // Al cambiar lo que se busca, cada grupo vuelve a mostrar las primeras.
        key={[q, voz, lugar, filtros.seccion, filtros.materia].join('|')}
        lista={lista}
        unTipo={!!filtros.seccion}
        elegida={escritorio ? elegida : null}
        guardadas={guardadas}
        accesos={accesos}
        onElegir={(f) => abrir(f.id)}
      />
      {datos && lista.length === 0 ? (
        <View style={{ paddingHorizontal: 16, paddingTop: 20, gap: 4 }}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>No hay fuentes que coincidan</Text>
          <View style={{ marginHorizontal: -8 }}>
            <Enlace titulo="Quitar la búsqueda y los filtros" onPress={quitarTodo} />
          </View>
        </View>
      ) : null}
      {datos && lista.length > 0 ? (
        <View style={{ paddingHorizontal: 16, paddingTop: 20, gap: 10 }}>
          <TextoSuave chico>Son las normas principales, no todas. Cotejá el texto con el Boletín Oficial antes de citar.</TextoSuave>
          {editor ? <Boton titulo="Revisar voces sugeridas" variante="secundario" chico onPress={() => router.push('/biblioteca/revisar')} /> : null}
        </View>
      ) : null}
    </View>
  );

  const ventanaDeFiltros = (
    <Modal visible={filtrando && !tresColumnas} transparent animationType="fade" onRequestClose={() => setFiltrando(false)}>
      <View style={{ flex: 1, flexDirection: escritorio ? 'row' : 'column-reverse' }}>
        <View
          role="dialog"
          aria-label="Filtros"
          style={[
            { backgroundColor: color.superficie },
            escritorio ? { width: 330 } : { maxHeight: '86%', borderTopLeftRadius: 14, borderTopRightRadius: 14 },
          ]}>
          <ScrollView style={{ flexShrink: 1, flexGrow: escritorio ? 1 : 0 }} contentContainerStyle={{ padding: 14, paddingTop: 18 }}>
            {panelFiltros}
          </ScrollView>
          <View style={{ padding: 14, paddingBottom: 14 + insets.bottom, borderTopWidth: 1, borderTopColor: color.linea }}>
            <Boton titulo={`Ver ${cuantas}`} onPress={() => setFiltrando(false)} />
          </View>
        </View>
        <Pressable accessibilityLabel="Cerrar los filtros" onPress={() => setFiltrando(false)} style={{ flex: 1, backgroundColor: 'rgba(13, 26, 44, 0.5)' }} />
      </View>
    </Modal>
  );

  if (!escritorio) {
    return (
      <Pantalla titulo="Biblioteca" pestanas={pestanas} vista={vista}>
        {vista === 'mias' ? (
          <MisFuentes />
        ) : (
          <>
            {buscador}
            <View style={estilos.lista}>
              {tope}
              {resultados}
            </View>
            {ventanaDeFiltros}
          </>
        )}
      </Pantalla>
    );
  }

  return (
    <View style={estilos.pantalla}>
      <View
        style={[estilos.franja, { flexWrap: 'nowrap', paddingHorizontal: 24, paddingTop: 14 + insets.top }, { borderBottomWidth: 0, paddingBottom: 8 }]}>
        <Text accessibilityRole="header" style={estilos.titulo}>
          Biblioteca
        </Text>
        <View style={{ flex: 1, maxWidth: 760 }}>{vista === 'general' ? buscador : null}</View>
      </View>
      {pestanas}
      {vista === 'mias' ? (
        <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 16, maxWidth: 1100 }}>
          <MisFuentes />
        </ScrollView>
      ) : (
        <View style={{ flex: 1, minHeight: 0, flexDirection: 'row', gap: 16, paddingHorizontal: 24, paddingTop: 16 }}>
          {tresColumnas ? (
            <ScrollView role="region" aria-label="Filtros" style={[panel, { flexGrow: 0, flexShrink: 0, width: 252 }]} contentContainerStyle={{ padding: 10, paddingTop: 16, paddingBottom: 24 }}>
              {panelFiltros}
            </ScrollView>
          ) : null}
          <View role="region" aria-label="Resultados" style={[panel, { flex: 1, minWidth: 0 }]}>
            {tope}
            <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled">
              {resultados}
            </ScrollView>
          </View>
          <ScrollView
            // Con otra fuente, la ficha arranca de arriba.
            key={elegida ?? 'ninguna'}
            role="region"
            aria-label="Ficha de la fuente"
            style={[panel, { flexGrow: 0, flexShrink: 0, width: tresColumnas ? 404 : 372 }]}
            contentContainerStyle={{ padding: 18, paddingBottom: 28 }}
            keyboardShouldPersistTaps="handled">
            {elegida ? (
              <FichaLateral id={elegida} todas={todas} onElegir={abrir} onVoz={elegirVoz} onGuardada={recargarMias} />
            ) : (
              <TextoSuave>Elegí una fuente para ver su ficha.</TextoSuave>
            )}
          </ScrollView>
          {ventanaDeFiltros}
        </View>
      )}
    </View>
  );
}

/** Columna que llega hasta el borde de abajo y se desplaza sola. */
const panel = {
  backgroundColor: color.superficie,
  borderWidth: 1,
  borderBottomWidth: 0,
  borderColor: color.borde,
  borderTopLeftRadius: radio.medio,
  borderTopRightRadius: radio.medio,
};
