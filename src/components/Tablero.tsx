// Piezas del Tablero de análisis, estilo «Mesa de trabajo»: el menú de
// apartados, el contenido de cada uno y las acciones de cada fuente.
import { router, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';

import { formatoLargo, hoyISO, leerFecha } from '@/lib/fechas';
import {
  agruparPorClase,
  avanceDelTablero,
  avisoPlazoCorto,
  descripcionRegla,
  enItems,
  plazoCortoPorConfirmar,
  plazoDelProblema,
  errorDelTablero,
  huecosDelTablero,
  estadoSeccion,
  organoYFecha,
  porQueAplica,
  rutaVoz,
  SIN_FUENTE,
    type Apartado,
  type Seccion as IdSeccion,
} from '@/lib/tablero';
import { PlazoDeFondo } from '@/components/PlazoDeFondo';
import { plazosDeFondoDe, sinReglasInternas } from '@/lib/plazo-de-fondo';
import { verboPlazo } from '@/lib/plazos';
import { NOMBRE_JURISDICCION } from '@/lib/portales/portales';
import {
  CLASES_FUENTE,
  NOMBRE_CAMINO,
  NOMBRE_FUERZA,
  NOMBRE_ORIGEN,
  NOMBRE_POSICION,
  type Argumento,
  type ClaseFuente,
  type EscritoProblema,
  type FuenteProblema,
  type PapelFuente,
  type Problema,
  type RespuestaProblema,
  type VozDeProblema,
} from '@/lib/tipos';

import { nombreCorto, paginaDe } from '@/lib/citas';

import { redaccionesDelLado, type Lado } from '@/lib/redaccion';

import { cuentaDeCotejo } from '@/lib/argumentos';
import { filtrarGrupos, filtroVigente, fuentesVisibles, SIN_FILTRO, TIPOS_FUENTE, type FiltroFuentes } from '@/lib/filtroFuentes';

import { ElegirArgumento } from './Argumentos';
import { ElegirCaso } from './ElegirCaso';
import { BotonesFiltroFuentes } from './FiltroFuentes';
import { PasosQueHacer, type AccionesPasos, type AccionesRedaccion } from './QueHacer';
import { fueLeida } from '../../supabase/functions/_shared/fuente-leida';

import { color, noche, radio } from './tema';
import { Aviso, Boton, Campo, Etiqueta, TextoSuave, estilos } from './ui';

const COLOR_POSICION = { a_favor: color.ok, en_contra: color.urgente, neutra: color.textoSuave } as const;

/** Aire a los costados dentro del panel; las filas de fuentes llegan hasta el borde. */
const MARGEN = 20;

const ESTADO_ESCRITO: Record<EscritoProblema['estado'], string> = {
  generando: 'Redactando…',
  listo: 'Listo para revisar',
  error: 'No se pudo redactar',
};

function SeccionEstrategia({ p, redaccion, pasos }: { p: Problema; redaccion?: AccionesRedaccion; pasos: AccionesPasos }) {
  const [verOtros, setVerOtros] = useState(false);
  const lado: Lado = p.lado ?? 'particular';
  const escritos = redaccion?.escritos ?? [];
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {NOMBRE_CAMINO[p.camino] ? <Etiqueta texto={NOMBRE_CAMINO[p.camino]} tono="primario" /> : null}
        {p.lado ? <Etiqueta texto={p.lado === 'administracion' ? 'Lado: administración' : 'Lado: particular'} /> : null}
      </View>
      <PasosQueHacer p={p} redaccion={redaccion} acciones={pasos} />
      {p.cambios?.length ? (
        <>
          <Subtitulo>Qué cambió con tus respuestas</Subtitulo>
          {p.cambios.map((c, i) => (
            <View key={i} style={{ gap: 4, borderTopWidth: 1, borderTopColor: color.linea, paddingTop: 10 }}>
              <Parrafo>{c.cambio}</Parrafo>
              <TextoSuave>
                {c.pregunta ? `${c.pregunta} ` : ''}
                {c.respuesta || 'No se pudo saber.'}
                {c.origen ? ` (${NOMBRE_ORIGEN[c.origen]})` : ''}
              </TextoSuave>
            </View>
          ))}
        </>
      ) : null}
      {p.riesgos.length ? (
        <>
          <Subtitulo>Riesgos</Subtitulo>
          <Lista items={p.riesgos} />
        </>
      ) : null}
      {p.por_que_camino ? (
        <>
          <Subtitulo>Por qué este camino</Subtitulo>
          <Parrafo>{p.por_que_camino}</Parrafo>
        </>
      ) : null}

      {redaccion ? (
        <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: color.borde, paddingTop: 10 }}>
          <Subtitulo>Escritos</Subtitulo>
          {escritos.length === 0 ? (
            <TextoSuave chico>Tocá «Redactar…» en el paso que elijas. La IA escribe el proyecto con los hechos y las fuentes de este tablero.</TextoSuave>
          ) : null}
          {escritos.map((e) => (
            <Pressable
              key={e.id}
              accessibilityRole="link"
              onPress={() => redaccion.onAbrir(e)}
              style={({ pressed }) => [
                { padding: 10, borderRadius: radio.chico, borderWidth: 1, borderColor: color.borde, gap: 2 },
                pressed && { backgroundColor: color.neutroSuave },
              ]}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>{e.titulo}</Text>
              <TextoSuave chico>
                {ESTADO_ESCRITO[e.estado]}
                {e.editado_at ? ' · editado' : ''}
              </TextoSuave>
            </Pressable>
          ))}
          <Boton
            titulo={verOtros ? 'Ocultar otros escritos' : 'Redactar otro escrito…'}
            variante="suave"
            chico
            onPress={() => setVerOtros(!verOtros)}
          />
          {verOtros ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {redaccionesDelLado(lado).map((r) => (
                <Boton key={r.id} titulo={r.titulo} variante="secundario" chico onPress={() => redaccion.onRedactar(r.id, null)} />
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export type AccionesFuente = {
  /** Caso al que se agregan las fuentes, si ya hay uno. */
  casoId: string | null;
  onDecidir: (f: FuenteProblema, decision: FuenteProblema['decision']) => Promise<void>;
  onAgregarAlCaso: (f: FuenteProblema, casoId: string) => Promise<boolean>;
  /** Abre el documento oficial de la fuente al lado (o encima, en celular). */
  onVer: (f: FuenteProblema) => void;
  /** Fuente cuyo documento está abierto. */
  vistaId: string | null;
  /** Null si la base no tiene la migración de argumentos: se ocultan esos botones. */
  argumentos: Argumento[] | null;
  onCotejar: (f: FuenteProblema, cotejada: boolean) => Promise<void>;
  /** Con `argumentoId` null crea uno nuevo con ese título. */
  onAgregarAlArgumento: (f: FuenteProblema, argumentoId: string | null, papel: PapelFuente, titulo: string) => Promise<void>;
  onQuitarDelArgumento: (f: FuenteProblema, argumentoId: string) => Promise<void>;
};

/** Muestra el contenido de un apartado o, mientras se arma, su estado. */
function Contenido({
  estado,
  onReintentar,
  children,
}: {
  estado: ReturnType<typeof estadoSeccion>;
  onReintentar?: () => void;
  children: ReactNode;
}) {
  if (estado.tipo === 'cargando') {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }} accessibilityLiveRegion="polite">
        <ActivityIndicator color={color.primario} size="small" />
        <TextoSuave>{estado.mensaje}</TextoSuave>
      </View>
    );
  }
  if (estado.tipo === 'pendiente') {
    return <TextoSuave>Este apartado lo completa la IA, si la usás: en «Fuentes», elegí las que sirven y tocá «Analizar con IA».</TextoSuave>;
  }
  if (estado.tipo === 'error') {
    return (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <TextoSuave>{estado.mensaje}</TextoSuave>
        {onReintentar ? <Boton titulo="Reintentar" variante="suave" chico onPress={onReintentar} /> : null}
      </View>
    );
  }
  return <>{children}</>;
}

function Subtitulo({ children }: { children: ReactNode }) {
  return (
    <Text accessibilityRole="header" style={{ fontSize: 16, lineHeight: 22, fontWeight: '700', color: color.texto, marginTop: 6 }}>
      {children}
    </Text>
  );
}

function Parrafo({ children }: { children: ReactNode }) {
  return (
    <Text selectable style={{ fontSize: 16, lineHeight: 24, color: color.texto }}>
      {children}
    </Text>
  );
}

function Lista({ items, numerada }: { items: string[]; numerada?: boolean }) {
  return (
    <View style={{ gap: 6 }}>
      {items.map((t, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
          <Text style={{ fontSize: 16, lineHeight: 24, color: color.textoSuave, fontWeight: '700', minWidth: 16 }}>
            {numerada ? `${i + 1}.` : '•'}
          </Text>
          <Text selectable style={{ flex: 1, fontSize: 16, lineHeight: 24, color: color.texto }}>
            {t}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** «Sin fuente encontrada: salarios caídos.» → «Salarios caídos.» */
function sinPrefijo(hueco: string): string {
  const x = hueco.replace(/^Sin fuente encontrada:\s*/, '');
  return x.charAt(0).toUpperCase() + x.slice(1);
}

function irA(ruta: string) {
  router.push(ruta as Href);
}

/** Una fuente en la lista. Tocarla muestra su documento al lado (encima, en celular). */
function FilaFuente({ f, acciones }: { f: FuenteProblema; acciones: AccionesFuente }) {
  const elegida = acciones.vistaId === f.id;
  const { corto, resto } = nombreCorto(f.titulo);
  const pagina = f.pagina ?? paginaDe(f.url);
  const sub = [
    organoYFecha(f),
    pagina ? `p. ${pagina}` : null,
    NOMBRE_FUERZA[f.fuerza].toLowerCase(),
    f.origen === 'web' ? 'sitio oficial' : f.origen === 'propia' ? 'tu biblioteca' : null,
    f.enlace_publico ? null : 'sin enlace público',
  ].filter(Boolean);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: elegida }}
      accessibilityHint="Muestra el documento con el pasaje marcado"
      onPress={() => acciones.onVer(f)}
      style={({ pressed }) => ({
        gap: 3,
        paddingVertical: 14,
        paddingHorizontal: MARGEN,
        borderTopWidth: 1,
        borderTopColor: color.linea,
        backgroundColor: elegida || pressed ? color.primarioSuave : color.superficie,
        opacity: f.decision === 'descartada' ? 0.65 : 1,
      })}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
        <Text style={{ flex: 1, fontSize: 16, lineHeight: 22, fontWeight: '600', color: color.primario }}>{corto}</Text>
        <Text style={{ fontSize: 14, lineHeight: 22, fontWeight: '600', color: fueLeida(f) ? COLOR_POSICION[f.posicion] : color.textoSuave }}>{fueLeida(f) ? NOMBRE_POSICION[f.posicion] : 'Para leer'}</Text>
      </View>
      {resto ? <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: '600', color: color.texto }}>{resto}</Text> : null}
      <Text style={{ fontSize: 15, lineHeight: 21, color: color.texto }}>{porQueAplica(f)}</Text>
      <Text style={{ fontSize: 13, lineHeight: 18, color: color.textoSuave }}>
        {f.cotejada_el !== undefined && f.decision !== 'descartada' ? (
          <Text style={{ fontWeight: '700', color: f.cotejada_el ? color.ok : color.urgente }}>{f.cotejada_el ? 'Cotejada' : 'Sin cotejar'} · </Text>
        ) : null}
        {f.decision === 'aceptada' ? <Text style={{ fontWeight: '700', color: color.ok }}>Aceptada · </Text> : null}
        {sub.join(' · ')}
      </Text>
    </Pressable>
  );
}

/** Lo que se puede hacer con la fuente abierta; va en la barra del documento. */
export function AccionesDeFuente({ f, acciones }: { f: FuenteProblema; acciones: AccionesFuente }) {
  const [eligiendoCaso, setEligiendoCaso] = useState(false);
  const [eligiendoArgumento, setEligiendoArgumento] = useState(false);
  const [cotejando, setCotejando] = useState(false);
  const [estado, setEstado] = useState<string | null>(null);
  const descartada = f.decision === 'descartada';

  async function agregar(casoId: string) {
    try {
      const nuevo = await acciones.onAgregarAlCaso(f, casoId);
      setEstado(nuevo ? 'Agregada al caso' : 'Ya estaba en el caso');
      setEligiendoCaso(false);
    } catch (e) {
      setEstado(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <View style={{ gap: 6 }}>
      <View style={[estilos.fila, { gap: 6 }]}>
        {!descartada && f.cotejada_el !== undefined ? (
          <Boton
            titulo={f.cotejada_el ? 'Cita cotejada. Desmarcar' : 'Marcar cita cotejada'}
            icono={f.cotejada_el ? 'bien' : undefined}
            variante={f.cotejada_el ? 'secundario' : 'primario'}
            chico
            cargando={cotejando}
            onPress={async () => {
              setCotejando(true);
              await acciones.onCotejar(f, !f.cotejada_el);
              setCotejando(false);
            }}
          />
        ) : null}
        {!descartada && acciones.argumentos ? (
          <Boton
            titulo="Agregar al argumento"
            variante="secundario"
            chico
            onPress={() => {
              setEligiendoCaso(false);
              setEligiendoArgumento(!eligiendoArgumento);
            }}
          />
        ) : null}
        {!descartada ? (
          <Boton
            titulo="Agregar al caso"
            variante="suave"
            chico
            onPress={() => (acciones.casoId ? agregar(acciones.casoId) : setEligiendoCaso(true))}
          />
        ) : null}
        <Boton
          titulo={descartada ? 'Restaurar' : 'Descartar'}
          variante="suave"
          chico
          onPress={() => {
            setEligiendoArgumento(false);
            if (!descartada && f.en_argumento) setEstado('Descartada. También salió de los argumentos donde estaba.');
            else setEstado(null);
            acciones.onDecidir(f, descartada ? null : 'descartada');
          }}
        />
        {f.clase === 'Doctrina' && f.ccyc_articulo ? (
          <Boton titulo="Ver comentario" variante="suave" chico onPress={() => irA(`/biblioteca/ccyc/${f.ccyc_articulo}`)} />
        ) : null}
      </View>
      {estado ? <TextoSuave chico>{estado}</TextoSuave> : null}
      {eligiendoArgumento && acciones.argumentos ? (
        <ElegirArgumento
          f={f}
          argumentos={acciones.argumentos}
          onAgregar={(id, papel, titulo) => acciones.onAgregarAlArgumento(f, id, papel, titulo)}
          onQuitar={(id) => acciones.onQuitarDelArgumento(f, id)}
          onCerrar={() => setEligiendoArgumento(false)}
        />
      ) : null}
      {eligiendoCaso ? <ElegirCaso yaVinculados={[]} onVincular={agregar} onCancelar={() => setEligiendoCaso(false)} /> : null}
    </View>
  );
}

function SeccionFuentes({
  titulo,
  fuentes,
  estado,
  acciones,
  onReintentar,
}: {
  titulo: string;
  fuentes: ReturnType<typeof agruparPorClase>[ClaseFuente];
  estado: ReturnType<typeof estadoSeccion>;
  acciones: AccionesFuente;
  onReintentar?: () => void;
}) {
  const [verDescartadas, setVerDescartadas] = useState(false);
  return (
    <View style={{ paddingTop: 14 }}>
      <View style={{ paddingHorizontal: MARGEN, paddingBottom: 10, gap: 6 }}>
        <Text accessibilityRole="header" style={{ fontSize: 15, fontWeight: '700', color: color.textoSuave }}>
          {titulo}
          {estado.tipo === 'lista' && fuentes.visibles.length ? ` (${fuentes.visibles.length})` : ''}
        </Text>
        <Contenido estado={estado} onReintentar={onReintentar}>
          {fuentes.visibles.length === 0 ? <TextoSuave>{SIN_FUENTE}</TextoSuave> : null}
        </Contenido>
      </View>
      {estado.tipo === 'lista' ? fuentes.visibles.map((f) => <FilaFuente key={f.id} f={f} acciones={acciones} />) : null}
      {estado.tipo === 'lista' && fuentes.descartadas.length > 0 ? (
        <View style={{ paddingHorizontal: MARGEN, paddingBottom: 12, alignItems: 'flex-start' }}>
          <Boton
            titulo={verDescartadas ? 'Ocultar descartadas' : `Ver descartadas (${fuentes.descartadas.length})`}
            variante="suave"
            chico
            onPress={() => setVerDescartadas(!verDescartadas)}
          />
        </View>
      ) : null}
      {verDescartadas ? fuentes.descartadas.map((f) => <FilaFuente key={f.id} f={f} acciones={acciones} />) : null}
    </View>
  );
}

function SeccionPlazos({ p }: { p: Problema }) {
  const s = p.plazo_sugerido;
  const [fechaTexto, setFechaTexto] = useState('');
  const notificacion = s?.notificacion ?? leerFecha(fechaTexto);
  const conFecha = { plazo_sugerido: s ? { ...s, notificacion } : null };
  const plazo = plazoDelProblema(conFecha);
  const corto = plazoCortoPorConfirmar(conFecha);
  const regla = plazo?.regla ?? null;
  const vencimiento = plazo?.resultado?.vencimiento ?? null;
  const avisos = plazo?.resultado?.avisos ?? [];
  const fondo = plazosDeFondoDe(p);
  const motivo = sinReglasInternas(s?.motivo);
  // Fuera de Tierra del Fuego hay cosas que el cálculo no resuelve solo: van siempre.
  const controles = plazo && plazo.regimen.jurisdiccion !== 'tdf' ? [`${NOMBRE_JURISDICCION[plazo.regimen.jurisdiccion]}: ${plazo.regimen.nombre}.`, ...(plazo.regla.nota ? [plazo.regla.nota] : []), ...plazo.regimen.avisos] : [];
  return (
    <View style={{ gap: 8 }}>
      {regla ? (
        <View
          style={{
            gap: 6,
            padding: 12,
            borderRadius: radio.chico,
            borderWidth: 1.5,
            borderColor: vencimiento ? color.urgenteFuerte : color.bordeFuerte,
            backgroundColor: vencimiento ? color.urgenteSuave : color.superficie,
          }}>
          {vencimiento ? (
            <Text style={{ fontSize: 17, fontWeight: '700', color: color.urgente }}>{verboPlazo(regla)} el {formatoLargo(vencimiento).toLowerCase()}</Text>
          ) : null}
          {corto ? (
            <Text selectable style={{ fontSize: 15, lineHeight: 21, fontWeight: '700', color: color.urgente }}>{avisoPlazoCorto(corto, hoyISO())}</Text>
          ) : null}
          <Text selectable style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>
            {descripcionRegla(regla)}
          </Text>
          {s?.notificacion ? (
            <TextoSuave chico>
              {regla.obligado
                ? `Corre desde ${regla.desde}. Fecha según el relato: ${formatoLargo(s.notificacion)}. Verificala en el cargo de recepción.`
                : `Notificación según el relato: ${formatoLargo(s.notificacion)}. Verificala en la cédula.`}
            </TextoSuave>
          ) : (
            <Campo
              etiqueta={regla.obligado ? `Fecha de ${regla.desde} (para calcular)` : 'Fecha de notificación (para calcular)'}
              value={fechaTexto}
              onChangeText={setFechaTexto}
              placeholder="dd/mm/aaaa"
              inputMode="numeric"
            />
          )}
          {[...avisos.slice(0, 2), ...controles.filter((c) => !avisos.slice(0, 2).includes(c))].map((a, i) => (
            <TextoSuave key={i} chico>
              {a}
            </TextoSuave>
          ))}
        </View>
      ) : null}
      {fondo.map((f) => (
        <PlazoDeFondo key={f.regla.id} plazo={f} hoy={hoyISO()} />
      ))}
      {motivo ? <Parrafo>{motivo}</Parrafo> : p.plazos && !fondo.length ? <Parrafo>{p.plazos}</Parrafo> : null}
      {!regla && !fondo.length && !motivo && !p.plazos ? <TextoSuave>No surge un plazo del relato.</TextoSuave> : null}
    </View>
  );
}

/** El menú de apartados: en columna al costado, o en tira arriba en el celular. */
export function MenuApartados({
  apartado,
  apartados,
  onCambio,
  cuenta,
  enTira,
}: {
  apartado: Apartado;
  apartados: { id: Apartado; titulo: string }[];
  onCambio: (a: Apartado) => void;
  cuenta: (a: Apartado) => number | null;
  enTira?: boolean;
}) {
  const items = apartados.map((a) => {
    const activo = a.id === apartado;
    const n = cuenta(a.id);
    const tinta = activo ? noche.fondo : noche.texto;
    return (
      <Pressable
        key={a.id}
        accessibilityRole="tab"
        accessibilityState={{ selected: activo }}
        aria-selected={activo}
        accessibilityLabel={n ? `${a.titulo}, ${n}` : a.titulo}
        onPress={() => onCambio(a.id)}
        style={({ pressed }) => ({
          minHeight: 44,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          paddingHorizontal: 14,
          borderRadius: 6,
          backgroundColor: activo ? '#FFFFFF' : pressed ? noche.linea : 'transparent',
        })}>
        <Text style={{ fontSize: 15, fontWeight: '600', color: tinta }}>{a.titulo}</Text>
        {n ? <Text style={{ fontSize: 14, color: tinta }}>{n}</Text> : null}
      </Pressable>
    );
  });
  if (!enTira) {
    return (
      <View accessibilityRole="tablist" style={{ gap: 2 }}>
        {items}
      </View>
    );
  }
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0, backgroundColor: noche.fondo }}
      contentContainerStyle={{ gap: 4, padding: 8 }}
      accessibilityRole="tablist">
      {items}
    </ScrollView>
  );
}

/** En qué paso va el armado, o por qué se cortó. */
export function EstadoDelArmado({
  p,
  ahora,
  pidiendo,
  onReintentar,
}: {
  p: Problema;
  ahora: number;
  /** Hay un pedido de armado en camino. */
  pidiendo: boolean;
  /** Retoma el armado desde el paso que se cortó. */
  onReintentar: () => void;
}) {
  const fallo = errorDelTablero(p, ahora);
  const avance = avanceDelTablero(p, ahora);
  if (fallo) {
    return (
      <View style={{ gap: 8, alignItems: 'flex-start' }}>
        <Aviso texto={`${fallo} Lo que ya se encontró queda guardado y no se descontó del cupo.`} />
        <Boton titulo="Reintentar" chico cargando={pidiendo} onPress={onReintentar} />
      </View>
    );
  }
  if (!avance) return null;
  const porciento = Math.round(avance.fraccion * 100);
  return (
    <View style={{ gap: 6, backgroundColor: color.primarioSuave, borderRadius: radio.chico, padding: 12 }}>
      <Text accessibilityLiveRegion="polite" style={{ fontSize: 15, fontWeight: '700', color: color.primario }}>
        Paso {avance.paso} de {avance.total}: {avance.texto}
      </Text>
      <View
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: porciento }}
        style={{ height: 6, borderRadius: 3, backgroundColor: color.superficie, overflow: 'hidden' }}>
        <View style={{ height: 6, width: `${porciento}%`, backgroundColor: color.primario }} />
      </View>
      <TextoSuave chico>{avance.falta} Podés salir de esta pantalla: sigue solo y se guarda.</TextoSuave>
    </View>
  );
}

