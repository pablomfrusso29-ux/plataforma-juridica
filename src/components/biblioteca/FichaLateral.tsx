import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import { abrirAparte } from '@/components/CitaVerificable';
import { ElegirCaso } from '@/components/ElegirCaso';
import { Icono } from '@/components/Icono';
import { Enlace } from '@/components/secciones';
import { color, radio } from '@/components/tema';
import { Aviso, Boton, Cargando, Etiqueta, Tarjeta, TextoSuave, estilos } from '@/components/ui';
import {
  agregarAlCaso,
  citaFormal,
  guardarEnMisFuentes,
  obtenerResumen,
  sitioDe,
  usoDeFuente,
  type ItemBiblioteca,
  type Resumen,
  type UsoDeFuente,
} from '@/lib/biblioteca';
import { actualizarFuente } from '@/lib/datos';
import { fechaDeInstante, formatoCorto } from '@/lib/fechas';
import { delMismoTema } from '@/lib/ordenBiblioteca';
import { NOMBRE_POSICION, type PosicionFuente } from '@/lib/tipos';
import { tieneCopia } from '@/lib/ubicarArticulos';
import { useCarga } from '@/lib/useCarga';

import { ArticulosDeNorma } from './ArticulosDeNorma';
import { CopiarCita } from './CopiarCita';
import { miles, Pildora } from './Filtros';
import { InsigniasDeFuente } from './Insignias';

const LARGO_EXTRACTO = 420;

/**
 * Lo que hay que saber de una fuente sin salir de la lista: qué es, dónde se
 * usa, si está cotejada y qué más hay del tema. En el celular es una pantalla.
 */
export function FichaLateral({
  id,
  todas,
  onElegir,
  onVoz,
  onGuardada,
}: {
  id: string;
  /** Para buscar las del mismo tema. */
  todas: ItemBiblioteca[];
  onElegir: (id: string) => void;
  onVoz: (voz: string) => void;
  onGuardada?: () => void;
}) {
  const { datos, error, cargando } = useCarga(() => obtenerResumen(id), id);
  if (error || !datos) {
    return (
      <View style={{ padding: 18 }}>
        {error ? (
          <Aviso texto={`No se pudo cargar la ficha: ${error}`} />
        ) : cargando ? (
          <Cargando />
        ) : (
          <Aviso texto="Esta fuente no existe o todavía no se puede mostrar." />
        )}
      </View>
    );
  }
  return <Cuerpo resumen={datos} todas={todas} onElegir={onElegir} onVoz={onVoz} onGuardada={onGuardada} />;
}

