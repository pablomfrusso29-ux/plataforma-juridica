import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BarraSuperior } from '@/components/BarraSuperior';
import { Buscador } from '@/components/Buscador';
import { Icono } from '@/components/Icono';
import { Directos } from '@/components/biblioteca/Directos';
import { FichaLateral } from '@/components/biblioteca/FichaLateral';
import { Enlace, FiltrosDeslizables, miles, PanelFiltros, Pildora } from '@/components/biblioteca/Filtros';
import { Resultados, type AccesoConDestino } from '@/components/biblioteca/Resultados';
import { MisFuentes } from '@/components/MisFuentes';
import { Pestanas } from '@/components/Pestanas';
import { color, radio, toque } from '@/components/tema';
import { Aviso, Boton, Cargando, Pantalla, TextoSuave, estilos, useEscritorio } from '@/components/ui';
import { enlacePublico, listarBiblioteca, usosEnProblemas, type ItemBiblioteca } from '@/lib/biblioteca';
import { coincideCon, entender, TITULO_CCYC } from '@/lib/busquedaBiblioteca';
import { listarFuentes } from '@/lib/datos';
import { useEsEditor } from '@/lib/editor';
import { LUGARES as LUGARES_CON_FALLOS, veoLosFallos } from '@/lib/fallos';
import { NOMBRE_CORTO, NOMBRE_LUGAR, PROVINCIAS } from '@/lib/gruposNormas';
import { filtrar, ID_CCYC, ordenar, SECCIONES, type Filtros, type Fuente } from '@/lib/ordenBiblioteca';
import { normalizar } from '@/lib/tesauro';
import { useCarga } from '@/lib/useCarga';
import { useJurisdiccion } from '@/lib/useJurisdiccion';
import { casosPorFuente, cuantosCasos } from '@/lib/usosBiblioteca';
import { buscarVoces, useVoces, vozPorNombre } from '@/lib/voces';

const TITULO = 'Biblioteca Jurídica';
const BAJADA = 'Normas, fallos y doctrina, vinculados a tus casos';

type Vista = 'general' | 'mias';

