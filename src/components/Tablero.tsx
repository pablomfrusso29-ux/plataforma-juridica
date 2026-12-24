// Piezas del Tablero de análisis: la columna de cada problema con sus nueve
// secciones fijas y la tarjeta de cada fuente.
import * as Clipboard from 'expo-clipboard';
import { router, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { formatoLargo, leerFecha } from '@/lib/fechas';
import {
  agruparPorClase,
  avanceDelTablero,
  balance,
  descripcionRegla,
  enItems,
  escritoDelProblema,
  errorDelTablero,
  estadoSeccion,
  organoYFecha,
  rutaFicha,
  rutaVoz,
  SIN_FUENTE,
  citaParaCopiar,
  type Seccion as IdSeccion,
} from '@/lib/tablero';
import { buscarRegla, calcularPlazo, verboPlazo } from '@/lib/plazos';
import {
  NOMBRE_CAMINO,
  NOMBRE_FUERZA,
  NOMBRE_POSICION,
  type ClaseFuente,
  type EscritoProblema,
  type FuenteProblema,
  type Problema,
  type VozDeProblema,
} from '@/lib/tipos';

import { modoVisor, paginaDe, sitioDe } from '@/lib/citas';

import { MARCA, MARCA_SUAVE, PasajeMarcado } from './CitaVerificable';
import { buscarRedaccion, pasosDeEstrategia, redaccionesDelLado, type Lado } from '@/lib/redaccion';

import { ElegirCaso } from './ElegirCaso';
import { color, fuenteTitulo, radio } from './tema';
import { Aviso, Boton, Campo, Etiqueta, TextoSuave, estilos } from './ui';

const TONO_POSICION = { a_favor: 'ok', en_contra: 'urgente', neutra: 'neutro' } as const;
const BORDE_POSICION = { a_favor: color.ok, en_contra: color.urgenteFuerte, neutra: color.bordeFuerte };

/** Lo que hace falta para redactar escritos desde la estrategia. */
export type AccionesRedaccion = {
  escritos: EscritoProblema[];
  /** Abre la pantalla de redacción del tipo elegido (no consume IA hasta confirmar). */
  onRedactar: (tipo: string, paso: string | null) => void;
  onAbrir: (e: EscritoProblema) => void;
};

const ESTADO_ESCRITO: Record<EscritoProblema['estado'], string> = {
  generando: 'Redactando…',
  listo: 'Listo para revisar',
  error: 'No se pudo redactar',
};

function SeccionEstrategia({ p, redaccion }: { p: Problema; redaccion?: AccionesRedaccion }) {
  const [verOtros, setVerOtros] = useState(false);
  const pasos = pasosDeEstrategia(p.estrategia);
  const lado: Lado = p.lado ?? 'particular';
  const escritos = redaccion?.escritos ?? [];
  const yaHecho = (tipo: string) => escritos.find((e) => e.tipo === tipo && e.estado !== 'error');
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {NOMBRE_CAMINO[p.camino] ? <Etiqueta texto={NOMBRE_CAMINO[p.camino]} tono="primario" /> : null}
        {p.lado ? <Etiqueta texto={p.lado === 'administracion' ? 'Lado: administración' : 'Lado: particular'} /> : null}
      </View>
      {p.por_que_camino ? <Parrafo suave>{p.por_que_camino}</Parrafo> : null}
      {pasos.map((x, i) => {
        const r = x.escrito ? buscarRedaccion(x.escrito) : undefined;
        const hecho = r ? yaHecho(r.id) : undefined;
        return (
          <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
            <Text style={{ fontSize: 15, lineHeight: 22, color: color.primario, fontWeight: '700', minWidth: 18 }}>{i + 1}.</Text>
            <View style={{ flex: 1, gap: 6 }}>
              <Text selectable style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>
                {x.paso}
              </Text>
              {r && redaccion ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {hecho ? (
                    <Boton titulo={`Ver ${r.titulo.toLowerCase()}`} variante="secundario" chico onPress={() => redaccion.onAbrir(hecho)} />
                  ) : (
                    <Boton titulo={r.boton} variante="secundario" chico onPress={() => redaccion.onRedactar(r.id, x.paso)} />
                  )}
                  {hecho ? <Boton titulo="Redactar otro" variante="texto" chico onPress={() => redaccion.onRedactar(r.id, x.paso)} /> : null}
                </View>
              ) : null}
            </View>
          </View>
        );
      })}
      {p.riesgos.length ? (
        <>
          <Text style={{ fontSize: 14, fontWeight: '700', color: color.urgente }}>Riesgos</Text>
          <Lista items={p.riesgos} />
        </>
      ) : null}

      {redaccion ? (
        <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: color.borde, paddingTop: 10 }}>
          <Text style={{ fontSize: 14, fontWeight: '700', color: color.texto }}>Escritos</Text>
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
            variante="texto"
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
  onError: (e: string) => void;
  /** Abre el documento oficial de la fuente al lado (o encima, en celular). */
  onVer: (f: FuenteProblema) => void;
  /** Fuente cuyo documento está abierto. */
  vistaId: string | null;
};