function Cuerpo({
  resumen: { ficha: f, cantidadArticulos, vigenteSegun },
  todas,
  onElegir,
  onVoz,
  onGuardada,
}: {
  resumen: Resumen;
  todas: ItemBiblioteca[];
  onElegir: (id: string) => void;
  onVoz: (voz: string) => void;
  onGuardada?: () => void;
}) {
  const uso = useCarga(() => usoDeFuente(f.id, f.url), f.id);
  const [pestana, setPestana] = useState<'texto' | 'usos' | 'verificacion'>('texto');
  const [eligiendo, setEligiendo] = useState(false);
  const [ocupado, setOcupado] = useState<'guardar' | 'cotejar' | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; tono: 'primario' | 'urgente' } | null>(null);

  const esNorma = f.id.startsWith('n-');
  const mia = uso.datos?.mia ?? null;
  const parecidas = delMismoTema(f, todas);
  const verCompleta = () => router.push({ pathname: '/biblioteca/[id]', params: { id: f.id } });

  const hacer = async (que: 'guardar' | 'cotejar', accion: () => Promise<unknown>) => {
    setOcupado(que);
    setAviso(null);
    try {
      await accion();
      await uso.recargar();
      onGuardada?.();
    } catch (e) {
      setAviso({ texto: e instanceof Error ? e.message : String(e), tono: 'urgente' });
    } finally {
      setOcupado(null);
    }
  };

  const linea = [
    f.organo,
    f.identificacion,
    !esNorma && f.fecha ? formatoCorto(f.fecha) : null,
    cantidadArticulos ? `${miles(cantidadArticulos)} ${cantidadArticulos === 1 ? 'artículo' : 'artículos'}` : null,
  ].filter(Boolean);

  const regla = f.sumarios[0]?.regla;
  const extracto = regla ?? f.texto;
  const cuantos = uso.datos?.cuantos ?? 0;

  return (
    <View>
      <View style={{ padding: 18, gap: 14, backgroundColor: color.superficieSuave }}>
        <View style={{ gap: 8 }}>
          <InsigniasDeFuente f={f} cotejada={uso.datos && f.url ? !!mia?.verificada : undefined} />
          <Text selectable accessibilityRole="header" aria-level={2} style={{ fontSize: 18, lineHeight: 24, fontWeight: '700', color: color.texto }}>
            {f.titulo}
          </Text>
          {linea.length > 0 ? <TextoSuave chico>{linea.join(' · ')}</TextoSuave> : null}
        </View>

        <View style={{ gap: 8 }}>
          <Boton
            titulo={!esNorma ? 'Abrir la ficha completa' : Platform.OS === 'web' && tieneCopia(f.url) ? 'Abrir la norma con su original' : 'Abrir la norma completa'}
            onPress={verCompleta}
          />
          {f.url ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Boton titulo="Agregar a un caso" variante="secundario" chico onPress={() => setEligiendo(!eligiendo)} />
              </View>
              <View style={{ flex: 1 }}>
                {mia ? (
                  <Boton
                    titulo="En Mis fuentes"
                    icono="guardado"
                    variante="secundario"
                    chico
                    onPress={() => router.push({ pathname: '/biblioteca/mias/[fuenteId]', params: { fuenteId: mia.id } })}
                  />
                ) : (
                  <Boton
                    titulo="Guardar"
                    icono="guardar"
                    accesible="Guardar en Mis fuentes"
                    variante="secundario"
                    chico
                    cargando={ocupado === 'guardar'}
                    deshabilitado={!uso.datos || !!ocupado}
                    onPress={() => hacer('guardar', () => guardarEnMisFuentes(f))}
                  />
                )}
              </View>
            </View>
          ) : (
            <TextoSuave chico>Esta fuente no tiene enlace público: no se puede guardar ni agregar a un caso.</TextoSuave>
          )}
          {aviso ? <Aviso texto={aviso.texto} tono={aviso.tono} /> : null}
          {eligiendo ? (
            <View style={{ backgroundColor: color.superficie, borderWidth: 1, borderColor: color.borde, borderRadius: radio.medio, padding: 12 }}>
              <ElegirCaso
                yaVinculados={uso.datos?.casos.map((c) => c.id) ?? []}
                onVincular={async (casoId, nota) => {
                  const nueva = await agregarAlCaso(f, casoId, nota);
                  setEligiendo(false);
                  setAviso({
                    texto: nueva ? 'Agregada al caso. También quedó en «Mis fuentes».' : 'Esa fuente ya estaba en el caso.',
                    tono: 'primario',
                  });
                  uso.recargar();
                  onGuardada?.();
                }}
                onCancelar={() => setEligiendo(false)}
              />
            </View>
          ) : null}
        </View>
      </View>

      <View accessibilityRole="tablist" style={{ flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.borde }}>
        <Pestana titulo={esNorma ? 'Artículos' : 'Resumen'} activa={pestana === 'texto'} onPress={() => setPestana('texto')} />
        <Pestana titulo={cuantos ? `Usos en casos (${miles(cuantos)})` : 'Usos en casos'} activa={pestana === 'usos'} onPress={() => setPestana('usos')} />
        <Pestana titulo="Verificación" activa={pestana === 'verificacion'} onPress={() => setPestana('verificacion')} />
      </View>

      <View style={{ padding: 16, paddingBottom: 24, gap: 16 }}>
        {pestana === 'texto' ? (
          <>
            {esNorma ? (
              <ArticulosDeNorma f={f} cantidad={cantidadArticulos} />
            ) : (
              <View style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text accessibilityRole="header" aria-level={3} style={{ flex: 1, fontSize: 14, fontWeight: '700', color: color.texto }}>
                    {regla ? 'Qué resuelve' : 'Resumen'}
                  </Text>
                  <CopiarCita cita={citaFormal(f)} de={f.titulo} />
                </View>
                {extracto ? (
                  <Text selectable style={{ fontSize: 14, lineHeight: 21, color: color.neutroTexto }}>
                    {recortar(extracto)}
                  </Text>
                ) : (
                  <TextoSuave>Todavía no hay texto cargado para esta fuente.</TextoSuave>
                )}
              </View>
            )}
            {f.voces.length > 0 ? (
              <Seccion titulo={f.voces.every((v) => v.sugerida) ? 'Voces sugeridas, sin revisar' : 'Voces'}>
                <View style={estilos.fila}>
                  {f.voces.map((v) => (
                    <Pildora key={v.id} texto={v.nombre} accesible={`Ver las fuentes con la voz ${v.nombre}`} onPress={() => onVoz(v.nombre)} />
                  ))}
                </View>
              </Seccion>
            ) : null}
            {parecidas.length > 0 ? (
              <Seccion titulo="Del mismo tema">
                <View>
                  {parecidas.map((p) => (
                    <Enlace key={p.id} texto={p.titulo} onPress={() => onElegir(p.id)} />
                  ))}
                </View>
              </Seccion>
            ) : null}
          </>
        ) : null}

        {pestana === 'usos' ? (
          <View style={{ gap: 10 }}>
            {uso.error ? <Aviso texto={`No se pudo ver dónde la usás: ${uso.error}`} /> : null}
            {!uso.datos && !uso.error ? <Cargando /> : null}
            {uso.datos?.problemas.map((p) => (
              <Uso
                key={p.id}
                titulo={p.titulo}
                cliente={p.cliente}
                posicion={p.posicion}
                onPress={() =>
                  router.push({
                    pathname: '/clientes/[clienteId]/consultas/[consultaId]',
                    params: { clienteId: p.clienteId, consultaId: p.consultaId, problemaId: p.id },
                  })
                }
              />
            ))}
            {uso.datos?.casos.map((c) => (
              <Uso
                key={c.id}
                titulo={c.titulo}
                cliente={c.cliente}
                nota={c.nota}
                onPress={() => router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]', params: { clienteId: c.clienteId, casoId: c.id } })}
              />
            ))}
            {uso.datos && uso.datos.problemas.length + uso.datos.casos.length === 0 ? (
              <TextoSuave>Todavía no la usaste en ningún caso.</TextoSuave>
            ) : null}
          </View>
        ) : null}

        {pestana === 'verificacion' ? (
          <View style={{ borderWidth: 1, borderColor: color.borde, borderRadius: 10, padding: 12, gap: 10 }}>
            <Text accessibilityRole="header" aria-level={3} style={{ fontSize: 14, fontWeight: '700', color: color.texto }}>
              De dónde sale el texto
            </Text>
            <TextoSuave>
              {f.url ? `Portal: ${sitioDe(f.url)}` : 'Sin enlace público'}
              {f.consultadaEl ? ` · consultado el ${formatoCorto(f.consultadaEl)}` : ''}
            </TextoSuave>
            {vigenteSegun ? <TextoSuave chico>{vigenteSegun}</TextoSuave> : null}
            {f.nota ? <TextoSuave chico>{f.nota}</TextoSuave> : null}
            {f.url ? (
              <Cotejo
                mia={mia}
                url={f.url}
                cargando={ocupado === 'cotejar'}
                deshabilitado={!uso.datos || !!ocupado}
                onCambio={(verificada) =>
                  hacer('cotejar', async () => actualizarFuente(mia?.id ?? (await guardarEnMisFuentes(f)), { verificada }))
                }
              />
            ) : null}
            {aviso?.tono === 'urgente' ? <Aviso texto={aviso.texto} /> : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

function Pestana({ titulo, activa, onPress }: { titulo: string; activa: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: activa }}
      aria-selected={activa}
      onPress={onPress}
      style={({ pressed }) => ({
        flexGrow: 1,
        flexShrink: 1,
        minHeight: 44,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 6,
        borderBottomWidth: 2,
        borderBottomColor: activa ? color.primario : 'transparent',
        backgroundColor: activa || pressed ? color.primarioSuave : color.superficie,
      })}>
      <Text style={{ textAlign: 'center', fontSize: 13, lineHeight: 17, fontWeight: '700', color: activa ? color.primario : color.textoAyuda }}>{titulo}</Text>
    </Pressable>
  );
}

function Uso({ titulo, cliente, posicion, nota, onPress }: { titulo: string; cliente: string | null; posicion?: PosicionFuente; nota?: string | null; onPress: () => void }) {
  return (
    <Tarjeta style={{ padding: 12, gap: 6, backgroundColor: color.superficieSuave }} onPress={onPress}>
      <Text style={{ fontSize: 14, lineHeight: 19, fontWeight: '700', color: color.texto }}>{titulo}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        {cliente ? <TextoSuave chico>{cliente}</TextoSuave> : null}
        {posicion ? <Etiqueta texto={NOMBRE_POSICION[posicion]} tono={posicion === 'a_favor' ? 'ok' : posicion === 'en_contra' ? 'peligro' : 'neutro'} /> : null}
      </View>
      {nota ? <TextoSuave chico>{nota}</TextoSuave> : null}
    </Tarjeta>
  );
}

/** Si el abogado comparó el texto con el original publicado. Al marcarla queda en «Mis fuentes». */
function Cotejo({
  mia,
  url,
  cargando,
  deshabilitado,
  onCambio,
}: {
  mia: UsoDeFuente['mia'];
  url: string;
  cargando: boolean;
  deshabilitado: boolean;
  onCambio: (verificada: boolean) => void;
}) {
  const cotejada = !!mia?.verificada;
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <Icono nombre={cotejada ? 'bien' : 'alerta'} tam={18} tinta={cotejada ? color.okFuerte : color.urgenteFuerte} />
        <Text style={{ flex: 1, fontSize: 14, lineHeight: 19, fontWeight: '600', color: cotejada ? color.ok : color.urgente }}>
          {cotejada
            ? `Cotejada con el original${mia?.verificada_el ? ` el ${formatoCorto(fechaDeInstante(mia.verificada_el))}` : ''}`
            : 'Todavía no la cotejaste con el original.'}
        </Text>
      </View>
      <Boton titulo="Ver el original" variante="secundario" chico onPress={() => abrirAparte(url)} />
      <Boton
        titulo={cotejada ? 'Quitar la marca de cotejada' : 'Marcar como cotejada'}
        variante={cotejada ? 'suave' : 'secundario'}
        chico
        cargando={cargando}
        deshabilitado={deshabilitado}
        onPress={() => onCambio(!cotejada)}
      />
    </View>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: color.linea, paddingTop: 12, gap: 8 }}>
      <Text accessibilityRole="header" aria-level={3} style={{ fontSize: 15, fontWeight: '700', color: color.texto }}>
        {titulo}
      </Text>
      {children}
    </View>
  );
}

function recortar(texto: string) {
  const t = texto.trim();
  return t.length <= LARGO_EXTRACTO ? t : `${t.slice(0, t.lastIndexOf(' ', LARGO_EXTRACTO))}…`;
}