/** El contenido del apartado elegido, para un problema. */
export function ContenidoApartado({
  apartado,
  p,
  resumen,
  fuentes,
  voces,
  ahora,
  acciones,
  onReintentar,
  filtro,
  onFiltro,
  redaccion,
  pasos,
  datosSueltos,
}: {
  apartado: Apartado;
  p: Problema;
  /** Resumen de la consulta, en renglones. */
  resumen: string[];
  fuentes: FuenteProblema[];
  voces: VozDeProblema[];
  ahora: number;
  acciones: AccionesFuente;
  onReintentar: () => void;
  /** Filtro de las fuentes. Lo guarda la pantalla, para no perderlo al ir a otro apartado. */
  filtro: FiltroFuentes;
  onFiltro: (f: FiltroFuentes) => void;
  redaccion?: AccionesRedaccion;
  pasos: AccionesPasos;
  /** Datos que sumó el abogado sin que estuvieran preguntados; null si las preguntas todavía se muestran acá. */
  datosSueltos: RespuestaProblema[] | null;
}) {
  const armando = !!avanceDelTablero(p, ahora);
  const grupos = agruparPorClase(fuentes);
  // Mientras se arma, cada clase se muestra cuando tiene algo; si se cortó, alcanza con que haya fuentes.
  const hay = (c: ClaseFuente) => (armando ? grupos[c].visibles.length > 0 : fuentes.length > 0);
  const est = (s: IdSeccion) =>
    estadoSeccion(p, s, ahora, s === 'voces' ? voces.length > 0 : CLASES_FUENTE.includes(s as ClaseFuente) && hay(s as ClaseFuente));

  if (apartado === 'fuentes') {
    const visibles = fuentesVisibles(fuentes);
    const vigente = filtroVigente(filtro, visibles);
    const filtrados = filtrarGrupos(grupos, vigente);
    const { total, cotejadas } = cuentaDeCotejo(fuentes);
    const tipo = TIPOS_FUENTE.find((t) => t.id === vigente.tipo);
    const recorta = !!vigente.posicion || vigente.sinCotejar;
    // Antes del análisis no hay clases vacías que mostrar.
    if (!p.tablero_estado && fuentes.length === 0) return null;
    const vacio = recorta && CLASES_FUENTE.every((c) => filtrados[c].visibles.length === 0);
    // Sin filtro se ven todas las clases, también las que no tienen nada.
    const clases = CLASES_FUENTE.filter((c) => (tipo ? c === tipo.clase : true) && ((!recorta && !!p.tablero_estado) || filtrados[c].visibles.length + (recorta ? 0 : filtrados[c].descartadas.length) > 0));
    return (
      <View style={{ paddingTop: 16, paddingBottom: 8 }}>
        <Text accessibilityRole="header" style={{ paddingHorizontal: MARGEN, fontSize: 17, lineHeight: 23, fontWeight: '700', color: color.texto }}>
          Fuentes del caso
        </Text>
        {cotejadas > 0 ? (
          <Text style={{ paddingHorizontal: MARGEN, fontSize: 15, color: color.textoSuave }}>
            {cotejadas} de {total} cotejadas
          </Text>
        ) : null}
        {visibles.length > 0 ? <BotonesFiltroFuentes visibles={visibles} filtro={vigente} onCambio={onFiltro} margen={MARGEN} /> : null}
        {vacio ? (
          <View style={{ paddingHorizontal: MARGEN, paddingTop: 14, gap: 6, alignItems: 'flex-start' }}>
            <TextoSuave>No hay fuentes con ese filtro.</TextoSuave>
            <Boton titulo="Ver todas" variante="secundario" chico onPress={() => onFiltro(SIN_FILTRO)} />
          </View>
        ) : null}
        {clases.map((c) => (
          <SeccionFuentes
            key={c}
            titulo={tipo?.titulo ?? c}
            fuentes={filtrados[c]}
            estado={est(c)}
            acciones={acciones}
            onReintentar={onReintentar}
          />
        ))}
      </View>
    );
  }

  let cuerpo: ReactNode;
  if (apartado === 'hacer') {
    cuerpo = (
      <Contenido estado={est('estrategia')} onReintentar={onReintentar}>
        <SeccionEstrategia p={p} redaccion={redaccion} pasos={pasos} />
      </Contenido>
    );
  } else if (apartado === 'contra') {
    cuerpo = (
      <Contenido estado={est('contraargumentos')} onReintentar={onReintentar}>
        {p.contraargumentos.length === 0 ? <TextoSuave>Sin contraargumentos previstos.</TextoSuave> : null}
        {p.contraargumentos.map((c, i) => (
          <View key={i} style={{ gap: 6, borderTopWidth: 1, borderTopColor: color.linea, paddingTop: 12 }}>
            <Text selectable style={{ fontSize: 16, lineHeight: 23, fontWeight: '700', color: color.texto }}>
              {c.argumento}
            </Text>
            <Parrafo>
              <Text style={{ fontWeight: '700', color: color.ok }}>Respuesta: </Text>
              {c.respuesta}
            </Parrafo>
          </View>
        ))}
      </Contenido>
    );
  } else if (apartado === 'plazos') {
    cuerpo = (
      <Contenido estado={est('plazos')} onReintentar={onReintentar}>
        <SeccionPlazos p={p} />
      </Contenido>
    );
  } else if (apartado === 'falta') {
    const huecos = huecosDelTablero(p);
    cuerpo =
      p.tablero_estado !== 'listo' ? (
        <TextoSuave>Se completa cuando termina el análisis.</TextoSuave>
      ) : huecos.length ? (
        <>
          <TextoSuave>No se encontró una fuente para estos puntos. Buscalos antes de presentar.</TextoSuave>
          <Lista items={huecos.map(sinPrefijo)} />
        </>
      ) : (
        <TextoSuave>No quedaron puntos sin fuente.</TextoSuave>
      );
  } else {
    // Con «Falta saber», las preguntas tienen su propio apartado.
    const preguntas = datosSueltos ? [] : enItems(p.preguntas);
    cuerpo = (
      <>
        {resumen.length ? <Parrafo>{resumen.join(' ')}</Parrafo> : null}
        {p.pretension ? (
          <>
            <Subtitulo>Qué quiere el cliente</Subtitulo>
            <Parrafo>{p.pretension}</Parrafo>
          </>
        ) : null}
        <Subtitulo>Relato</Subtitulo>
        {p.hechos ? <Parrafo>{p.hechos}</Parrafo> : <TextoSuave>Sin hechos cargados.</TextoSuave>}
        {datosSueltos?.length ? (
          <>
            <Subtitulo>Datos que sumaste</Subtitulo>
            <Lista items={datosSueltos.map((r) => `${r.pregunta ? `${r.pregunta} ` : ''}${r.sin_dato ? 'No se pudo saber.' : `${r.respuesta} (${NOMBRE_ORIGEN[r.origen!]})`}`)} />
          </>
        ) : null}
        {preguntas.length ? (
          <>
            <Subtitulo>Preguntas pendientes al cliente</Subtitulo>
            <Lista items={preguntas} />
          </>
        ) : null}
        <Subtitulo>Voces</Subtitulo>
        <Contenido estado={est('voces')} onReintentar={onReintentar}>
          {voces.length === 0 ? <TextoSuave>Sin voces del tesauro.</TextoSuave> : null}
          <View style={estilos.fila}>
            {voces.map((v) => (
              <Pressable
                key={v.voz_id}
                accessibilityRole="link"
                onPress={() => irA(rutaVoz(v.voz_id))}
                style={({ pressed }) => ({
                  minHeight: 44,
                  justifyContent: 'center',
                  borderWidth: 1,
                  borderColor: color.borde,
                  borderRadius: 6,
                  paddingHorizontal: 12,
                  backgroundColor: pressed ? color.primarioSuave : color.superficie,
                })}>
                <Text style={{ fontSize: 15, fontWeight: '600', color: color.primario }}>{v.voces?.nombre ?? `Voz ${v.voz_id}`}</Text>
              </Pressable>
            ))}
          </View>
        </Contenido>
      </>
    );
  }
  return <View style={{ paddingHorizontal: MARGEN, paddingBottom: MARGEN, gap: 12 }}>{cuerpo}</View>;
}

/** Título del problema con su estado. */
export function TituloProblema({ p, conUrgencia = true }: { p: Problema; conUrgencia?: boolean }) {
  return (
    <View style={{ gap: 6 }}>
      <Text accessibilityRole="header" style={{ fontSize: 18, lineHeight: 24, fontWeight: '700', color: color.texto }}>
        {p.titulo}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {conUrgencia && p.urgencia === 'alta' ? <Etiqueta texto="Urgente" tono="urgente" /> : null}
        {p.materia ? <Etiqueta texto={p.materia} /> : null}
        {p.estado === 'aceptado' ? <Etiqueta texto="Con caso abierto" tono="ok" /> : null}
        {p.estado === 'descartado' ? <Etiqueta texto="Descartado" /> : null}
      </View>
    </View>
  );
}
