import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import { abrirAparte } from '@/components/CitaVerificable';
import { ElegirCaso } from '@/components/ElegirCaso';
import { InsigniaTipo } from '@/components/InsigniaTipo';
import { color, radio } from '@/components/tema';
import { Aviso, Boton, Cargando, Tarjeta, TextoSuave, estilos } from '@/components/ui';
import {
  agregarAlCaso,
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
import { NOMBRE_POSICION } from '@/lib/tipos';
import { tieneCopia } from '@/lib/ubicarArticulos';
import { useCarga } from '@/lib/useCarga';

import { Enlace, miles } from './Filtros';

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
  if (error) return <Aviso texto={`No se pudo cargar la ficha: ${error}`} />;
  if (!datos) return cargando ? <Cargando /> : <Aviso texto="Esta fuente no existe o todavía no se puede mostrar." />;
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

  const primero = f.articulos[0];
  const regla = f.sumarios[0]?.regla;
  const extracto = esNorma ? primero?.texto_vigente : (regla ?? f.texto);

  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 8 }}>
        <InsigniaTipo tipo={f.tipo} />
        <Text selectable accessibilityRole="header" aria-level={2} style={{ fontSize: 20, lineHeight: 26, fontWeight: '700', color: color.texto }}>
          {f.titulo}
        </Text>
        {linea.length > 0 ? <TextoSuave>{linea.join(' · ')}</TextoSuave> : null}
      </View>

      <View style={{ gap: 8 }}>
        {esNorma ? (
          <Boton
            titulo={Platform.OS === 'web' && tieneCopia(f.url) ? 'Abrir la norma con su original' : 'Abrir la norma'}
            onPress={verCompleta}
          />
        ) : (
          <Boton titulo="Abrir la ficha completa" onPress={verCompleta} />
        )}
        {f.url ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Boton titulo="Agregar a un caso" variante="secundario" chico onPress={() => setEligiendo(!eligiendo)} />
            </View>
            <View style={{ flex: 1 }}>
              {mia ? (
                <Boton
                  titulo="En Mis fuentes ›"
                  variante="secundario"
                  chico
                  onPress={() => router.push({ pathname: '/biblioteca/mias/[fuenteId]', params: { fuenteId: mia.id } })}
                />
              ) : (
                <Boton
                  titulo="Guardar"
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
          <View style={{ backgroundColor: color.neutroSuave, borderRadius: radio.medio, padding: 12 }}>
            <ElegirCaso
              yaVinculados={[]}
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

      <Seccion titulo="Problemas donde la usás">
        {uso.error ? <Aviso texto={`No se pudo ver dónde la usás: ${uso.error}`} /> : null}
        {uso.datos?.problemas.map((p) => (
          <Tarjeta
            key={p.id}
            style={{ padding: 12 }}
            onPress={() =>
              router.push({
                pathname: '/clientes/[clienteId]/consultas/[consultaId]',
                params: { clienteId: p.clienteId, consultaId: p.consultaId, problemaId: p.id },
              })
            }>
            <Text style={{ fontSize: 14, fontWeight: '600', color: color.texto }}>{p.titulo}</Text>
            <TextoSuave chico>{[p.cliente, NOMBRE_POSICION[p.posicion]].filter(Boolean).join(' · ')}</TextoSuave>
          </Tarjeta>
        ))}
        {uso.datos && uso.datos.problemas.length === 0 ? <TextoSuave>Todavía no la usaste en ningún problema.</TextoSuave> : null}
      </Seccion>

      <Seccion titulo="Verificación">
        <TextoSuave>
          {vigenteSegun ? `Texto: ${vigenteSegun}` : f.url ? `Fuente: ${sitioDe(f.url)}` : 'Sin enlace público'}
          {f.consultadaEl ? ` · consultada el ${formatoCorto(f.consultadaEl)}` : ''}
        </TextoSuave>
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
      </Seccion>

      {extracto ? (
        <Seccion titulo={esNorma ? `Art. ${primero.numero}${primero.epigrafe ? ` · ${primero.epigrafe}` : ''}` : regla ? 'Qué resuelve' : 'Resumen'}>
          <Text
            selectable
            style={{ fontSize: 14, lineHeight: 21, color: color.texto, backgroundColor: color.neutroSuave, borderRadius: radio.medio, padding: 12 }}>
            {recortar(extracto)}
          </Text>
        </Seccion>
      ) : null}

      {f.voces.length > 0 ? (
        <Seccion titulo={f.voces.every((v) => v.sugerida) ? 'Voces sugeridas, sin revisar' : 'Voces'}>
          <View style={estilos.fila}>
            {f.voces.map((v) => (
              <Pressable
                key={v.id}
                accessibilityRole="button"
                accessibilityLabel={`Ver las fuentes con la voz ${v.nombre}`}
                onPress={() => onVoz(v.nombre)}
                style={({ pressed }) => [estilos.opcion, { paddingHorizontal: 10, paddingVertical: 6 }, pressed && estilos.opcionActiva]}>
                <Text style={{ fontSize: 14, color: color.texto }}>{v.nombre}</Text>
              </Pressable>
            ))}
          </View>
        </Seccion>
      ) : null}

      {parecidas.length > 0 ? (
        <Seccion titulo="Del mismo tema">
          <View style={{ marginHorizontal: -8 }}>
            {parecidas.map((p) => (
              <Enlace key={p.id} titulo={p.titulo} onPress={() => onElegir(p.id)} />
            ))}
          </View>
        </Seccion>
      ) : null}
    </View>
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
    <View style={{ gap: 2 }}>
      <Text style={{ fontSize: 14, fontWeight: cotejada ? '600' : '400', color: cotejada ? color.ok : color.texto }}>
        {cotejada
          ? `Cotejada con el original${mia?.verificada_el ? ` el ${formatoCorto(fechaDeInstante(mia.verificada_el))}` : ''}`
          : 'Todavía no la cotejaste con el original.'}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 }}>
        <Boton titulo="Ver el original" variante="texto" chico onPress={() => abrirAparte(url)} />
        <Boton
          titulo={cotejada ? 'Desmarcar' : 'Marcar cotejada'}
          variante="texto"
          chico
          cargando={cargando}
          deshabilitado={deshabilitado}
          onPress={() => onCambio(!cotejada)}
        />
      </View>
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
