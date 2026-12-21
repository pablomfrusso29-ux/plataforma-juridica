import * as WebBrowser from 'expo-web-browser';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { InsigniaTipo } from '@/components/InsigniaTipo';
import { VocesDeFuente } from '@/components/SelectorVoces';
import { color, fuenteTitulo, toque } from '@/components/tema';
import { Aviso, Boton, Cargando, Etiqueta, Pantalla, Tarjeta, TextoSuave } from '@/components/ui';
import {
  enlacePublico,
  historiaDeArticulo,
  obtenerNorma,
  type ArticuloDeNorma,
  type ReferenciaDeArticulo,
  type Reglamentacion,
} from '@/lib/biblioteca';
import { formatoCorto } from '@/lib/fechas';
import { useCarga } from '@/lib/useCarga';
import { vocesDeFuentes, type VozDeFuente } from '@/lib/voces';

/** Una norma: índice de artículos con texto vigente, versiones, reglamentación y lo que cita cada artículo. */
export default function PantallaNorma() {
  const { id, articulo } = useLocalSearchParams<{ id: string; articulo?: string }>();
  const { datos, error, cargando } = useCarga(async () => {
    const norma = await obtenerNorma(id);
    const voces = norma?.articulos.length
      ? await vocesDeFuentes('articulo', norma.articulos.map((a) => a.id)).catch(() => new Map<string, VozDeFuente[]>())
      : new Map<string, VozDeFuente[]>();
    return { norma, voces };
  }, id);

  if (cargando && !datos) {
    return (
      <Pantalla arriba={false}>
        <Cargando />
      </Pantalla>
    );
  }
  if (error || !datos?.norma) {
    return (
      <Pantalla arriba={false}>
        <Aviso texto={error ?? 'Esta norma no está en la biblioteca.'} />
      </Pantalla>
    );
  }
  const { norma, voces } = datos;
  const url = enlacePublico(norma.url);
  const generales = norma.referencias.filter((r) => !r.articulo_id);

  return (
    <Pantalla arriba={false}>
      <Stack.Screen options={{ title: 'Norma' }} />
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row' }}>
          <InsigniaTipo tipo="norma" />
        </View>
        <Text style={{ fontFamily: fuenteTitulo, fontSize: 24, fontWeight: '600', color: color.texto }}>{norma.titulo}</Text>
        <TextoSuave chico>
          {[
            norma.ambito,
            norma.sancion && `sanción ${norma.sancion}`,
            norma.promulgacion && `promulgación ${norma.promulgacion}`,
            norma.publicacion && `publicación ${norma.publicacion}`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </TextoSuave>
        {norma.nota ? <TextoSuave>{norma.nota}</TextoSuave> : null}
        {url ? (
          <View style={{ flexDirection: 'row' }}>
            <Boton titulo="Ver texto oficial" variante="secundario" chico onPress={() => WebBrowser.openBrowserAsync(url)} />
          </View>
        ) : (
          <TextoSuave chico>Sin enlace público.</TextoSuave>
        )}
      </View>

      <Text style={{ fontSize: 17, fontWeight: '600', color: color.texto }}>
        Artículos <Text style={{ color: color.textoSuave, fontWeight: '400' }}>{norma.articulos.length}</Text>
      </Text>
      {norma.articulos.length === 0 ? <TextoSuave>Todavía no está cargado el texto de los artículos.</TextoSuave> : null}
      {norma.articulos.map((a) => (
        <ArticuloDeLaNorma
          key={a.id}
          a={a}
          abiertoAlInicio={a.id === articulo}
          voces={voces.get(a.id) ?? []}
          reglamentacion={norma.reglamentacion.filter((r) => r.articulo_id === a.id)}
          referencias={norma.referencias.filter((r) => r.articulo_id === a.id)}
        />
      ))}

      {generales.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Text style={{ fontSize: 17, fontWeight: '600', color: color.texto }}>Sobre la norma en general</Text>
          {generales.map((r) => (
            <FilaReferencia key={r.id} r={r} />
          ))}
        </View>
      ) : null}
    </Pantalla>
  );
}

function ArticuloDeLaNorma({
  a,
  abiertoAlInicio,
  voces,
  reglamentacion,
  referencias,
}: {
  a: ArticuloDeNorma;
  abiertoAlInicio: boolean;
  voces: VozDeFuente[];
  reglamentacion: Reglamentacion[];
  referencias: ReferenciaDeArticulo[];
}) {
  const [abierto, setAbierto] = useState(abiertoAlInicio);
  const [verVersiones, setVerVersiones] = useState(false);
  const nombre = a.orden === 0 ? 'Preámbulo' : `Art. ${a.numero}`;
  const citas = referencias.filter((r) => r.tipo !== 'norma');
  const normativa = referencias.filter((r) => r.tipo === 'norma');
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: color.borde }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: abierto }}
        onPress={() => setAbierto(!abierto)}
        style={({ pressed }) => [{ minHeight: toque, flexDirection: 'row', alignItems: 'center', gap: 8 }, pressed && { opacity: 0.6 }]}>
        <Text style={{ fontSize: 13, color: color.primario, width: 14 }}>{abierto ? '▼' : '▶'}</Text>
        <Text style={{ flex: 1, fontSize: 15, color: color.texto }}>
          <Text style={{ fontWeight: '600' }}>{nombre}</Text>
          {a.epigrafe ? ` · ${a.epigrafe}` : ''}
        </Text>
        {a.derogado ? <Etiqueta texto="Derogado" /> : null}
        {citas.length > 0 ? <TextoSuave chico>{citas.length} citas</TextoSuave> : null}
      </Pressable>
      {abierto ? (
        <View style={{ paddingLeft: 22, paddingBottom: 14, gap: 10 }}>
          {a.ubicacion ? <TextoSuave chico>{a.ubicacion}</TextoSuave> : null}
          <Text selectable style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>
            {a.texto_vigente ?? 'Sin texto cargado.'}
          </Text>
          {a.vigente_segun ? <TextoSuave chico>Vigente según {a.vigente_segun}</TextoSuave> : null}
          <View style={{ flexDirection: 'row' }}>
            <Boton
              titulo={verVersiones ? 'Ocultar versiones' : 'Ver versiones'}
              variante="secundario"
              chico
              onPress={() => setVerVersiones(!verVersiones)}
            />
          </View>
          {verVersiones ? <LineaDeTiempo articuloId={a.id} /> : null}
          {voces.length > 0 ? <VocesDeFuente voces={voces} /> : null}

          {reglamentacion.length > 0 ? (
            <View style={{ gap: 6 }}>
              <Text style={{ fontSize: 14, fontWeight: '600', color: color.texto }}>Reglamentación</Text>
              {reglamentacion.map((r) => (
                <View key={r.id} style={{ gap: 2 }}>
                  <TextoSuave chico>{[r.norma, r.articulo && conArt(r.articulo), r.alcance].filter(Boolean).join(' · ')}</TextoSuave>
                  {r.texto ? (
                    <Text selectable style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>
                      {r.texto}
                    </Text>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}

          {citas.length > 0 ? (
            <View style={{ gap: 6 }}>
              <Text style={{ fontSize: 14, fontWeight: '600', color: color.texto }}>Precedentes, fallos y doctrina que lo citan</Text>
              {citas.map((r) => (
                <FilaReferencia key={r.id} r={r} />
              ))}
            </View>
          ) : null}
          {normativa.length > 0 ? (
            <View style={{ gap: 6 }}>
              <Text style={{ fontSize: 14, fontWeight: '600', color: color.texto }}>Normativa relacionada</Text>
              {normativa.map((r) => (
                <FilaReferencia key={r.id} r={r} />
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function FilaReferencia({ r }: { r: ReferenciaDeArticulo }) {
  return (
    <Tarjeta onPress={() => router.push({ pathname: '/biblioteca/[tipo]/[id]', params: { tipo: 'referencia', id: String(r.id) } })}>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
        <InsigniaTipo tipo={r.tipo} chica />
        <Text style={{ flex: 1, fontSize: 14, color: color.texto }}>{r.titulo}</Text>
      </View>
      <TextoSuave chico>
        {[r.fecha && formatoCorto(r.fecha), !r.enlacePublico && 'Sin enlace público'].filter(Boolean).join(' · ')}
      </TextoSuave>
    </Tarjeta>
  );
}

/** Versiones por fecha y modificaciones del artículo, lo más reciente arriba. */
function LineaDeTiempo({ articuloId }: { articuloId: string }) {
  const { datos, error, cargando } = useCarga(() => historiaDeArticulo(articuloId), articuloId);
  if (cargando && !datos) return <Cargando />;
  if (error) return <Aviso texto={error} />;
  if (!datos || (datos.versiones.length === 0 && datos.modificaciones.length === 0)) {
    return <TextoSuave>No hay versiones anteriores ni modificaciones cargadas.</TextoSuave>;
  }
  type Evento = { clave: string; fecha: string | null; titulo: string; detalle: string | null };
  const eventos: Evento[] = [
    ...datos.versiones.map((v) => ({
      clave: `v${v.id}`,
      fecha: v.desde,
      titulo: `Versión ${v.desde ? `desde ${formatoCorto(v.desde)}` : ''}${v.hasta ? ` hasta ${formatoCorto(v.hasta)}` : ''}${v.fuente ? ` · ${v.fuente}` : ''}`,
      detalle: v.texto,
    })),
    ...datos.modificaciones.map((m) => ({
      clave: `m${m.id}`,
      fecha: m.fecha,
      titulo: [m.tipo ?? 'Modificación', m.norma_modificatoria, m.articulo_mod && conArt(m.articulo_mod), m.fecha ? formatoCorto(m.fecha) : m.fecha_texto]
        .filter(Boolean)
        .join(' · '),
      detalle: m.texto_anterior ? `Texto anterior: ${m.texto_anterior}` : m.nota,
    })),
  ].sort((x, y) => (y.fecha ?? '').localeCompare(x.fecha ?? ''));
  return (
    <View style={{ gap: 10, borderLeftWidth: 2, borderLeftColor: color.borde, paddingLeft: 12 }}>
      {eventos.map((e) => (
        <View key={e.clave} style={{ gap: 2 }}>
          <Text style={{ fontSize: 14, fontWeight: '600', color: color.texto }}>{e.titulo}</Text>
          {e.detalle ? (
            <Text selectable style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>
              {e.detalle}
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}


/** «art. 5», sin repetir el prefijo si el dato ya lo trae. */
function conArt(articulo: string) {
  return /^art/i.test(articulo.trim()) ? articulo.trim() : `art. ${articulo.trim()}`;
}
