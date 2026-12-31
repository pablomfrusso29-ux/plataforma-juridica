import * as DocumentPicker from 'expo-document-picker';
import { useEffect, useRef, useState } from 'react';
import { Linking, Text, View } from 'react-native';

import { color } from '@/components/tema';
import { Aviso, Boton, Rotulo, Tarjeta, TextoSuave } from '@/components/ui';
import { avisosPara, type LecturaCedula } from '@/lib/cedula/lectura';
import type { ArchivoCompartido } from '@/lib/compartido';
import { leerCedula } from '@/lib/datos';
import { formatoCorto } from '@/lib/fechas';
import { GASTOS } from '@/lib/saldoIA';
import { confirmarGasto } from '@/lib/useSaldoIA';

/** Los que lee el servidor en un mismo pedido. */
const MAX_ARCHIVOS = 6;

/** «Resolución 1», «Copia 2»: el enlace no trae el nombre, va en el orden de la cédula. */
function nombreDelArchivo(archivos: LecturaCedula['archivos'], i: number): string {
  const { clase } = archivos[i];
  const iguales = archivos.filter((a) => a.clase === clase);
  const nombre = clase === 'resolucion' ? 'Abrir la resolución' : 'Abrir la copia';
  return iguales.length > 1 ? `${nombre} ${iguales.indexOf(archivos[i]) + 1}` : nombre;
}

/**
 * «Subí la cédula»: la IA del servidor lee la cédula (PDF o foto) y la
 * pantalla completa el expediente, qué se notifica y la fecha. El abogado revisa todo
 * antes de agendar; el vencimiento lo calcula siempre el motor de plazos.
 */
