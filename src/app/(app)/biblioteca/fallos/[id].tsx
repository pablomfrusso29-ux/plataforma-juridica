import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { abrirAparte } from '@/components/CitaVerificable';
import { ChipVoz } from '@/components/SelectorVoces';
import { color } from '@/components/tema';
import { TextoMarcado } from '@/components/TextoMarcado';
import { Aviso, Boton, Cargando, Columnas, Etiqueta, Pantalla, Subtitulo, Tarjeta, TextoSuave, estilos } from '@/components/ui';
import { obtenerFallo, tipoYNumero, type Fallo, type Lugar } from '@/lib/fallos';
import { formatoCorto } from '@/lib/fechas';
import { marcarPalabras } from '@/lib/marcas';
import { useCarga } from '@/lib/useCarga';

const PUBLICADO: Record<Lugar, string> = {
  'Tierra del Fuego': 'el Poder Judicial de Tierra del Fuego',
  Nación: 'la Corte Suprema o la Cámara Contencioso Administrativo Federal, en sus publicaciones',
  Córdoba: 'el Tribunal Superior de Justicia de Córdoba',
  Mendoza: 'el Poder Judicial de Mendoza',
  'Santa Fe': 'el Poder Judicial de Santa Fe',
  'Buenos Aires': 'la Suprema Corte de Justicia de Buenos Aires',
  'Ciudad de Buenos Aires': 'el Tribunal Superior de Justicia de la Ciudad de Buenos Aires',
};
const EXPEDIENTE: Record<Lugar, string> = {
  'Tierra del Fuego': 'Expte.',
  Nación: 'Expte.',
  Córdoba: 'Expte. SAC',
  Mendoza: 'Expte.',
  'Santa Fe': 'Expte.',
  'Buenos Aires': 'Causa',
  'Ciudad de Buenos Aires': 'Expte.',
};

/** Un fallo, con su resumen, sus voces y el texto por página. */
export default function FichaFallo() {
  const { id, pagina, marcas } = useLocalSearchParams<{ id: string; pagina?: string; marcas?: string }>();
  const { datos: f, error, cargando } = useCarga(() => obtenerFallo(id), id);

  if (!f) {
    return (
      <Pantalla arriba={false}>
        {cargando ? <Cargando /> : <Aviso texto={error ?? 'Este fallo no existe o no está habilitado para tu cuenta.'} />}
      </Pantalla>
    );
  }
  const texto = <Texto f={f} desde={Number(pagina) || 1} marcas={marcas ? marcas.split(',') : []} />;
  return (
    <Pantalla
      arriba={false}
      doble
      titulo={f.caratula}
      detalle={
        <TextoSuave>
          {[f.tribunal, tipoYNumero(f), formatoCorto(f.fecha), f.expediente && `${EXPEDIENTE[f.jurisdiccion]} ${f.expediente}`]
            .filter(Boolean)
            .join(' · ')}
        </TextoSuave>
      }
      acciones={<Acciones f={f} />}>
      {f.sin_efecto ? (
        <View style={{ gap: 8, alignItems: 'flex-start' }}>
          <Aviso texto={`Este fallo quedó sin efecto. ${f.sin_efecto} No lo cites como vigente: la app no lo usa en los análisis ni en los escritos.`} />
          {f.sin_efecto_por ? (
            <Boton
              titulo="Ver el fallo que lo dejó sin efecto"
              variante="secundario"
              chico
              onPress={() => router.push(`/biblioteca/fallos/${f.sin_efecto_por}`)}
            />
          ) : null}
        </View>
      ) : null}
      {/* Si se llegó por una palabra del texto, en el celular va primero la página donde está. */}
      <Columnas proporcion={1} derechaPrimero={!!pagina} izquierda={<Resumen f={f} />} derecha={texto} />
    </Pantalla>
  );
}

function Acciones({ f }: { f: Fallo }) {
  const [aviso, setAviso] = useState<string | null>(null);
  return (
    <>
      <Boton
        titulo={f.enlace_propio ? 'Abrir el fallo oficial' : 'Ir al buscador oficial'}
        chico
        onPress={() => abrirAparte(f.url)}
      />
      <Boton
        titulo={aviso ?? 'Copiar cita'}
        variante="secundario"
        chico
        onPress={async () => {
          try {
            await Clipboard.setStringAsync(f.sin_efecto ? `${f.cita} (sin efecto: ${f.sin_efecto})` : f.cita);
            setAviso('Cita copiada');
          } catch {
            setAviso('No se pudo copiar');
          }
          setTimeout(() => setAviso(null), 2500);
        }}
      />
    </>
  );
}

