// Informe del tablero: todo el análisis con sus citas, editable antes de
// enviarlo, y exportable a PDF y Word.
import * as Clipboard from 'expo-clipboard';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import { color, fuenteTitulo, radio } from '@/components/tema';
import { Aviso, Boton, Cargando, Pantalla, TextoSuave, estilos } from '@/components/ui';
import { guardarInforme, obtenerTablero } from '@/lib/datos';
import { exportarPdf, exportarWord } from '@/lib/exportar';
import { formatoCorto, hoyISO } from '@/lib/fechas';
import { armarInforme, informeAHtml, LEYENDA_IA } from '@/lib/tablero';
import { useCarga } from '@/lib/useCarga';

export default function Informe() {
  const { consultaId } = useLocalSearchParams<{ clienteId: string; consultaId: string }>();
  const { datos, error, cargando } = useCarga(() => obtenerTablero(consultaId), consultaId);
  const [texto, setTexto] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  function generar() {
    if (!datos) return '';
    const voces: Record<string, string[]> = {};
    for (const v of datos.voces) (voces[v.problema_id] ??= []).push(v.voces?.nombre ?? `Voz ${v.voz_id}`);
    return armarInforme({ consulta: datos.consulta, problemas: datos.problemas, fuentes: datos.fuentes, voces, hoy: hoyISO() });
  }

  if (cargando && !datos) {
    return (
      <Pantalla arriba={false}>
        <Cargando />
      </Pantalla>
    );
  }
  if (error || !datos) {
    return (
      <Pantalla arriba={false}>
        <Aviso texto={error ?? 'La consulta no existe o no tenés acceso.'} />
      </Pantalla>
    );
  }

  const titulo = `Informe - ${datos.consulta.titulo}`;
  // Hasta que se edita: el informe guardado o uno nuevo con todo el tablero.
  const actual = texto ?? datos.consulta.informe ?? generar();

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
      <Stack.Screen options={{ title: 'Informe' }} />
      <View style={{ gap: 4 }}>
        <Text style={{ fontFamily: fuenteTitulo, fontSize: 26, lineHeight: 30, color: color.texto }}>{datos.consulta.titulo}</Text>
        <TextoSuave>
          {datos.consulta.informe_at
            ? `Guardado el ${formatoCorto(datos.consulta.informe_at.slice(0, 10))}`
            : 'Borrador con todo el tablero y sus citas.'}
        </TextoSuave>
      </View>
      <Aviso tono="primario" texto={LEYENDA_IA} />
      <TextoSuave chico>
        Editalo antes de enviarlo. Las líneas con # son títulos y las que empiezan con - son ítems. Revisá que las
        personas figuren por su rol.
      </TextoSuave>

      <View style={estilos.fila}>
        <Boton
          titulo="Guardar"
          chico
          cargando={guardando}
          onPress={async () => {
            setGuardando(true);
            await hacer(() => guardarInforme(consultaId, actual), 'Informe guardado.');
            setGuardando(false);
          }}
        />
        <Boton titulo="PDF" variante="secundario" chico onPress={() => hacer(() => exportarPdf(informeAHtml(actual, titulo), titulo))} />
        <Boton titulo="Word" variante="secundario" chico onPress={() => hacer(() => exportarWord(informeAHtml(actual, titulo), titulo))} />
        <Boton
          titulo="Copiar"
          variante="texto"
          chico
          onPress={() => hacer(() => Clipboard.setStringAsync(actual).then(() => undefined), 'Texto copiado.')}
        />
        <Boton titulo="Volver a generar" variante="texto" chico onPress={() => setTexto(generar())} />
      </View>
      {aviso ? <Aviso tono="primario" texto={aviso} /> : null}
      {errorAccion ? <Aviso texto={errorAccion} /> : null}

      <TextInput
        value={actual}
        onChangeText={setTexto}
        multiline
        accessibilityLabel="Texto del informe"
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
        }}
      />
    </Pantalla>
  );
}