/** Encabezado de sección: número, título y estado de carga propio. */
function Bloque({
  titulo,
  estado,
  onReintentar,
  children,
}: {
  titulo: string;
  estado: ReturnType<typeof estadoSeccion>;
  onReintentar?: () => void;
  children: ReactNode;
}) {
  return (
    <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: color.borde, paddingTop: 12 }}>
      <Text style={{ fontSize: 13, fontWeight: '700', letterSpacing: 0.6, color: color.primario, textTransform: 'uppercase' }}>
        {titulo}
      </Text>
      {estado.tipo === 'cargando' ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }} accessibilityLiveRegion="polite">
          <ActivityIndicator color={color.primario} size="small" />
          <TextoSuave>{estado.mensaje}</TextoSuave>
        </View>
      ) : estado.tipo === 'pendiente' ? (
        <TextoSuave>Esperando el análisis…</TextoSuave>
      ) : estado.tipo === 'error' ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <TextoSuave>{estado.mensaje}</TextoSuave>
          {onReintentar ? <Boton titulo="Reintentar" variante="texto" chico onPress={onReintentar} /> : null}
        </View>
      ) : (
        children
      )}
    </View>
  );
}

function Parrafo({ children, suave }: { children: ReactNode; suave?: boolean }) {
  return (
    <Text selectable style={{ fontSize: 15, lineHeight: 22, color: suave ? color.textoSuave : color.texto }}>
      {children}
    </Text>
  );
}

function Lista({ items, numerada }: { items: string[]; numerada?: boolean }) {
  return (
    <View style={{ gap: 6 }}>
      {items.map((t, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
          <Text style={{ fontSize: 15, lineHeight: 22, color: color.primario, fontWeight: '700', minWidth: 16 }}>
            {numerada ? `${i + 1}.` : '•'}
          </Text>
          <Text selectable style={{ flex: 1, fontSize: 15, lineHeight: 22, color: color.texto }}>
            {t}
          </Text>
        </View>
      ))}
    </View>
  );
}

function irA(ruta: string) {
  router.push(ruta as Href);
}