function Resumen({ f }: { f: Fallo }) {
  const parrafo = { fontSize: 15, lineHeight: 22, color: color.texto };
  const voces = f.voces_oficiales?.split(' || ') ?? [];
  const resumenes = f.resumen_oficial?.split(/\n+/) ?? [];
  // Mendoza, Buenos Aires y el boletín federal publican varios resúmenes, cada uno con sus voces.
  const deAPares = f.jurisdiccion !== 'Córdoba' && voces.length === resumenes.length;
  const tramos = deAPares
    ? voces.flatMap((v, i) => [{ t: v, voz: true }, { t: resumenes[i], voz: false }])
    : [...voces.map((t) => ({ t, voz: true })), ...resumenes.map((t) => ({ t, voz: false }))];
  return (
    <>
      {f.resumen_oficial ? (
        <Tarjeta style={{ gap: 10 }}>
          <Subtitulo>Resumen oficial</Subtitulo>
          {tramos.map(({ t, voz }, i) => (
            <Text key={i} selectable style={voz ? [parrafo, { fontWeight: '600' }] : parrafo}>
              {t}
            </Text>
          ))}
          <TextoSuave chico>{`Publicado por ${PUBLICADO[f.jurisdiccion]}.`}</TextoSuave>
        </Tarjeta>
      ) : (
        <Tarjeta style={{ gap: 10 }}>
          <Subtitulo>Sin resumen oficial</Subtitulo>
          {tramos.map(({ t }, i) => (
            <Text key={i} selectable style={[parrafo, { fontWeight: '600' }]}>
              {t}
            </Text>
          ))}
          {f.resultado_oficial ? (
            <Text selectable style={parrafo}>
              {f.resultado_oficial}
            </Text>
          ) : null}
          <TextoSuave chico>
            {tramos.length || f.resultado_oficial
              ? `Es todo lo que publicó ${PUBLICADO[f.jurisdiccion]}. Para saber qué dice, leé el texto.`
              : 'La fuente no publicó un resumen. Para saber qué dice, leé el texto.'}
          </TextoSuave>
        </Tarjeta>
      )}
      {f.tema || f.resultado ? (
        <Tarjeta style={{ gap: 10 }}>
          <Subtitulo>De qué trata</Subtitulo>
          <Etiqueta texto="Leído por la app, sin validar" />
          {f.tema ? <Text style={parrafo}>{f.tema}</Text> : null}
          {f.resultado ? <Text style={parrafo}>{f.resultado}</Text> : null}
        </Tarjeta>
      ) : null}
      <Tarjeta style={{ gap: 10 }}>
        <Subtitulo>Voces</Subtitulo>
        {f.voces.length ? (
          <View style={estilos.fila}>
            {f.voces.map((v) => (
              <ChipVoz key={v.id} voz={v.nombre} vozId={v.id} sugerida />
            ))}
          </View>
        ) : null}
        <TextoSuave chico>{f.voces.length ? 'Son sugeridas: todavía no las validaste.' : 'Todavía no tiene voces.'}</TextoSuave>
      </Tarjeta>
      <Tarjeta style={{ gap: 6 }}>
        <Subtitulo>Cita</Subtitulo>
        <Text selectable style={parrafo}>
          {f.cita}
        </Text>
        {f.enlace_propio ? null : (
          <TextoSuave chico>El sitio oficial no da un enlace para cada fallo: buscalo con los datos de la cita.</TextoSuave>
        )}
      </Tarjeta>
    </>
  );
}

function Texto({ f, desde, marcas }: { f: Fallo; desde: number; marcas: string[] }) {
  const total = f.paginas.length;
  const hoja = f.con_paginas ? 'Página' : 'Parte';
  const [pagina, setPagina] = useState(Math.min(Math.max(desde, 1), total));
  const texto = f.paginas[pagina - 1] ?? '';
  const pasar = (
    <View style={[estilos.fila, { justifyContent: 'space-between' }]}>
      <Boton titulo="Anterior" variante="secundario" chico deshabilitado={pagina <= 1} onPress={() => setPagina(pagina - 1)} />
      <TextoSuave>{`${hoja} ${pagina} de ${total}`}</TextoSuave>
      <Boton titulo="Siguiente" variante="secundario" chico deshabilitado={pagina >= total} onPress={() => setPagina(pagina + 1)} />
    </View>
  );
  return (
    <Tarjeta style={{ gap: 12 }}>
      <Subtitulo>Texto del fallo</Subtitulo>
      {f.texto_calidad === 'ocr' ? (
        <TextoSuave chico>Se leyó de un PDF escaneado y puede tener errores: antes de citar, controlalo con el fallo oficial.</TextoSuave>
      ) : null}
      {pasar}
      {texto.trim() ? (
        texto.split('\n').map((p, i) => (
          <TextoMarcado
            key={`${pagina}-${i}`}
            selectable
            style={{ fontSize: 16, lineHeight: 25, color: color.texto }}
            tramos={marcarPalabras(p, marcas)}
          />
        ))
      ) : (
        <TextoSuave>Esta página no tiene texto: suele ser la hoja de firmas.</TextoSuave>
      )}
      {pasar}
    </Tarjeta>
  );
}