type Frecuente = { nombre: string; texto?: string; voz?: string; seccion?: Filtros['seccion'] };
const FRECUENTES: Frecuente[] = [
  { nombre: 'Constituciones', seccion: 'constituciones' },
  { nombre: 'Art. 245 LCT', texto: 'art. 245 contrato de trabajo' },
  { nombre: 'Caducidad de instancia', voz: 'Caducidad de instancia' },
  { nombre: 'Resoluciones plenarias', seccion: 'plenarias' },
];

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
  const { datos: veoFallos } = useCarga(veoLosFallos);
  const { datos: mias, recargar: recargarMias } = useCarga(listarFuentes);
  const { datos: usos, recargar: recargarUsos } = useCarga(usosEnProblemas);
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

  const guardadas = useMemo(() => new Map((mias ?? []).map((f) => [enlacePublico(f.url) ?? f.url, f.verificada])), [mias]);
  const casosDe = useMemo(() => {
    const delAnalisis = casosPorFuente(usos ?? []);
    const vinculados = new Map((mias ?? []).map((f) => [enlacePublico(f.url) ?? f.url, f.caso_fuentes.flatMap((c) => c.casos?.id ?? [])]));
    return (f: Fuente) => cuantosCasos(delAnalisis.get(f.id) ?? [], (f.url && vinculados.get(f.url)) || []);
  }, [usos, mias]);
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

  /** Un toque reemplaza lo que se estaba buscando; la jurisdicción elegida se respeta. */
  const buscarFrecuente = ({ texto = '', voz: v, seccion }: Frecuente) => {
    setBusqueda(texto);
    if ((v ?? null) !== voz) setVoz(v ?? null);
    cambiar({ seccion: seccion ?? null, materia: null });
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
          lugar: 'nacion' as const,
          titulo: 'Doctrina de la Corte por tema: recurso extraordinario',
          onPress: () => router.push('/biblioteca/doctrina'),
        },
        ...(veoFallos
          ? LUGARES_CON_FALLOS.flatMap((nombre) => {
              const l = nombre === 'Nación' ? ('nacion' as const) : PROVINCIAS.find((p) => NOMBRE_LUGAR[p] === nombre || NOMBRE_CORTO[p] === nombre);
              return l
                ? [
                    {
                      seccion: 'fallos' as const,
                      lugar: l,
                      titulo: l === 'nacion' ? 'Buscar en la Corte Suprema y la Cámara Federal' : 'Buscar en los fallos con texto completo',
                      onPress: () => router.push({ pathname: '/biblioteca/fallos', params: { lugar: nombre } }),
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
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Buscador
        etiqueta="Buscar en la Biblioteca"
        valor={busqueda}
        onCambio={setBusqueda}
        ejemplo={escritorio ? 'Ley, tema o artículo: art. 245 contrato de trabajo' : 'Ley, tema o artículo'}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Agregar una norma o un fallo a Mis fuentes"
        onPress={() => router.push('/biblioteca/mias/nueva')}
        style={({ pressed }) => ({
          minHeight: toque,
          minWidth: toque,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          paddingHorizontal: escritorio ? 16 : 0,
          borderRadius: 10,
          borderWidth: 1,
          borderColor: color.bordeFuerte,
          backgroundColor: pressed ? color.borde : color.neutroSuave,
        })}>
        <Icono nombre="sumar" tam={20} tinta={color.neutroTexto} />
        {escritorio ? <Text style={{ fontSize: 14, fontWeight: '700', color: color.neutroTexto }}>Agregar norma o fallo</Text> : null}
      </Pressable>
    </View>
  );
  const frecuentes = (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ flexGrow: 0, flexShrink: 1 }}
      contentContainerStyle={{ alignItems: 'center', gap: 6 }}>
      <Text style={{ fontSize: 12, fontWeight: '600', color: color.textoAyuda }}>Búsquedas frecuentes:</Text>
      {FRECUENTES.map((f) => (
        <Pildora key={f.nombre} texto={f.nombre} accesible={`Buscar ${f.nombre}`} onPress={() => buscarFrecuente(f)} />
      ))}
    </ScrollView>
  );
  const pestanas = (
    <Pestanas<Vista>
      items={[
        { id: 'general', titulo: datos ? `Todas las fuentes (${miles(todas.length)})` : 'Todas las fuentes' },
        { id: 'mias', titulo: mias?.length ? `Mis fuentes (${miles(mias.length)})` : 'Mis fuentes' },
      ]}
      valor={vista}
      onCambio={setVista}
    />
  );
  const panelFiltros = <PanelFiltros filtros={filtros} cambiar={cambiar} porLugar={porLugar} porSeccion={porSeccion} porMateria={porMateria} />;

  const deslizables = <FiltrosDeslizables filtros={filtros} cambiar={cambiar} porLugar={porLugar} porSeccion={porSeccion} />;

  const tope = (
    <View style={[estilos.fila, { minHeight: 36, paddingBottom: 10 }]}>
      {tresColumnas ? null : <Boton titulo="Más filtros" icono="filtros" variante="secundario" chico onPress={() => setFiltrando(true)} />}
      <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, fontWeight: '600', color: color.textoSuave }}>
        {datos ? cuantas : 'Cargando…'}
      </Text>
      {activos.map((a) => (
        <Pressable
          key={a.texto}
          accessibilityRole="button"
          accessibilityLabel={`Quitar ${a.texto}`}
          onPress={a.quitar}
          style={({ pressed }) => [
            estilos.opcion,
            estilos.opcionActiva,
            { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: escritorio ? 32 : 44, paddingVertical: 4, paddingHorizontal: 12, borderRadius: radio.pildora },
            pressed && { opacity: 0.6 },
          ]}>
          <Text style={{ flexShrink: 1, fontSize: 13, fontWeight: '600', color: color.primario }}>{a.texto}</Text>
          <Icono nombre="cerrar" tam={14} tinta={color.primario} />
        </Pressable>
      ))}
    </View>
  );

  const resultados = (
    <View style={{ gap: 12, paddingBottom: 20 }}>
      {vocesParaBuscar.length > 0 ? (
        <View style={{ gap: 6 }}>
          <TextoSuave chico>Buscar por voz</TextoSuave>
          <View style={estilos.fila}>
            {vocesParaBuscar.map((v) => (
              <Pildora key={v.nombre} texto={v.nombre} cantidad={v.cantidad} accesible={`Buscar por la voz ${v.nombre}`} onPress={() => elegirVoz(v.nombre)} />
            ))}
          </View>
        </View>
      ) : null}
      {vozActual ? (
        <View style={{ marginHorizontal: -8 }}>
          <Enlace
            titulo="Ver la voz por clase ›"
            onPress={() => router.push({ pathname: '/biblioteca/voz/[id]', params: { id: String(vozActual.id) } })}
          />
        </View>
      ) : null}
      {error ? (
        <Aviso texto={`No se pudo cargar la Biblioteca: ${error}`} />
      ) : null}
      {cargando && !datos ? <Cargando /> : null}
      {sinMateriaTdf > 0 ? (
        <View style={{ paddingHorizontal: 6, paddingTop: 10, borderRadius: radio.medio, backgroundColor: color.urgenteSuave }}>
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
        casosDe={casosDe}
        accesos={accesos}
        onElegir={(f) => abrir(f.id)}
      />
      {datos && lista.length === 0 ? (
        <View style={{ paddingTop: 12, gap: 4 }}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>No hay fuentes que coincidan</Text>
          <View style={{ marginHorizontal: -8 }}>
            <Enlace titulo="Quitar la búsqueda y los filtros" onPress={quitarTodo} />
          </View>
        </View>
      ) : null}
      {datos && lista.length > 0 ? (
        <View style={{ gap: 10 }}>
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
            { backgroundColor: color.fondo },
            escritorio ? { width: 330 } : { maxHeight: '86%', borderTopLeftRadius: 14, borderTopRightRadius: 14 },
          ]}>
          <ScrollView style={{ flexShrink: 1, flexGrow: escritorio ? 1 : 0 }} contentContainerStyle={{ padding: 14, paddingTop: 18 }}>
            {panelFiltros}
          </ScrollView>
          <View style={{ padding: 14, paddingBottom: 14 + insets.bottom, borderTopWidth: 1, borderTopColor: color.linea, backgroundColor: color.superficie }}>
            <Boton titulo={`Ver ${cuantas}`} onPress={() => setFiltrando(false)} />
          </View>
        </View>
        <Pressable accessibilityLabel="Cerrar los filtros" onPress={() => setFiltrando(false)} style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.65)' }} />
      </View>
    </Modal>
  );

  if (!escritorio) {
    return (
      <Pantalla titulo={TITULO} sobre={BAJADA} pestanas={pestanas} vista={vista}>
        {vista === 'mias' ? (
          <MisFuentes />
        ) : (
          <>
            {buscador}
            {frecuentes}
            {deslizables}
            <View>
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
      <BarraSuperior titulo={TITULO} bajada={BAJADA} />
      {vista === 'general' ? (
        <View style={{ paddingHorizontal: 24, paddingTop: 14, paddingBottom: 6, backgroundColor: color.superficie }}>{buscador}</View>
      ) : null}
      <View style={{ flexDirection: 'row', backgroundColor: color.superficie }}>
        <View style={{ flexGrow: 1, flexShrink: 0 }}>{pestanas}</View>
        <View style={{ flexShrink: 1, minWidth: 0, justifyContent: 'center', paddingRight: 24, borderBottomWidth: 1, borderBottomColor: color.borde }}>
          {vista === 'general' ? frecuentes : null}
        </View>
      </View>
      {vista === 'mias' ? (
        <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 16, maxWidth: 1100 }}>
          <MisFuentes />
        </ScrollView>
      ) : (
        <View style={{ flex: 1, minHeight: 0, flexDirection: 'row', gap: 16, paddingHorizontal: 24, paddingTop: 16 }}>
          {tresColumnas ? (
            <ScrollView role="region" aria-label="Filtros" style={{ flexGrow: 0, flexShrink: 0, width: 248 }} contentContainerStyle={{ paddingBottom: 24 }}>
              {panelFiltros}
            </ScrollView>
          ) : null}
          <View role="region" aria-label="Resultados" style={{ flex: 1, minWidth: 0 }}>
            {tresColumnas ? null : <View style={{ paddingBottom: 10 }}>{deslizables}</View>}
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
            keyboardShouldPersistTaps="handled">
            {elegida ? (
              <FichaLateral id={elegida} todas={todas} onElegir={abrir} onVoz={elegirVoz} onGuardada={() => { recargarMias(); recargarUsos(); }} />
            ) : (
              <View style={{ alignItems: 'center', gap: 10, paddingHorizontal: 24, paddingVertical: 56 }}>
                <Icono nombre="biblioteca" tam={32} tinta={color.bordeFuerte} />
                <TextoSuave>Elegí una fuente para ver su ficha.</TextoSuave>
              </View>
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