export function TarjetaFuente({ f, acciones }: { f: FuenteProblema; acciones: AccionesFuente }) {
  const [eligiendoCaso, setEligiendoCaso] = useState(false);
  const [estado, setEstado] = useState<string | null>(null);
  const ficha = rutaFicha(f);
  const sitio = sitioDe(f.url)?.nombre ?? null;
  const pagina = f.pagina ?? paginaDe(f.url);
  const sub = [organoYFecha(f), sitio !== f.organo ? sitio : null, pagina ? `p. ${pagina}` : null].filter(Boolean).join(' · ');
  const descartada = f.decision === 'descartada';
  const vista = acciones.vistaId === f.id;
  const conDocumento = modoVisor(f, true).tipo !== 'sin_documento';

  async function agregar(casoId: string) {
    const nuevo = await acciones.onAgregarAlCaso(f, casoId);
    setEstado(nuevo ? 'Agregada al caso' : 'Ya estaba en el caso');
    setEligiendoCaso(false);
  }

  return (
    <View
      style={{
        gap: 6,
        backgroundColor: vista ? MARCA_SUAVE : color.superficie,
        borderWidth: vista ? 2 : 1,
        borderColor: vista ? MARCA : color.borde,
        borderLeftWidth: 4,
        borderLeftColor: BORDE_POSICION[f.posicion],
        borderRadius: radio.chico,
        padding: 12,
        opacity: descartada ? 0.6 : 1,
      }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        <Etiqueta texto={NOMBRE_POSICION[f.posicion]} tono={TONO_POSICION[f.posicion]} />
        <Etiqueta texto={NOMBRE_FUERZA[f.fuerza]} tono="primario" />
        {f.origen === 'web' ? <Etiqueta texto="Sitio oficial" /> : null}
        {f.origen === 'propia' ? <Etiqueta texto="Tu biblioteca" /> : null}
        {!f.enlace_publico ? <Etiqueta texto="Sin enlace público" /> : null}
        {f.decision === 'aceptada' ? <Etiqueta texto="Aceptada" tono="ok" /> : null}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: vista }}
        accessibilityHint="Muestra el documento oficial con el pasaje marcado"
        onPress={() => (conDocumento ? acciones.onVer(f) : ficha ? irA(ficha) : null)}
        style={{ gap: 4 }}>
        <Text style={{ fontSize: 16, lineHeight: 21, fontWeight: '600', color: color.texto }}>{f.titulo}</Text>
        {sub ? <TextoSuave chico>{sub}</TextoSuave> : null}
      </Pressable>

      <Text selectable style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>
        <Text style={{ fontWeight: '700' }}>Por qué aplica: </Text>
        {f.por_que}
      </Text>
      {f.pasaje ? (
        <Pressable accessibilityRole="button" onPress={() => conDocumento && acciones.onVer(f)}>
          <PasajeMarcado pasaje={f.pasaje} chico />
        </Pressable>
      ) : f.regla && f.clase !== 'Normativa' ? (
        <Text selectable style={{ fontSize: 14, lineHeight: 20, color: color.textoSuave, fontStyle: f.origen === 'web' ? 'italic' : 'normal' }}>
          {f.origen === 'web' ? `«${f.regla}»` : `Regla: ${f.regla}`}
        </Text>
      ) : null}

      <View style={[estilos.fila, { gap: 4 }]}>
        {conDocumento ? (
          <Boton titulo={vista ? 'Documento abierto' : 'Ver documento'} variante={vista ? 'primario' : 'secundario'} chico onPress={() => acciones.onVer(f)} />
        ) : null}
        {ficha ? <Boton titulo="Abrir ficha" variante="texto" chico onPress={() => irA(ficha)} /> : null}
        {f.clase === 'Doctrina' && f.ccyc_articulo ? (
          <Boton titulo="Ver comentario" variante="texto" chico onPress={() => irA(`/biblioteca/ccyc/${f.ccyc_articulo}`)} />
        ) : null}
        <Boton
          titulo="Copiar cita"
          variante="texto"
          chico
          onPress={async () => {
            await Clipboard.setStringAsync(citaParaCopiar(f));
            setEstado('Cita copiada');
          }}
        />
        {!descartada ? (
          <Boton
            titulo="Agregar al caso"
            variante="texto"
            chico
            onPress={async () => {
              try {
                if (acciones.casoId) await agregar(acciones.casoId);
                else setEligiendoCaso(true);
              } catch (e) {
                acciones.onError(e instanceof Error ? e.message : String(e));
              }
            }}
          />
        ) : null}
        <Boton
          titulo={descartada ? 'Restaurar' : 'Descartar'}
          variante="texto"
          chico
          onPress={() => acciones.onDecidir(f, descartada ? null : 'descartada')}
        />
      </View>
      {estado ? <TextoSuave chico>{estado}</TextoSuave> : null}
      {eligiendoCaso ? (
        <ElegirCaso yaVinculados={[]} onVincular={(casoId) => agregar(casoId)} onCancelar={() => setEligiendoCaso(false)} />
      ) : null}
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
    <Bloque titulo={estado.tipo === 'lista' ? `${titulo} (${fuentes.visibles.length})` : titulo} estado={estado} onReintentar={onReintentar}>
      {fuentes.visibles.length === 0 ? <TextoSuave>{SIN_FUENTE}</TextoSuave> : null}
      {fuentes.visibles.map((f) => (
        <TarjetaFuente key={f.id} f={f} acciones={acciones} />
      ))}
      {fuentes.descartadas.length > 0 ? (
        <Boton
          titulo={verDescartadas ? 'Ocultar descartadas' : `Ver descartadas (${fuentes.descartadas.length})`}
          variante="texto"
          chico
          onPress={() => setVerDescartadas(!verDescartadas)}
        />
      ) : null}
      {verDescartadas ? fuentes.descartadas.map((f) => <TarjetaFuente key={f.id} f={f} acciones={acciones} />) : null}
    </Bloque>
  );
}