export function SubirCedula({
  inicial,
  lectura,
  leidos,
  esDeTdf,
  provincias,
  alLeer,
}: {
  /** Archivo que llegó con «Compartir» desde otra app. */
  inicial?: ArchivoCompartido | null;
  /** Lo último que se leyó. */
  lectura: LecturaCedula | null;
  /** Los archivos de esa lectura, para sumarles otros. */
  leidos: ArchivoCompartido[];
  /** Las reglas y los avisos de la lectura son de Tierra del Fuego: en otra provincia no se muestran. */
  esDeTdf: boolean;
  /** Donde trabaja el abogado. */
  provincias: string[];
  alLeer: (l: LecturaCedula, archivos: ArchivoCompartido[]) => void;
}) {
  const [leyendo, setLeyendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nombre, setNombre] = useState<string | null>(null);
  const [conDetalle, setConDetalle] = useState(false);
  const yaLeido = useRef(false);
  const enCurso = useRef<AbortController | null>(null);

  /** El primero es la cédula. */
  async function leer(archivos: ArchivoCompartido[]) {
    if (!(await confirmarGasto(GASTOS.cedula))) return;
    setError(null);
    setLeyendo(true);
    setNombre(archivos.length > 1 ? `${archivos.length} archivos` : archivos[0].name);
    const pedido = new AbortController();
    enCurso.current = pedido;
    try {
      const l = await leerCedula(archivos, provincias, pedido.signal);
      if (!pedido.signal.aborted) alLeer(l, archivos);
    } catch (e) {
      if (!pedido.signal.aborted) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (enCurso.current === pedido) setLeyendo(false);
    }
  }

  useEffect(() => {
    if (inicial && !lectura && !yaLeido.current) {
      yaLeido.current = true;
      void leer([inicial]);
    }
    // Solo al montar, con el archivo compartido.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Deja de esperar: lo que llegue después no pisa lo que se completa a mano. */
  function cancelar() {
    enCurso.current?.abort();
    enCurso.current = null;
    setLeyendo(false);
  }

  /** `anteriores`: los que ya se leyeron, cuando se suma la resolución o la demanda. */
  async function elegir(anteriores: ArchivoCompartido[]) {
    const r = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/*'],
      copyToCacheDirectory: true,
      multiple: true,
    });
    if (r.canceled || !r.assets[0]) return;
    const nuevos = r.assets.map((a) => ({ uri: a.uri, name: a.name, mimeType: a.mimeType ?? null, size: a.size ?? null }));
    const todos = [...anteriores, ...nuevos];
    if (todos.length > MAX_ARCHIVOS) {
      setError(`Se pueden leer hasta ${MAX_ARCHIVOS} archivos juntos.`);
      return;
    }
    await leer(todos);
  }

  return (
    <Tarjeta style={{ gap: 10 }}>
      <Text style={{ fontSize: 18, lineHeight: 24, fontWeight: '700', color: color.texto }}>Subí la cédula o completala abajo</Text>
      <TextoSuave chico>
        En papel (PDF o fotos, una por hoja) o la electrónica del sistema del juzgado. La IA completa lo de abajo y vos lo revisás. Los archivos no se guardan.
      </TextoSuave>
      <View style={{ flexDirection: 'row' }}>
        <Boton
          titulo={lectura ? 'Leer otra cédula' : 'Elegir PDF o fotos'}
          variante="secundario"
          chico
          cargando={leyendo}
          onPress={() => elegir([])}
        />
      </View>
      {leyendo ? (
        <View style={{ gap: 6, alignItems: 'flex-start' }}>
          <TextoSuave chico>Leyendo {nombre ?? 'la cédula'}… Puede tardar hasta dos minutos.</TextoSuave>
          <Boton titulo="Cancelar y completar a mano" variante="texto" chico onPress={cancelar} />
        </View>
      ) : null}
      {error ? <Aviso texto={error} /> : null}

      {lectura && !leyendo ? (
        <View style={{ gap: 8 }}>
          <View style={{ gap: 2 }}>
            <Rotulo>Fecha de notificación leída</Rotulo>
            <Text style={{ fontSize: 14, color: color.texto }}>
              {lectura.fechaNotificacion ? formatoCorto(lectura.fechaNotificacion) : lectura.fechaDisponible ? `Quedó disponible el ${formatoCorto(lectura.fechaDisponible)}` : 'La cédula no la dice'}
              {lectura.fechaEmision ? ` (cédula emitida el ${formatoCorto(lectura.fechaEmision)})` : ''}
            </Text>
          </View>
          {lectura.queSeNotifica ? (
            <View style={{ gap: 2 }}>
              <Rotulo>Qué se notifica</Rotulo>
              <Text style={{ fontSize: 14, color: color.texto }}>{lectura.queSeNotifica}</Text>
              {lectura.plazoEnDocumento ? (
                <TextoSuave chico>Plazo que menciona la cédula: {lectura.plazoEnDocumento}</TextoSuave>
              ) : null}
            </View>
          ) : null}
          {!esDeTdf && lectura.reglaDeOtra ? (
            <TextoSuave chico>
              Plazo propuesto: {lectura.reglaDeOtra.titulo}. {lectura.porQueRegla}
            </TextoSuave>
          ) : null}
          {lectura.regla && esDeTdf ? (
            <TextoSuave chico>
              Plazo propuesto: {lectura.regla.titulo}. {lectura.porQueRegla}
            </TextoSuave>
          ) : null}
          {avisosPara(lectura.avisos, esDeTdf).map((a) => (
            <Aviso key={a} texto={a} tono="primario" />
          ))}
          {lectura.archivos.length > 0 ? (
            <View style={{ gap: 6, alignItems: 'flex-start' }}>
              <Rotulo>Lo que acompaña la cédula</Rotulo>
              <TextoSuave chico>Se abre en Kayen, con tu usuario. Si lo bajás, lo podés sumar a la lectura.</TextoSuave>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {lectura.archivos.map((a, i) => (
                  <Boton key={a.url} titulo={nombreDelArchivo(lectura.archivos, i)} variante="secundario" chico onPress={() => Linking.openURL(a.url)} />
                ))}
              </View>
            </View>
          ) : null}
          {leidos.length > 0 ? (
            <View style={{ flexDirection: 'row' }}>
              <Boton titulo="Sumar la resolución o la demanda" variante="secundario" chico onPress={() => elegir(leidos)} />
            </View>
          ) : null}
          {conDetalle ? (
            <View style={{ gap: 8 }}>
              {lectura.datos.map((d) => (
                <View key={d.etiqueta} style={{ gap: 2 }}>
                  <Rotulo>{d.etiqueta}</Rotulo>
                  <Text style={{ fontSize: 14, color: color.texto }}>{d.valor}</Text>
                </View>
              ))}
              {lectura.fragmentos.length > 0 ? (
                <View style={{ gap: 4 }}>
                  <Rotulo>Fragmentos de la cédula</Rotulo>
                  {lectura.fragmentos.map((f) => (
                    <Text key={f} style={{ fontSize: 13, color: color.textoSuave, fontStyle: 'italic' }}>
                      «{f}»
                    </Text>
                  ))}
                </View>
              ) : null}
              {lectura.observaciones ? (
                <View style={{ gap: 2 }}>
                  <Rotulo>Observaciones de la IA</Rotulo>
                  <TextoSuave chico>{lectura.observaciones}</TextoSuave>
                </View>
              ) : null}
            </View>
          ) : null}
          <View style={{ flexDirection: 'row' }}>
            <Boton titulo={conDetalle ? 'Ocultar el detalle' : 'Ver todo lo que se leyó'} variante="texto" chico onPress={() => setConDetalle(!conDetalle)} />
          </View>
        </View>
      ) : null}
    </Tarjeta>
  );
}
