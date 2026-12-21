// «Pasar a escrito»: abre el escrito precargado con los hechos y las citas del
// problema ya volcados, para editarlo, copiarlo o exportarlo.
import * as Clipboard from 'expo-clipboard';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import { color, fuenteTitulo, radio } from '@/components/tema';
import { Aviso, Boton, Cargando, Pantalla, Selector, TextoSuave, estilos } from '@/components/ui';
import { obtenerTablero } from '@/lib/datos';
import { ESCRITOS, buscarEscrito } from '@/lib/escritos';
import { exportarPdf, exportarWord } from '@/lib/exportar';
import { hoyISO } from '@/lib/fechas';
import { armarEscrito, escritoDelProblema, fuentesParaEscrito, informeAHtml } from '@/lib/tablero';
import { useCarga } from '@/lib/useCarga';

export default function PasarAEscrito() {
  const { consultaId, problemaId } = useLocalSearchParams<{ clienteId: string; consultaId: string; problemaId: string }>();
  const { datos, error, cargando } = useCarga(() => obtenerTablero(consultaId), `${consultaId}-${problemaId}`);
  const [escritoId, setEscritoId] = useState<string | null>(null);
  const [texto, setTexto] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  const p = datos?.problemas.find((x) => x.id === problemaId) ?? null;
  const fuentes = datos?.fuentes.filter((f) => f.problema_id === problemaId) ?? [];

  if (cargando && !datos) {
    return (
      <Pantalla arriba={false}>
        <Cargando />
      </Pantalla>
    );
  }
  if (error || !p) {
    return (
      <Pantalla arriba={false}>
        <Aviso texto={error ?? 'El problema no existe o no tenés acceso.'} />
      </Pantalla>
    );
  }

  // Hasta que se edita o se elige otro: el escrito sugerido con hechos y citas volcados.
  const escrito = buscarEscrito(escritoId) ?? escritoDelProblema(p) ?? ESCRITOS[0];
  const actual = texto ?? armarEscrito(escrito, p, fuentes, hoyISO());
  const usadas = fuentesParaEscrito(fuentes);
  const titulo = `${escrito.titulo} - ${p.titulo}`;

  async function hacer(f: () => Promise<void>, ok?: string) {
    setErrorAccion(null);
    setAviso(null);
    try {
      await f();
      if (ok) setAviso(ok);
    } catch (e) {
      setErrorAccion(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <Pantalla arriba={false}>
      <Stack.Screen options={{ title: 'Escrito' }} />
      <View style={{ gap: 4 }}>
        <Text style={{ fontFamily: fuenteTitulo, fontSize: 26, lineHeight: 30, color: color.texto }}>{p.titulo}</Text>
        <TextoSuave>
          {usadas.length
            ? `Se volcaron los hechos y ${usadas.length} ${usadas.length === 1 ? 'cita' : 'citas'} ${
                fuentes.some((f) => f.decision === 'aceptada') ? 'aceptadas' : 'a favor o neutras'
              } del tablero.`
            : 'No hay citas con fuente para volcar: completá los fundamentos a mano.'}
        </TextoSuave>
      </View>

      <Selector
        etiqueta="Escrito precargado"
        opciones={ESCRITOS.map((e) => ({ valor: e.id, etiqueta: e.titulo }))}
        valor={escrito.id}
        onCambio={(v) => {
          const e = buscarEscrito(v);
          if (!e) return;
          setEscritoId(e.id);
          setTexto(armarEscrito(e, p, fuentes, hoyISO()));
        }}
      />
      <TextoSuave chico>Lo que está entre corchetes falta completar. Cambiar de escrito reemplaza lo editado.</TextoSuave>

      <View style={estilos.fila}>
        <Boton
          titulo="Copiar"
          chico
          onPress={() => hacer(() => Clipboard.setStringAsync(actual).then(() => undefined), 'Texto copiado.')}
        />
        <Boton titulo="Word" variante="secundario" chico onPress={() => hacer(() => exportarWord(informeAHtml(actual, titulo), titulo))} />
        <Boton titulo="PDF" variante="secundario" chico onPress={() => hacer(() => exportarPdf(informeAHtml(actual, titulo), titulo))} />
      </View>
      {aviso ? <Aviso tono="primario" texto={aviso} /> : null}
      {errorAccion ? <Aviso texto={errorAccion} /> : null}

      <TextInput
        value={actual}
        onChangeText={setTexto}
        multiline
        accessibilityLabel="Texto del escrito"
        style={{
          // En la web el campo no crece solo: alto según el largo del texto.
          minHeight: Math.max(520, (actual.split('\n').length + actual.length / 90) * 22),
          borderWidth: 1,
          borderColor: color.bordeFuerte,
          borderRadius: radio.chico,
          padding: 14,
          fontSize: 15,
          lineHeight: 22,
          color: color.texto,
          textAlignVertical: 'top',
          backgroundColor: color.superficie,
          fontFamily: fuenteTitulo,
        }}
      />
    </Pantalla>
  );
}