function SeccionPlazos({ p }: { p: Problema }) {
  const s = p.plazo_sugerido;
  const [fechaTexto, setFechaTexto] = useState('');
  const regla = s?.regla_id ? (buscarRegla(s.regla_id) ?? null) : null;
  const notificacion = s?.notificacion ?? leerFecha(fechaTexto);
  let vencimiento: string | null = null;
  let avisos: string[] = [];
  if (regla && notificacion) {
    try {
      const r = calcularPlazo({ notificacion, dias: regla.dias, fuero: regla.fuero, tipoDias: regla.tipoDias });
      vencimiento = r.vencimiento;
      avisos = r.avisos;
    } catch {
      vencimiento = null;
    }
  }
  const documentos = enItems(p.documentos);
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
            <Text style={{ fontSize: 17, fontWeight: '700', color: color.urgente }}>{verboPlazo(regla)} el {formatoLargo(vencimiento)}</Text>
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
          {avisos.slice(0, 2).map((a, i) => (
            <TextoSuave key={i} chico>
              {a}
            </TextoSuave>
          ))}
        </View>
      ) : null}
      {s?.motivo ? <Parrafo>{s.motivo}</Parrafo> : p.plazos ? <Parrafo>{p.plazos}</Parrafo> : null}
      {!regla && !s?.motivo && !p.plazos ? <TextoSuave>No surge un plazo del relato.</TextoSuave> : null}
      {documentos.length ? (
        <>
          <Text style={{ fontSize: 14, fontWeight: '700', color: color.texto }}>Documentos a pedir</Text>
          <Lista items={documentos} />
        </>
      ) : null}
    </View>
  );
}

