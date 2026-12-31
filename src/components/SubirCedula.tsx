import * as DocumentPicker from 'expo-document-picker';
import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';

import { color } from '@/components/tema';
import { Aviso, Boton, Rotulo, Tarjeta, TextoSuave } from '@/components/ui';
import { avisosPara, type LecturaCedula } from '@/lib/cedula/lectura';
import type { ArchivoCompartido } from '@/lib/compartido';
import { leerCedula } from '@/lib/datos';
import { formatoCorto } from '@/lib/fechas';
import { GASTOS } from '@/lib/saldoIA';
import { confirmarGasto } from '@/lib/useSaldoIA';

/**
 * «Subí la cédula»: la IA del servidor lee la cédula (PDF o foto) y la
 * pantalla completa el expediente, qué se notifica y la fecha. El abogado revisa todo
 * antes de agendar; el vencimiento lo calcula siempre el motor de plazos.
 */
export function SubirCedula({
  inicial,
  lectura,
  esDeTdf,
  provincias,
  alLeer,
}: {
  /** Archivo que llegó con «Compartir» desde otra app. */
  inicial?: ArchivoCompartido | null;
  /** Lo último que se leyó. */
  lectura: LecturaCedula | null;
  /** Las reglas y los avisos de la lectura son de Tierra del Fuego: en otra provincia no se muestran. */
  esDeTdf: boolean;
  /** Donde trabaja el abogado. */
  provincias: string[];
  alLeer: (l: LecturaCedula) => void;
}) {
  const [leyendo, setLeyendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nombre, setNombre] = useState<string | null>(null);
  const yaLeido = useRef(false);
  const enCurso = useRef<AbortController | null>(null);

  async function leer(a: ArchivoCompartido) {
    if (!(await confirmarGasto(GASTOS.cedula))) return;
    setError(null);
    setLeyendo(true);
    setNombre(a.name);
    const pedido = new AbortController();
    enCurso.current = pedido;
    try {
      const l = await leerCedula(a, provincias, pedido.signal);
      if (!pedido.signal.aborted) alLeer(l);
    } catch (e) {
      if (!pedido.signal.aborted) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (enCurso.current === pedido) setLeyendo(false);
    }
  }

  useEffect(() => {
    if (inicial && !lectura && !yaLeido.current) {
      yaLeido.current = true;
      void leer(inicial);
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

  async function elegir() {
    const r = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/*'],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (r.canceled || !r.assets[0]) return;
    const a = r.assets[0];
    await leer({ uri: a.uri, name: a.name, mimeType: a.mimeType ?? null, size: a.size ?? null });
  }

  return (
    <Tarjeta style={{ gap: 10 }}>
      <Text style={{ fontSize: 18, lineHeight: 24, fontWeight: '700', color: color.texto }}>Subí la cédula o completala abajo</Text>
      <TextoSuave chico>
        PDF o foto. La IA lee la fecha, el expediente y qué se notifica, y completa lo de abajo. El archivo no se guarda.
      </TextoSuave>
      <View style={{ flexDirection: 'row' }}>
        <Boton
          titulo={lectura ? 'Leer otra cédula' : 'Elegir PDF o foto'}
          variante="secundario"
          chico
          cargando={leyendo}
          onPress={elegir}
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
          {lectura.datos.map((d) => (
            <View key={d.etiqueta} style={{ gap: 2 }}>
              <Rotulo>{d.etiqueta}</Rotulo>
              <Text style={{ fontSize: 14, color: color.texto }}>{d.valor}</Text>
            </View>
          ))}
          <View style={{ gap: 2 }}>
            <Rotulo>Fecha de notificación leída</Rotulo>
            <Text style={{ fontSize: 14, color: color.texto }}>
              {lectura.fechaNotificacion ? formatoCorto(lectura.fechaNotificacion) : lectura.fechaDisponible ? `Quedó disponible el ${formatoCorto(lectura.fechaDisponible)}` : 'No se pudo leer'}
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
          {avisosPara(lectura.avisos, esDeTdf).map((a) => (
            <Aviso key={a} texto={a} tono="primario" />
          ))}
        </View>
      ) : null}
    </Tarjeta>
  );
}