export function ColumnaProblema({
  p,
  fuentes,
  voces,
  ahora,
  acciones,
  onReintentar,
  pidiendo = false,
  encabezado,
  redaccion,
}: {
  p: Problema;
  fuentes: FuenteProblema[];
  voces: VozDeProblema[];
  ahora: number;
  acciones: AccionesFuente;
  /** Retoma el armado desde el paso que se cortó. */
  onReintentar: () => void;
  /** Hay un pedido de armado en camino. */
  pidiendo?: boolean;
  /** Botones del problema (aceptar, pasar a escrito, reanalizar…). */
  encabezado?: ReactNode;
  redaccion?: AccionesRedaccion;
}) {
  const fallo = errorDelTablero(p, ahora);
  const avance = avanceDelTablero(p, ahora);
  const grupos = agruparPorClase(fuentes);
  // Mientras se arma, cada clase se muestra cuando tiene algo; si se cortó, alcanza con que haya fuentes.
  const hay = (c: ClaseFuente) => (avance ? grupos[c].visibles.length > 0 : fuentes.length > 0);
  const guardado: Partial<Record<IdSeccion, boolean>> = {
    voces: voces.length > 0,
    Normativa: hay('Normativa'),
    Precedentes: hay('Precedentes'),
    Fallos: hay('Fallos'),
    Doctrina: hay('Doctrina'),
  };
  const est = (s: IdSeccion) => estadoSeccion(p, s, ahora, guardado[s]);
  const preguntas = enItems(p.preguntas);
  const b = balance(fuentes);
  const escrito = escritoDelProblema(p);
  return (
    <View style={{ gap: 12 }}>
      {encabezado}
      {fallo ? (
        <View style={{ gap: 8 }}>
          <Aviso texto={`${fallo} Lo que ya se encontró queda guardado y no se descontó del cupo.`} />
          <Boton titulo="Reintentar" chico cargando={pidiendo} onPress={onReintentar} />
        </View>
      ) : null}
      {avance ? (
        <View style={{ gap: 6, backgroundColor: color.primarioSuave, borderRadius: radio.chico, padding: 10 }}>
          <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, fontWeight: '700', color: color.primario }}>
            Paso {avance.paso} de {avance.total}: {avance.texto}
          </Text>
          <View
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: 100, now: Math.round(avance.fraccion * 100) }}
            style={{ height: 6, borderRadius: 3, backgroundColor: color.superficie, overflow: 'hidden' }}>
            <View style={{ height: 6, width: `${Math.round(avance.fraccion * 100)}%`, backgroundColor: color.primario }} />
          </View>
          <TextoSuave chico>{avance.falta} Podés salir de esta pantalla: sigue solo y se guarda.</TextoSuave>
        </View>
      ) : null}
      {p.tablero_estado === 'listo' ? (
        <TextoSuave chico>
          {b.a_favor} a favor · {b.en_contra} en contra · {b.neutra} neutras
        </TextoSuave>
      ) : null}

      <Bloque titulo="1. Hechos relevantes" estado={est('hechos')}>
        {p.hechos ? <Parrafo>{p.hechos}</Parrafo> : <TextoSuave>Sin hechos cargados.</TextoSuave>}
        {p.pretension ? (
          <Parrafo>
            <Text style={{ fontWeight: '700' }}>Qué quiere el cliente: </Text>
            {p.pretension}
          </Parrafo>
        ) : null}
        {preguntas.length ? (
          <>
            <Text style={{ fontSize: 14, fontWeight: '700', color: color.texto }}>Preguntas pendientes al cliente</Text>
            <Lista items={preguntas} />
          </>
        ) : null}
      </Bloque>

      <Bloque titulo="2. Voces" estado={est('voces')} onReintentar={onReintentar}>
        {voces.length === 0 ? <TextoSuave>Sin voces del tesauro.</TextoSuave> : null}
        <View style={estilos.fila}>
          {voces.map((v) => (
            <Pressable
              key={v.voz_id}
              accessibilityRole="link"
              onPress={() => irA(rutaVoz(v.voz_id))}
              style={({ pressed }) => [
                {
                  borderWidth: 1,
                  borderColor: color.primario,
                  borderRadius: 16,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  backgroundColor: pressed ? color.primarioSuave : color.superficie,
                },
              ]}>
              <Text style={{ fontSize: 14, fontWeight: '600', color: color.primario }}>{v.voces?.nombre ?? `Voz ${v.voz_id}`}</Text>
            </Pressable>
          ))}
        </View>
      </Bloque>

      <SeccionFuentes titulo="3. Normativa" fuentes={grupos.Normativa} estado={est('Normativa')} acciones={acciones} onReintentar={onReintentar} />
      <SeccionFuentes titulo="4. Precedentes" fuentes={grupos.Precedentes} estado={est('Precedentes')} acciones={acciones} onReintentar={onReintentar} />
      <SeccionFuentes titulo="5. Fallos" fuentes={grupos.Fallos} estado={est('Fallos')} acciones={acciones} onReintentar={onReintentar} />
      <SeccionFuentes titulo="6. Doctrina" fuentes={grupos.Doctrina} estado={est('Doctrina')} acciones={acciones} onReintentar={onReintentar} />

      <Bloque titulo="7. Contraargumentos y respuesta" estado={est('contraargumentos')} onReintentar={onReintentar}>
        {p.contraargumentos.length === 0 ? <TextoSuave>Sin contraargumentos previstos.</TextoSuave> : null}
        {p.contraargumentos.map((c, i) => (
          <View key={i} style={{ gap: 4, backgroundColor: color.neutroSuave, borderRadius: radio.chico, padding: 10 }}>
            <Parrafo>
              <Text style={{ fontWeight: '700' }}>La otra parte puede decir: </Text>
              {c.argumento}
            </Parrafo>
            <Parrafo>
              <Text style={{ fontWeight: '700', color: color.ok }}>Respuesta: </Text>
              {c.respuesta}
            </Parrafo>
          </View>
        ))}
      </Bloque>

      <Bloque titulo="8. Estrategia y escritos" estado={est('estrategia')} onReintentar={onReintentar}>
        <SeccionEstrategia p={p} redaccion={redaccion} />
        {escrito ? <TextoSuave chico>Plantilla sugerida para «Pasar a escrito»: {escrito.titulo}</TextoSuave> : null}
      </Bloque>

      <Bloque titulo="9. Plazos y documentos" estado={est('plazos')} onReintentar={onReintentar}>
        <SeccionPlazos p={p} />
      </Bloque>

      {p.tablero_huecos && p.tablero_estado === 'listo' ? (
        <View style={{ gap: 4, borderTopWidth: 1, borderTopColor: color.borde, paddingTop: 12 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', letterSpacing: 0.6, color: color.textoSuave, textTransform: 'uppercase' }}>
            Lo que falta
          </Text>
          <Lista items={enItems(p.tablero_huecos)} />
        </View>
      ) : null}
    </View>
  );
}

/** Título del problema para la cabecera de su columna o de su acordeón. */
export function TituloProblema({ p, numero }: { p: Problema; numero: number }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontFamily: fuenteTitulo, fontSize: 21, lineHeight: 26, color: color.texto }}>
        {numero}. {p.titulo}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {p.urgencia === 'alta' ? <Etiqueta texto="Urgente" tono="urgente" /> : null}
        {p.materia ? <Etiqueta texto={p.materia} /> : null}
        {p.estado === 'aceptado' ? <Etiqueta texto="Aceptado" tono="ok" /> : null}
        {p.estado === 'descartado' ? <Etiqueta texto="Descartado" /> : null}
      </View>
    </View>
  );
}
